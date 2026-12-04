// Runs `bf hook` with a tool call on stdin, reads its prompt, and waits on the watcher. Test support only.
import { expect } from 'vitest';
import { main } from '../../src/cli.js';
import type { Config } from '../../src/index.js';
import { SHARED_CONFIG, type Project } from './project.js';
import type { SplitRun } from './split-run.js';

/** The slice 3 config: the `specs.md` §7 example watching `docs/*.md`, mode auto, and no practice check. */
export const HOOK_CONFIG: Config = { ...SHARED_CONFIG, mode: 'auto', practice: [], watch: ['docs/*.md'] };

/** The slice 3 config with `practice` set to `["must-task"]`. */
export const MUST_TASK_CONFIG: Config = { ...HOOK_CONFIG, practice: ['must-task'] };

/** Source P: exactly one practice miss (`k7m2`) when `practice` is `["must-task"]`. */
export const SOURCE_P = `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req.must k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req.should x8r5 -->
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

/** Runs `bf hook` from the project root with `input` on stdin. */
export async function runHook(project: Project, input: string): Promise<SplitRun> {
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

/**
 * The prompt of a Claude Code run: stdout is exactly one JSON object
 * `{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"<prompt>"}}`.
 */
export function claudePrompt(run: SplitRun): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdoutOf(run));
  } catch {
    parsed = undefined;
  }
  expect(parsed, 'stdout is one JSON object').toBeTypeOf('object');
  expect(Object.keys(parsed ?? {}), 'top-level keys of stdout').toEqual(['hookSpecificOutput']);
  const output = (parsed as { hookSpecificOutput?: unknown }).hookSpecificOutput;
  expect(output, 'hookSpecificOutput').toBeTypeOf('object');
  const { hookEventName, additionalContext } = (output ?? {}) as { hookEventName?: unknown; additionalContext?: unknown };
  expect(hookEventName, 'hookEventName').toBe('PostToolUse');
  expect(additionalContext, 'additionalContext').toBeTypeOf('string');
  return typeof additionalContext === 'string' ? additionalContext : '';
}

/** LF, CR, U+2028, and U+2029. */
const LINE_BREAK = new RegExp(['\\r\\n', '\\n', '\\r', '\\u2028', '\\u2029'].join('|'));

/** The prompt split into lines at every line break: LF, CR, U+2028, and U+2029. Empty lines are dropped. */
export function promptLines(prompt: string): string[] {
  return prompt.split(LINE_BREAK).filter((line) => line.trim() !== '');
}

/** The first line of the prompt. */
export function firstLine(prompt: string): string {
  return promptLines(prompt)[0] ?? '';
}

/** The block lines of the prompt: every line after the first. */
export function blockLines(prompt: string): string[] {
  return promptLines(prompt).slice(1);
}

const JSON_STRING = /"(?:[^"\\]|\\.)*"/g;

/** The last JSON string on a block line, parsed, or undefined when the line holds none. */
export function quotedText(line: string): string | undefined {
  const found = line.match(JSON_STRING);
  const last = found?.at(-1);
  if (last === undefined) return undefined;
  try {
    return JSON.parse(last) as string;
  } catch {
    return undefined;
  }
}

/** The block line with its last JSON string taken out: what lies outside the quotes. */
export function outsideQuotes(line: string): string {
  const found = line.match(JSON_STRING);
  const last = found?.at(-1);
  if (last === undefined) return line;
  const at = line.lastIndexOf(last);
  return `${line.slice(0, at)}${line.slice(at + last.length)}`;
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
