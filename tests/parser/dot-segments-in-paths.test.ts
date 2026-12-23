import fc from 'fast-check';
import { mkdirSync, readdirSync, realpathSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build, status } from '../../src/index.js';
import { changedPaths, link, makeNestedProject, tree, type Layout } from '../support/outside-root.js';
import { traceFsCalls } from '../support/fs-call-trace.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, SHARED_CONFIG, type Project } from '../support/project.js';
import { traceReads } from '../support/read-trace.js';
import { isErrorLine, isWarningLine, runSplit, type SplitRun } from '../support/split-run.js';

const MANUAL = { ...SHARED_CONFIG, mode: 'manual' as const };
const LOGIN_PAGE = pagePathFor('docs/login.md');
const PLAN_PAGE = pagePathFor('docs/plan.md');
const BACKSLASH_FILE = 'n\\..\\L\\x.md';
const CLASSIFICATION = /\b(added|changed|removed|style-only)\b/;

/** The T14.1 source: two typed blocks with no id. */
const IDENTIFY_SOURCE = `### Requirement: Login lockout
<!-- bf:req -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`;

/** The T4.5 source: two acceptance blocks. */
const FEATURE_SOURCE = `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked

#### Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass
- **Then** login is allowed
`;

const PLAN_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

/** A project with `docs/login.md` set to `source` and the empty folder `<root>/a/`. */
function projectWithEmptyA(source: string, config = SHARED_CONFIG): Project {
  const project = makeProject({ 'docs/login.md': source }, config);
  mkdirSync(project.path('a'), { recursive: true });
  return project;
}

/** `<root>/a/../docs/login.md`, kept unnormalized. */
function dotPath(project: Project): string {
  return `${project.root}/a/../docs/login.md`;
}

/** Asserts the error stream is exactly one line, and that it reads as an error. */
function expectOneErrorLine(run: SplitRun, label: string): void {
  expect(run.err, `error stream (${label})`).toHaveLength(1);
  expect(isErrorLine(run.err[0] ?? ''), `«${run.err[0] ?? ''}» is an error line (${label})`).toBe(true);
}

/** The T38.4 layout, with or without the root file `n\..\L\x.md`. `beautifact/docs/L` links to the empty `<root>/../outside/`. */
function backslashLayout(withBackslashFile: boolean): Layout {
  const files: Record<string, string> = { 'docs/login.md': LOGIN_SOURCE };
  if (withBackslashFile) files[BACKSLASH_FILE] = '## Notes\n<!-- bf:sec x8r5 -->\n\nOpen items\n';
  const layout = makeNestedProject(files, {}, { ...SHARED_CONFIG, watch: ['docs/*.md', '*.md'] });
  mkdirSync(layout.parent.path('outside'), { recursive: true });
  link(layout.project, 'beautifact/docs/L', layout.parent.path('outside'));
  return layout;
}

/** The `<meta …>` tag of the login page whose content is the stored source path `docs/login.md`. Asserts it exists. */
function sourceMetaTag(project: Project): string {
  const html = project.text(LOGIN_PAGE) ?? '';
  const tag = /<meta\b[^>]*\bcontent="docs\/login\.md"[^>]*>/.exec(html)?.[0];
  expect(tag, `source-path meta tag in ${LOGIN_PAGE}`).toBeTypeOf('string');
  return tag ?? '';
}

/** Rewrites the login page so its source-path meta tag holds `stored`. */
function storeSourcePath(project: Project, stored: string): void {
  const tag = sourceMetaTag(project);
  const changed = tag.replace('content="docs/login.md"', `content="${stored}"`);
  project.write(LOGIN_PAGE, (project.text(LOGIN_PAGE) ?? '').replace(tag, changed));
  expect(project.text(LOGIN_PAGE), 'login page holds the new stored path').toContain(`content="${stored}"`);
}

/** Asserts `bf status` listed the `docs/plan.md` page as stale plus exactly one other line, which names the login page. */
async function expectPlanStaleAndOneLoginLine(project: Project, run: SplitRun, label: string): Promise<void> {
  expect(run.lines, `printed lines (${label})`).toHaveLength(2);
  const stale = run.lines.filter((line) => line.includes('docs/plan.md'));
  expect(stale, `line listing docs/plan.md as stale (${label})`).toHaveLength(1);
  const others = run.lines.filter((line) => !stale.includes(line));
  expect(others, `the other line (${label})`).toHaveLength(1);
  expect(others[0], `the other line (${label})`).toContain(LOGIN_PAGE);
  expect((await status({ root: project.root })).stale, `stale pages (${label})`).toEqual([
    { source: 'docs/plan.md', page: PLAN_PAGE },
  ]);
}

describe('Dot segments in paths', () => {
  it('T39.1 build refuses an absolute path with a dot segment and writes nothing', async () => {
    // Test T39.1 «Absolute path with a dot segment is refused»: the error stream is exactly one line, an error, and the standard output is empty; no file is created or changed, so `beautifact/` gets no page, no history version, no `build.log`, and no `ids.json`; the command exits with code 1
    const project = projectWithEmptyA(LOGIN_SOURCE);
    const before = tree(project);

    const run = await runSplit(project, ['build', dotPath(project)]);

    expectOneErrorLine(run, 'build');
    expect(run.out, 'standard output').toEqual([]);
    expect(changedPaths(before, tree(project)), 'files created or changed').toEqual([]);
    expect([...tree(project, 'beautifact/docs').keys()].filter((path) => path.endsWith('.html')), 'pages').toEqual([]);
    expect(tree(project, 'beautifact/history').size, 'history versions').toBe(0);
    expect(project.bytes('beautifact/build.log'), 'beautifact/build.log').toBeUndefined();
    expect(project.bytes('beautifact/ids.json'), 'beautifact/ids.json').toBeUndefined();
    expect(run.code).toBe(1);
  });

  it('T39.2 identify refuses an absolute path with a dot segment and adds no id', async () => {
    // Test T39.2 «Absolute path with a dot segment is refused»: the error stream is exactly one line, an error, and no `wrote:` line is printed; the bytes of `docs/login.md` are unchanged, and `beautifact/ids.json` is not created; the command exits with code 1
    const project = projectWithEmptyA(IDENTIFY_SOURCE);
    const source = project.bytes('docs/login.md');

    const run = await runSplit(project, ['identify', dotPath(project)]);

    expectOneErrorLine(run, 'identify');
    expect(run.lines.filter((line) => line.startsWith('wrote:')), 'wrote: lines').toEqual([]);
    expect(project.bytes('docs/login.md'), 'bytes of docs/login.md').toEqual(source);
    expect(project.bytes('beautifact/ids.json'), 'beautifact/ids.json').toBeUndefined();
    expect(run.code).toBe(1);
  });

  it('T39.3 diff refuses an absolute path with a dot segment and classifies nothing', async () => {
    // Test T39.3 «Absolute path with a dot segment is refused»: the error stream is exactly one line, an error; no output line holds `added`, `changed`, `removed`, or `style-only`; no file is created or changed, and the command exits with code 1
    const project = projectWithEmptyA(LOGIN_SOURCE);
    await runSplit(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));
    await runSplit(project, ['build', 'docs/login.md']);
    expect(project.bytes('beautifact/history/docs/login.md/v0002.md'), 'saved version v0002').toBeDefined();
    const before = tree(project);

    const run = await runSplit(project, ['diff', dotPath(project)]);

    expectOneErrorLine(run, 'diff');
    expect(run.lines.filter((line) => CLASSIFICATION.test(line)), 'classification lines').toEqual([]);
    expect(changedPaths(before, tree(project)), 'files created or changed').toEqual([]);
    expect(run.code).toBe(1);
  });

  it('T39.4 export refuses an absolute path with a dot segment and writes no feature file', async () => {
    // Test T39.4 «Absolute path with a dot segment is refused»: the error stream is exactly one line, an error; no `.feature` file exists under `beautifact/`, and `beautifact/feature-sources.json` is not created; no other file is created or changed, and the command exits with code 1
    const project = projectWithEmptyA(FEATURE_SOURCE);
    const before = tree(project);

    const run = await runSplit(project, ['export', '--feature', dotPath(project)]);

    expectOneErrorLine(run, 'export');
    expect([...tree(project, 'beautifact').keys()].filter((path) => path.endsWith('.feature')), 'feature files').toEqual([]);
    expect(project.bytes('beautifact/feature-sources.json'), 'beautifact/feature-sources.json').toBeUndefined();
    expect(changedPaths(before, tree(project)), 'files created or changed').toEqual([]);
    expect(run.code).toBe(1);
  });

  it('T39.5 every command refuses any absolute path that names the source through a dot segment', async () => {
    // Test T39.5 «Absolute path with a dot segment is refused»: for each run: the error stream is exactly one line, an error; no file is created or changed; the command exits with code 1
    const segment = fc.constantFrom(['.'], ['a', '..'], ['docs', '..']);
    const middle = fc.constantFrom(['.'], ['..', 'docs']);
    const separators = fc.array(fc.constantFrom('/', '\\'), { minLength: 16, maxLength: 16 });
    const shape = fc
      .record({
        before: fc.array(segment, { maxLength: 3 }),
        inside: fc.array(middle, { maxLength: 3 }),
        separators,
      })
      .filter(({ before, inside }) => before.length + inside.length > 0);
    const commands = (path: string): string[][] => [
      ['build', path],
      ['identify', path],
      ['diff', path],
      ['export', '--feature', path],
    ];

    await fc.assert(
      fc.asyncProperty(shape, async ({ before, inside, separators: joints }) => {
        const parts = [...before.flat(), 'docs', ...inside.flat(), 'login.md'];
        const tail = parts.map((part, at) => (at === 0 ? part : `${joints[at - 1] ?? '/'}${part}`)).join('');
        for (const argv of commands(tail)) {
          const project = projectWithEmptyA(LOGIN_SOURCE);
          const path = `${project.root}/${tail}`;
          const label = `bf ${[...argv.slice(0, -1), path].join(' ')}`;
          const snapshot = tree(project);

          const run = await runSplit(project, [...argv.slice(0, -1), path]);

          expectOneErrorLine(run, label);
          expect(changedPaths(snapshot, tree(project)), `files created or changed (${label})`).toEqual([]);
          expect(run.code, `exit code (${label})`).toBe(1);
        }
      }),
      { numRuns: 20 },
    );
  });

  it('T39.6 build refuses an absolute path whose backslashes hide a dot segment', async () => {
    // Test T39.6 «Absolute path with a dot segment is refused»: the error stream is exactly one line, an error, and the standard output is empty; `outside/` is still empty, and no page is written for that file; the command exits with code 1
    const { parent, project } = backslashLayout(true);
    const before = tree(parent);

    const run = await runSplit(project, ['build', `${project.root}/${BACKSLASH_FILE}`]);

    expectOneErrorLine(run, 'build');
    expect(run.out, 'standard output').toEqual([]);
    expect(readdirSync(parent.path('outside')), 'entries in outside/').toEqual([]);
    expect(changedPaths(before, tree(parent)).filter((path) => path.endsWith('.html')), 'pages written').toEqual([]);
    expect(run.code).toBe(1);
  });

  // Skipped on Windows: a backslash there is a folder separator, so it cannot create a file name that holds one.
  it.skipIf(process.platform === 'win32')('T39.7 a refused watched file in build --all is one extra standard output line and exits 0', async () => {
    // Test T39.7 «Backslash path cannot skip the symlink check»: the standard output has exactly one line more than the fresh copy's, and that line is a warning that names `n\..\L\x.md`; the error stream is empty; `beautifact/docs/docs/login.html` is written, and `outside/` is still empty; the command exits with code 0
    const fresh = await runSplit(backslashLayout(false).project, ['build', '--all']);
    const layout = backslashLayout(true);
    const { parent, project } = layout;

    const run = await runSplit(project, ['build', '--all']);

    expect(run.out, 'standard output lines').toHaveLength(fresh.out.length + 1);
    const named = run.out.filter((line) => line.includes(BACKSLASH_FILE));
    expect(named, `standard output lines naming ${BACKSLASH_FILE}`).toHaveLength(1);
    expect(isWarningLine(named[0] ?? ''), `the line naming ${BACKSLASH_FILE} is a warning`).toBe(true);
    expect(isErrorLine(named[0] ?? ''), `the line naming ${BACKSLASH_FILE} is not an error`).toBe(false);
    expect(fresh.out.filter((line) => line.includes(BACKSLASH_FILE)), `fresh copy lines naming ${BACKSLASH_FILE}`).toEqual([]);
    expect(run.err, 'error stream').toEqual([]);
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(readdirSync(parent.path('outside')), 'entries in outside/').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T39.8 status never touches an outside path stored with a backslash dot segment', async () => {
    // Test T39.8 «Stored page source with a backslash dot segment is not checked»: no traced call names a path that holds `outside.md`, in either form; the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`; the command exits with code 0
    const { parent, project } = makeNestedProject(
      { 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': PLAN_SOURCE },
      { 'outside.md': LOGIN_SOURCE },
      MANUAL,
    );
    expect(parent.bytes('outside.md'), '<root>/../outside.md exists').toBeDefined();
    await build({ root: project.root, files: ['docs/login.md', 'docs/plan.md'] });
    project.write('docs/plan.md', `${PLAN_SOURCE}\nA note added by hand.\n`);
    storeSourcePath(project, `${project.root}/a\\..\\..\\outside.md`);
    const trace = traceFsCalls();

    const run = await runSplit(project, ['status']);

    trace.stop();
    expect(trace.paths.filter((path) => path.includes('outside.md')), 'traced calls naming outside.md').toEqual([]);
    await expectPlanStaleAndOneLoginLine(project, run, 'backslash stored path');
    expect(run.code).toBe(0);
  });

  it('T39.9 status refuses a stored source path with a dot segment even when it resolves inside', async () => {
    // Test T39.9 «Stored page source with a backslash dot segment is not checked»: for each case: no read of `docs/login.md` is attempted; the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`; it does not list the `docs/login.md` page as stale; the command exits with code 0
    const cases: [string, (project: Project) => string][] = [
      ['relative with backslashes', () => 'a\\..\\docs\\login.md'],
      ['absolute with forward slashes', (project) => `${project.root}/a/../docs/login.md`],
    ];
    for (const [label, stored] of cases) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': PLAN_SOURCE }, MANUAL);
      mkdirSync(project.path('a'), { recursive: true });
      await build({ root: project.root, files: ['docs/login.md', 'docs/plan.md'] });
      project.write('docs/login.md', `${LOGIN_SOURCE}\nA note added by hand.\n`);
      project.write('docs/plan.md', `${PLAN_SOURCE}\nA note added by hand.\n`);
      storeSourcePath(project, stored(project));
      const login = [project.path('docs/login.md'), realpathSync(project.path('docs/login.md'))];
      const trace = traceReads(project.root);

      const run = await runSplit(project, ['status']);

      trace.stop();
      expect(trace.paths.filter((path) => login.includes(path)), `reads of docs/login.md (${label})`).toEqual([]);
      await expectPlanStaleAndOneLoginLine(project, run, label);
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  });
});
