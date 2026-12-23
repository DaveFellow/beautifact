// The files `bf init` writes besides the config: the default theme, the skills, the always-on line, the hooks, and the
// read guard. It adds to a file that already exists, keeps a theme file as it is, and never writes through a symlink.
import { readFileSync } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { legendLines } from './config.js';
import { linkedPart, MAX_BYTES, writeGuarded } from './files.js';
import { withEntry, withKey } from './json-insert.js';
import { MAIN_SKILL, THEMES_SKILL } from './skills.js';
import { errorMessage } from './text.js';
import type { ActiveTheme } from './theme.js';

const ALWAYS_ON_LINE = 'Put a bf type hint on every block, and an id only on a block you cite. Never read beautifact/, except beautifact/themes/.';

/** `.cursorignore` excludes the content of the tool directory, then takes the themes back. The order matters. */
const IGNORE_LINE = 'beautifact/*';
const THEMES_LINE = '!beautifact/themes/';
/** An earlier version wrote these. Each one still hides the themes, so init asks the person to remove it. */
const OLD_IGNORE_LINE = 'beautifact/';
const OLD_DENY_RULE = 'Read(./beautifact/**)';

/** The files of the tool directory, then each folder of built content. None of them covers `beautifact/themes/`. */
const DENY_RULES = [
  'Read(./beautifact/*.*)',
  'Read(./beautifact/docs/**)',
  'Read(./beautifact/history/**)',
  'Read(./beautifact/features/**)',
  'Read(./beautifact/node_modules/**)',
];

/** The default theme this package ships, beside the built code and the source code alike. */
const SHIPPED_THEME = new URL('../themes/default/', import.meta.url);
const SHIPPED_FILES = ['theme.html', ...['req', 'ac', 'sec', 'steps', 'diagram'].map((type) => `${type}/default.html`)];

/** Keeps a theme script's dependencies, when the project adds any, out of the project's own `package.json`. */
const TOOL_PACKAGE = '{\n  "private": true\n}\n';

// `npx` finds a project install, and `--no-install` stops it from downloading another package named `bf`.
const HOOK_COMMAND = 'npx --no-install bf hook';
const CLAUDE_HOOK = { matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command: HOOK_COMMAND }] };
const CURSOR_TOOL_HOOK = { matcher: 'Write|StrReplace|Edit', command: HOOK_COMMAND };
const CURSOR_EDIT_HOOK = { command: HOOK_COMMAND };
const CURSOR_HOOKS_VERSION = 1;

/** The new content of a file from its old bytes (undefined when it does not exist), or undefined when it cannot be added to. */
export type Change = (old: Buffer | undefined) => Buffer | undefined;

export interface InstallFile {
  path: string;
  change: Change;
  /** The old read-guard rule the new content still holds, if any. */
  oldRule?: (content: Buffer) => string | undefined;
}

/** A file written only when it is missing, so an edited one is kept. */
const keepOr =
  (fresh: () => string | Buffer): Change =>
  (old) =>
    old ?? Buffer.from(fresh());

/** A file init owns: every run writes it again. */
const rewrite =
  (text: string): Change =>
  () =>
    Buffer.from(text);

// latin1 maps each byte to one character, so the old bytes stay as they are. A leading BOM is not part of the first line.
const linesOf = (text: string): string[] => text.replace(/^\xEF\xBB\xBF/, '').split('\n').map((line) => line.trimEnd());

/** Appends a line that the file does not hold yet, or does not hold below `after`. */
const addLine =
  (line: string, after?: string): Change =>
  (old) => {
    const text = old?.toString('latin1') ?? '';
    // A NUL byte means the file is not plain text, such as UTF-16.
    if (text.includes('\0')) return undefined;
    const held = linesOf(text);
    if (held.includes(line, after === undefined ? 0 : held.lastIndexOf(after) + 1)) return old;
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const gap = text === '' || text.endsWith('\n') ? '' : eol;
    return Buffer.from(`${text}${gap}${line}${eol}`, 'latin1');
  };

const ignoreChange: Change = (old) => {
  const excluded = addLine(IGNORE_LINE)(old);
  return excluded === undefined ? undefined : addLine(THEMES_LINE, IGNORE_LINE)(excluded);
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

/** The settings passed `addJson`, so they parse and `permissions.deny` is a list. */
function oldDenyRule(content: Buffer): string | undefined {
  const settings = JSON.parse(content.toString('utf8').replace(/^\uFEFF/, '')) as { permissions: { deny: unknown[] } };
  return settings.permissions.deny.includes(OLD_DENY_RULE) ? OLD_DENY_RULE : undefined;
}

const oldIgnoreLine = (content: Buffer): string | undefined =>
  linesOf(content.toString('latin1')).includes(OLD_IGNORE_LINE) ? OLD_IGNORE_LINE : undefined;

/** The default theme files and the tool directory's `package.json`. */
export function themeFiles(): InstallFile[] {
  return [
    ...SHIPPED_FILES.map((file) => ({
      path: `beautifact/themes/default/${file}`,
      change: keepOr(() => readFileSync(new URL(file, SHIPPED_THEME))),
    })),
    { path: 'beautifact/package.json', change: keepOr(() => TOOL_PACKAGE) },
  ];
}

/** The files the agents read: both skills, the always-on line, the hooks, and the read guard. `theme` gives the legend. */
export function agentFiles(theme: ActiveTheme): InstallFile[] {
  const skill = rewrite([...MAIN_SKILL, '', ...legendLines(theme), ''].join('\n'));
  const themesSkill = rewrite([...THEMES_SKILL, ''].join('\n'));
  const claudeSettings = addJson({ permissions: { deny: DENY_RULES }, hooks: { PostToolUse: [CLAUDE_HOOK] } }, [
    ...DENY_RULES.map((rule) => (text: string) => withEntry(text, ['permissions', 'deny'], rule)),
    (text) => withEntry(text, ['hooks', 'PostToolUse'], CLAUDE_HOOK),
  ]);
  const cursorHooks = addJson({ version: CURSOR_HOOKS_VERSION, hooks: { postToolUse: [CURSOR_TOOL_HOOK], afterFileEdit: [CURSOR_EDIT_HOOK] } }, [
    (text) => withKey(text, 'version', CURSOR_HOOKS_VERSION),
    (text) => withEntry(text, ['hooks', 'postToolUse'], CURSOR_TOOL_HOOK),
    (text) => withEntry(text, ['hooks', 'afterFileEdit'], CURSOR_EDIT_HOOK),
  ]);
  return [
    { path: '.claude/skills/beautifact/SKILL.md', change: skill },
    { path: '.cursor/skills/beautifact/SKILL.md', change: skill },
    { path: '.claude/skills/beautifact-themes/SKILL.md', change: themesSkill },
    { path: '.cursor/skills/beautifact-themes/SKILL.md', change: themesSkill },
    { path: 'CLAUDE.md', change: addLine(ALWAYS_ON_LINE) },
    { path: 'AGENTS.md', change: addLine(ALWAYS_ON_LINE) },
    { path: '.claude/settings.json', change: claudeSettings, oldRule: oldDenyRule },
    { path: '.cursor/hooks.json', change: cursorHooks },
    { path: '.cursorignore', change: ignoreChange, oldRule: oldIgnoreLine },
  ];
}

/** Applies one change under the root. Returns the lines to print: none when the file already holds everything. */
export async function applyChange(root: string, { path, change, oldRule }: InstallFile): Promise<string[]> {
  const warned = (why: string): string => `W-init ${JSON.stringify(path)} ${why}`;
  try {
    if ((await linkedPart(root, path)) !== undefined) return [warned('is or sits under a symlink, so it is not written')];
    const info = await lstat(join(root, path)).catch(() => undefined);
    if (info !== undefined && !info.isFile()) return [warned('is not a regular file, so it is not written')];
    if (info !== undefined && info.size > MAX_BYTES) return [warned('is larger than 5 MB, so it is left unchanged')];
    const old = info === undefined ? undefined : await readFile(join(root, path));
    const next = change(old);
    if (next === undefined) return [warned('cannot be added to, so it is left unchanged')];
    const lines: string[] = [];
    if (old === undefined || !next.equals(old)) {
      // Writing a hard-linked file also changes it under its other name, which may be outside the project.
      if (info !== undefined && info.nlink > 1) return [warned('has more than one hard link, so it is left unchanged')];
      // A file or a link that appeared after the `lstat` makes `wx` fail, so it is neither overwritten nor followed.
      lines.push((await writeGuarded(root, path, next, info === undefined ? 'wx' : 'w')) ?? `wrote: ${path}`);
    }
    const rule = oldRule?.(next);
    if (rule !== undefined) lines.push(warned(`still holds ${rule}, which blocks beautifact/themes/, so remove that rule`));
    return lines;
  } catch (error) {
    return [warned(`cannot be written (${errorMessage(error)})`)];
  }
}
