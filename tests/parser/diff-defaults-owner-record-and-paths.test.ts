import { lstatSync, mkdirSync, readdirSync, realpathSync, renameSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Config } from '../../src/index.js';
import { changedPaths, isSymlink, isUnder, link, linkTarget, makeNestedProject, tree, type Layout } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, SHARED_CONFIG, type Project } from '../support/project.js';
import { traceReads } from '../support/read-trace.js';
import { isErrorLine, isWarningLine, runSplit } from '../support/split-run.js';

const USAGE_DIFF = 'diff <file> [--from <version>]';
const LOGIN_PAGE = pagePathFor('docs/login.md');
const OWNERS = 'beautifact/feature-sources.json';
const FEATURE = 'beautifact/features/docs-a-b.feature';
const BACKSLASH_FILE = 'n\\..\\L\\x.md';
const SIX_MILLION = 6_000_000;

const FIFTH_FAILURE = `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`;

const LOCK_EXPIRES = `#### Scenario: Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass
- **Then** login is allowed
`;

const FEATURE_CONFIG: Config = { ...SHARED_CONFIG, watch: ['docs/*.md', 'docs/a/*.md'] };

const SESSION_TIMEOUT = '\n## Session timeout\n<!-- bf:sec x8r5 -->\n\nSessions end after 30 min idle.\n';

const CLASSIFICATION = /\b(added|changed|removed|style-only)\b/;

/** `text` padded at its end with spaces to `size` bytes. */
function padTo(text: string, size: number): Buffer {
  const bytes = Buffer.from(text);
  return Buffer.concat([bytes, Buffer.alloc(size - bytes.length, ' ')]);
}

/** The T38.4 layout: `docs/login.md`, the root file `n\..\L\x.md`, and `beautifact/docs/L` linked to the empty `<root>/../outside/`. */
function backslashLayout(): Layout {
  const layout = makeNestedProject(
    { 'docs/login.md': LOGIN_SOURCE, [BACKSLASH_FILE]: '## Notes\n<!-- bf:sec x8r5 -->\n\nOpen items\n' },
    {},
    { ...SHARED_CONFIG, watch: ['docs/*.md', '*.md'] },
  );
  mkdirSync(layout.parent.path('outside'), { recursive: true });
  link(layout.project, 'beautifact/docs/L', layout.parent.path('outside'));
  return layout;
}

/** The files and links left in `<root>/../outside/`. */
function outsideEntries(layout: Layout): string[] {
  return readdirSync(layout.parent.path('outside'));
}

/** Paths outside `<root>` created or changed between two snapshots of the parent folder. */
function outsideChanges(before: Map<string, string>, after: Map<string, string>): string[] {
  return changedPaths(before, after).filter((path) => !isUnder(path, 'root'));
}

/** Step 1 of T38.6: the first export, which records `docs/a-b.md` as the owner of the feature file. */
async function exportFirst(project: Project): Promise<void> {
  const first = await runSplit(project, ['export', '--feature', 'docs/a-b.md']);
  expect(first.code, 'exit code of the first export').toBe(0);
  expect(project.text(OWNERS), `${OWNERS} after the first export`).toContain('docs/a-b.md');
}

/** Asserts the second export ignored the bad owner record: one line names it, none names both sources, and the feature file is rewritten. Soft checks, so every case runs. */
async function expectSecondExportIgnoresRecord(project: Project, label: string): Promise<void> {
  const run = await runSplit(project, ['export', '--feature', 'docs/a/b.md']);

  const both = run.lines.filter((line) => line.includes('docs/a-b.md') && line.includes('docs/a/b.md'));
  expect.soft(both, `lines naming both sources (${label})`).toEqual([]);
  expect.soft(run.lines.filter((line) => line.includes(OWNERS)), `lines naming ${OWNERS} (${label})`).toHaveLength(1);
  expect.soft(project.text(FEATURE), `feature file (${label})`).toContain('Lock expires');
  expect.soft(run.code, `exit code (${label})`).toBe(0);
}

describe('Diff defaults, owner record, and paths', () => {
  it('T38.1 diff with no from compares an edited source with the latest version', async () => {
    // Test T38.1 «Diff with no --from after an edit»: the standard output is exactly `k7m2 changed`; no line names `x8r5`, so the diff compared with `v0002`, not `v0001`; the command exits with code 0
    const v1 = `${LOGIN_SOURCE}${SESSION_TIMEOUT}`;
    const project = makeProject({ 'docs/login.md': v1 });
    await runSplit(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', LOGIN_SOURCE);
    await runSplit(project, ['build', 'docs/login.md']);
    expect(project.text('beautifact/history/docs/login.md/v0002.md'), 'v0002 holds the §7 source').toBe(LOGIN_SOURCE);
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

    const run = await runSplit(project, ['diff', 'docs/login.md']);

    expect(run.out, 'standard output').toEqual(['k7m2 changed']);
    expect(run.lines.filter((line) => line.includes('x8r5')), 'lines naming x8r5').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T38.2 diff with one version that equals the source classifies no id', async () => {
    // Test T38.2 «Diff with one version»: no output line names `m4q1`, `k7m2`, or `t2n8`; no output line holds `added`, `changed`, `removed`, or `style-only`; the error stream is empty, and the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    await runSplit(project, ['build', 'docs/login.md']);
    expect(project.text('beautifact/history/docs/login.md/v0001.md'), 'v0001 holds the source').toBe(LOGIN_SOURCE);

    const run = await runSplit(project, ['diff', 'docs/login.md']);

    const ids = ['m4q1', 'k7m2', 't2n8'];
    expect(run.lines.filter((line) => ids.some((id) => line.includes(id))), 'lines naming an id').toEqual([]);
    expect(run.lines.filter((line) => CLASSIFICATION.test(line)), 'classification lines').toEqual([]);
    expect(run.err, 'error stream').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T38.3 diff with one version and an edited source shows only the changed block', async () => {
    // Test T38.3 «Diff with one version»: the standard output is exactly `k7m2 changed`, so `m4q1` and `t2n8` are not shown as added; the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    await runSplit(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

    const run = await runSplit(project, ['diff', 'docs/login.md']);

    expect(run.out, 'standard output').toEqual(['k7m2 changed']);
    expect(run.code).toBe(0);
  });

  // Skipped on Windows: a backslash there is a folder separator, so it cannot create a file name that holds one.
  it.skipIf(process.platform === 'win32')('T38.4 a watched file with backslashes in its name writes nothing through a symlinked page folder', async () => {
    // Test T38.4 «Backslash path cannot skip the symlink check»: `outside/` is still empty, and no file outside `<root>` is created or changed; `beautifact/docs/L` is still a symlink to `outside/`; exactly one output line names `n\..\L\x.md`; `beautifact/docs/docs/login.html` is written
    const layout = backslashLayout();
    const { parent, project } = layout;
    const before = tree(parent);

    const run = await runSplit(project, ['build', '--all']);

    expect(outsideEntries(layout), 'entries in outside/').toEqual([]);
    expect(outsideChanges(before, tree(parent)), 'files outside <root> created or changed').toEqual([]);
    expect(isSymlink(project, 'beautifact/docs/L'), 'beautifact/docs/L is a symlink').toBe(true);
    expect(linkTarget(project, 'beautifact/docs/L'), 'target of beautifact/docs/L').toBe(parent.path('outside'));
    expect(run.lines.filter((line) => line.includes(BACKSLASH_FILE)), `lines naming ${BACKSLASH_FILE}`).toHaveLength(1);
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
  });

  it('T38.5 a named file with backslashes in its name is refused with one error', async () => {
    // Test T38.5 «Backslash path cannot skip the symlink check»: the error stream is exactly one line, an error, and the standard output is empty; `outside/` is still empty, and no page is written for that file; the command exits with code 1
    const layout = backslashLayout();
    const { parent, project } = layout;
    const before = tree(parent);

    const run = await runSplit(project, ['build', BACKSLASH_FILE]);

    expect(run.err, 'error stream').toHaveLength(1);
    expect(isErrorLine(run.err[0] ?? ''), `«${run.err[0] ?? ''}» is an error line`).toBe(true);
    expect(run.out, 'standard output').toEqual([]);
    expect(outsideEntries(layout), 'entries in outside/').toEqual([]);
    expect(changedPaths(before, tree(parent)).filter((path) => path.endsWith('.html')), 'pages written').toEqual([]);
    expect(run.code).toBe(1);
  });

  it('T38.6 a symlinked feature owner record is not read and counts as empty with one warning', async () => {
    // Test T38.6 «Symlinked feature owner record is not read»: no read of `owners.json` is attempted; no output line names both `docs/a-b.md` and `docs/a/b.md`; exactly one output line names `beautifact/feature-sources.json`, a warning; `beautifact/features/docs-a-b.feature` now holds «Lock expires»; the bytes of `owners.json` are unchanged, and the command exits with code 0
    const { parent, project } = makeNestedProject({ 'docs/a-b.md': FIFTH_FAILURE, 'docs/a/b.md': LOCK_EXPIRES }, {}, FEATURE_CONFIG);
    await exportFirst(project);
    const owners = parent.path('owners.json');
    renameSync(project.path(OWNERS), owners);
    symlinkSync(owners, project.path(OWNERS));
    const ownersReal = realpathSync(owners);
    const ownersBytes = parent.bytes('owners.json');
    const trace = traceReads(project.root);

    const run = await runSplit(project, ['export', '--feature', 'docs/a/b.md']);

    trace.stop();
    expect(trace.paths.filter((path) => path === owners || path === ownersReal), 'reads of owners.json').toEqual([]);
    const both = run.lines.filter((line) => line.includes('docs/a-b.md') && line.includes('docs/a/b.md'));
    expect(both, 'lines naming both sources').toEqual([]);
    const named = run.lines.filter((line) => line.includes(OWNERS));
    expect(named, `lines naming ${OWNERS}`).toHaveLength(1);
    expect(isWarningLine(named[0] ?? ''), `«${named[0] ?? ''}» is a warning`).toBe(true);
    expect(project.text(FEATURE), 'feature file').toContain('Lock expires');
    expect(parent.bytes('owners.json'), 'bytes of owners.json').toEqual(ownersBytes);
    expect(run.code).toBe(0);
  });

  it('T38.7 a feature owner record over 5 MB counts as empty with one line', async () => {
    // Test T38.7 «Two sources with the same feature file name»: no output line names both `docs/a-b.md` and `docs/a/b.md`; exactly one output line names `beautifact/feature-sources.json`; `beautifact/features/docs-a-b.feature` now holds «Lock expires», and the command exits with code 0
    const project = makeProject({ 'docs/a-b.md': FIFTH_FAILURE, 'docs/a/b.md': LOCK_EXPIRES }, FEATURE_CONFIG);
    await exportFirst(project);
    const padded = padTo(project.text(OWNERS) ?? '', SIX_MILLION);
    project.write(OWNERS, padded);
    expect(project.bytes(OWNERS)?.length, `${OWNERS} size`).toBe(SIX_MILLION);
    expect(() => JSON.parse(padded.toString('utf8')) as unknown, 'padded record is valid JSON').not.toThrow();

    await expectSecondExportIgnoresRecord(project, 'over 5 MB');
  });

  it('T38.8 a malformed feature owner record counts as empty with one line', async () => {
    // Test T38.8 «Two sources with the same feature file name»: for each case: no output line names both `docs/a-b.md` and `docs/a/b.md`; exactly one output line names `beautifact/feature-sources.json`; `beautifact/features/docs-a-b.feature` now holds «Lock expires», and the command exits with code 0
    const cases: [string, (record: string) => string][] = [
      ['record followed by x', (record) => `${record}x`],
      [
        'record with a number value',
        (record) => {
          const parsed: unknown = JSON.parse(record);
          expect(parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed), 'the record is an object').toBe(true);
          return JSON.stringify({ ...(parsed as Record<string, unknown>), zz: 1 });
        },
      ],
      ['an array', () => '["docs/a-b.md"]'],
    ];
    for (const [label, replace] of cases) {
      const project = makeProject({ 'docs/a-b.md': FIFTH_FAILURE, 'docs/a/b.md': LOCK_EXPIRES }, FEATURE_CONFIG);
      await exportFirst(project);
      project.write(OWNERS, replace(project.text(OWNERS) ?? ''));

      await expectSecondExportIgnoresRecord(project, label);
    }
  });

  it('T38.9 a skipped feature write records no owner, so the other source can export later', async () => {
    // Test T38.9 «Two sources with the same feature file name»: step 2 prints exactly one line that names `beautifact/features/docs-a-b.feature`, and `victim.feature` still holds `keep`; after step 2, `beautifact/feature-sources.json` does not exist or does not hold the text `docs/a-b.md`; step 3 prints no line that names both `docs/a-b.md` and `docs/a/b.md`; `beautifact/features/docs-a-b.feature` is a regular file that holds «Lock expires»; both commands exit with code 0
    const { parent, project } = makeNestedProject(
      { 'docs/a-b.md': FIFTH_FAILURE, 'docs/a/b.md': LOCK_EXPIRES },
      { 'victim.feature': 'keep' },
      FEATURE_CONFIG,
    );
    link(project, FEATURE, parent.path('victim.feature'));

    const skipped = await runSplit(project, ['export', '--feature', 'docs/a-b.md']);

    expect(skipped.lines.filter((line) => line.includes(FEATURE)), `step 2 lines naming ${FEATURE}`).toHaveLength(1);
    expect(parent.text('victim.feature'), 'victim.feature').toBe('keep');
    expect(project.text(OWNERS) ?? '', `${OWNERS} after step 2`).not.toContain('docs/a-b.md');
    expect(skipped.code, 'step 2 exit code').toBe(0);
    project.remove(FEATURE);

    const run = await runSplit(project, ['export', '--feature', 'docs/a/b.md']);

    const both = run.lines.filter((line) => line.includes('docs/a-b.md') && line.includes('docs/a/b.md'));
    expect(both, 'step 3 lines naming both sources').toEqual([]);
    expect(lstatSync(project.path(FEATURE), { throwIfNoEntry: false })?.isFile(), `${FEATURE} is a regular file`).toBe(true);
    expect(project.text(FEATURE), 'feature file').toContain('Lock expires');
    expect(run.code, 'step 3 exit code').toBe(0);
  });

  it('T38.10 a history version over 5 MB is skipped with one warning', async () => {
    // Test T38.10 «Symlinked history is not read»: exactly one output line names `v0001.md`, a warning; the error stream is empty, and the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    await runSplit(project, ['build', 'docs/login.md']);
    const version = 'beautifact/history/docs/login.md/v0001.md';
    expect(project.bytes(version), 'saved version v0001').toBeDefined();
    project.write(version, padTo(LOGIN_SOURCE, SIX_MILLION));
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

    const run = await runSplit(project, ['diff', 'docs/login.md']);

    const named = run.lines.filter((line) => line.includes('v0001.md'));
    expect(named, 'lines naming v0001.md').toHaveLength(1);
    expect(isWarningLine(named[0] ?? ''), `«${named[0] ?? ''}» is a warning`).toBe(true);
    expect(run.err, 'error stream').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T38.11 a watch word other than add is a usage mistake and writes nothing', async () => {
    // Test T38.11 «Unknown verb prints the usage line»: for each run: the error stream holds the usage line, the one that holds `diff <file> [--from <version>]`; the standard output is empty, so there is no `watching:` line; the bytes of `beautifact/config.json` are unchanged, and no other file is created; the command exits with code 1
    for (const word of ['remove', 'ADD', 'adds']) {
      const label = `bf watch ${word} notes/*.md`;
      const project = makeProject();
      const config = project.bytes('beautifact/config.json');
      const before = tree(project);

      const run = await runSplit(project, ['watch', word, 'notes/*.md']);

      expect(run.err.filter((line) => line.includes(USAGE_DIFF)), `usage lines on the error stream (${label})`).toHaveLength(1);
      expect(run.out, `standard output (${label})`).toEqual([]);
      expect(run.lines.filter((line) => line.startsWith('watching:')), `watching: lines (${label})`).toEqual([]);
      expect(project.bytes('beautifact/config.json'), `config bytes (${label})`).toEqual(config);
      expect(changedPaths(before, tree(project)), `files created or changed (${label})`).toEqual([]);
      expect(run.code, `exit code (${label})`).toBe(1);
    }
  });
});
