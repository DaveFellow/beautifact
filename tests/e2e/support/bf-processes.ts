// Runs the built `bf` command with stdin, and several at once as separate processes. Test support only.
import { spawn, spawnSync } from 'node:child_process';
import type { BuiltCommand, CommandRun } from './bf-command.js';

/**
 * Runs `bf <args…>` in `cwd` with `input` on stdin, and waits for it to end. `CLAUDE_PROJECT_DIR` is `projectDir`, and is
 * removed without one.
 */
export function runBfWithInput(command: BuiltCommand, cwd: string, args: string[], input: string, projectDir?: string): CommandRun {
  const env = { ...process.env };
  delete env['CLAUDE_PROJECT_DIR'];
  if (projectDir !== undefined) env['CLAUDE_PROJECT_DIR'] = projectDir;
  const run = spawnSync(process.execPath, [command.bin, ...args], { cwd, env, input, encoding: 'utf8', timeout: 30_000 });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** Starts `bf <args…>` in `cwd` as its own process. Resolves when it ends. */
export function startBf(command: BuiltCommand, cwd: string, args: string[]): Promise<CommandRun> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [command.bin, ...args], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      resolve({ status: null, stdout, stderr: `${stderr}${error.message}` });
    });
    child.on('close', (status) => {
      resolve({ status, stdout, stderr });
    });
  });
}

/** Starts every run at once, each in its own process, and waits for all of them. */
export function startTogether(command: BuiltCommand, cwd: string, runs: string[][]): Promise<CommandRun[]> {
  return Promise.all(runs.map((args) => startBf(command, cwd, args)));
}
