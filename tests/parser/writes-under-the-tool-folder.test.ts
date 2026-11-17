import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  changedPaths,
  entryExists,
  expectOneExtraLineNaming,
  isSymlink,
  isUnder,
  link,
  linkTarget,
  makeNestedProject,
  runCli,
  tree,
} from '../support/outside-root.js';
import { LOGIN_SOURCE, OPENSPEC_WATCH, pagePathFor, SHARED_CONFIG } from '../support/project.js';

const LOGIN_PAGE = pagePathFor('docs/login.md');
const IDS = 'beautyfact/ids.json';

/** The T1.7 source: a hinted «Login» section and an untyped «Notes» block, so the build has a line to log. */
const UNTYPED_NOTES_SOURCE = `## Login
<!-- bf:sec m4q1 -->

## Notes

Open items
`;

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

/** The `specs.md` §7 config, with its two OpenSpec watch patterns. */
const SECTION7_CONFIG = { ...SHARED_CONFIG, watch: OPENSPEC_WATCH };

interface ToolCommand {
  source: string;
  argv: string[];
}

const BUILD_LOGIN: ToolCommand = { source: LOGIN_SOURCE, argv: ['build', 'docs/login.md'] };
const BUILD_NOTES: ToolCommand = { source: UNTYPED_NOTES_SOURCE, argv: ['build', 'docs/login.md'] };
const IDENTIFY_LOGIN: ToolCommand = { source: IDENTIFY_SOURCE, argv: ['identify', 'docs/login.md'] };
const EXPORT_LOGIN: ToolCommand = { source: FEATURE_SOURCE, argv: ['export', '--feature', 'docs/login.md'] };

/** The line with the id at the end of a `wrote: <path> <id>` line masked, so random ids compare equal. */
function maskWroteId(line: string): string {
  return line.replace(/^(wrote: \S+) \S+$/, '$1 <id>');
}

describe('Writes under the tool folder', () => {
  it('T22.1 a dangling id registry symlink is not followed, and the page is written', async () => {
    // Test T22.1 «Dangling symlink in the tool directory is not followed»: `missing.json` still does not exist, and `beautyfact/ids.json` is still a symlink to it; `beautyfact/docs/docs/login.html` is written, and the command exits with code 0; the output has exactly one line more than the fresh copy's output, and that line names `beautyfact/ids.json`
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE });
    const missing = parent.path('missing.json');
    link(project, IDS, missing);
    const fresh = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }).project;

    const run = await runCli(project, ['build', 'docs/login.md']);
    const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

    expect(entryExists(parent, 'missing.json'), 'missing.json exists').toBe(false);
    expect(linkTarget(project, IDS), `${IDS} link target`).toBe(missing);
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(run.code).toBe(0);
    expectOneExtraLineNaming(run, freshRun, IDS);
  });

  it('T22.2 a history folder that is a symlink is not written into on a rebuild', async () => {
    // Test T22.2 «Symlinked tool folder is not followed»: `victim-history/` is still empty, and `beautyfact/history` is still a symlink to it; `beautyfact/docs/docs/login.html` is written and holds `30 min`; the second build's output has exactly one line more than the fresh copy's, and that line names `beautyfact/history`; both builds exit with code 0
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE });
    const victim = parent.path('victim-history');
    mkdirSync(victim, { recursive: true });
    link(project, 'beautyfact/history', victim);
    const fresh = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }).project;
    const edited = LOGIN_SOURCE.replace('15 min', '30 min');

    const first = await runCli(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', edited);
    const second = await runCli(project, ['build', 'docs/login.md']);
    await runCli(fresh, ['build', 'docs/login.md']);
    fresh.write('docs/login.md', edited);
    const freshSecond = await runCli(fresh, ['build', 'docs/login.md']);

    expect(readdirSync(victim), 'files in victim-history/').toEqual([]);
    expect(linkTarget(project, 'beautyfact/history'), 'beautyfact/history link target').toBe(victim);
    expect(project.text(LOGIN_PAGE), `${LOGIN_PAGE} holds 30 min`).toContain('30 min');
    expectOneExtraLineNaming(second, freshSecond, 'beautyfact/history');
    expect(first.code, 'first build exit code').toBe(0);
    expect(second.code, 'second build exit code').toBe(0);
  });

  it('T22.3 a page that is a symlink is not written through, and its ids are still recorded', async () => {
    // Test T22.3 «Symlinked page still records ids»: `victim.html` still holds `keep`, and `beautyfact/docs/docs/login.html` is still a symlink to it; `beautyfact/ids.json` lists `m4q1`, `k7m2`, and `t2n8`; the output has exactly one line more than the fresh copy's output, and that line names `beautyfact/docs/docs/login.html`; the command exits with code 0
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'victim.html': 'keep' });
    const victim = parent.path('victim.html');
    link(project, LOGIN_PAGE, victim);
    const fresh = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }).project;

    const run = await runCli(project, ['build', 'docs/login.md']);
    const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

    expect(parent.bytes('victim.html')).toEqual(Buffer.from('keep'));
    expect(linkTarget(project, LOGIN_PAGE), `${LOGIN_PAGE} link target`).toBe(victim);
    const registry = project.text(IDS) ?? '';
    for (const id of ['m4q1', 'k7m2', 't2n8']) expect(registry, `${IDS} lists ${id}`).toContain(id);
    expectOneExtraLineNaming(run, freshRun, LOGIN_PAGE);
    expect(run.code).toBe(0);
  });

  it('T22.4 any tool file that is a symlink is not written through, and the other writes go on', async () => {
    // Test T22.4 «Write through a symlink is skipped»: `victim` still holds `keep`, or `missing` still does not exist, and the link is still a symlink; exactly one output line names the link path, and it is not a `wrote:` line; the other output lines equal the fresh copy's lines that do not name the link path; in that comparison, the id at the end of each `wrote: <path> <id>` line is ignored; every other file the fresh copy creates or changes is created or changed here too, including `docs/login.md` for identify; the command exits with code 0
    const cases: { path: string; command: ToolCommand; target: 'victim' | 'missing' }[] = [
      { path: LOGIN_PAGE, command: BUILD_LOGIN, target: 'victim' },
      { path: LOGIN_PAGE, command: BUILD_LOGIN, target: 'missing' },
      { path: 'beautyfact/build.log', command: BUILD_NOTES, target: 'victim' },
      { path: 'beautyfact/build.log', command: BUILD_NOTES, target: 'missing' },
      { path: 'beautyfact/features/docs-login.feature', command: EXPORT_LOGIN, target: 'victim' },
      { path: 'beautyfact/features/docs-login.feature', command: EXPORT_LOGIN, target: 'missing' },
      { path: IDS, command: IDENTIFY_LOGIN, target: 'missing' },
    ];
    for (const { path, command, target } of cases) {
      const { parent, project } = makeNestedProject({ 'docs/login.md': command.source });
      if (target === 'victim') parent.write('victim', 'keep');
      const linked = parent.path(target);
      link(project, path, linked);
      const fresh = makeNestedProject({ 'docs/login.md': command.source }).project;
      const before = tree(project);
      const freshBefore = tree(fresh);

      const run = await runCli(project, command.argv);
      const freshRun = await runCli(fresh, command.argv);

      const label = `${path} → ${target}, bf ${command.argv.join(' ')}`;
      if (target === 'victim') expect(parent.bytes('victim'), `victim bytes (${label})`).toEqual(Buffer.from('keep'));
      else expect(entryExists(parent, 'missing'), `missing exists (${label})`).toBe(false);
      expect(linkTarget(project, path), `link target (${label})`).toBe(linked);
      const naming = run.lines.filter((line) => line.includes(path));
      expect(naming, `lines naming the link path (${label})`).toHaveLength(1);
      expect(naming[0], `line naming the link path (${label})`).not.toMatch(/^wrote:/);
      const others = run.lines.filter((line) => !line.includes(path)).map(maskWroteId);
      const freshOthers = freshRun.lines.filter((line) => !line.includes(path)).map(maskWroteId);
      expect(others, `other lines (${label})`).toEqual(freshOthers);
      const freshChanged = changedPaths(freshBefore, tree(fresh)).filter((changed) => changed !== path);
      const runChanged = changedPaths(before, tree(project));
      if (command === IDENTIFY_LOGIN) expect(freshChanged, `fresh copy changes (${label})`).toContain('docs/login.md');
      for (const changed of freshChanged) expect(runChanged, `created or changed (${label})`).toContain(changed);
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  }, 60_000);

  it('T22.5 any tool folder that is a symlink is not written into, and the writes outside it go on', async () => {
    // Test T22.5 «Symlinked tool folder is not followed»: `victim-dir/` holds the same files with the same bytes as before, and the link is still a symlink; for the `beautyfact/docs`, `beautyfact/docs/docs`, and `beautyfact/features` cases: for each file the fresh copy writes inside that folder, one output line names the link path or a path under it; none of those lines is a `wrote:` line; the other output lines equal the fresh copy's lines that name neither the link path nor a path under it; in that comparison, the id at the end of each `wrote: <path> <id>` line is ignored; every file the fresh copy creates or changes outside that folder is created or changed here too; for the `beautyfact` case, the config sits under the link, so it counts as absent: exactly one output line names `beautyfact/config.json`; no file in the project is created or changed; the command exits with code 0
    const cases: { folder: string; command: ToolCommand }[] = [
      { folder: 'beautyfact/docs', command: BUILD_LOGIN },
      { folder: 'beautyfact/docs/docs', command: BUILD_LOGIN },
      { folder: 'beautyfact/features', command: EXPORT_LOGIN },
      { folder: 'beautyfact', command: BUILD_LOGIN },
    ];
    for (const { folder, command } of cases) {
      const { parent, project } = makeNestedProject({ 'docs/login.md': command.source });
      const victim = parent.path('victim-dir');
      mkdirSync(victim, { recursive: true });
      if (folder === 'beautyfact') {
        // The tool folder itself is the link: its config lives in the victim folder.
        parent.write('victim-dir/config.json', `${JSON.stringify(SHARED_CONFIG, null, 2)}\n`);
        rmSync(project.path('beautyfact'), { recursive: true, force: true });
        symlinkSync(victim, project.path('beautyfact'));
      } else {
        link(project, folder, victim);
      }
      const fresh = makeNestedProject({ 'docs/login.md': command.source }).project;
      const victimBefore = tree(parent, 'victim-dir');
      const before = tree(project);
      const freshBefore = tree(fresh);

      const run = await runCli(project, command.argv);
      const freshRun = await runCli(fresh, command.argv);

      const label = `${folder} → victim-dir/, bf ${command.argv.join(' ')}`;
      expect(tree(parent, 'victim-dir'), `victim-dir/ files (${label})`).toEqual(victimBefore);
      expect(linkTarget(project, folder), `link target (${label})`).toBe(victim);
      if (folder === 'beautyfact') {
        // The config sits under the link, so it counts as absent: one line names it, and nothing is written.
        const naming = run.lines.filter((line) => line.includes('beautyfact/config.json'));
        expect(naming, `lines naming beautyfact/config.json (${label})`).toHaveLength(1);
        expect(changedPaths(before, tree(project)), `files created or changed in the project (${label})`).toEqual([]);
        expect(run.code, `exit code (${label})`).toBe(0);
        continue;
      }
      const freshChanged = changedPaths(freshBefore, tree(fresh));
      const inside = freshChanged.filter((changed) => isUnder(changed, folder));
      expect(inside.length, `files the fresh copy writes inside ${folder}`).toBeGreaterThan(0);
      // A line names the link path or a path under it when it holds the folder path.
      const naming = run.lines.filter((line) => line.includes(folder));
      expect(naming, `lines naming ${folder} or a path under it (${label})`).toHaveLength(inside.length);
      for (const line of naming) expect(line, `line naming ${folder} (${label})`).not.toMatch(/^wrote:/);
      const others = run.lines.filter((line) => !line.includes(folder)).map(maskWroteId);
      const freshOthers = freshRun.lines.filter((line) => !line.includes(folder)).map(maskWroteId);
      expect(others, `other lines (${label})`).toEqual(freshOthers);
      const runChanged = changedPaths(before, tree(project));
      for (const changed of freshChanged.filter((path) => !isUnder(path, folder))) {
        expect(runChanged, `created or changed (${label})`).toContain(changed);
      }
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  }, 60_000);

  it('T22.6 a config that is a symlink is not written through by watch add', async () => {
    // Test T22.6 «Write through a symlink is skipped»: the bytes of `victim.json` are unchanged, and `beautyfact/config.json` is still a symlink to it; exactly one output line names `beautyfact/config.json`; the command exits with code 0
    const { parent, project } = makeNestedProject({}, { 'victim.json': `${JSON.stringify(SECTION7_CONFIG, null, 2)}\n` });
    const victim = parent.path('victim.json');
    project.remove('beautyfact/config.json');
    link(project, 'beautyfact/config.json', victim);
    const before = parent.bytes('victim.json');

    const run = await runCli(project, ['watch', 'add', 'docs/plan.md']);

    expect(existsSync(victim), 'victim.json exists').toBe(true);
    expect(parent.bytes('victim.json')).toEqual(before);
    expect(isSymlink(project, 'beautyfact/config.json'), 'beautyfact/config.json is still a symlink').toBe(true);
    expect(linkTarget(project, 'beautyfact/config.json')).toBe(victim);
    expect(run.lines.filter((line) => line.includes('beautyfact/config.json')), 'lines naming beautyfact/config.json').toHaveLength(1);
    expect(run.code).toBe(0);
  });
});
