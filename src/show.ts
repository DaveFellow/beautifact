// Finds the one block that owns an id, for `bf show` and `bf patch`. No file is written.
import { realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { readCheckedConfig } from './config.js';
import { parseDocument } from './document.js';
import { insideRoot, isWatched, readSource, watchedFiles } from './files.js';
import type { Block } from './model.js';
import { loadRegistry } from './registry.js';
import { openTheme, type ActiveTheme } from './theme.js';
import type { Config } from './types.js';

export interface Project {
  config: Config;
  theme: ActiveTheme;
}

export interface FoundBlock {
  /** The source that holds the block, relative to the root. */
  file: string;
  /** The bytes of that source. */
  source: Buffer;
  block: Block;
}

export type Lookup = { warnings: string[] } & (FoundBlock | { error: string });

/** The config and the theme the sources are read with, or the line that says why there is none. */
export async function openProject(root: string): Promise<Project | { line: string }> {
  const loaded = await readCheckedConfig(root);
  if ('line' in loaded) return loaded;
  return { config: loaded.config, theme: await openTheme(root, loaded.themeName) };
}

/** The refusal of a lookup when the project has no usable config. */
export function noProject(line: string, id: string): { warnings: string[]; error: string } {
  if (line.startsWith('E-')) return { warnings: [], error: line };
  return { warnings: [line], error: `E-unknown-id ${id} cannot be looked up without a usable config; restore the config file` };
}

/** The watched sources, with the registry's source first. Its name is checked, so a watched folder link is followed. */
async function candidates(root: string, patterns: string[], registered: string): Promise<string[]> {
  const inProject = (file: string): boolean => insideRoot(root, file) === file;
  const watched = (await watchedFiles(root, patterns)).filter(inProject);
  if (!inProject(registered) || !isWatched(registered, patterns)) return watched;
  return [registered, ...watched.filter((file) => file !== registered)];
}

/**
 * The one block of the watched sources that owns `id`. The id registry names its source, and that source confirms it.
 * A path from the registry is opened only when it is a watched path inside the project.
 */
export async function findBlock(root: string, id: string, { config, theme }: Project): Promise<Lookup> {
  const registry = await loadRegistry(root);
  const warnings = registry.warning === undefined ? [] : [registry.warning];
  const refuse = (error: string): Lookup => ({ warnings, error });
  const entry = registry.ids.get(id);
  if (entry?.status !== 'active') return refuse(`E-unknown-id ${id} is not in the id registry; run bf build, then use an id that bf index lists`);
  const found: FoundBlock[] = [];
  const read = new Set<string>();
  let skipped = '';
  for (const file of await candidates(root, config.watch, entry.file)) {
    const source = await readSource(root, file);
    if ('line' in source) {
      if (file === entry.file) skipped = ` (${source.line.replace(/^\S+ /, '')})`;
      continue;
    }
    // A link and its target are one source.
    const real = await realpath(join(root, file));
    if (read.has(real)) continue;
    read.add(real);
    const text = source.bytes.toString('utf8');
    if (!text.includes(id)) continue;
    for (const block of parseDocument(text, theme).blocks) {
      if (block.id === id) found.push({ file, source: source.bytes, block });
    }
  }
  const [match] = found;
  if (found.length > 1) {
    const files = [...new Set(found.map((one) => one.file))].join(', ');
    return refuse(`E-duplicate-id ${id} is on ${found.length} blocks in ${files}; give each block its own id, then run bf build`);
  }
  if (match === undefined || match.file !== entry.file) {
    return refuse(`E-unknown-id ${id} has no block in its watched source${skipped}; run bf build after you fix or move it`);
  }
  return { warnings, ...match };
}

/** Where the block's lines sit in the source bytes, from its first line through the line ending of its last. */
export function blockRange(source: Buffer, { start, end }: Block): { from: number; to: number } {
  let from = 0;
  let to = source.length;
  let at = 0;
  for (let line = 0; line <= end; line += 1) {
    if (line === start) from = at;
    const feed = source.indexOf(0x0a, at);
    if (feed < 0) break;
    at = feed + 1;
    if (line === end) to = at;
  }
  // A byte order mark belongs to the file, not to its first block.
  if (start === 0 && source.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))) from = 3;
  return { from, to };
}

/** `bf show <id>`: the bytes of the block that owns the id. */
export async function showBlock(root: string, id: string): Promise<{ warnings: string[] } & ({ bytes: Buffer } | { error: string })> {
  const project = await openProject(root);
  if ('line' in project) return noProject(project.line, id);
  const found = await findBlock(root, id, project);
  if ('error' in found) return found;
  const { from, to } = blockRange(found.source, found.block);
  return { warnings: found.warnings, bytes: found.source.subarray(from, to) };
}
