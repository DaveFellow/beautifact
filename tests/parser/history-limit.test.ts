import { renameSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import {
  historyFiles,
  historyFolder,
  historyNames,
  pairs,
  range,
  seedVersions,
  writeHistoryConfig,
} from '../support/history.js';
import { runBfIn } from '../support/install.js';
import { isSymlink, link, linkTarget, makeNestedProject, runCli } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project } from '../support/project.js';

const SOURCE = 'docs/login.md';
const PAGE = pagePathFor(SOURCE);
const EDITED = LOGIN_SOURCE.replace('15 min', '30 min');

/** The source with its own lock time, so each edit has its own text. */
const lockedFor = (minutes: number): string => LOGIN_SOURCE.replace('15 min', `${minutes} min`);

/** Changes the source, then builds it. That saves one new version. */
async function buildEdit(project: Project, text = EDITED): Promise<void> {
  project.write(SOURCE, text);
  await build({ root: project.root, files: [SOURCE] });
}

/** Asserts every file of `before` that the folder still holds has its earlier bytes. */
function expectEarlierBytes(project: Project, before: Map<string, Buffer>, source = SOURCE): void {
  for (const [name, bytes] of historyFiles(project, source)) {
    const earlier = before.get(name);
    if (earlier !== undefined) expect(bytes, `bytes of ${name}`).toEqual(earlier);
  }
}

describe('History limit', () => {
  it('008-S05-T1.2 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.2 «Oldest version is deleted»: after the last build the folder holds exactly the pairs `v0003` and `v0004`, with the third and the fourth text
    const project = makeProject({ [SOURCE]: lockedFor(1) });
    writeHistoryConfig(project, 2);

    await build({ root: project.root, files: [SOURCE] });
    for (const minutes of [2, 3, 4]) await buildEdit(project, lockedFor(minutes));

    expect(historyNames(project)).toEqual(pairs(3, 4));
    expect(project.text(`${historyFolder()}/v0003.md`)).toBe(lockedFor(3));
    expect(project.text(`${historyFolder()}/v0004.md`)).toBe(lockedFor(4));
  });

  it('008-S05-T1.3 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.3 «Oldest version is deleted»: `docs/login.md` keeps only the pair `v0004`; `docs/a.md` keeps its three pairs
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE, 'docs/a.md': '## Notes\n<!-- bf:sec a1b2 -->\nSome notes.\n' });
    writeHistoryConfig(project, 1);
    await seedVersions(project, [1, 2, 3], 'docs/a.md');
    await seedVersions(project, [1, 2, 3]);
    const other = historyFiles(project, 'docs/a.md');

    await buildEdit(project);

    expect(historyNames(project)).toEqual(pairs(4));
    expect(project.text(`${historyFolder()}/v0004.md`)).toBe(EDITED);
    expect(historyNames(project, 'docs/a.md')).toEqual(pairs(1, 2, 3));
    expectEarlierBytes(project, other, 'docs/a.md');
  });

  it('008-S05-T1.4 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.4 «Oldest version is deleted»: the folder holds exactly the pairs `v10000` and `v10001`, with the first and the second edit; the last build saves nothing
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 2);
    await seedVersions(project, [9998, 9999]);

    await buildEdit(project, lockedFor(30));
    await buildEdit(project, lockedFor(45));
    const saved = historyFiles(project);
    await build({ root: project.root, files: [SOURCE] });

    expect(historyNames(project)).toEqual(pairs(10000, 10001));
    expect(project.text(`${historyFolder()}/v10000.md`)).toBe(lockedFor(30));
    expect(project.text(`${historyFolder()}/v10001.md`)).toBe(lockedFor(45));
    expect(historyFiles(project)).toEqual(saved);
  });

  it('008-S05-T1.5 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.5 «Oldest version is deleted»: every file in the outside folder is unchanged, the page holds the edit, exactly one warning line names `beautifact/history`, exit 0
    const { parent, project } = makeNestedProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 1);
    await seedVersions(project, [1, 2, 3]);
    renameSync(project.path('beautifact/history'), parent.path('victim'));
    symlinkSync(parent.path('victim'), project.path('beautifact/history'), 'dir');
    const outside = parent.snapshot('victim');
    expect(outside.size, 'files in the outside folder').toBe(6);
    project.write(SOURCE, EDITED);

    const run = await runCli(project, ['build', SOURCE]);

    expect(parent.snapshot('victim')).toEqual(outside);
    expect(project.text(PAGE)).toContain('30 min');
    const warnings = run.lines.filter((line) => line.startsWith('W-'));
    expect(warnings, 'warning lines').toHaveLength(1);
    expect(warnings[0]).toContain('beautifact/history');
    expect(run.code).toBe(0);
  });

  it('008-S05-T1.6 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.6 «Oldest version is deleted»: the link, its target, and the other file of `v0001` stay; the pair `v0002` is gone; `v0003` and `v0004` stay; one `W-` line names the link; exit 0. Once with `v0001.md` as the link, once with `v0001.html`
    for (const name of ['v0001.md', 'v0001.html']) {
      const { parent, project } = makeNestedProject({ [SOURCE]: LOGIN_SOURCE }, { 'outside.md': '# Outside\n' });
      writeHistoryConfig(project, 2);
      await seedVersions(project, [1, 2, 3]);
      const linked = `${historyFolder()}/${name}`;
      project.remove(linked);
      link(project, linked, parent.path('outside.md'));
      const target = linkTarget(project, linked);
      const before = historyFiles(project);
      project.write(SOURCE, EDITED);

      const run = await runCli(project, ['build', SOURCE]);

      expect(historyNames(project), `versions with ${name} linked`).toEqual(['v0001.html', 'v0001.md', ...pairs(3, 4)]);
      expect(isSymlink(project, linked), `${name} is still a symlink`).toBe(true);
      expect(linkTarget(project, linked), `target of ${name}`).toBe(target);
      expect(parent.text('outside.md'), `file behind ${name}`).toBe('# Outside\n');
      expectEarlierBytes(project, before);
      const named = run.lines.filter((line) => line.includes(name));
      expect(named, `lines naming ${name}`).toHaveLength(1);
      expect(named[0], `line naming ${name}`).toMatch(/^W-/);
      expect(run.code, `exit code with ${name} linked`).toBe(0);
    }
  });

  it('008-S05-T1.7 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.7 «Oldest version is deleted»: the only pair is `v0003`, and the three other files keep their bytes
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 1);
    await seedVersions(project, [1, 2]);
    for (const name of ['notes.md', 'v1.md', 'v0001.md.bak']) project.write(`${historyFolder()}/${name}`, `kept ${name}\n`);
    const before = historyFiles(project);

    await buildEdit(project);

    expect(historyNames(project)).toEqual(['notes.md', 'v0001.md.bak', ...pairs(3), 'v1.md']);
    expectEarlierBytes(project, before);
  });

  it('008-S05-T2.1 «A lower limit applies at the next save»', async () => {
    // Test 008-S05-T2.1 «A lower limit applies at the next save»: after the first build all 20 pairs are there; after the second, exactly the pairs `v0017` to `v0021`
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    await seedVersions(project, range(1, 20));
    const before = historyFiles(project);
    writeHistoryConfig(project, 5);

    await build({ root: project.root, files: [SOURCE] });

    expect(historyNames(project), 'after the build with no edit').toEqual(pairs(...range(1, 20)));

    await buildEdit(project);

    expect(historyNames(project), 'after the build of an edit').toEqual(pairs(...range(17, 21)));
    expectEarlierBytes(project, before);
  });

  it('008-S05-T3.1 «No limit keeps every version»', async () => {
    // Test 008-S05-T3.1 «No limit keeps every version»: exactly the 31 pairs `v0001` to `v0031`, and no output line names `history`
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    await seedVersions(project, range(1, 30));
    const before = historyFiles(project);
    project.write(SOURCE, EDITED);

    const run = await runBfIn(project, ['build', SOURCE]);

    expect(historyNames(project)).toEqual(pairs(...range(1, 31)));
    expectEarlierBytes(project, before);
    expect(run.lines.filter((line) => line.includes('history'))).toEqual([]);
  });

  it('008-S05-T3.2 «No limit keeps every version»', async () => {
    // Test 008-S05-T3.2 «No limit keeps every version»: exactly the pairs `v0003`, `v0005`, and `v0006`; the first two keep their bytes
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    await seedVersions(project, [3, 5]);
    const before = historyFiles(project);

    await buildEdit(project);

    expect(historyNames(project)).toEqual(pairs(3, 5, 6));
    expectEarlierBytes(project, before);
    expect(project.text(`${historyFolder()}/v0006.md`)).toBe(EDITED);
  });

  it('008-S05-T4.1 «Unusable limit deletes nothing»', async () => {
    // Test 008-S05-T4.1 «Unusable limit deletes nothing»: exactly one `W-` line names `beautifact/config.json`, `history`, and that line number; the pairs `v0001` to `v0021` are there; the page holds the edit; exit 0
    for (const value of ['0', '-1', '2.5', '"15"', 'null', 'true', '[5]']) {
      const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
      // The `history` key is on line 7. The word also sits in a watch pattern on line 5.
      project.write(
        'beautifact/config.json',
        `{\n  "mode": "auto",\n  "watch": [\n    "docs/*.md",\n    "history/*.md"\n  ],\n  "history": ${value}\n}\n`,
      );
      await seedVersions(project, range(1, 20));
      const before = historyFiles(project);
      project.write(SOURCE, EDITED);

      const run = await runCli(project, ['build', SOURCE]);

      const warnings = run.lines.filter((line) => line.startsWith('W-'));
      expect(warnings, `warning lines for ${value}`).toHaveLength(1);
      expect(warnings[0], `warning line for ${value}`).toContain('beautifact/config.json:7');
      expect(warnings[0], `warning line for ${value}`).toContain('history');
      expect(historyNames(project), `versions for ${value}`).toEqual(pairs(...range(1, 21)));
      expectEarlierBytes(project, before);
      expect(project.text(PAGE), `page for ${value}`).toContain('30 min');
      expect(run.code, `exit code for ${value}`).toBe(0);
    }
  });

  it('008-S05-T6.2 «Deleted version cannot be compared»', async () => {
    // Test 008-S05-T6.2 «Deleted version cannot be compared»: the first prints `k7m2 changed`, exit 0; the second prints no classification, exit 0; the third prints one error line, exit 1
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 2);
    await seedVersions(project, [9998, 9999]);
    await buildEdit(project);

    const latest = await runBfIn(project, ['diff', SOURCE]);
    const fromNewest = await runBfIn(project, ['diff', SOURCE, '--from', 'v10000']);
    const fromDeleted = await runBfIn(project, ['diff', SOURCE, '--from', 'v9998']);

    expect(latest.out).toEqual(['k7m2 changed']);
    expect(latest.err).toEqual([]);
    expect(latest.code).toBe(0);
    expect(fromNewest.lines).toEqual([]);
    expect(fromNewest.code).toBe(0);
    expect(fromDeleted.out).toEqual([]);
    expect(fromDeleted.err).toHaveLength(1);
    expect(fromDeleted.err[0]).toContain('v9998');
    expect(fromDeleted.code).toBe(1);
  });
});
