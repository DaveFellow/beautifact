// Read blocks: what init adds for each agent, Antigravity's payload, and readers for `bf guard`'s answer. Test support only.
import { mkdirSync } from 'node:fs';
import { sep } from 'node:path';
import { expect } from 'vitest';
import { isRecord, linesOf, makeRoot, runBfIn } from './install.js';
import { Project, SHARED_CONFIG } from './project.js';
import type { SplitRun } from './split-run.js';

export const GEMINI_IGNORE = '.geminiignore';
export const OPENCODE_CONFIG = 'opencode.json';
export const ANTIGRAVITY_HOOKS = '.agents/hooks.json';

/** The lines init adds to `.geminiignore`, in order. */
export const GEMINI_LINES: readonly string[] = ['beautifact/*', '!beautifact/themes/'];

/** The rules init adds to `opencode.json`: the deny first, because the last match wins. */
export const OPENCODE_RULES = [
  { action: 'read', resource: 'beautifact/*', effect: 'deny' },
  { action: 'read', resource: 'beautifact/themes/*', effect: 'allow' },
] as const;

/** The entry init adds under `beautifact` › `PreToolUse` in `.agents/hooks.json`. */
export const GUARD_ENTRY = { matcher: 'read_file', hooks: [{ type: 'command', command: 'node ../node_modules/beautifact/dist/bin.js guard', timeout: 10 }] };

/** The non-empty lines of a text. */
export const filledLines = (text: string | undefined): string[] => linesOf(text).filter((line) => line !== '');

/** `<root>/<path>` with the system's separators. The text is joined as it is, so a `..` in `path` stays. */
export const under = (root: string, path: string): string => [root, ...path.split('/')].join(sep);

/** Antigravity's stdin object for one tool call, as JSON text. */
export function payload(root: string, path: unknown, tool = 'read_file', lastUserInput = 'read the file'): string {
  return JSON.stringify({
    toolCall: { name: tool, args: { Path: path } },
    cwd: root,
    workspacePaths: [root],
    hookEventName: 'PreToolUse',
    lastUserInput,
  });
}

/** A fresh project that holds the `.agents/` folder, which is where Antigravity starts the hook. */
export function guardProject(): Project {
  const { root } = makeRoot();
  mkdirSync(root.path('.agents'));
  return root;
}

/** Runs `bf guard` in-process with working folder `<root>/.agents` and `input` on stdin. */
export const guardRun = (root: Project, input: string): Promise<SplitRun> =>
  runBfIn(new Project(root.path('.agents'), SHARED_CONFIG), ['guard'], input);

/** The one JSON value on stdout. Asserts stdout is exactly one line and the exit code is 0. */
function answer(run: SplitRun, label: string): unknown {
  expect(run.out, `${label}: stdout lines`).toHaveLength(1);
  const line = run.out[0] ?? '';
  expect(line, `${label}: the stdout line`).not.toContain('\n');
  expect(run.code, `${label}: exit code`).toBe(0);
  return JSON.parse(line) as unknown;
}

export function expectAllow(run: SplitRun, label: string): void {
  expect(answer(run, label), `${label}: answer`).toEqual({ decision: 'allow' });
}

/** Asserts a deny with a reason, and returns that reason. */
export function expectDeny(run: SplitRun, label: string): string {
  const value = answer(run, label);
  const reason = isRecord(value) && typeof value['reason'] === 'string' ? value['reason'] : '';
  expect(value, `${label}: answer`).toEqual({ decision: 'deny', reason });
  expect(reason, `${label}: reason`).not.toBe('');
  return reason;
}
