// The commands that read pages, ids, and history: identify, index, status, diff, and the feature export.
import { lstat, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readCheckedConfig } from './config.js';
import { gherkinSteps, ownText, parseDocument, type Doc } from './document.js';
import { openTheme, type ActiveTheme } from './theme.js';
import { insideRoot, LINK_WORDS, linkedPart, MAX_BYTES, outsideLine, pushOnce, readSource, symlinkLine, writeGuarded } from './files.js';
import { listVersions, readVersion, versionPath } from './history.js';
import { freshId } from './ids.js';
import { withLock } from './lock.js';
import { loadRegistry, randomId, saveRegistry } from './registry.js';
import { scanWatched } from './scan.js';
import type { Block, Node } from './model.js';
import { cleanLine, errorMessage, plainText, sha256 } from './text.js';
import type {
  CommandOutput,
  Config,
  DiffKind,
  DiffOptions,
  DiffResult,
  FileOptions,
  IdentifyOptions,
  RootOptions,
  StatusResult,
} from './types.js';

const historyLine = (file: string, version: string): string => symlinkLine(versionPath(file, version), 'is not a readable regular file, or sits under a symlink, so it is not read');

/** A usable id: letters, digits, `_` and `-`, starting with a letter or digit, so it can never read as a citation or an event. */
const ID_TOKEN = /^[A-Za-z0-9][\w-]{0,63}$/;

/** `bf identify <file…>`: writes a free id into each typed hint that has none. Prints `wrote: <file> <id>` per change. */
export async function identify(options: IdentifyOptions): Promise<CommandOutput> {
  const files = options.files.map((file) => insideRoot(options.root, file));
  const refused = files.findIndex((file) => file === undefined);
  if (refused >= 0) return { ok: false, lines: [outsideLine(options.files[refused] as string)] };
  const loaded = await readCheckedConfig(options.root);
  if ('line' in loaded) return { lines: [loaded.line] };
  const theme = await openTheme(options.root, loaded.themeName, loaded.themeExplicit);
  // Ids are read, written into the sources, and registered by one command at a time.
  return withLock(options.root, (warning) => identifyLocked(options, files as string[], loaded.config, theme, warning));
}

async function identifyLocked(
  options: IdentifyOptions,
  files: string[],
  config: Config,
  theme: ActiveTheme | undefined,
  lockWarning?: string,
): Promise<CommandOutput> {
  const registry = await loadRegistry(options.root);
  const newId = options.newId ?? randomId;
  const lines: string[] = [];
  const seen = new Set<string>();
  pushOnce(lines, lockWarning, seen);
  pushOnce(lines, registry.warning, seen);
  let changed = false;
  try {
    for (const file of files) {
      try {
        const source = await readSource(options.root, file);
        if ('line' in source) {
          lines.push(source.line);
          continue;
        }
        const text = source.bytes.toString('utf8');
        const doc = parseDocument(text, config, theme);
        const scan = await scanWatched(options.root, config, file, theme);
        const inFile = new Set(doc.blocks.flatMap((block) => (block.id === undefined ? [] : [block.id])));
        // Edits go into the raw bytes (read as latin1, one char per byte), so bytes that are not valid UTF-8 survive.
        const original = source.bytes.toString('latin1');
        const rows = original.split('\n');
        const textRows = text.split('\n');
        const wrote: string[] = [];
        const pending: [string, { title: string; file: string; status: 'active' }][] = [];
        for (const block of doc.blocks) {
          let id = block.id;
          if (id === undefined) {
            id = freshId(newId, (candidate) => !ID_TOKEN.test(candidate) || registry.ids.has(candidate) || scan.owners.has(candidate) || inFile.has(candidate));
            inFile.add(id);
            const row = rows[block.hint.line] as string;
            const at = Buffer.byteLength((textRows[block.hint.line] as string).slice(0, block.hint.idAt));
            rows[block.hint.line] = `${row.slice(0, at)} ${id}${row.slice(at)}`;
            wrote.push(`wrote: ${file} ${id}`);
          }
          if (!registry.ids.has(id)) pending.push([id, { title: block.title, file, status: 'active' }]);
        }
        // The source passed the real-path check, so it is written where it really is. Ids count only once it is written.
        if (rows.join('\n') !== original) await writeFile(join(options.root, file), Buffer.from(rows.join('\n'), 'latin1'));
        for (const [id, entry] of pending) registry.ids.set(id, entry);
        changed = changed || pending.length > 0;
        for (const line of wrote) lines.push(line);
      } catch (error) {
        lines.push(`E-identify ${JSON.stringify(file)} ${errorMessage(error)}`);
      }
    }
  } finally {
    try {
      const skipped = changed ? await saveRegistry(options.root, registry) : undefined;
      pushOnce(lines, skipped, seen);
    } catch (error) {
      lines.push(`E-identify "beautifact/ids.json" cannot be written (${errorMessage(error)})`);
    }
  }
  return { lines };
}

/** `bf index`: one `<id> <title>` line per block. */
export async function index(options: RootOptions): Promise<CommandOutput> {
  const registry = await loadRegistry(options.root);
  const lines = [...registry.ids].filter(([, entry]) => entry.status === 'active').map(([id, entry]) => `${id} ${entry.title}`);
  return { lines: registry.warning === undefined ? lines : [registry.warning, ...lines] };
}

// The `.html` pages under `beautifact/docs`, sorted. A symlinked page or page folder is not entered: it adds a warning instead.
async function pageFiles(root: string, warnings: string[]): Promise<string[]> {
  const pages: string[] = [];
  const linked = await linkedPart(root, 'beautifact/docs');
  if (linked !== undefined) {
    warnings.push(symlinkLine(linked, 'is a symlink, so it is not read'));
    return pages;
  }
  const walk = async (folder: string): Promise<void> => {
    const entries = await readdir(join(root, folder), { withFileTypes: true }).catch(() => []);
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const path = `${folder}/${entry.name}`;
      if (entry.isSymbolicLink()) {
        const target = await stat(join(root, path)).catch(() => undefined);
        if (target?.isDirectory() === true || entry.name.endsWith('.html')) warnings.push(symlinkLine(path, 'is a symlink, so it is not read'));
      } else if (entry.isDirectory()) await walk(path);
      else if (entry.isFile() && entry.name.endsWith('.html')) pages.push(path);
    }
  };
  await walk('beautifact/docs');
  return pages.sort();
}

async function pageStatus(root: string, page: string, { stale, warnings, orphans }: Required<StatusResult>): Promise<void> {
  const info = await stat(join(root, page));
  if (info.size > MAX_BYTES) {
    warnings.push(symlinkLine(page, 'is larger than 5 MB, so it is skipped'));
    return;
  }
  const html = await readFile(join(root, page), 'utf8');
  const stored = /<meta name="bf-source" content="([^"]*)">/.exec(html)?.[1];
  const source = stored === undefined ? undefined : insideRoot(root, stored);
  if (source === undefined) {
    warnings.push(symlinkLine(page, stored === undefined ? 'has no stored source path, so it is skipped' : 'stores a source path outside the project root, so it is skipped'));
    return;
  }
  const hash = /<meta name="bf-source-hash" content="([^"]*)">/.exec(html)?.[1];
  if (hash === undefined) {
    warnings.push(symlinkLine(page, 'has no source hash, so it is skipped'));
    return;
  }
  if ((await lstat(join(root, source)).catch(() => undefined)) === undefined) {
    orphans.push(page);
    return;
  }
  const current = await readSource(root, source);
  if ('line' in current) warnings.push(current.line);
  else if (sha256(current.bytes) !== hash) stale.push({ source, page });
}

/** `bf status`: the pages older than their source. */
export async function status(options: RootOptions): Promise<StatusResult> {
  const result: Required<StatusResult> = { stale: [], warnings: [], orphans: [] };
  for (const page of await pageFiles(options.root, result.warnings)) {
    try {
      await pageStatus(options.root, page, result);
    } catch (error) {
      result.warnings.push(symlinkLine(page, `cannot be read (${errorMessage(error)}), so it is skipped`));
    }
  }
  return result;
}

interface Snapshot {
  text: string;
  style: string;
}

function snapshotOf(doc: Doc): Map<string, Snapshot> {
  const snapshots = new Map<string, Snapshot>();
  for (const block of doc.blocks) {
    const { hint } = block;
    const style = JSON.stringify([block.type, hint.variant, hint.mods, hint.events, hint.cites]);
    if (block.id !== undefined) snapshots.set(block.id, { text: ownText(block.children), style });
  }
  return snapshots;
}

/** `bf diff <file>`: classifies each block id between two versions. */
export async function diff(options: DiffOptions): Promise<DiffResult> {
  const file = insideRoot(options.root, options.file);
  if (file === undefined) return { ok: false, error: outsideLine(options.file), blocks: {} };
  if (options.from !== undefined && !/^v\d{4}$/.test(options.from)) {
    return { ok: false, error: `E-bad-version ${JSON.stringify(options.from)} is not a version such as v0001`, blocks: {} };
  }
  const source = await readSource(options.root, file);
  if ('line' in source) return { skipped: source.line, blocks: {} };
  const loaded = await readCheckedConfig(options.root);
  if ('line' in loaded) return { skipped: loaded.line, blocks: {} };
  const theme = await openTheme(options.root, loaded.themeName, loaded.themeExplicit);
  const { config } = loaded;
  const current = source.bytes;
  const linked = await linkedPart(options.root, `beautifact/history/${file}`);
  if (linked !== undefined) return { skipped: symlinkLine(linked, 'is a symlink, so it is not read'), blocks: {} };
  const versions = await listVersions(options.root, file);
  if (options.from !== undefined && !versions.includes(options.from)) {
    return { ok: false, error: `E-bad-version ${JSON.stringify(options.from)} is not a saved version of ${file}`, blocks: {} };
  }
  const latest = versions.at(-1);
  const latestBytes = latest === undefined ? undefined : await readVersion(options.root, file, latest);
  if (latest !== undefined && latestBytes === undefined) return { skipped: historyLine(file, latest), blocks: {} };
  const latestIsCurrent = latestBytes?.equals(current) ?? false;
  const base = options.from ?? (latestIsCurrent && versions.length > 1 ? versions.at(-2) : latest);
  const baseBytes = base === undefined ? Buffer.alloc(0) : await readVersion(options.root, file, base);
  if (base !== undefined && baseBytes === undefined) return { skipped: historyLine(file, base), blocks: {} };
  const before = snapshotOf(parseDocument((baseBytes as Buffer).toString('utf8'), config, theme));
  const after = snapshotOf(parseDocument(current.toString('utf8'), config, theme));
  const blocks = Object.create(null) as Record<string, DiffKind>;
  for (const [id, now] of after) {
    const old = before.get(id);
    if (old === undefined) blocks[id] = 'added';
    else if (old.text !== now.text) blocks[id] = 'changed';
    else if (old.style !== now.style) blocks[id] = 'style-only';
  }
  for (const id of before.keys()) {
    if (!after.has(id)) blocks[id] = 'removed';
  }
  return { blocks };
}

/** The acceptance blocks of a document, each with the heading that names its scenario. Nested blocks stay on an explicit stack. */
function acceptanceBlocks(doc: Doc): { name: string; block: Block }[] {
  const found: { name: string; block: Block }[] = [];
  let heading = '';
  type Job =
    | { kind: 'nodes'; nodes: Node[]; i: number }
    | { kind: 'record'; block: Block }
    | { kind: 'rest'; block: Block };
  const jobs: Job[] = [{ kind: 'nodes', nodes: doc.nodes, i: 0 }];
  while (jobs.length > 0) {
    const job = jobs.pop() as Job;
    if (job.kind === 'record') {
      if (job.block.themeView !== undefined ? job.block.type === 'ac' : job.block.config.fields !== undefined) found.push({ name: heading, block: job.block });
      continue;
    }
    if (job.kind === 'rest') {
      jobs.push({ kind: 'nodes', nodes: job.block.children.slice(1), i: 0 });
      continue;
    }
    if (job.i >= job.nodes.length) continue;
    const node = job.nodes[job.i] as Node;
    jobs.push({ kind: 'nodes', nodes: job.nodes, i: job.i + 1 });
    if (node.kind === 'heading') heading = plainText(node.text);
    else if (node.kind === 'list') {
      for (let item = node.items.length - 1; item >= 0; item -= 1) jobs.push({ kind: 'nodes', nodes: node.items[item] as Node[], i: 0 });
    } else if (node.kind === 'slot') jobs.push({ kind: 'nodes', nodes: node.children, i: 0 });
    else if (node.kind === 'block') {
      jobs.push({ kind: 'rest', block: node.block });
      jobs.push({ kind: 'record', block: node.block });
      jobs.push({ kind: 'nodes', nodes: node.block.children.slice(0, 1), i: 0 });
    }
  }
  return found;
}

const FEATURE_OWNERS = 'beautifact/feature-sources.json';

/** Which source wrote each feature name, so two sources that flatten to the same name do not overwrite each other. A record that is linked, over 5 MB, or not an object of strings counts as empty, with one warning. */
async function readFeatureOwners(root: string): Promise<{ owners: Record<string, string>; warning?: string; linked?: boolean }> {
  const empty = (why: string, linked = false): { owners: Record<string, string>; warning: string; linked: boolean } => ({
    owners: {},
    warning: symlinkLine(FEATURE_OWNERS, why),
    linked,
  });
  if ((await linkedPart(root, FEATURE_OWNERS)) !== undefined) return empty(LINK_WORDS, true);
  const info = await stat(join(root, FEATURE_OWNERS)).catch(() => undefined);
  if (info === undefined) return { owners: {} };
  if (!info.isFile() || info.size > MAX_BYTES) return empty('is not a regular file of at most 5 MB, so it is not read');
  try {
    const parsed = JSON.parse(await readFile(join(root, FEATURE_OWNERS), 'utf8')) as unknown;
    const valid = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && Object.values(parsed).every((value) => typeof value === 'string');
    return valid ? { owners: parsed as Record<string, string> } : empty('is not an object of strings, so it is not read');
  } catch {
    return empty('is not valid JSON, so it is not read');
  }
}

/** `bf export --feature <file>`: writes `beautifact/features/<name>.feature`. */
export async function exportFeature(options: FileOptions): Promise<CommandOutput> {
  const file = insideRoot(options.root, options.file);
  if (file === undefined) return { ok: false, lines: [outsideLine(options.file)] };
  const source = await readSource(options.root, file);
  if ('line' in source) return { lines: [source.line] };
  const loaded = await readCheckedConfig(options.root);
  if ('line' in loaded) return { lines: [loaded.line] };
  const theme = await openTheme(options.root, loaded.themeName, loaded.themeExplicit);
  const text = source.bytes.toString('utf8');
  const doc = theme === undefined ? parseDocument(text, loaded.config) : parseDocument(text, loaded.config, theme);
  const name = file.replace(/\.md$/, '').split('/').join('-');
  const out = [`Feature: ${name}`];
  for (const { name: heading, block } of acceptanceBlocks(doc)) {
    out.push('', `  Scenario: ${heading.replace(/^Scenario:\s*/i, '')}`);
    for (const step of gherkinSteps(block)) out.push(`    ${step.label} ${step.text}`);
  }
  const path = `beautifact/features/${name}.feature`;
  const { owners, warning, linked } = await readFeatureOwners(options.root);
  const notes = warning === undefined ? [] : [warning];
  const owner = Object.hasOwn(owners, name) ? owners[name] : undefined;
  if (owner !== undefined && owner !== file) {
    return { lines: [...notes, cleanLine(`W-feature-name ${JSON.stringify(path)} was written for ${owner}, so ${file} does not overwrite it`)] };
  }
  const skipped = await writeGuarded(options.root, path, `${out.map(cleanLine).join('\n')}\n`);
  if (owner === undefined && linked !== true) {
    // A skipped feature write records no owner, so the record is still written without this source.
    const record = Object.assign(Object.create(null) as Record<string, string>, owners, skipped === undefined ? { [name]: file } : {});
    await writeGuarded(options.root, FEATURE_OWNERS, `${JSON.stringify(record, null, 2)}\n`);
  }
  return { lines: [skipped ?? `wrote: ${path}`, ...notes] };
}
