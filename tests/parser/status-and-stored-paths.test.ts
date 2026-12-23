import fs, { mkdtempSync, rmSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { main } from '../../src/cli.js';
import { build, status } from '../../src/index.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, Project, seedDefaultTheme, SHARED_CONFIG } from '../support/project.js';

const MANUAL = { ...SHARED_CONFIG, mode: 'manual' as const };
const LOGIN_PAGE = pagePathFor('docs/login.md');

const PLAN_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

/** A manual-mode project at `<parent>/root`, inside a fresh parent folder. Both are removed when the test ends. */
function makeNestedProject(files: Record<string, string>, outside: Record<string, string>): { parent: Project; project: Project } {
  const folder = mkdtempSync(join(tmpdir(), 'bf-parent-'));
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  const parent = new Project(folder, MANUAL);
  for (const [path, content] of Object.entries(outside)) parent.write(path, content);
  const project = new Project(join(folder, 'root'), MANUAL);
  project.writeConfig(MANUAL);
  seedDefaultTheme(project);
  for (const [path, content] of Object.entries(files)) project.write(path, content);
  return { parent, project };
}

/** The `<meta …>` tag of the login page whose content is the stored source path `docs/login.md`. Asserts it exists. */
function sourceMetaTag(project: Project): string {
  const html = project.text(LOGIN_PAGE) ?? '';
  const tag = /<meta\b[^>]*\bcontent="docs\/login\.md"[^>]*>/.exec(html)?.[0];
  expect(tag, `source-path meta tag in ${LOGIN_PAGE}`).toBeTypeOf('string');
  return tag ?? '';
}

/** Rewrites the login page with its source-path meta tag replaced by `replacement`. */
function replaceSourceMeta(project: Project, replacement: (tag: string) => string): void {
  const tag = sourceMetaTag(project);
  project.write(LOGIN_PAGE, (project.text(LOGIN_PAGE) ?? '').replace(tag, replacement(tag)));
}

/** Records the path of every file read or open through `node:fs` and `node:fs/promises`. */
function traceReads(): string[] {
  const paths: string[] = [];
  const entryPoints: [object, string][] = [
    [fs, 'readFileSync'],
    [fs, 'readFile'],
    [fs, 'openSync'],
    [fs, 'open'],
    [fs, 'createReadStream'],
    [fs.promises, 'readFile'],
    [fs.promises, 'open'],
  ];
  for (const [target, name] of entryPoints) {
    const owner = target as Record<string, (...args: unknown[]) => unknown>;
    const original = owner[name] as (...args: unknown[]) => unknown;
    vi.spyOn(owner, name).mockImplementation((...args: unknown[]) => {
      const [path] = args;
      paths.push(path instanceof URL ? path.pathname : String(path));
      return original.apply(target, args);
    });
  }
  syncBuiltinESMExports();
  return paths;
}

afterEach(() => {
  vi.restoreAllMocks();
  syncBuiltinESMExports();
});

interface CliRun {
  code: number;
  lines: string[];
}

/** Runs `bf <argv…>` from the project root and collects every printed line. */
async function runCli(project: Project, argv: string[]): Promise<CliRun> {
  const lines: string[] = [];
  const collect = (line: string): void => {
    lines.push(line);
  };
  const code = await main(argv, { cwd: project.root, out: collect, err: collect });
  return { code, lines };
}

describe('Status and stored paths', () => {
  it('T20.1 status skips a page whose stored source path is outside the root, without reading it', async () => {
    // Test T20.1 «Page with an outside source path is skipped»: no read of `outside.md` is attempted; the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`; the command exits with code 0
    for (const stored of ['relative', 'absolute'] as const) {
      const { parent, project } = makeNestedProject(
        { 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': PLAN_SOURCE },
        { 'outside.md': LOGIN_SOURCE },
      );
      await build({ root: project.root, files: ['docs/login.md', 'docs/plan.md'] });
      project.write('docs/plan.md', `${PLAN_SOURCE}\nA note added by hand.\n`);
      const outsidePath = stored === 'relative' ? '../outside.md' : parent.path('outside.md');
      replaceSourceMeta(project, (tag) => tag.replace('content="docs/login.md"', `content="${outsidePath}"`));
      const reads = traceReads();

      const run = await runCli(project, ['status']);

      vi.restoreAllMocks();
      syncBuiltinESMExports();
      expect(reads.filter((path) => basename(path) === 'outside.md'), `reads of outside.md (${stored} stored path)`).toEqual([]);
      expect(run.lines, `printed lines (${stored} stored path)`).toHaveLength(2);
      const stale = run.lines.filter((line) => line.includes('docs/plan.md'));
      expect(stale, `line listing docs/plan.md as stale (${stored} stored path)`).toHaveLength(1);
      const others = run.lines.filter((line) => !stale.includes(line));
      expect(others, `the other line (${stored} stored path)`).toHaveLength(1);
      expect(others[0]).toContain(LOGIN_PAGE);
      expect((await status({ root: project.root })).stale, `stale pages (${stored} stored path)`).toEqual([
        { source: 'docs/plan.md', page: pagePathFor('docs/plan.md') },
      ]);
      expect(run.code).toBe(0);
    }
  });

  it('T20.2 status skips a page that has no stored source path with one line', async () => {
    // Test T20.2 «Page with an outside source path is skipped»: the output is exactly one line, and it names `beautifact/docs/docs/login.html`; it does not list the `docs/login.md` page as stale, and the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, MANUAL);
    await build({ root: project.root, files: ['docs/login.md'] });
    replaceSourceMeta(project, () => '');

    const run = await runCli(project, ['status']);

    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain(LOGIN_PAGE);
    expect(run.code).toBe(0);
    expect((await status({ root: project.root })).stale, 'stale pages').toEqual([]);
  });
});
