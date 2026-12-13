import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FRESH_INSTALL, makeRoot, OPENSPEC_PROJECT, readJson, runBfIn, at } from '../support/install.js';
import { buildBfCommand, type BuiltCommand } from '../e2e/support/bf-command.js';
import { startTogether } from '../e2e/support/bf-processes.js';

const ROUNDS = 5;
const FILES = Array.from({ length: 8 }, (_, index) => `openspec/changes/001-demo/specs/f${index + 1}/spec.md`);

describe('Identify at the same time', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('001-S04-T8.2 «Two rebuilds at once keep both ids»', async () => {
    // Test 001-S04-T8.2 «Two rebuilds at once keep both ids»: in every round, each file's hint holds an id, and the eight ids differ; `beautyfact/ids.json` lists all eight ids; every process exits with code 0
    for (let round = 1; round <= ROUNDS; round += 1) {
      const specs = Object.fromEntries(FILES.map((file, index) => [file, `### Requirement: Rule ${index + 1}\n<!-- bf:req -->\n`]));
      const { root } = makeRoot({ ...OPENSPEC_PROJECT, ...specs });
      await runBfIn(root, FRESH_INSTALL);

      const runs = await startTogether(command, root.root, FILES.map((file) => ['identify', file]));

      const ids = FILES.map((file) => /<!--\s*bf:req\s+([a-z0-9]+)\s*-->/.exec(root.text(file) ?? '')?.[1]);
      expect(ids.every((id) => id !== undefined), `every hint holds an id (round ${round})`).toBe(true);
      expect(new Set(ids).size, `distinct ids (round ${round})`).toBe(FILES.length);
      const registered = at(readJson(root, 'beautyfact/ids.json'), 'ids');
      const listed = Object.keys(typeof registered === 'object' && registered !== null ? registered : {});
      for (const id of ids) expect(listed, `beautyfact/ids.json lists ${id ?? 'no id'} (round ${round})`).toContain(id);
      expect(runs.map((run) => run.status), `exit codes (round ${round})`).toEqual(FILES.map(() => 0));
    }
  }, 300_000);
});
