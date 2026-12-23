import { realpathSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshWith } from '../support/agents.js';
import { isRecord, linesOf, makeRoot } from '../support/install.js';
import { filledLines, GEMINI_IGNORE, GEMINI_LINES, payload, under } from '../support/read-blocks.js';
import { buildBfCommand, type BuiltCommand, type CommandRun } from './support/bf-command.js';
import { runBfWithInput } from './support/bf-processes.js';

/** Asserts the whole stdout is one line, the exit code is 0, and stderr is empty, and returns that line's JSON. */
function guardAnswer(run: CommandRun, label: string): unknown {
  expect(run.status, `${label}: exit code`).toBe(0);
  expect(run.stdout, `${label}: stdout`).toMatch(/^[^\n]+\n$/);
  expect(run.stderr, `${label}: stderr`).toBe('');
  return JSON.parse(run.stdout) as unknown;
}

describe('Read blocks, built', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('006-S03-T4.1 «A built page is refused»', () => {
    // Test 006-S03-T4.1 «A built page is refused»: Every exit code is 0. The guard's whole stdout is one JSON line: `deny` with a reason, then `allow`. Its stderr is empty.
    const { root } = makeRoot();
    const install = runBfWithInput(command, root.root, freshWith('antigravity'), '');
    expect(install.status, 'install exit code').toBe(0);
    const project = realpathSync(root.root);
    const guard = (path: string): CommandRun =>
      runBfWithInput(command, root.path('.agents'), ['guard'], payload(project, under(project, path)));

    const page = guard('beautifact/docs/a.html');
    const theme = guard('beautifact/themes/default/theme.html');

    const denied = guardAnswer(page, 'the page');
    const reason = isRecord(denied) && typeof denied['reason'] === 'string' ? denied['reason'] : '';
    expect(denied, 'the page: answer').toEqual({ decision: 'deny', reason });
    expect(reason, 'the page: reason').toContain('beautifact/');
    expect(guardAnswer(theme, 'the theme'), 'the theme: answer').toEqual({ decision: 'allow' });
  }, 60_000);

  it('006-S03-T4.2 «Codex gets a hint»', () => {
    // Test 006-S03-T4.2 «Codex gets a hint»: Exit 0, stdout holds one `hint: Codex` line that names `beautifact/`, and `.geminiignore` holds `GEMINI_LINES`.
    const { root } = makeRoot();

    const run = runBfWithInput(command, root.root, freshWith('codex,gemini'), '');

    expect(run.status, 'exit code').toBe(0);
    const hints = linesOf(run.stdout).filter((line) => line.startsWith('hint: Codex'));
    expect(hints, 'hint: Codex lines').toHaveLength(1);
    expect(hints[0], 'the hint').toContain('beautifact/');
    expect(filledLines(root.text(GEMINI_IGNORE)), `${GEMINI_IGNORE} lines`).toEqual(GEMINI_LINES);
  }, 60_000);
});
