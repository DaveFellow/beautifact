// `bf build`: parse a source, fix what is unambiguous in the page, and write the page, the ids, and the history.
import type { AssetPlan } from './assets.js';
import { fixLine, issueLine, parseDocument, type Issue } from './document.js';
import { insideRoot, outsideLine, pagePathFor, pushOnce, readSource, writeGuarded } from './files.js';
import { saveVersion } from './history.js';
import { assignIds } from './ids.js';
import { withLock } from './lock.js';
import { citedByTasks, practiceLine, practiceMisses } from './practice.js';
import { failingBlocks, type FailingBlock } from './prompt.js';
import { readCheckedConfig } from './config.js';
import { renderPage, type PageInput } from './render.js';
import { openTheme, themeEvents, type ActiveTheme } from './theme.js';
import { cloneRegistry, loadRegistry, randomId, saveRegistry, type Registry } from './registry.js';
import { scanWatched } from './scan.js';
import { cleanLine, errorMessage, sha256 } from './text.js';
import type { BuildOptions, BuildResult, Config } from './types.js';

/** A build result, plus the blocks that miss a practice check, for the hook's prompt. */
export interface DetailedBuild extends BuildResult {
  failing: FailingBlock[];
}

async function buildFile(
  root: string,
  file: string,
  config: Config,
  registry: Registry,
  configIssues: Issue[],
  assets: AssetPlan,
  newId: () => string,
  theme: ActiveTheme | undefined,
): Promise<DetailedBuild> {
  const source = await readSource(root, file);
  if ('line' in source) return { ok: true, report: [source.line], failing: [] };
  const { bytes } = source;
  const text = bytes.toString('utf8');
  const doc = theme === undefined ? parseDocument(text, config) : parseDocument(text, config, theme);
  const draft = cloneRegistry(registry);
  const scan = theme === undefined ? await scanWatched(root, config, file) : await scanWatched(root, config, file, theme);
  const replaced = assignIds(doc, file, draft, scan.owners, newId);

  const unknown: Issue[] = [];
  for (const block of doc.blocks) {
    for (const cite of block.cites) {
      const known = draft.ids.get(cite.id)?.status === 'active' || scan.owners.has(cite.id);
      if (!known) {
        unknown.push({ code: 'unknown-id', label: block.id ?? `"${block.title}"`, message: `${cite.mark}${cite.id} matches no block`, warning: false });
      }
    }
  }
  const issues = [...configIssues, ...doc.issues, ...unknown];
  const cited = new Set([...scan.cited, ...citedByTasks(doc)]);
  const misses = practiceMisses(doc, config, cited);
  const report = [
    ...issues.map(issueLine),
    ...[...doc.fixes, ...replaced].map(fixLine),
    ...misses.map(practiceLine),
  ];

  const events = theme === undefined ? undefined : themeEvents(theme);
  const pageFor = (pagePath: string): string => {
    const input: PageInput = {
      source: file,
      hash: sha256(bytes),
      index: Object.fromEntries(draft.ids),
      pagePath,
      assets,
    };
    if (events !== undefined) input.events = events;
    if (theme?.shell !== undefined && theme.name !== undefined) {
      input.shell = theme.shell;
      input.themeName = theme.name;
    }
    return renderPage(doc, input);
  };
  const skipped = [await writeGuarded(root, pagePathFor(file), pageFor(pagePathFor(file))), ...(await saveVersion(root, file, bytes, pageFor))];
  registry.ids = draft.ids;
  registry.replacements = draft.replacements;
  skipped.push(await saveRegistry(root, registry));
  return { ok: true, report: [...report, ...skipped.filter((line) => line !== undefined)], failing: failingBlocks(doc, text, misses) };
}

/** `bf build <file…>`, with the failing blocks of the files it built. */
export async function buildDetailed(options: BuildOptions): Promise<DetailedBuild> {
  const files = options.files.map((file) => insideRoot(options.root, file));
  const refused = files.findIndex((file) => file === undefined);
  if (refused >= 0) return { ok: false, report: [outsideLine(options.files[refused] as string)], failing: [] };
  const checked = await readCheckedConfig(options.root);
  if ('line' in checked) return { ok: true, report: [cleanLine(checked.line)], failing: [] };
  const theme = await openTheme(options.root, checked.themeName, checked.themeExplicit);
  // The registry, the history, and the log are read and written by one command at a time.
  const locked = (warning?: string): Promise<DetailedBuild> => buildLocked(options, files as string[], checked.config, checked.issues, checked.assets, warning, theme);
  return withLock(options.root, locked, options);
}

async function buildLocked(
  options: BuildOptions,
  files: string[],
  config: Config,
  issues: Issue[],
  assets: AssetPlan,
  lockWarning: string | undefined,
  theme: ActiveTheme | undefined,
): Promise<DetailedBuild> {
  const registry = await loadRegistry(options.root);
  const report: string[] = [];
  const failing: FailingBlock[] = [];
  const seen = new Set<string>();
  pushOnce(report, lockWarning, seen);
  pushOnce(report, registry.warning, seen);
  for (const themeIssue of theme?.issues ?? []) report.push(issueLine(themeIssue));
  let ok = true;
  for (const file of files) {
    try {
      const result = await buildFile(options.root, file, config, registry, issues, assets, options.newId ?? randomId, theme);
      for (const line of result.report) {
        if (line.startsWith('W-symlink ')) pushOnce(report, line, seen);
        else report.push(line);
      }
      ok = ok && result.ok;
      failing.push(...result.failing);
    } catch (error) {
      report.push(`E-build ${JSON.stringify(file)} ${errorMessage(error)}`);
    }
  }
  if (report.length > 0) {
    const clean = report.map(cleanLine);
    try {
      const skipped = await writeGuarded(options.root, 'beautifact/build.log', `${clean.join('\n')}\n`, true);
      if (skipped !== undefined) report.push(skipped);
    } catch (error) {
      report.push(`E-build ${JSON.stringify('beautifact/build.log')} cannot be written (${errorMessage(error)})`);
    }
  }
  return { ok, report: report.map(cleanLine), failing };
}

/** `bf build <file…>`: writes `beautifact/docs/<source folders>/<name>.html` for each file. */
export async function build(options: BuildOptions): Promise<BuildResult> {
  const { ok, report } = await buildDetailed(options);
  return { ok, report };
}
