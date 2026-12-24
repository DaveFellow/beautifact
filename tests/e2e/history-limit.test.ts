import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { historyFiles, historyFolder, historyNames, pairs, range, seedVersions, writeHistoryConfig } from '../support/history.js';
import { makeRoot, readJson } from '../support/install.js';
import { LOGIN_SOURCE, makeProject } from '../support/project.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const SOURCE = 'docs/login.md';
const EDITED = LOGIN_SOURCE.replace('15 min', '30 min');

let command: BuiltCommand;

beforeAll(() => {
  command = buildBfCommand();
}, 120_000);

afterAll(() => {
  command.dispose();
});

/** The printed lines of one output stream. */
const linesOf = (text: string): string[] => text.split('\n').filter((line) => line !== '');

describe('History limit, built command', () => {
  it('008-S05-T1.1 «Oldest version is deleted»', async () => {
    // Test 008-S05-T1.1 «Oldest version is deleted»: exit 0; the folder holds exactly the pairs `v0002` to `v0016`; `v0016.md` holds the edit; no output line names the history
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 15);
    await seedVersions(project, range(1, 15));
    const before = historyFiles(project);
    project.write(SOURCE, EDITED);

    const run = runBf(command, project.root, ['build', SOURCE]);

    expect(run.status, run.stderr).toBe(0);
    expect(historyNames(project)).toEqual(pairs(...range(2, 16)));
    expect(project.text(`${historyFolder()}/v0016.md`)).toBe(EDITED);
    const after = historyFiles(project);
    for (const name of pairs(...range(2, 15))) expect(after.get(name), `bytes of ${name}`).toEqual(before.get(name));
    expect(linesOf(run.stdout + run.stderr).filter((line) => line.includes('history'))).toEqual([]);
  });

  it('008-S05-T5.1 «New project gets a limit»', () => {
    // Test 008-S05-T5.1 «New project gets a limit»: exit 0; `beautifact/config.json` parses, and `history` is the number `15`
    const { root } = makeRoot();

    const run = runBf(command, root.root, ['init', '--framework', 'openspec', '--mode', 'manual', '--agents', 'claude', '--yes']);

    expect(run.status, run.stderr).toBe(0);
    expect(readJson(root, 'beautifact/config.json')).toMatchObject({ history: 15 });
  });

  it('008-S05-T6.1 «Deleted version cannot be compared»', () => {
    // Test 008-S05-T6.1 «Deleted version cannot be compared»: exit 1; the error stream is exactly one line that names `v0001`; the standard output is empty; no file changes
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 1);
    runBf(command, project.root, ['build', SOURCE]);
    project.write(SOURCE, EDITED);
    runBf(command, project.root, ['build', SOURCE]);
    const before = project.snapshot();

    const run = runBf(command, project.root, ['diff', SOURCE, '--from', 'v0001']);

    expect(run.status).toBe(1);
    expect(linesOf(run.stderr), 'error lines').toHaveLength(1);
    expect(run.stderr).toContain('v0001');
    expect(run.stdout).toBe('');
    expect(project.snapshot()).toEqual(before);
  });
});
