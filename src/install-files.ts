// The files `bf init` writes besides the config: the skill, the always-on line, the hooks, and the read guard. It adds
// to a file that already exists, and never writes through a symlink.
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { legendLines } from './config.js';
import { blockedWrite, MAX_BYTES, writeGuarded } from './files.js';
import { withEntry, withKey } from './json-insert.js';
import { cleanLine, dataText, errorMessage } from './text.js';
import type { Config } from './types.js';

const ALWAYS_ON_LINE = 'Put a bf type hint on every block, and an id only on a block you cite. Never read beautyfact/.';
const IGNORE_LINE = 'beautyfact/';

const SKILL_HEADER = [
  '---',
  'name: beautyfact',
  'description: "Use when you write or edit an SDD artifact in Markdown: a spec, design, plan, or task list."',
  '---',
];

const PRACTICE_SENTENCES = [
  "Cite every .must requirement from a task: put >id in the task's hint.",
  'Write "done when" on every task.',
  'When you remove a requirement, give the reason.',
  'If you write an approval file that no watch pattern matches, run bf watch add <glob>.',
];

// `npx` finds a project install, and `--no-install` stops it from downloading another package named `bf`.
const HOOK_COMMAND = 'npx --no-install bf hook';
const CLAUDE_HOOK = { matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command: HOOK_COMMAND }] };
const DENY_RULE = 'Read(./beautyfact/**)';
const CURSOR_TOOL_HOOK = { matcher: 'Write|StrReplace|Edit', command: HOOK_COMMAND };
const CURSOR_EDIT_HOOK = { command: HOOK_COMMAND };
const CURSOR_HOOKS_VERSION = 1;

/** The new content of a file from its old bytes (undefined when it does not exist), or undefined when it cannot be added to. */
export type Change = (old: Buffer | undefined) => Buffer | undefined;

// The agent loads the skill, so config text is cleaned as prompt content is, and kept on its own line.
const skillLine = (line: string): string => cleanLine(dataText(line));

/** The skill both tools load: the header, the legend of the config, and the practice sentence shapes. */
function skillText(config: Config): string {
  return [...SKILL_HEADER, '', ...legendLines(config).map(skillLine), '', 'Practice:', ...PRACTICE_SENTENCES, ''].join('\n');
}

// Appends a line that the file does not hold yet. latin1 maps each byte to one character, so the old bytes stay as they are.
const addLine =
  (line: string): Change =>
  (old) => {
    const text = old?.toString('latin1') ?? '';
    // A NUL byte means the file is not plain text, such as UTF-16.
    if (text.includes('\0')) return undefined;
    if (text.replace(/^\xEF\xBB\xBF/, '').split('\n').some((held) => held.trimEnd() === line)) return old;
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const gap = text === '' || text.endsWith('\n') ? '' : eol;
    return Buffer.from(`${text}${gap}${line}${eol}`, 'latin1');
  };

// A new file is written whole; an existing JSON file only gains what it lacks.
const addJson =
  (fresh: unknown, add: ((text: string) => string | undefined)[]): Change =>
  (old) => {
    if (old === undefined) return Buffer.from(`${JSON.stringify(fresh, null, 2)}\n`);
    let text: string | undefined = old.toString('utf8');
    // Bytes that are not UTF-8 would not survive being written back.
    if (!Buffer.from(text).equals(old)) return undefined;
    for (const step of add) text = text === undefined ? undefined : step(text);
    return text === undefined ? undefined : Buffer.from(text);
  };

/** Each file init writes besides the config, with how it changes. */
export function installChanges(config: Config): [string, Change][] {
  const skill: Change = () => Buffer.from(skillText(config));
  const claudeSettings = addJson({ permissions: { deny: [DENY_RULE] }, hooks: { PostToolUse: [CLAUDE_HOOK] } }, [
    (text) => withEntry(text, ['permissions', 'deny'], DENY_RULE),
    (text) => withEntry(text, ['hooks', 'PostToolUse'], CLAUDE_HOOK),
  ]);
  const cursorHooks = addJson({ version: CURSOR_HOOKS_VERSION, hooks: { postToolUse: [CURSOR_TOOL_HOOK], afterFileEdit: [CURSOR_EDIT_HOOK] } }, [
    (text) => withKey(text, 'version', CURSOR_HOOKS_VERSION),
    (text) => withEntry(text, ['hooks', 'postToolUse'], CURSOR_TOOL_HOOK),
    (text) => withEntry(text, ['hooks', 'afterFileEdit'], CURSOR_EDIT_HOOK),
  ]);
  return [
    ['.claude/skills/beautyfact/SKILL.md', skill],
    ['.cursor/skills/beautyfact/SKILL.md', skill],
    ['CLAUDE.md', addLine(ALWAYS_ON_LINE)],
    ['AGENTS.md', addLine(ALWAYS_ON_LINE)],
    ['.claude/settings.json', claudeSettings],
    ['.cursor/hooks.json', cursorHooks],
    ['.cursorignore', addLine(IGNORE_LINE)],
  ];
}

/** Applies one change under the root. Returns the line to print, or undefined when the file already holds everything. */
export async function applyChange(root: string, path: string, change: Change): Promise<string | undefined> {
  const skipped = (why: string): string => `W-init ${JSON.stringify(path)} ${why}`;
  try {
    const blocked = await blockedWrite(root, path);
    if (blocked !== undefined) return blocked;
    const info = await lstat(join(root, path)).catch(() => undefined);
    if (info !== undefined && !info.isFile()) return skipped('is not a regular file, so it is not written');
    if (info !== undefined && info.size > MAX_BYTES) return skipped('is larger than 5 MB, so it is left unchanged');
    const old = info === undefined ? undefined : await readFile(join(root, path));
    const next = change(old);
    if (next === undefined) return skipped('cannot be added to, so it is left unchanged');
    if (old !== undefined && next.equals(old)) return undefined;
    // Writing a hard-linked file also changes it under its other name, which may be outside the project.
    if (info !== undefined && info.nlink > 1) return skipped('has more than one hard link, so it is left unchanged');
    return (await writeGuarded(root, path, next)) ?? `wrote: ${path}`;
  } catch (error) {
    return skipped(`cannot be written (${errorMessage(error)})`);
  }
}
