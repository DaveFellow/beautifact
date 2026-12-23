import { lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LISTED_FILES, makeRoot, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';

const CONFIG = 'beautifact/config.json';
const OTHER_FILES = LISTED_FILES.filter((file) => file !== CONFIG);

/** None of the other 16 listed files exists; exactly one output line starts with `E-config`; exit code 0. */
function expectStopped(root: Project, run: SplitRun, label: string): void {
  for (const file of OTHER_FILES) {
    expect(lstatSync(root.path(file), { throwIfNoEntry: false }), `${label}: ${file} is not created`).toBeUndefined();
  }
  expect(run.lines.filter((line) => line.startsWith('E-config')), `${label}: lines starting with E-config`).toHaveLength(1);
  expect(run.code, `${label}: exit code`).toBe(0);
}

describe('Unusable config', () => {
  it('001-S04-T11.2 «Unusable config stops init»', async () => {
    // Test 001-S04-T11.2 «Unusable config stops init»: none of the other 16 listed files is created; the config is unchanged; exactly one line starts with `E-config`, and the command exits with code 0
    const broken = makeRoot().root;
    broken.write(CONFIG, '{');

    const brokenRun = await runBfIn(broken, ['init', '--yes']);

    expect(broken.text(CONFIG), 'broken config text').toBe('{');
    expectStopped(broken, brokenRun, 'broken JSON');

    const folder = makeRoot().root;
    mkdirSync(folder.path(CONFIG), { recursive: true });

    const folderRun = await runBfIn(folder, ['init', '--yes']);

    expect(lstatSync(folder.path(CONFIG)).isDirectory(), 'config is still a folder').toBe(true);
    expect(readdirSync(folder.path(CONFIG)), 'config folder entries').toEqual([]);
    expectStopped(folder, folderRun, 'folder');
  });
});
