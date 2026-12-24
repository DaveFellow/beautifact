// `bf build`: parse a source, fix what is unambiguous in the page, and write the page, the ids, and the history.
import type { AssetPlan } from './assets.js';
import { fixLine, issueLine, parseDocument, type Issue } from './document.js';
import { insideRoot, outsideLine, pagePathFor, pushOnce, readSource, writeGuarded } from './files.js';
import { saveVersion } from './history.js';
import { assignIds } from './ids.js';
import { withLock } from './lock.js';
import { MAX_PAGE_BYTES, PageTooLarge } from './page-parts.js';
import { readCheckedConfig } from './config.js';
import { renderPage, type PageInput } from './render.js';
import { openTheme, themeEvents, type ActiveTheme } from './theme.js';
import { cloneRegistry, loadRegistry, randomId, saveRegistry, type Registry } from './registry.js';
import { scanWatched } from './scan.js';
import { cleanLine, errorMessage, sha256 } from './text.js';
import type { BuildOptions, BuildResult, Config } from './types.js';

function tooLargeLine(file: string): string {
  const message = `its page would be larger than ${MAX_PAGE_BYTES.toLocaleString('en-US')} bytes, so it is not written`;
  return issueLine({ code: 'page-size', label: JSON.stringify(file), message, warning: false });
}

async function buildFile(
  root: string,
  file: string,
  config: Config,
  registry: Registry,
  configIssues: Issue[],
  assets: AssetPlan,
  newId: () => string,
  theme: ActiveTheme,
  historyLimit: number | undefined,
): Promise<BuildResult> {
  const source = await readSource(root, file);
  if ('line' in source) return { ok: true, report: [source.line] };
  const { bytes } = source;
  const text = bytes.toString('utf8');
  const doc = parseDocument(text, theme);
  const draft = cloneRegistry(registry);
  const scan = await scanWatched(root, config, file, theme);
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
  const report = [...issues.map(issueLine), ...[...doc.fixes, ...replaced].map(fixLine)];

  const events = themeEvents(theme);
  // The docs page and the history page find the same lines, so each is kept once.
  const warnings = new Map<string, string>();
  const pageFor = (pagePath: string): string => {
    const input: PageInput = {
      source: file,
      hash: sha256(bytes),
      index: Object.fromEntries(draft.ids),
      pagePath,
      assets,
      events,
      warnings,
    };
    if (theme.shell !== undefined && theme.name !== undefined) {
      input.shell = theme.shell;
      input.themeName = theme.name;
    }
    return renderPage(doc, input);
  };
  let page: string;
  let historyPage: string;
  try {
    page = pageFor(pagePathFor(file));
    // Rendered before any write. It differs from the docs page only in relative paths, which every version shares.
    historyPage = pageFor(`beautifact/history/${file}/v0001.html`);
  } catch (error) {
    if (!(error instanceof PageTooLarge)) throw error;
    return { ok: true, report: [...issues.map(issueLine), ...warnings.values(), tooLargeLine(file)] };
  }
  const skipped = [await writeGuarded(root, pagePathFor(file), page), ...(await saveVersion(root, file, bytes, () => historyPage, historyLimit))];
  registry.ids = draft.ids;
  registry.replacements = draft.replacements;
  skipped.push(await saveRegistry(root, registry));
  return { ok: true, report: [...report, ...warnings.values(), ...skipped.filter((line) => line !== undefined)] };
}

/** `bf build <file…>`: writes `beautifact/docs/<source folders>/<name>.html` for each file. */
export async function build(options: BuildOptions): Promise<BuildResult> {
  const files = options.files.map((file) => insideRoot(options.root, file));
  const refused = files.findIndex((file) => file === undefined);
  if (refused >= 0) return { ok: false, report: [outsideLine(options.files[refused] as string)] };
  const checked = await readCheckedConfig(options.root);
  if ('line' in checked) return { ok: true, report: [cleanLine(checked.line)] };
  const theme = await openTheme(options.root, checked.themeName);
  // The registry, the history, and the log are read and written by one command at a time.
  const locked = (warning?: string): Promise<BuildResult> =>
    buildLocked(options, files as string[], checked.config, checked.issues, checked.assets, checked.historyLimit, warning, theme);
  return withLock(options.root, locked, options);
}

async function buildLocked(
  options: BuildOptions,
  files: string[],
  config: Config,
  issues: Issue[],
  assets: AssetPlan,
  historyLimit: number | undefined,
  lockWarning: string | undefined,
  theme: ActiveTheme,
): Promise<BuildResult> {
  const registry = await loadRegistry(options.root);
  const report: string[] = [];
  const seen = new Set<string>();
  pushOnce(report, lockWarning, seen);
  pushOnce(report, registry.warning, seen);
  for (const themeIssue of theme.issues) report.push(issueLine(themeIssue));
  let ok = true;
  for (const file of files) {
    try {
      const result = await buildFile(options.root, file, config, registry, issues, assets, options.newId ?? randomId, theme, historyLimit);
      for (const line of result.report) {
        if (line.startsWith('W-symlink ')) pushOnce(report, line, seen);
        else report.push(line);
      }
      ok = ok && result.ok;
    } catch (error) {
      report.push(`E-build ${JSON.stringify(file)} ${errorMessage(error)}`);
    }
  }
  if (report.length > 0) {
    const clean = report.map(cleanLine);
    try {
      const skipped = await writeGuarded(options.root, 'beautifact/build.log', `${clean.join('\n')}\n`, 'a');
      if (skipped !== undefined) report.push(skipped);
    } catch (error) {
      report.push(`E-build ${JSON.stringify('beautifact/build.log')} cannot be written (${errorMessage(error)})`);
    }
  }
  return { ok, report: report.map(cleanLine) };
}
