import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { logLines } from '../support/outside-root.js';
import { makeProject } from '../support/project.js';
import { HOOK_CONFIG } from '../support/hook.js';
import { buildBfCommand, type BuiltCommand } from '../e2e/support/bf-command.js';
import { startTogether } from '../e2e/support/bf-processes.js';

const IDS = ['k7m2', 'm4q1', 't2n8', 'x8r5', 'p9w3', 'r6v1', 'h6c4', 'd3k8'];
const FILES = IDS.map((_, at) => `docs/f${at + 1}.md`);
const ROUNDS = 5;

/** The ids and their status in `beautifact/ids.json`, or an empty object when it is missing or unreadable. */
function registeredIds(text: string | undefined): Record<string, { status?: string }> {
  try {
    const parsed = JSON.parse(text ?? '') as { ids?: Record<string, { status?: string }> };
    return parsed.ids ?? {};
  } catch {
    return {};
  }
}

describe('Rebuilds at the same time', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('001-S03-T5.2 «Two rebuilds at once keep both ids»', async () => {
    // Test 001-S03-T5.2 «Two rebuilds at once keep both ids»: in every round, `beautifact/ids.json` lists all eight ids as active
    for (let round = 1; round <= ROUNDS; round += 1) {
      const sources = Object.fromEntries(FILES.map((file, at) => [file, `### Requirement: Rule ${at + 1}\n<!-- bf:req ${IDS[at] ?? ''} -->\n`]));
      const project = makeProject(sources, HOOK_CONFIG);

      await startTogether(command, project.root, FILES.map((file) => ['build', file]));

      const ids = registeredIds(project.text('beautifact/ids.json'));
      const active = IDS.filter((id) => ids[id]?.status === 'active');
      expect(active, `active ids in beautifact/ids.json (round ${round})`).toEqual(IDS);
    }
  }, 120_000);

  it('001-S03-T5.3 «Two rebuilds at once keep both ids»', async () => {
    // Test 001-S03-T5.3 «Two rebuilds at once keep both ids»: in every round, `beautifact/ids.json` lists all eight ids as active; `beautifact/build.log` holds eight missing-hint lines, one for each of «Notes 1» to «Notes 8»; no log line names two of them
    const names = FILES.map((_, at) => `Notes ${at + 1}`);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const sources = Object.fromEntries(
        FILES.map((file, at) => [file, `### Requirement: Rule ${at + 1}\n<!-- bf:req ${IDS[at] ?? ''} -->\n\n## ${names[at] ?? ''}\n\nOpen items\n`]),
      );
      const project = makeProject(sources, HOOK_CONFIG);

      await startTogether(command, project.root, FILES.map((file) => ['build', file]));

      const ids = registeredIds(project.text('beautifact/ids.json'));
      const active = IDS.filter((id) => ids[id]?.status === 'active');
      expect(active, `active ids in beautifact/ids.json (round ${round})`).toEqual(IDS);

      const log = logLines(project);
      const missing = log.filter((line) => /missing-hint/i.test(line));
      expect(missing, `missing-hint lines (round ${round})`).toHaveLength(8);
      for (const name of names) {
        expect(missing.filter((line) => line.includes(name)), `missing-hint lines naming «${name}» (round ${round})`).toHaveLength(1);
      }
      const mixed = log.filter((line) => names.filter((name) => line.includes(name)).length > 1);
      expect(mixed, `log lines naming two of them (round ${round})`).toEqual([]);
    }
  }, 120_000);
});
