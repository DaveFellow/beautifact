// Fresh project folders for `bf init`, its shared values, and readers for what it writes. Test support only.
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { Readable } from 'node:stream';
import { isDeepStrictEqual } from 'node:util';
import { expect, onTestFinished } from 'vitest';
import { main } from '../../src/cli.js';
import { Project, SHARED_CONFIG } from './project.js';
import type { SplitRun } from './split-run.js';

/** The six files of the shipped default theme, as init writes them. */
export const THEME_FILES = [
  'beautifact/themes/default/theme.html',
  'beautifact/themes/default/req/default.html',
  'beautifact/themes/default/ac/default.html',
  'beautifact/themes/default/sec/default.html',
  'beautifact/themes/default/steps/default.html',
  'beautifact/themes/default/diagram/default.html',
] as const;

export const CLAUDE_SKILL = '.claude/skills/beautifact/SKILL.md';
export const CURSOR_SKILL = '.cursor/skills/beautifact/SKILL.md';
export const SKILLS = [CLAUDE_SKILL, CURSOR_SKILL] as const;

export const CLAUDE_THEMES_SKILL = '.claude/skills/beautifact-themes/SKILL.md';
export const CURSOR_THEMES_SKILL = '.cursor/skills/beautifact-themes/SKILL.md';
export const THEMES_SKILLS = [CLAUDE_THEMES_SKILL, CURSOR_THEMES_SKILL] as const;

/** The 17 files init writes, and nothing else. */
export const LISTED_FILES = [
  'beautifact/config.json',
  CLAUDE_SKILL,
  CURSOR_SKILL,
  'CLAUDE.md',
  'AGENTS.md',
  '.claude/settings.json',
  '.cursor/hooks.json',
  '.cursorignore',
  CLAUDE_THEMES_SKILL,
  CURSOR_THEMES_SKILL,
  'beautifact/package.json',
  ...THEME_FILES,
] as const;

/** The always-on line. */
export const LINE = 'Put a bf type hint on every block, and an id only on a block you cite. Never read beautifact/, except beautifact/themes/.';

/** The hook command init installs in Cursor settings. */
export const HOOK_COMMAND = 'node node_modules/beautifact/dist/bin.js hook';

/** The Claude Code hook entry for the copy at `copy`, seen from the project root. `${CLAUDE_PROJECT_DIR}` is literal text. */
export function claudeHookEntry(copy = 'node_modules/beautifact') {
  const args = ['${CLAUDE_PROJECT_DIR}/' + copy + '/dist/bin.js', 'hook'];
  return { matcher: 'Write|Edit|MultiEdit' as const, hooks: [{ type: 'command' as const, command: 'node', args }] };
}

/** The Claude Code hook entry under `hooks.PostToolUse`, for a copy in the project root. */
export const CLAUDE_HOOK_ENTRY = claudeHookEntry();

/** The deny rules under `permissions.deny`. None of them covers `beautifact/themes/`. */
export const DENY_RULES = [
  'Read(./beautifact/*.*)',
  'Read(./beautifact/docs/**)',
  'Read(./beautifact/history/**)',
  'Read(./beautifact/features/**)',
  'Read(./beautifact/node_modules/**)',
] as const;

/** The whole Cursor hooks file of a fresh install. */
export const CURSOR_HOOKS = {
  version: 1,
  hooks: {
    postToolUse: [{ matcher: 'Write|StrReplace|Edit', command: HOOK_COMMAND }],
    afterFileEdit: [{ command: HOOK_COMMAND }],
  },
};

/** The Cursor `postToolUse` entry. */
export const CURSOR_TOOL_ENTRY = { matcher: 'Write|StrReplace|Edit', command: HOOK_COMMAND };

/** The fresh install command, after `bf`. */
export const FRESH_INSTALL = ['init', '--framework', 'openspec', '--mode', 'auto', '--yes'];

/** The OpenSpec project every fresh install starts from. */
export const OPENSPEC_PROJECT: Record<string, string> = {
  'openspec/project.md': '# Demo\n',
  'openspec/changes/001-demo/proposal.md': '## Why\n<!-- bf:sec m4q1 -->\nLock accounts after 5 failed attempts.\n',
};

export const OPENSPEC_QUESTION = 'Use OpenSpec? [Y/n] ';
export const SPECKIT_QUESTION = 'Use Spec Kit? [Y/n] ';
export const MODE_QUESTION = 'Mode, auto or manual? [auto] ';

/** The first line of the framework message, for OpenSpec or Spec Kit. */
export function frameworkMessage(name: 'OpenSpec' | 'Spec Kit'): string {
  return `beautifact builds never change ${name} files, so its commands and validation keep working.`;
}

/** The line init prints right after the framework message. */
export const PATCH_LINE = 'bf patch changes one block, only when you run it.';

export interface InstallLayout {
  /** The folder that holds `<root>`: `<root>/..`. */
  parent: Project;
  /** `<root>`, at `<parent>/root`. It holds no `beautifact/` folder. */
  root: Project;
}

/** A fresh `<root>` inside a fresh parent folder, holding `files` and nothing else. Both are removed when the test ends. */
export function makeRoot(files: Record<string, string> = OPENSPEC_PROJECT, outside: Record<string, string> = {}): InstallLayout {
  const folder = mkdtempSync(join(tmpdir(), 'bf-install-'));
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  const parent = new Project(folder, SHARED_CONFIG);
  for (const [path, content] of Object.entries(outside)) parent.write(path, content);
  mkdirSync(join(folder, 'root'));
  const root = new Project(join(folder, 'root'), SHARED_CONFIG);
  for (const [path, content] of Object.entries(files)) root.write(path, content);
  return { parent, root };
}

/** Runs `bf <argv…>` in-process from `root`. With `input`, stdin and the input stream hold that text; without it, neither is offered. */
export async function runBfIn(root: Project, argv: string[], input?: string): Promise<SplitRun> {
  const out: string[] = [];
  const err: string[] = [];
  const lines: string[] = [];
  const code = await main(argv, {
    cwd: root.root,
    out: (line) => {
      out.push(line);
      lines.push(line);
    },
    err: (line) => {
      err.push(line);
      lines.push(line);
    },
    ...(input === undefined ? {} : { stdin: () => Promise.resolve(input), input: Readable.from([input]) }),
  });
  return { code, out, err, lines };
}

/** The whole `bf legend` output, one line per printed line. */
export async function legendText(root: Project): Promise<string> {
  return (await runBfIn(root, ['legend'])).out.join('\n');
}

/** The parsed JSON at `path`, or `undefined` when it is missing or does not parse. */
export function readJson(root: Project, path: string): unknown {
  try {
    return JSON.parse(root.text(path) ?? '') as unknown;
  } catch {
    return undefined;
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The value at `keys` inside `value`, or `undefined` when a step is missing. */
export function at(value: unknown, ...keys: string[]): unknown {
  let current = value;
  for (const key of keys) current = isRecord(current) ? current[key] : undefined;
  return current;
}

/** How many entries of `list` deep-equal `entry`; 0 when `list` is not an array. */
export function countOf(list: unknown, entry: unknown): number {
  return Array.isArray(list) ? list.filter((item) => isDeepStrictEqual(item, entry)).length : 0;
}

/** The lines of a text, without line ends. */
export function linesOf(text: string | undefined): string[] {
  return (text ?? '').split('\n').map((line) => line.replace(/\r$/, ''));
}

/** True when every byte of `old` appears in `now`, in the same order: `now` only gained inserted bytes. */
export function onlyInserted(old: Buffer, now: Buffer | undefined): boolean {
  if (now === undefined) return false;
  let next = 0;
  for (const byte of now) {
    if (next < old.length && byte === old[next]) next += 1;
  }
  return next === old.length;
}

/** Asserts that `path` still holds, byte for byte, the text of `old` before and after the value of its command `command`. */
export function expectOnlyCommandReplaced(root: Project, path: string, old: string, command: string): void {
  const value = JSON.stringify(command);
  const start = old.indexOf(value);
  expect(start, `the old text holds ${value}`).toBeGreaterThanOrEqual(0);
  const before = Buffer.from(old.slice(0, start));
  const after = Buffer.from(old.slice(start + value.length));
  const now = root.bytes(path) ?? Buffer.alloc(0);
  expect(now.subarray(0, before.length).toString(), `${path} before the old command`).toBe(before.toString());
  expect(now.subarray(Math.max(before.length, now.length - after.length)).toString(), `${path} after the old command`).toBe(
    after.toString(),
  );
}

/** The printed lines that name `path`. */
export function linesNaming(run: SplitRun, path: string): string[] {
  return run.lines.filter((line) => line.includes(path));
}

/** True when `path` is a regular file, not a symlink. */
export function isPlainFile(root: Project, path: string): boolean {
  return lstatSync(root.path(path), { throwIfNoEntry: false })?.isFile() ?? false;
}

export interface Tree {
  /** Every file (and symlink) under the folder: path → bytes, or the link target for a symlink. */
  files: Map<string, string>;
  /** Every folder under the folder. */
  folders: Set<string>;
}

/** Every file and folder under `folder`, symlinks not followed. Paths use `/` and are relative to `folder`. */
export function listTree(folder: string): Tree {
  const files = new Map<string, string>();
  const folders = new Set<string>();
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const path = relative(folder, full).split(sep).join('/');
      const info = lstatSync(full);
      if (info.isDirectory()) {
        folders.add(path);
        walk(full);
      } else if (info.isSymbolicLink()) files.set(path, `link:${full}`);
      else files.set(path, readFileSync(full).toString('base64'));
    }
  };
  walk(folder);
  return { files, folders };
}
