// Runs `bf hook` with a tool call on stdin, and waits on the watcher. Test support only.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, onTestFinished, vi } from 'vitest';
import { main } from '../../src/cli.js';
import type { Config } from '../../src/index.js';
import type { CommandRun } from '../e2e/support/bf-command.js';
import { SHARED_CONFIG, type Project } from './project.js';
import type { SplitRun } from './split-run.js';

/** The slice 3 config: the `specs.md` §7 example watching `docs/*.md`, mode auto. */
export const HOOK_CONFIG: Config = { ...SHARED_CONFIG, mode: 'auto', watch: ['docs/*.md'] };

/** Source P: two requirements under `## Login`. */
export const SOURCE_P = `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req x8r5 -->
WHEN 30 min pass THE SYSTEM SHALL end the session
`;

/** A top-level heading with no hint, added after a source. */
export const NOTES_TAIL = `
## Notes

Open items
`;

/** The Claude Code call: `PostToolUse` for `tool` on `filePath`. */
export function claudeCall(filePath: unknown, tool = 'Write'): string {
  return JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: tool, tool_input: { file_path: filePath, content: '…' } });
}

/** The Cursor edit: `afterFileEdit` on `filePath`. */
export function cursorEdit(filePath: string): string {
  return JSON.stringify({ hook_event_name: 'afterFileEdit', file_path: filePath, edits: [{ old_string: '15 min', new_string: '30 min' }] });
}

/** The Cursor call: `postToolUse` for `tool` on `filePath`. */
export function cursorCall(filePath: string, tool = 'StrReplace'): string {
  return JSON.stringify({ hook_event_name: 'postToolUse', tool_name: tool, tool_input: { file_path: filePath } });
}

/**
 * Runs `bf hook` from the project root with `input` on stdin. `CLAUDE_PROJECT_DIR` is `projectDir`, and is removed
 * without one. It is restored when the test ends.
 */
export async function runHook(project: Project, input: string, projectDir?: string): Promise<SplitRun> {
  vi.stubEnv('CLAUDE_PROJECT_DIR', projectDir);
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
  const out: string[] = [];
  const err: string[] = [];
  const lines: string[] = [];
  const code = await main(['hook'], {
    cwd: project.root,
    out: (line) => {
      out.push(line);
      lines.push(line);
    },
    err: (line) => {
      err.push(line);
      lines.push(line);
    },
    stdin: () => Promise.resolve(input),
  });
  return { code, out, err, lines };
}

/** A hook as the Claude Code settings write it: a program and its arguments. */
export interface WrittenHook {
  command: string;
  args: string[];
}

/** The program and arguments of the first `hooks.PostToolUse` hook in `.claude/settings.json`. */
export function writtenClaudeHook(root: Project): WrittenHook {
  const settings = JSON.parse(readFileSync(root.path('.claude/settings.json'), 'utf8')) as {
    hooks?: { PostToolUse?: { hooks?: { command?: unknown; args?: unknown }[] }[] };
  };
  const hook = settings.hooks?.PostToolUse?.[0]?.hooks?.[0];
  const args: unknown[] = Array.isArray(hook?.args) ? hook.args : [];
  return {
    command: typeof hook?.command === 'string' ? hook.command : '',
    args: args.filter((arg): arg is string => typeof arg === 'string'),
  };
}

/**
 * Runs `hook` as Claude Code does: without a shell, from `cwd`, with the root in place of `${CLAUDE_PROJECT_DIR}` in
 * `args` and in the environment. `input` goes on stdin.
 */
export function runAsClaudeCode(
  hook: WrittenHook,
  root: Project,
  cwd: string,
  input: string,
  env: NodeJS.ProcessEnv = process.env,
): CommandRun {
  const args = hook.args.map((arg) => arg.replaceAll('${CLAUDE_PROJECT_DIR}', root.root));
  const run = spawnSync(hook.command, args, {
    cwd,
    env: { ...env, CLAUDE_PROJECT_DIR: root.root },
    input,
    shell: false,
    encoding: 'utf8',
    timeout: 30_000,
  });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** The whole standard output of a run. */
export function stdoutOf(run: SplitRun): string {
  return run.out.join('\n');
}

/** Asserts no agent output: stdout and stderr are both empty, and the exit code is 0. */
export function expectNoAgentOutput(run: SplitRun, label = 'hook'): void {
  expect(run.err, `stderr (${label})`).toEqual([]);
  expect(stdoutOf(run), `stdout (${label})`).toBe('');
  expect(run.code, `exit code (${label})`).toBe(0);
}

/** Polls `check` every 20 ms until it is true or `ms` pass. Resolves to the last result. */
export async function waitFor(check: () => boolean, ms = 2000): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return true;
    await pause(20);
  }
  return check();
}

export function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
