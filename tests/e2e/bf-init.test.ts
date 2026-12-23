import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { agentQuestion, OTHERS_QUESTION } from '../support/agents.js';
import { OPENSPEC_WATCH } from '../support/project.js';
import { FRESH_INSTALL, LISTED_FILES, makeRoot, MODE_QUESTION, OPENSPEC_QUESTION, readJson } from '../support/install.js';
import { buildBfCommand, type BuiltCommand, type CommandRun } from './support/bf-command.js';
import { runBfWithInput } from './support/bf-processes.js';

const LIMIT_MS = 5_000;

/** Runs `bf <args…>` in `cwd` with stdin left open and no input. Ends it after `limitMs`; a run cut off that way has status `null`. */
function runWithOpenStdin(command: BuiltCommand, cwd: string, args: string[], limitMs: number): Promise<CommandRun> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [command.bin, ...args], { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let cutOff = false;
    const timer = setTimeout(() => {
      cutOff = true;
      child.kill();
    }, limitMs);
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('close', (status) => {
      clearTimeout(timer);
      child.stdin.destroy();
      resolve({ status: cutOff ? null : status, stdout, stderr });
    });
  });
}

describe('bf init, built', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('001-S04-T3.1 «Framework folder is proposed»', () => {
    // Test 001-S04-T3.1 «Framework folder is proposed»: the output holds `Use OpenSpec? [Y/n] ` and then `Mode, auto or manual? [auto] `, followed by the two agent questions; `beautifact/config.json` has `framework` `"openspec"`, `mode` `"auto"`, and `watch` equal to the OpenSpec watch list; the command exits with code 0
    const { root } = makeRoot();

    const run = runBfWithInput(command, root.root, ['init'], '\n\n\n\n');

    const output = `${run.stdout}${run.stderr}`;
    const framework = output.indexOf(OPENSPEC_QUESTION);
    expect(framework, `output holds «${OPENSPEC_QUESTION}»`).toBeGreaterThanOrEqual(0);
    const mode = output.indexOf(MODE_QUESTION, framework + 1);
    expect(mode, `«${MODE_QUESTION}» follows it`).toBeGreaterThan(framework);
    const agent = output.indexOf(agentQuestion('claude'), mode + 1);
    expect(agent, `«${agentQuestion('claude')}» follows it`).toBeGreaterThan(mode);
    expect(output.indexOf(OTHERS_QUESTION, agent + 1), `«${OTHERS_QUESTION}» follows it`).toBeGreaterThan(agent);
    expect(readJson(root, 'beautifact/config.json'), 'beautifact/config.json').toMatchObject({
      framework: 'openspec',
      mode: 'auto',
      watch: OPENSPEC_WATCH,
    });
    expect(run.status, 'exit code').toBe(0);
  }, 60_000);

  it('001-S04-T4.1 «Yes flag writes without questions»', async () => {
    // Test 001-S04-T4.1 «Yes flag writes without questions»: init exits with code 0 within `5 s`, and its output holds neither `[Y/n]` nor `[auto]`; all 17 listed files exist; `beautifact/docs/openspec/changes/001-demo/proposal.html` exists and holds the id `m4q1`; the hook's stdout and stderr are empty, and it exits with code 0
    const { root } = makeRoot();

    const init = await runWithOpenStdin(command, root.root, FRESH_INSTALL, LIMIT_MS);
    const hookInput = JSON.stringify({
      hook_event_name: 'PostToolUse',
      tool_name: 'Write',
      tool_input: { file_path: root.path('openspec/changes/001-demo/proposal.md') },
    });
    const hook = runBfWithInput(command, root.root, ['hook'], hookInput);

    expect(init.status, `init exit code within ${LIMIT_MS} ms`).toBe(0);
    const output = `${init.stdout}${init.stderr}`;
    expect(output, 'init output').not.toContain('[Y/n]');
    expect(output, 'init output').not.toContain('[auto]');
    for (const file of LISTED_FILES) expect(existsSync(root.path(file)), `${file} exists`).toBe(true);
    const page = root.text('beautifact/docs/openspec/changes/001-demo/proposal.html');
    expect(page, 'proposal page is written').toBeTypeOf('string');
    expect(page ?? '', 'proposal page holds the id m4q1').toMatch(/id="m4q1"/);
    expect(hook.stdout, 'hook stdout').toBe('');
    expect(hook.stderr, 'hook stderr').toBe('');
    expect(hook.status, 'hook exit code').toBe(0);
  }, 60_000);
});
