import { mkdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  historyFiles,
  historyFolder,
  historyNames,
  pairs,
  seedVersions,
  writeHistoryConfig,
} from '../support/history.js';
import { runCli } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';

const SOURCE = 'docs/login.md';
const PAGE = pagePathFor(SOURCE);
const EDITED = LOGIN_SOURCE.replace('15 min', '30 min');

describe('History limit, added after the mutation audit', () => {
  it('008-S05-T1.8 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.8 «Oldest version is deleted»: the only version pair is `v0003`, and the four other files keep their bytes
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 1);
    await seedVersions(project, [1, 2]);
    const others = ['draft-v0001.md', 'draft-v0001.html', 'v0001-note.md', 'v0001-note.html'];
    for (const name of others) project.write(`${historyFolder()}/${name}`, `kept ${name}\n`);
    project.write(SOURCE, EDITED);

    await runCli(project, ['build', SOURCE]);

    expect(historyNames(project)).toEqual([...others, ...pairs(3)].sort());
    for (const name of others) expect(project.text(`${historyFolder()}/${name}`), `bytes of ${name}`).toBe(`kept ${name}\n`);
  });

  it('008-S05-T1.9 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.9 «Oldest version is deleted»: the folder holds exactly the pairs `v0002` and `v0003`; no `W-` line; exit 0
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 2);
    await seedVersions(project, [1, 2]);
    project.remove(`${historyFolder()}/v0001.html`);
    project.write(SOURCE, EDITED);

    const run = await runCli(project, ['build', SOURCE]);

    expect(historyNames(project)).toEqual(pairs(2, 3));
    expect(run.lines.filter((line) => line.startsWith('W-'))).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('008-S05-T1.10 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.10 «Oldest version is deleted»: exactly one `W-` line, it starts with `W-history` and names `beautifact/history/docs/login.md/v0001.html`; that folder with its file and `v0001.md` keep their bytes; the pair `v0002` is gone; the pair `v0003` holds the edit; the page holds the edit; exit 0
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 1);
    await seedVersions(project, [1, 2]);
    const blocked = `${historyFolder()}/v0001.html`;
    project.remove(blocked);
    mkdirSync(project.path(blocked));
    project.write(`${blocked}/inner.txt`, 'kept inner\n');
    const inside = project.snapshot(blocked);
    const markdown = project.bytes(`${historyFolder()}/v0001.md`);
    project.write(SOURCE, EDITED);

    const run = await runCli(project, ['build', SOURCE]);

    const warnings = run.lines.filter((line) => line.startsWith('W-'));
    expect(warnings, 'warning lines').toHaveLength(1);
    expect(warnings[0]).toMatch(/^W-history/);
    expect(warnings[0]).toContain('beautifact/history/docs/login.md/v0001.html');
    expect(project.snapshot(blocked), 'the folder and its file').toEqual(inside);
    expect(project.bytes(`${historyFolder()}/v0001.md`), 'bytes of v0001.md').toEqual(markdown);
    expect(historyNames(project)).toEqual(['v0001.html', 'v0001.md', ...pairs(3)]);
    expect(project.text(`${historyFolder()}/v0003.md`)).toBe(EDITED);
    expect(project.text(`${historyFolder()}/v0003.html`)).toContain('30 min');
    expect(project.text(PAGE)).toContain('30 min');
    expect(run.code).toBe(0);
  });

  it('008-S05-T3.3 «No limit keeps every version»', async () => {
    // Test 008-S05-T3.3 «No limit keeps every version»: the folder holds exactly the pair `v0001`, `v0002.html`, and the pair `v0003`; `v0001` and `v0002.html` keep their bytes; `v0003.md` holds the edit
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    await seedVersions(project, [1, 2]);
    project.remove(`${historyFolder()}/v0002.md`);
    const before = historyFiles(project);
    project.write(SOURCE, EDITED);

    await runCli(project, ['build', SOURCE]);

    expect(historyNames(project)).toEqual([...pairs(1, 3), 'v0002.html'].sort());
    const after = historyFiles(project);
    for (const name of ['v0001.html', 'v0001.md', 'v0002.html']) {
      expect(after.get(name), `bytes of ${name}`).toEqual(before.get(name));
    }
    expect(project.text(`${historyFolder()}/v0003.md`)).toBe(EDITED);
  });
});
