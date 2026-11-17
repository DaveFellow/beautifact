// `bf build`: parse a source, fix what is unambiguous in the page, and write the page, the ids, and the history.
import { fixLine, issueLine, parseDocument, type Issue } from './document.js';
import { insideRoot, outsideLine, pagePathFor, pushOnce, readSource, writeGuarded } from './files.js';
import { saveVersion } from './history.js';
import { assignIds } from './ids.js';
import { citedByTasks, practiceLines } from './practice.js';
import { readCheckedConfig } from './config.js';
import { renderPage } from './render.js';
import { cloneRegistry, loadRegistry, randomId, saveRegistry, type Registry } from './registry.js';
import { scanWatched } from './scan.js';
import { cleanLine, sha256 } from './text.js';
import type { BuildOptions, BuildResult, Config } from './types.js';

async function buildFile(
  root: string,
  file: string,
  config: Config,
  registry: Registry,
  configIssues: Issue[],
  newId: () => string,
): Promise<BuildResult> {
  const source = await readSource(root, file);
  if ('line' in source) return { ok: true, report: [source.line] };
  const { bytes } = source;
  const doc = parseDocument(bytes.toString('utf8'), config);
  const draft = cloneRegistry(registry);
  const scan = await scanWatched(root, config, file);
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
  const report = [
    ...issues.map(issueLine),
    ...[...doc.fixes, ...replaced].map(fixLine),
    ...practiceLines(doc, config, cited),
  ];

  const page = renderPage(doc, { source: file, hash: sha256(bytes), index: Object.fromEntries(draft.ids) });
  const skipped = [await writeGuarded(root, pagePathFor(file), page), ...(await saveVersion(root, file, bytes, page))];
  registry.ids = draft.ids;
  registry.replacements = draft.replacements;
  skipped.push(await saveRegistry(root, registry));
  return { ok: true, report: [...report, ...skipped.filter((line) => line !== undefined)] };
}

/** `bf build <file…>`: writes `beautyfact/docs/<source folders>/<name>.html` for each file. */
export async function build(options: BuildOptions): Promise<BuildResult> {
  const files = options.files.map((file) => insideRoot(options.root, file));
  const refused = files.findIndex((file) => file === undefined);
  if (refused >= 0) return { ok: false, report: [outsideLine(options.files[refused] as string)] };
  const checked = await readCheckedConfig(options.root);
  if ('line' in checked) return { ok: true, report: [cleanLine(checked.line)] };
  const { config, issues } = checked;
  const registry = await loadRegistry(options.root);
  const report: string[] = [];
  const seen = new Set<string>();
  pushOnce(report, registry.warning, seen);
  let ok = true;
  for (const file of files as string[]) {
    try {
      const result = await buildFile(options.root, file, config, registry, issues, options.newId ?? randomId);
      for (const line of result.report) {
        if (line.startsWith('W-symlink ')) pushOnce(report, line, seen);
        else report.push(line);
      }
      ok = ok && result.ok;
    } catch (error) {
      report.push(`E-build ${JSON.stringify(file)} ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (report.length > 0) {
    const clean = report.map(cleanLine);
    try {
      const skipped = await writeGuarded(options.root, 'beautyfact/build.log', `${clean.join('\n')}\n`, true);
      if (skipped !== undefined) report.push(skipped);
    } catch (error) {
      report.push(`E-build ${JSON.stringify('beautyfact/build.log')} cannot be written (${error instanceof Error ? error.message : String(error)})`);
    }
  }
  return { ok, report: report.map(cleanLine) };
}
