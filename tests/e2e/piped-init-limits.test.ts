import { spawn } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { rootTree, savedAgents } from '../support/agents.js';
import { makeRoot } from '../support/install.js';
import { buildBfCommand, type BuiltCommand, type CommandRun } from './support/bf-command.js';

interface PipedRun extends CommandRun {
  /** How long the command ran, in real time. */
  ms: number;
  /** True when this test never closed the pipe. */
  open: boolean;
}

/** Runs `bf init` with `input` on a pipe that stays open. A run still going after `limitMs` is ended, with status `null`. */
function runOnOpenPipe(command: BuiltCommand, cwd: string, input: string, limitMs: number): Promise<PipedRun> {
  return new Promise((resolve) => {
    const startedAt = performance.now();
    const child = spawn(process.execPath, [command.bin, 'init'], { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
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
    child.stdin.on('error', () => undefined);
    if (input !== '') child.stdin.write(input);
    child.on('exit', () => {
      const ms = performance.now() - startedAt;
      const open = !child.stdin.writableEnded;
      clearTimeout(timer);
      child.on('close', () => resolve({ status: cutOff ? null : child.exitCode, stdout, stderr, ms, open }));
    });
  });
}

describe('bf init on a pipe, built', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('008-S08-T5.1 «Pipe that stays open»', async () => {
    // Test 008-S08-T5.1 «Pipe that stays open»: exit 0 within 10 s, with the pipe still open; config `agents` is `["codex","gemini"]`
    const { root } = makeRoot();

    const run = await runOnOpenPipe(command, root.root, 'y\nauto\ncodex\ngemini\n', 10_000);

    expect(run.status, 'exit code (null: still running after 10 s, ended)').toBe(0);
    expect(run.open, 'the pipe is still open').toBe(true);
    expect(savedAgents(root), 'saved agents').toEqual(['codex', 'gemini']);
  }, 30_000);

  it('008-S08-T5.2 «Silent pipe»', async () => {
    // Test 008-S08-T5.2 «Silent pipe»: exit 1 after at least 29 s and at most 45 s; nothing is written; exactly one stderr line, which names `--framework`, `--mode`, `--agents`, and `--yes`
    const { root } = makeRoot();
    const before = rootTree(root);

    const run = await runOnOpenPipe(command, root.root, '', 50_000);

    expect(run.status, 'exit code (null: still running after 50 s, ended)').toBe(1);
    expect(run.ms, 'runs at least 29 s').toBeGreaterThanOrEqual(29_000);
    expect(run.ms, 'runs at most 45 s').toBeLessThanOrEqual(45_000);
    expect(rootTree(root), 'nothing is written').toEqual(before);
    const lines = run.stderr.split('\n').filter((line) => line.trim() !== '');
    expect(lines, 'stderr lines').toHaveLength(1);
    for (const flag of ['--framework', '--mode', '--agents', '--yes']) expect(lines[0], `it names ${flag}`).toContain(flag);
  }, 90_000);
});
