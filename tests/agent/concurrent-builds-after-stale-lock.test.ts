import { spawnSync } from 'node:child_process';
import { utimesSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { logLines } from '../support/outside-root.js';
import { makeProject } from '../support/project.js';
import { HOOK_CONFIG } from '../support/hook.js';
import { buildBfCommand, type BuiltCommand } from '../e2e/support/bf-command.js';
import { startTogether } from '../e2e/support/bf-processes.js';

const IDS = ['k7m2', 'm4q1', 't2n8', 'x8r5', 'p9w3', 'r6v1', 'h6c4', 'd3k8'];
const FILES = IDS.map((_, at) => `docs/f${at + 1}.md`);
const NAMES = FILES.map((_, at) => `Notes ${at + 1}`);
const ROUNDS = 20;

/** The ids and their status in `beautyfact/ids.json`, or an empty object when it is missing or unreadable. */
function registeredIds(text: string | undefined): Record<string, { status?: string }> {
  try {
    const parsed = JSON.parse(text ?? '') as { ids?: Record<string, { status?: string }> };
    return parsed.ids ?? {};
  } catch {
    return {};
  }
}

describe('Builds at the same time after a stale lock', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('001-S03-T5.15 «Two rebuilds at once keep both ids»', async () => {
    // Test 001-S03-T5.15 «Two rebuilds at once keep both ids»: in every round, `beautyfact/ids.json` lists all eight ids as active. `beautyfact/build.log` holds eight missing-hint lines, one for each of «Notes 1» to «Notes 8». No log line names two of them.
    for (let round = 1; round <= ROUNDS; round += 1) {
      const sources = Object.fromEntries(
        FILES.map((file, at) => [file, `### Requirement: Rule ${at + 1}\n<!-- bf:req ${IDS[at] ?? ''} -->\n\n## ${NAMES[at] ?? ''}\n\nOpen items\n`]),
      );
      const project = makeProject(sources, HOOK_CONFIG);
      const ended = spawnSync(process.execPath, ['-e', '']);
      writeFileSync(project.path('beautyfact/.lock'), String(ended.pid));
      const hourAgo = new Date(Date.now() - 3_600_000);
      utimesSync(project.path('beautyfact/.lock'), hourAgo, hourAgo);

      await startTogether(command, project.root, FILES.map((file) => ['build', file]));

      const ids = registeredIds(project.text('beautyfact/ids.json'));
      const active = IDS.filter((id) => ids[id]?.status === 'active');
      expect(active, `active ids in beautyfact/ids.json (round ${round})`).toEqual(IDS);

      const log = logLines(project);
      const missing = log.filter((line) => /missing-hint/i.test(line));
      expect(missing, `missing-hint lines (round ${round})`).toHaveLength(8);
      for (const name of NAMES) {
        expect(missing.filter((line) => line.includes(name)), `missing-hint lines naming «${name}» (round ${round})`).toHaveLength(1);
      }
      const mixed = log.filter((line) => NAMES.filter((name) => line.includes(name)).length > 1);
      expect(mixed, `log lines naming two of them (round ${round})`).toEqual([]);
    }
  }, 300_000);
});
