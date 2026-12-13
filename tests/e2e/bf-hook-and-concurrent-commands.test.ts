import { readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project } from '../support/project.js';
import { claudeCall, HOOK_CONFIG } from '../support/hook.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';
import { runBfWithInput, startTogether } from './support/bf-processes.js';

const PAGE = pagePathFor('docs/login.md');
const ROUNDS = 5;

/** The files in the history folder of `docs/login.md`, sorted. */
function historyFiles(project: Project): string[] {
  try {
    return readdirSync(project.path('beautifact/history/docs/login.md')).sort();
  } catch {
    return [];
  }
}

describe('The built bf command, slice 3', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('001-S03-T1.1 «Watched write rebuilds with no agent output»', () => {
    // Test 001-S03-T1.1 «Watched write rebuilds with no agent output»: `beautifact/docs/docs/login.html` exists and holds the ids `m4q1`, `k7m2`, and `t2n8`; no agent output; the bytes of `docs/login.md` are unchanged
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const before = project.bytes('docs/login.md');

    const run = runBfWithInput(command, project.root, ['hook'], claudeCall(project.path('docs/login.md')));

    expect(project.bytes(PAGE), `${PAGE} exists`).toBeDefined();
    const page = project.page();
    for (const id of ['m4q1', 'k7m2', 't2n8']) expect(page.find(id), `element with id ${id}`).toBeDefined();
    expect(run.stdout, 'stdout').toBe('');
    expect(run.stderr, 'stderr').toBe('');
    expect(run.status, 'exit code').toBe(0);
    expect(project.bytes('docs/login.md'), 'bytes of docs/login.md').toEqual(before);
  }, 30_000);

  it('001-S03-T5.1 «Two rebuilds at once keep both ids»', async () => {
    // Test 001-S03-T5.1 «Two rebuilds at once keep both ids»: in every round, each file's hint holds an id, and the eight ids differ; `beautifact/ids.json` lists all eight ids; every process exits with code 0
    const files = Array.from({ length: 8 }, (_, at) => `docs/f${at + 1}.md`);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const sources = Object.fromEntries(files.map((file, at) => [file, `### Requirement: Rule ${at + 1}\n<!-- bf:req -->\n`]));
      const project = makeProject(sources, HOOK_CONFIG);

      const runs = await startTogether(command, project.root, files.map((file) => ['identify', file]));

      const ids = files.map((file) => /<!-- bf:req ([A-Za-z0-9_-]+) -->/.exec(project.text(file) ?? '')?.[1]);
      expect(ids.filter((id) => id === undefined), `files whose hint holds no id (round ${round})`).toEqual([]);
      expect(new Set(ids).size, `distinct ids (round ${round})`).toBe(8);
      let registered: Record<string, unknown> = {};
      try {
        registered = (JSON.parse(project.text('beautifact/ids.json') ?? '') as { ids?: Record<string, unknown> }).ids ?? {};
      } catch {
        registered = {};
      }
      expect(ids.filter((id) => id !== undefined && !Object.hasOwn(registered, id)), `ids missing from beautifact/ids.json (round ${round})`).toEqual([]);
      expect(runs.map((run) => run.status), `exit codes (round ${round})`).toEqual(files.map(() => 0));
    }
  }, 120_000);

  it('001-S03-T5.4 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S03-T5.4 «Two rebuilds at once keep both history versions»: in every round, after the two sequential builds history for `docs/login.md` holds `v0001` and `v0002`; after the two concurrent builds it holds exactly `v0001`, `v0002`, and `v0003`, and no `v0004`; `v0001` still holds the `15 min` source and its page; `v0002` holds the `20 min` source and its page; `v0003` holds the `30 min` source and its page; the page holds `30 min`, and both processes exit with code 0
    const twenty = LOGIN_SOURCE.replace('15 min', '20 min');
    const thirty = LOGIN_SOURCE.replace('15 min', '30 min');
    for (let round = 1; round <= ROUNDS; round += 1) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
      runBf(command, project.root, ['build', 'docs/login.md']);
      project.write('docs/login.md', twenty);
      runBf(command, project.root, ['build', 'docs/login.md']);
      const sequential = historyFiles(project).filter((name) => /^v\d+\.md$/.test(name));
      expect(sequential, `history versions after the sequential builds (round ${round})`).toEqual(['v0001.md', 'v0002.md']);
      project.write('docs/login.md', thirty);

      const runs = await startTogether(command, project.root, [['build', 'docs/login.md'], ['build', 'docs/login.md']]);

      const versions = historyFiles(project).filter((name) => /^v\d+\.md$/.test(name));
      expect(versions, `history versions (round ${round})`).toEqual(['v0001.md', 'v0002.md', 'v0003.md']);
      expect(project.text('beautifact/history/docs/login.md/v0001.md'), `v0001 source (round ${round})`).toBe(LOGIN_SOURCE);
      expect(project.text('beautifact/history/docs/login.md/v0001.html') ?? '', `v0001 page (round ${round})`).toContain('15 min');
      expect(project.text('beautifact/history/docs/login.md/v0002.md'), `v0002 source (round ${round})`).toBe(twenty);
      expect(project.text('beautifact/history/docs/login.md/v0002.html') ?? '', `v0002 page (round ${round})`).toContain('20 min');
      expect(project.text('beautifact/history/docs/login.md/v0003.md'), `v0003 source (round ${round})`).toBe(thirty);
      expect(project.text('beautifact/history/docs/login.md/v0003.html') ?? '', `v0003 page (round ${round})`).toContain('30 min');
      expect(project.text(PAGE) ?? '', `page (round ${round})`).toContain('30 min');
      expect(runs.map((run) => run.status), `exit codes (round ${round})`).toEqual([0, 0]);
    }
  }, 120_000);
});
