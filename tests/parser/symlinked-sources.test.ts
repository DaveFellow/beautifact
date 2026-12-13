import fs, { existsSync, realpathSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename, isAbsolute, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { build, status } from '../../src/index.js';
import {
  expectOneExtraLineNaming,
  isSymlink,
  link,
  makeNestedProject,
  runCli,
  tree,
} from '../support/outside-root.js';
import { LOGIN_SOURCE, pagePathFor, SHARED_CONFIG, type Project } from '../support/project.js';

const IDS = 'beautifact/ids.json';
const MANUAL = { ...SHARED_CONFIG, mode: 'manual' as const };

const UNHINTED_ID_SOURCE = `### Requirement: Login lockout
<!-- bf:req -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;

/** The T4.9 «Fifth failure» block. */
const FIFTH_FAILURE_SOURCE = `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`;

const SESSION_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

/** The real path of `path`, or the path itself when it cannot be resolved. */
function realOrSelf(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/** Records the real path of every file read or open through `node:fs` and `node:fs/promises`. */
function traceReads(root: string): string[] {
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
      if (typeof path === 'string' || path instanceof URL) {
        const raw = path instanceof URL ? path.pathname : path;
        const full = isAbsolute(raw) ? raw : resolve(root, raw);
        paths.push(full, realOrSelf(full));
      }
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

/** The files under `beautifact/features/`, which may not exist. */
function featureFiles(project: Project): string[] {
  return [...tree(project, 'beautifact/features').keys()];
}

describe('Symlinked sources', () => {
  it('T21.1 identify skips a source that is a symlink to a file outside the root', async () => {
    // Test T21.1 «Identify skips a symlink outside the root»: the bytes of `outside.md` are unchanged, and `docs/outside.md` is still a symlink; the output is exactly one line. It names `docs/outside.md` and is not a `wrote:` line.; `beautifact/ids.json` is not created or changed; the command exits with code 0
    const { parent, project } = makeNestedProject({}, { 'outside.md': UNHINTED_ID_SOURCE });
    link(project, 'docs/outside.md', parent.path('outside.md'));
    const before = parent.bytes('outside.md');
    const idsBefore = project.bytes(IDS);

    const run = await runCli(project, ['identify', 'docs/outside.md']);

    expect(parent.bytes('outside.md')).toEqual(before);
    expect(isSymlink(project, 'docs/outside.md'), 'docs/outside.md is still a symlink').toBe(true);
    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain('docs/outside.md');
    expect(run.lines[0]).not.toMatch(/^wrote:/);
    expect(project.bytes(IDS), `${IDS} is not created or changed`).toEqual(idsBefore);
    expect(run.code).toBe(0);
  });

  it('T21.2 export skips a source that is a symlink to a file outside the root', async () => {
    // Test T21.2 «Export skips a symlink outside the root»: `beautifact/features/docs-outside.feature` does not exist, and no file is in `beautifact/features/`; the output is exactly one line, and it names `docs/outside.md`; the command exits with code 0, and the bytes of `outside.md` are unchanged
    const { parent, project } = makeNestedProject({}, { 'outside.md': FIFTH_FAILURE_SOURCE });
    link(project, 'docs/outside.md', parent.path('outside.md'));
    const before = parent.bytes('outside.md');

    const run = await runCli(project, ['export', '--feature', 'docs/outside.md']);

    expect(project.bytes('beautifact/features/docs-outside.feature')).toBeUndefined();
    expect(featureFiles(project), 'files in beautifact/features/').toEqual([]);
    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain('docs/outside.md');
    expect(run.code).toBe(0);
    expect(parent.bytes('outside.md')).toEqual(before);
  });

  it('T21.3 diff skips a source that is a symlink to a file outside the root', async () => {
    // Test T21.3 «Diff skips a symlink outside the root»: no file under `beautifact/history/` is created or changed; the output is exactly one line. It names `docs/outside.md` and has no added, changed, removed, or style-only result.; the command exits with code 0, and the bytes of `outside.md` are unchanged
    const { parent, project } = makeNestedProject({}, { 'outside.md': SESSION_SOURCE });
    link(project, 'docs/outside.md', parent.path('outside.md'));
    const before = parent.bytes('outside.md');
    const historyBefore = tree(project, 'beautifact/history');

    const run = await runCli(project, ['diff', 'docs/outside.md']);

    expect(tree(project, 'beautifact/history'), 'files under beautifact/history/').toEqual(historyBefore);
    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain('docs/outside.md');
    expect(run.lines[0]).not.toMatch(/\b(added|changed|removed|style-only)\b/);
    expect(run.code).toBe(0);
    expect(parent.bytes('outside.md')).toEqual(before);
  });

  it('T21.4 status skips a page whose stored source is a symlink to a file outside the root, without reading it', async () => {
    // Test T21.4 «Status skips a symlink outside the root»: no read of `outside.md` is attempted; the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `docs/login.md`; the command exits with code 0
    const { parent, project } = makeNestedProject(
      { 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': SESSION_SOURCE },
      { 'outside.md': LOGIN_SOURCE },
      MANUAL,
    );
    await build({ root: project.root, files: ['docs/login.md', 'docs/plan.md'] });
    project.write('docs/plan.md', `${SESSION_SOURCE}\nA note added by hand.\n`);
    project.remove('docs/login.md');
    link(project, 'docs/login.md', parent.path('outside.md'));
    const outside = realpathSync(parent.path('outside.md'));
    const reads = traceReads(project.root);

    const run = await runCli(project, ['status']);

    vi.restoreAllMocks();
    syncBuiltinESMExports();
    const outsideReads = reads.filter((path) => path === outside || basename(path) === 'outside.md');
    expect(outsideReads, 'reads of outside.md').toEqual([]);
    expect(run.lines, 'printed lines').toHaveLength(2);
    const stale = run.lines.filter((line) => line.includes('docs/plan.md'));
    expect(stale, 'line listing docs/plan.md as stale').toHaveLength(1);
    const others = run.lines.filter((line) => !stale.includes(line));
    expect(others, 'the other line').toHaveLength(1);
    expect(others[0]).toContain('docs/login.md');
    expect((await status({ root: project.root })).stale, 'stale pages').toEqual([
      { source: 'docs/plan.md', page: pagePathFor('docs/plan.md') },
    ]);
    expect(run.code).toBe(0);
  });

  it('T21.5 build --all skips a watched symlink whose target does not exist, with one warning line', async () => {
    // Test T21.5 «Symlink outside the root is skipped»: the output has exactly one line more than the fresh copy's output, and that line names `docs/broken.md`; `beautifact/docs/docs/login.html` is written, and `beautifact/docs/docs/broken.html` is not; `notes/missing.md` is not created; the command exits with code 0
    const { project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE });
    link(project, 'docs/broken.md', '../notes/missing.md');
    const fresh = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }).project;

    const run = await runCli(project, ['build', '--all']);
    const freshRun = await runCli(fresh, ['build', '--all']);

    expectOneExtraLineNaming(run, freshRun, 'docs/broken.md');
    expect(project.bytes(pagePathFor('docs/login.md')), 'login page is written').toBeDefined();
    expect(project.bytes(pagePathFor('docs/broken.md')), 'broken page is not written').toBeUndefined();
    expect(existsSync(project.path('notes/missing.md')), 'notes/missing.md is created').toBe(false);
    expect(run.code).toBe(0);
  });

  it('T21.6 identify skips a source that is a symlink whose target does not exist', async () => {
    // Test T21.6 «Identify skips a symlink outside the root»: the output is exactly one line, and it names `docs/broken.md`; `notes/missing.md` is not created, and `docs/broken.md` is still a symlink; `beautifact/ids.json` is not created or changed; the command exits with code 0
    const { project } = makeNestedProject();
    link(project, 'docs/broken.md', '../notes/missing.md');
    const idsBefore = project.bytes(IDS);

    const run = await runCli(project, ['identify', 'docs/broken.md']);

    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain('docs/broken.md');
    expect(existsSync(project.path('notes/missing.md')), 'notes/missing.md is created').toBe(false);
    expect(isSymlink(project, 'docs/broken.md'), 'docs/broken.md is still a symlink').toBe(true);
    expect(project.bytes(IDS), `${IDS} is not created or changed`).toEqual(idsBefore);
    expect(run.code).toBe(0);
  });
});
