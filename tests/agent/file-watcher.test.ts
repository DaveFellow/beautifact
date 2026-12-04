import { spawnSync } from 'node:child_process';
import { readdirSync, renameSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build, startWatcher } from '../../src/index.js';
import { isWarningLine } from '../support/split-run.js';
import { changedPaths, link, logLines, makeNestedProject, tree } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project } from '../support/project.js';
import { HOOK_CONFIG, NOTES_TAIL, pause, waitFor } from '../support/hook.js';

const PAGE = pagePathFor('docs/login.md');
const PLAN_PAGE = pagePathFor('docs/plan.md');
const SESSION_SOURCE = '## Session timeout\n<!-- bf:sec x8r5 -->\n';

/** Starts the watcher on the project, runs `body`, and always stops the watcher. */
async function whileWatching(project: Project, body: () => Promise<void>): Promise<void> {
  const watcher = await startWatcher({ root: project.root });
  try {
    await body();
  } finally {
    await watcher.close();
  }
}

/** Writes a file from another process, not through the hook. */
function writeFromAnotherProcess(path: string, content: string): void {
  const run = spawnSync(process.execPath, ['-e', 'require("node:fs").writeFileSync(process.argv[1], process.argv[2])', path, content]);
  expect(run.status, 'the writing process exits with code 0').toBe(0);
}

/** The saved source versions of `docs/login.md`, such as `v0001.md`, sorted. */
function loginVersions(project: Project): string[] {
  try {
    return readdirSync(project.path('beautyfact/history/docs/login.md'))
      .filter((name) => /^v\d+\.md$/.test(name))
      .sort();
  } catch {
    return [];
  }
}

describe('File watcher', () => {
  it('001-S03-T4.1 «Archive is rebuilt by the watcher»', async () => {
    // Test 001-S03-T4.1 «Archive is rebuilt by the watcher»: within `2 s`, `beautyfact/docs/docs/login.html` holds `30 min` and not `15 min`
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    await build({ root: project.root, files: ['docs/login.md'] });

    await whileWatching(project, async () => {
      writeFromAnotherProcess(project.path('docs/login.md'), LOGIN_SOURCE.replace('15 min', '30 min'));

      const rebuilt = await waitFor(() => {
        const html = project.text(PAGE) ?? '';
        return html.includes('30 min') && !html.includes('15 min');
      });
      expect(rebuilt, `${PAGE} holds 30 min and not 15 min within 2 s`).toBe(true);
    });
  }, 20_000);

  it('001-S03-T4.2 «Archive is rebuilt by the watcher»', async () => {
    // Test 001-S03-T4.2 «Archive is rebuilt by the watcher»: within `2 s`, `beautyfact/docs/docs/plan.html` exists and holds the id `x8r5`
    const ways: [string, (project: Project) => void][] = [
      ['new write', (project) => { writeFileSync(project.path('docs/plan.md'), SESSION_SOURCE); }],
      ['rename from tmp/', (project) => { renameSync(project.path('tmp/plan.md'), project.path('docs/plan.md')); }],
    ];
    for (const [label, appear] of ways) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE, 'tmp/plan.md': SESSION_SOURCE }, HOOK_CONFIG);

      await whileWatching(project, async () => {
        appear(project);

        const built = await waitFor(() => project.text(PLAN_PAGE)?.includes('x8r5') ?? false);
        expect(built, `${PLAN_PAGE} exists and holds x8r5 within 2 s (${label})`).toBe(true);
      });
    }
  }, 30_000);

  it('001-S03-T4.3 «Watcher ignores the tool directory»', async () => {
    // Test 001-S03-T4.3 «Watcher ignores the tool directory»: `beautyfact/build.log` holds exactly one new missing-hint line that names «Notes», so the rebuild's own writes (such as `beautyfact/history/docs/login.md/v0001.md`) started no second rebuild
    const source = `${LOGIN_SOURCE}${NOTES_TAIL}`;
    const project = makeProject({ 'docs/login.md': source }, { ...HOOK_CONFIG, watch: ['**/*.md'] });
    await build({ root: project.root, files: ['docs/login.md'] });
    const notesLines = (): string[] => logLines(project).filter((line) => /missing-hint/i.test(line) && line.includes('Notes'));
    const before = notesLines().length;

    await whileWatching(project, async () => {
      // The rebuild saves the old source as beautyfact/history/docs/login.md/v0001.md, which matches `**/*.md`.
      writeFileSync(project.path('docs/login.md'), source.replace('15 min', '30 min'));
      await pause(2000);
    });

    expect(notesLines().length - before, 'new missing-hint lines naming Notes in build.log').toBe(1);
  }, 20_000);

  it('001-S03-T4.4 «Watcher ignores the tool directory»', async () => {
    // Test 001-S03-T4.4 «Watcher ignores the tool directory»: `beautyfact/docs/beautyfact/notes.html` does not exist; no file under `beautyfact/` other than `notes.md` is created or changed
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, { ...HOOK_CONFIG, watch: ['**/*.md'] });

    await whileWatching(project, async () => {
      const before = tree(project, 'beautyfact');
      writeFileSync(project.path('beautyfact/notes.md'), SESSION_SOURCE);
      await pause(2000);

      expect(project.bytes('beautyfact/docs/beautyfact/notes.html'), 'beautyfact/docs/beautyfact/notes.html').toBeUndefined();
      const changed = changedPaths(before, tree(project, 'beautyfact')).filter((path) => path !== 'beautyfact/notes.md');
      expect(changed, 'files created or changed under beautyfact/ other than notes.md').toEqual([]);

      // The two checks above hold for a watcher that never runs, so this proves it was running:
      // a watched write outside beautyfact/ is rebuilt within 2 s.
      writeFileSync(project.path('docs/login.md'), LOGIN_SOURCE.replace('15 min', '30 min'));
      const live = await waitFor(() => project.text(PAGE)?.includes('30 min') ?? false);
      expect(live, 'the watcher was running: docs/login.md is rebuilt within 2 s').toBe(true);
    });
  }, 20_000);

  it('001-S03-T4.5 «Watcher skips a symlink that leaves the project»', async () => {
    // Test 001-S03-T4.5 «Watcher skips a symlink that leaves the project»: `beautyfact/docs/docs/outside.html` does not exist, and no file under `beautyfact/` holds `x8r5`; `beautyfact/build.log` holds exactly one warning line that names `docs/outside.md`; the watcher still rebuilds `docs/login.md` within `2 s`
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE }, HOOK_CONFIG);

    await whileWatching(project, async () => {
      link(project, 'docs/outside.md', parent.path('outside.md'));
      writeFileSync(project.path('docs/outside.md'), SESSION_SOURCE);
      await pause(2000);

      writeFileSync(project.path('docs/login.md'), LOGIN_SOURCE.replace('15 min', '30 min'));
      const rebuilt = await waitFor(() => project.text(PAGE)?.includes('30 min') ?? false);
      expect(rebuilt, 'docs/login.md is rebuilt within 2 s').toBe(true);
    });

    expect(project.bytes(pagePathFor('docs/outside.md')), pagePathFor('docs/outside.md')).toBeUndefined();
    const holdingId = [...project.snapshot('beautyfact')].filter(([, bytes]) => bytes.toString('utf8').includes('x8r5')).map(([path]) => path);
    expect(holdingId, 'files under beautyfact/ that hold x8r5').toEqual([]);
    const naming = logLines(project).filter((line) => line.includes('docs/outside.md'));
    expect(naming, 'build.log lines naming docs/outside.md').toHaveLength(1);
    expect(isWarningLine(naming[0] ?? ''), `the line is a warning: ${naming[0] ?? ''}`).toBe(true);
  }, 20_000);

  it('001-S03-T4.6 «A burst of writes rebuilds once»', async () => {
    // Test 001-S03-T4.6 «A burst of writes rebuilds once»: the page holds `5 min`, and none of `1 min` to `4 min`; `beautyfact/history/` holds exactly two versions for `docs/login.md`: `v0001` with the first source (`15 min`) and `v0002` with the last source (`5 min`); no version holds `1 min` to `4 min`, so the burst rebuilt once
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    await build({ root: project.root, files: ['docs/login.md'] });

    await whileWatching(project, async () => {
      for (const minutes of [1, 2, 3, 4, 5]) {
        writeFileSync(project.path('docs/login.md'), LOGIN_SOURCE.replace('15 min', `${minutes} min`));
        await pause(20);
      }
      await pause(2000);
    });

    const html = project.text(PAGE) ?? '';
    expect(html, 'page').toContain('lock for 5 min');
    for (const minutes of [1, 2, 3, 4]) expect(html, 'page').not.toContain(`lock for ${minutes} min`);
    const versions = loginVersions(project);
    expect(versions, 'history versions of docs/login.md').toEqual(['v0001.md', 'v0002.md']);
    expect(project.text('beautyfact/history/docs/login.md/v0001.md'), 'v0001 source').toBe(LOGIN_SOURCE);
    expect(project.text('beautyfact/history/docs/login.md/v0002.md'), 'v0002 source').toBe(LOGIN_SOURCE.replace('15 min', '5 min'));
    for (const version of versions) {
      const saved = project.text(`beautyfact/history/docs/login.md/${version}`) ?? '';
      for (const minutes of [1, 2, 3, 4]) expect(saved, `${version} source`).not.toContain(`lock for ${minutes} min`);
    }
  }, 20_000);
});
