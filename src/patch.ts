// `bf patch <id>`: replaces one block of a source with the piped Markdown, then builds that source's page.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { build } from './build.js';
import { parseDocument, type Doc } from './document.js';
import { MAX_BYTES } from './files.js';
import { withLock } from './lock.js';
import { parseBlocks, toLines } from './markdown.js';
import type { Node } from './model.js';
import { blockRange, findBlock, noProject, openProject, type FoundBlock, type Project } from './show.js';
import type { ActiveTheme } from './theme.js';
import { errorMessage } from './text.js';

export interface PatchResult {
  /** Lines for the standard output. */
  lines: string[];
  /** The one error line of a refused patch. Nothing is then written. */
  error?: string;
}

/** The longest wait for new piped text. */
const SILENCE_MS = 30_000;
/** No text above this can fit: the line ending change at most halves it. */
const MAX_INPUT_BYTES = 2 * MAX_BYTES;

const refusal = (id: string, why: string): string => `E-patch ${id} ${why}`;
const TOO_LARGE = 'makes the source larger than 5 MB, so nothing is written; send less text';

/** The whole piped input, or undefined when it is larger than any block can be. It throws when no more text comes. */
function readPiped(input: Readable): Promise<Buffer | undefined> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let timer: NodeJS.Timeout | undefined;
    const finish = (settle: () => void): void => {
      clearTimeout(timer);
      input.pause();
      settle();
    };
    const wait = (): void => {
      clearTimeout(timer);
      const silent = `no text came for ${SILENCE_MS / 1000} seconds, so nothing is written; pipe the new text and close the pipe`;
      timer = setTimeout(() => finish(() => reject(new Error(silent))), SILENCE_MS);
    };
    wait();
    input.on('data', (chunk: Buffer | string) => {
      const bytes = Buffer.from(chunk);
      size += bytes.length;
      chunks.push(bytes);
      if (size > MAX_INPUT_BYTES) finish(() => resolve(undefined));
      else wait();
    });
    input.once('end', () => finish(() => resolve(Buffer.concat(chunks))));
    input.once('error', (error) => finish(() => reject(error)));
  });
}

/** The lines of the new text as latin1, one character per byte, without a byte order mark and final blank lines. */
function newLines(text: Buffer): string[] {
  const lines = text
    .toString('latin1')
    .replace(/^\xef\xbb\xbf/, '')
    .split('\n')
    .map((line) => line.replace(/\r$/, ''));
  while (lines.length > 0 && Buffer.from(lines.at(-1) as string, 'latin1').toString('utf8').trim() === '') lines.pop();
  return lines;
}

/** The first and last line of the replaced text, counted from 0. */
interface Region {
  first: number;
  last: number;
}

const inside = (start: number, end: number, { first, last }: Region): boolean => start >= first && end <= last;

interface Leaf {
  kind: Node['kind'];
  /** How many lists hold it. */
  depth: number;
  start: number;
  end: number;
}

/** Every element of a source, list items opened, so text that no hint types counts too. */
function leavesOf(nodes: Node[], depth: number, found: Leaf[]): Leaf[] {
  for (const node of nodes) {
    if (node.kind === 'list') for (const item of node.items) leavesOf(item, depth + 1, found);
    else found.push({ kind: node.kind, depth, start: node.line, end: node.end ?? node.line });
  }
  return found;
}

/**
 * Every element and block that is not wholly inside the region, with its lines counted from the region's edges. Two
 * sources that differ only inside their regions give the same list when the rest of them still reads the same.
 */
function outsideOf(leaves: Leaf[], doc: Doc, region: Region): string {
  const place = (line: number): string => (line < region.first ? `${line}` : line > region.last ? `+${line - region.last}` : 'in');
  const signature = leaves
    .filter((leaf) => !inside(leaf.start, leaf.end, region))
    .map((leaf) => `${leaf.kind} ${leaf.depth} ${place(leaf.start)} ${place(leaf.end)}`);
  const open: Doc['blocks'] = [];
  for (const block of doc.blocks) {
    while (open.length > 0 && (open.at(-1) as Doc['blocks'][number]).end < block.start) open.pop();
    const parent = open.at(-1);
    open.push(block);
    if (inside(block.start, block.end, region)) continue;
    signature.push(JSON.stringify([block.type, block.id, place(block.start), place(block.end), parent && place(parent.start)]));
  }
  return signature.join('\n');
}

/** Why the new source cannot replace the old one, or undefined when only the block `id` changed. */
function problem(id: string, old: FoundBlock, next: string, region: Region, theme: ActiveTheme): string | undefined {
  const doc = parseDocument(next, theme);
  const [patched, ...others] = doc.blocks.filter((block) => block.hint.line >= region.first && block.hint.line <= region.last);
  if (patched?.id !== id || others.some((block) => block.id === id)) {
    return `the id must stay ${id}: send the block with its hint, with ${id} on the first block of the new text, once`;
  }
  const leaves = leavesOf(parseBlocks(toLines(next)), 0, []);
  if (leaves.some((leaf) => leaf.kind === 'code' && leaf.start >= region.first && leaf.start <= region.last && leaf.end > region.last)) {
    return 'the new text opens a code fence and never closes it, so nothing is written; close the fence';
  }
  if (!inside(patched.start, patched.end, region)) {
    return 'the new block would take in the text after it, so nothing is written; keep its heading level and close what it opens';
  }
  const before = old.source.toString('utf8');
  const oldRegion = { first: old.block.start, last: old.block.end };
  const rest = outsideOf(leavesOf(parseBlocks(toLines(before)), 0, []), parseDocument(before, theme), oldRegion);
  if (outsideOf(leaves, doc, region) !== rest) {
    return 'the new text changes how the rest of the source reads, so nothing is written; close every comment, fence, and hint in it';
  }
  const block = { first: patched.start, last: patched.end };
  if (leaves.some((leaf) => inside(leaf.start, leaf.end, region) && !inside(leaf.start, leaf.end, block))) {
    return 'the new text holds more than this block, so nothing is written; send one block, with any new blocks inside it';
  }
  return undefined;
}

/** Writes the new block into its source, or says why it cannot. Runs under the project lock. */
async function replace(root: string, id: string, lines: string[], project: Project): Promise<PatchResult & { file?: string }> {
  const found = await findBlock(root, id, project);
  if ('error' in found) return { lines: found.warnings, error: found.error };
  const { source, block, file } = found;
  const { from, to } = blockRange(source, block);
  const original = source.toString('latin1');
  const eol = /\r?\n/.exec(original)?.[0] ?? '\n';
  // The last line keeps the ending the old block had, or none.
  const ending = /\r?\n$/.exec(original.slice(from, to))?.[0] ?? '';
  const next = Buffer.from(`${original.slice(0, from)}${lines.join(eol)}${ending}${original.slice(to)}`, 'latin1');
  if (next.length > MAX_BYTES) return { lines: found.warnings, error: refusal(id, `the new text ${TOO_LARGE}`) };
  const region = { first: block.start, last: block.start + lines.length - 1 };
  const why = problem(id, found, next.toString('utf8'), region, project.theme);
  if (why !== undefined) return { lines: found.warnings, error: refusal(id, why) };
  if (!next.equals(source)) {
    // The source passed the real-path check, so it is written where it really is.
    try {
      await writeFile(join(root, file), next);
    } catch (error) {
      return { lines: found.warnings, error: refusal(id, `${JSON.stringify(file)} cannot be written (${errorMessage(error)})`) };
    }
  }
  return { lines: [...found.warnings, `wrote: ${file} ${id}`], file };
}

/** `bf patch <id>`. A terminal as input is refused, so the command never waits for typed text. */
export async function patchBlock(root: string, id: string, input: (Readable & { isTTY?: boolean }) | undefined): Promise<PatchResult> {
  if (input === undefined || input.isTTY === true) {
    return { lines: [], error: refusal(id, `has no piped text, so nothing is written; pipe the new block into bf patch ${id}`) };
  }
  let text: Buffer | undefined;
  try {
    text = await readPiped(input);
  } catch (error) {
    return { lines: [], error: refusal(id, errorMessage(error)) };
  }
  if (text === undefined) return { lines: [], error: refusal(id, `the new text ${TOO_LARGE}`) };
  const lines = newLines(text);
  if (lines.length === 0) {
    return { lines: [], error: refusal(id, `the new text is empty, so nothing is written; the id must stay ${id} on the block you send`) };
  }
  const project = await openProject(root);
  if ('line' in project) {
    const { warnings, error } = noProject(project.line, id);
    return { lines: warnings, error };
  }
  const replaced = await withLock(root, async (warning) => {
    const result = await replace(root, id, lines, project);
    return warning === undefined ? result : { ...result, lines: [warning, ...result.lines] };
  });
  if (replaced.file === undefined) return replaced;
  // The build takes the lock itself, and reads the source as it is by then.
  const built = await build({ root, files: [replaced.file] });
  return { lines: [...replaced.lines, ...built.report.filter((line) => !replaced.lines.includes(line))] };
}
