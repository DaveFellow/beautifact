// The files `bf init` writes: the config, the default theme, and each chosen agent's skills, modules, always-on line,
// hooks, and read guard. It adds to a file that already exists, keeps a theme file as it is, and skips a path that leads
// through a symlink. Against a single swap of a link made while it runs, before its last check, nothing outside the
// project gets content or is deleted. It deletes only what it generated: a module no type needs, and the skills and
// modules of a dropped agent.
import { readFileSync } from 'node:fs';
import { lstat, mkdir, open, readdir, readFile, stat, unlink } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { CONFIG_PATH } from './config.js';
import { linkedPart, MAX_BYTES, realInsideRoot } from './files.js';
import { withHook, type HookRun } from './json-hooks.js';
import { withEntry, withKey, withValue } from './json-insert.js';
import { BUILD_LINE, MAIN_SKILL, moduleMarker, THEMES_SKILL, type Module } from './skills.js';
import { errorMessage } from './text.js';
import type { Agent, Config } from './types.js';

const NOT_WRITTEN = 'is or sits under a symlink, so it is not written';
const NOT_DELETED = 'is or sits under a symlink, so it is not deleted';

const ALWAYS_ON_LINE = 'Put a bf type hint on every block, and an id only on a block you cite. Never read beautifact/, except beautifact/themes/.';

/** `.cursorignore` and `.geminiignore` exclude the content of the tool directory, then take the themes back. The order matters. */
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

/** The program in a beautifact folder. */
const BIN = 'dist/bin.js';
/** The beautifact folder the hooks run when the config names none. */
const DEFAULT_FOLDER = 'node_modules/beautifact';
/** A hook that runs the program of a folder with this name is one init wrote. */
const TOOL_FOLDER = 'beautifact';
/** Claude Code puts the project root in place of this, in the `args` of a hook. */
const CLAUDE_ROOT = '${CLAUDE_PROJECT_DIR}';
/** `node <path> <name>`, as init writes it: quotes only around a path with a space or a bracket. */
const NODE_COMMAND = /^node (?:([\p{L}\p{Nd}._:/-]+)|"(?=[^"]*[ ()])([\p{L}\p{Nd} ._():/-]+)") (hook|guard)$/u;
/** The path a Claude Code hook takes to a copy: from the project root, which the group leaves out, or absolute. */
const CLAUDE_HOOK_PATH = /^(?:\$\{CLAUDE_PROJECT_DIR\}\/|(?=(?:[A-Za-z]:)?\/))([\p{L}\p{Nd} ._():/-]+)$/u;
/** One string of a JSON text. The closing quote is optional, so an unterminated string is scanned only once. */
const JSON_STRING = /"[^"\\]*(?:\\.[^"\\]*)*"?/g;
const CURSOR_HOOKS_VERSION = 1;

/** OpenCode's read rules. The last match wins, so the themes are allowed after the deny. */
const OPENCODE_DENY = { action: 'read', resource: 'beautifact/*', effect: 'deny' };
const OPENCODE_ALLOW = { action: 'read', resource: 'beautifact/themes/*', effect: 'allow' };

/** What the hooks run, and whether a copy of beautifact is there to run it. */
export interface HookCommands {
  /** The project root, and the beautifact folder `installDir` names in it. */
  root: string;
  folder: string;
  claude: Required<HookRun>;
  hook: string;
  guard: string;
  found: boolean;
}

/**
 * The hook commands for the copy in `folder`. A relative path is written from the folder each agent starts its hook in:
 * Cursor in the project root, Antigravity in `.agents/`. Claude Code starts a hook in its current folder, so its path
 * starts at the root it names.
 */
function commandsFor(root: string, folder: string): Omit<HookCommands, 'found'> {
  const absolute = isAbsolute(folder);
  const from = (up: string): string => join(absolute ? '' : up, folder, BIN).split(sep).join('/');
  const run = (path: string, name: string): string => `node ${/[ ()]/.test(path) ? `"${path}"` : path} ${name}`;
  const claude = { command: 'node', args: [absolute ? from('.') : `${CLAUDE_ROOT}/${from('.')}`, 'hook'] };
  // Node reads a path that starts with `-` as an option.
  const fromRoot = from('.').startsWith('-') ? `./${from('.')}` : from('.');
  return { root, folder, claude, hook: run(fromRoot, 'hook'), guard: run(from('..'), 'guard') };
}

/** With no copy in `installDir`, the commands still name it, so they work from the time it is installed. */
export async function hookCommands(root: string, installDir = DEFAULT_FOLDER): Promise<HookCommands> {
  const folder = installDir.replaceAll('\\', '/');
  const copy = await stat(resolve(root, folder, BIN)).catch(() => undefined);
  return { ...commandsFor(root, folder), found: copy?.isFile() === true };
}

/**
 * Tells the hooks init wrote, in this or an earlier version, from the ones of another tool. A copy is in a folder named
 * `beautifact`, or in the folder `installDir` names now, however its path is spelled. Paths are only compared as text.
 */
function initHooks({ root, folder }: Pick<HookCommands, 'root' | 'folder'>) {
  const installed = resolve(root, folder);
  const runsCopy = (path: string, start: string): boolean => {
    if (path !== BIN && !path.endsWith(`/${BIN}`)) return false;
    const held = path.slice(0, -BIN.length - 1) || (path === BIN ? '.' : '/');
    return held.split('/').at(-1) === TOOL_FOLDER || relative(resolve(root, start, held), installed) === '';
  };
  /** A command line that runs `name`, started in the folder `start` of the project. */
  const command =
    (name: string, start: string) =>
    (line: string): boolean => {
      if (line === `npx --no-install bf ${name}`) return true;
      const [, plain, quoted, ran] = NODE_COMMAND.exec(line) ?? [];
      const path = plain ?? quoted;
      return ran === name && path !== undefined && runsCopy(path, start);
    };
  const claudePath = (arg: string): boolean => {
    const path = CLAUDE_HOOK_PATH.exec(arg)?.[1];
    return path !== undefined && runsCopy(path, '.');
  };
  return { hook: command('hook', '.'), guard: command('guard', '.agents'), claudePath };
}

/** True when a string of the JSON text passes `found`. The text does not have to parse as a whole. */
const someString = (text: string, found: (value: string) => boolean): boolean =>
  [...text.matchAll(JSON_STRING)].some(([token]) => {
    try {
      return found(JSON.parse(token) as string);
    } catch {
      return false;
    }
  });

/** The skills folder most agents read. They have no automatic rebuild. */
const SHARED_SKILLS = '.agents/skills';
const SKILL_NAMES = { main: 'beautifact', themes: 'beautifact-themes' };
/** The names init gives a module. Another file under `types/` is never looked at. */
const MODULE_NAME = /^[a-z][a-z0-9-]*\.md$/;

/** Where each agent reads its skills, and the instruction and settings files it uses. */
const AGENT_FILES: Record<Agent, { skills: string; settings: string[] }> = {
  claude: { skills: '.claude/skills', settings: ['CLAUDE.md', '.claude/settings.json'] },
  cursor: { skills: '.cursor/skills', settings: ['AGENTS.md', '.cursor/hooks.json', '.cursorignore'] },
  codex: { skills: SHARED_SKILLS, settings: ['AGENTS.md'] },
  gemini: { skills: SHARED_SKILLS, settings: ['GEMINI.md', '.geminiignore'] },
  copilot: { skills: SHARED_SKILLS, settings: ['AGENTS.md'] },
  opencode: { skills: SHARED_SKILLS, settings: ['AGENTS.md', 'opencode.json'] },
  antigravity: { skills: SHARED_SKILLS, settings: ['AGENTS.md', '.agents/hooks.json'] },
};

const skillFolders = (agents: readonly Agent[]): Set<string> => new Set(agents.map((agent) => AGENT_FILES[agent].skills));
const skillPath = (folder: string, name: string): string => `${folder}/${name}/SKILL.md`;
const modulesFolder = (folder: string): string => `${folder}/${SKILL_NAMES.main}/types`;

/** The new content of a file from its old bytes (undefined when it does not exist), or undefined when it cannot be added to. */
export type Change = (old: Buffer | undefined) => Buffer | undefined;

export interface InstallFile {
  path: string;
  change: Change;
  /** Why the file stays as it is when `change` gives nothing, if not that it cannot be added to. */
  refusal?: string;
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

/** True when the text parses, so an edit that broke it is never written. A leading BOM is allowed. */
function isJson(text: string): boolean {
  try {
    JSON.parse(text.replace(/^\uFEFF/, ''));
    return true;
  } catch {
    return false;
  }
}

// A new file is written whole; an existing JSON file only gains what it lacks.
const addJson =
  (fresh: unknown, add: ((text: string) => string | undefined)[]): Change =>
  (old) => {
    if (old === undefined) return Buffer.from(`${JSON.stringify(fresh, null, 2)}\n`);
    let text: string | undefined = old.toString('utf8');
    // Bytes that are not UTF-8 would not survive being written back.
    if (!Buffer.from(text).equals(old)) return undefined;
    for (const step of add) text = text === undefined ? undefined : step(text);
    return text === undefined || !isJson(text) ? undefined : Buffer.from(text);
  };

/** The settings passed `addJson`, so they parse and `permissions.deny` is a list. */
function oldDenyRule(content: Buffer): string | undefined {
  const settings = JSON.parse(content.toString('utf8').replace(/^\uFEFF/, '')) as { permissions: { deny: unknown[] } };
  return settings.permissions.deny.includes(OLD_DENY_RULE) ? OLD_DENY_RULE : undefined;
}

const oldIgnoreLine = (content: Buffer): string | undefined =>
  linesOf(content.toString('latin1')).includes(OLD_IGNORE_LINE) ? OLD_IGNORE_LINE : undefined;

/** True when the first line, after any BOM, is the marker of the module `file`. */
function isModule(bytes: Buffer, file: string): boolean {
  const first = bytes.toString('latin1').replace(/^\xEF\xBB\xBF/, '').split('\n', 1)[0];
  return first === moduleMarker(file) || first === `${moduleMarker(file)}\r`;
}

/** A module init owns. A file it did not generate, at the same path, is kept. */
const moduleFile = (folder: string, { file, text }: Module): InstallFile => ({
  path: `${modulesFolder(folder)}/${file}`,
  change: (old) => (old === undefined || isModule(old, file) ? Buffer.from(text) : undefined),
  refusal: 'was not generated by init, so it is left unchanged',
});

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

/** The config file: written whole when it is missing, else only its `agents` value changes. */
export function configFile(config: Config, agents: Agent[], saved: Agent[] | undefined): InstallFile {
  const add = addJson({ ...config, agents }, [(text) => withValue(text, 'agents', agents)]);
  return { path: CONFIG_PATH, change: (old) => (old !== undefined && isDeepStrictEqual(saved, agents) ? old : add(old)) };
}

/** An instruction or settings file, and what shows that it holds something init added. */
type SettingsFile = InstallFile & { added: (text: string) => boolean };

function settingsFiles(commands: Omit<HookCommands, 'found'>): SettingsFile[] {
  const { claude, hook, guard } = commands;
  const wrote = initHooks(commands);
  const claudeHook = { matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', ...claude }] };
  const cursorToolHook = { matcher: 'Write|StrReplace|Edit', command: hook };
  const cursorEditHook = { command: hook };
  /** Antigravity's hook before a read. */
  const guardHook = { matcher: 'read_file', hooks: [{ type: 'command', command: guard, timeout: 10 }] };
  const isOldCommand = (command: string, args: unknown): boolean => args === undefined && wrote.hook(command);
  // A moved copy leaves an `args` hook with another path to it.
  const isOldClaude = (command: string, args: unknown): boolean =>
    isOldCommand(command, args) ||
    (command === 'node' &&
      Array.isArray(args) &&
      args.length === 2 &&
      typeof args[0] === 'string' &&
      wrote.claudePath(args[0]) &&
      args[1] === 'hook');
  const isOldGuard = (command: string, args: unknown): boolean => args === undefined && wrote.guard(command);
  const runsHook = (path: string[], entry: unknown, run: HookRun = { command: hook }, isOld = isOldCommand) => (text: string) =>
    withHook(text, path, entry, run, isOld);
  const claudeSettings = addJson({ permissions: { deny: DENY_RULES }, hooks: { PostToolUse: [claudeHook] } }, [
    ...DENY_RULES.map((rule) => (text: string) => withEntry(text, ['permissions', 'deny'], rule)),
    runsHook(['hooks', 'PostToolUse'], claudeHook, claude, isOldClaude),
  ]);
  const cursorHooks = addJson({ version: CURSOR_HOOKS_VERSION, hooks: { postToolUse: [cursorToolHook], afterFileEdit: [cursorEditHook] } }, [
    (text) => withKey(text, 'version', CURSOR_HOOKS_VERSION),
    runsHook(['hooks', 'postToolUse'], cursorToolHook),
    runsHook(['hooks', 'afterFileEdit'], cursorEditHook),
  ]);
  const opencodeConfig = addJson({ permissions: [OPENCODE_DENY, OPENCODE_ALLOW] }, [
    (text) => withEntry(text, ['permissions'], OPENCODE_DENY),
    (text) => withEntry(text, ['permissions'], OPENCODE_ALLOW, OPENCODE_DENY),
  ]);
  const antigravityHooks = addJson({ beautifact: { PreToolUse: [guardHook] } }, [
    (text) => withHook(text, ['beautifact', 'PreToolUse'], guardHook, { command: guard }, isOldGuard),
  ]);
  const holdsAny =
    (...marks: string[]) =>
    (text: string): boolean =>
      marks.some((mark) => text.includes(mark));
  // The command of an earlier version counts inside a longer line too.
  const holdsHook = (name: 'hook' | 'guard') => (text: string): boolean =>
    someString(text, (value) => value.includes(`npx --no-install bf ${name}`) || wrote[name](value));
  // The Claude Code hook holds the path to the copy as one whole value of its `args`.
  const claudeAdded = (text: string): boolean =>
    holdsHook('hook')(text) || someString(text, (value) => wrote.claudePath(value) || value.startsWith('Read(./beautifact/'));
  const line = addLine(ALWAYS_ON_LINE);
  return [
    { path: 'CLAUDE.md', change: line, added: holdsAny(ALWAYS_ON_LINE) },
    { path: 'AGENTS.md', change: line, added: holdsAny(ALWAYS_ON_LINE) },
    { path: 'GEMINI.md', change: line, added: holdsAny(ALWAYS_ON_LINE) },
    { path: '.claude/settings.json', change: claudeSettings, oldRule: oldDenyRule, added: claudeAdded },
    { path: '.cursor/hooks.json', change: cursorHooks, added: holdsHook('hook') },
    { path: '.cursorignore', change: ignoreChange, oldRule: oldIgnoreLine, added: holdsAny(IGNORE_LINE, THEMES_LINE) },
    { path: '.geminiignore', change: ignoreChange, oldRule: oldIgnoreLine, added: holdsAny(IGNORE_LINE, THEMES_LINE) },
    { path: 'opencode.json', change: opencodeConfig, added: holdsAny(OPENCODE_DENY.resource, OPENCODE_ALLOW.resource) },
    { path: '.agents/hooks.json', change: antigravityHooks, added: holdsHook('guard') },
  ];
}

/** The settings files that hold a hook. */
const HOOK_FILES = new Set(['.claude/settings.json', '.cursor/hooks.json', '.agents/hooks.json']);

export const writesHooks = (agents: readonly Agent[]): boolean =>
  agents.some((agent) => AGENT_FILES[agent].settings.some((path) => HOOK_FILES.has(path)));

/**
 * The files the chosen agents read: both skills, the modules, the always-on line, the hooks, and the read guard. `map`
 * ends the main skill.
 */
export function agentFiles(map: readonly string[], modules: readonly Module[], agents: readonly Agent[], commands: HookCommands): InstallFile[] {
  const mainSkill = (folder: string): Change =>
    rewrite([...MAIN_SKILL, ...(folder === SHARED_SKILLS ? [BUILD_LINE] : []), '', ...map, ''].join('\n'));
  const themesSkill = rewrite([...THEMES_SKILL, ''].join('\n'));
  const folders = [...skillFolders(agents)];
  const used = new Set(agents.flatMap((agent) => AGENT_FILES[agent].settings));
  return [
    ...folders.map((folder) => ({ path: skillPath(folder, SKILL_NAMES.main), change: mainSkill(folder) })),
    ...folders.map((folder) => ({ path: skillPath(folder, SKILL_NAMES.themes), change: themesSkill })),
    ...folders.flatMap((folder) => modules.map((module) => moduleFile(folder, module))),
    ...settingsFiles(commands).filter(({ path }) => used.has(path)),
  ];
}

/** Deletes a file init generated. Returns the line to print: none when the file is not there. */
async function removeGenerated(root: string, path: string): Promise<string[]> {
  const warned = (why: string): string => `W-init ${JSON.stringify(path)} ${why}`;
  try {
    const info = await lstat(join(root, path)).catch(() => undefined);
    if (info === undefined) return [];
    if ((await linkedPart(root, path)) !== undefined) return [warned(NOT_DELETED)];
    if (!info.isFile()) return [warned('is not a regular file, so it is not deleted')];
    if (info.nlink > 1) return [warned('has more than one hard link, so it is not deleted')];
    if (info.size > MAX_BYTES) return [warned('is larger than 5 MB, so it is not deleted')];
    // A folder on the way may have been swapped for a link since the walk above.
    if (!(await realInsideRoot(root, dirname(path)))) return [warned(NOT_DELETED)];
    await unlink(join(root, path));
    return [`deleted: ${path}`];
  } catch (error) {
    return [warned(`cannot be deleted (${errorMessage(error)})`)];
  }
}

/**
 * True when the file at `path` starts with the marker of the module `file`. It reads that line only. A link is followed
 * here, so that the person learns of an old module init will not delete.
 */
async function isGeneratedModule(root: string, path: string, file: string): Promise<boolean> {
  try {
    if (!(await stat(join(root, path))).isFile()) return false;
    const handle = await open(join(root, path), 'r');
    try {
      // Room for a BOM and a CRLF line end, so a longer first line never reads as the marker.
      const head = Buffer.alloc(moduleMarker(file).length + 5);
      const { bytesRead } = await handle.read(head, 0, head.length, 0);
      return isModule(head.subarray(0, bytesRead), file);
    } finally {
      await handle.close();
    }
  } catch {
    return false;
  }
}

/** Deletes the modules init generated in a skills folder, except those named in `kept`. */
async function removeModules(root: string, folder: string, kept: ReadonlySet<string>): Promise<string[]> {
  const types = modulesFolder(folder);
  const names = await readdir(join(root, types)).catch(() => []);
  const lines: string[] = [];
  for (const name of names) {
    const path = `${types}/${name}`;
    if (kept.has(name) || !MODULE_NAME.test(name) || !(await isGeneratedModule(root, path, name))) continue;
    lines.push(...(await removeGenerated(root, path)));
  }
  return lines;
}

/** Deletes, in each chosen agent's skills folder, the modules init generated that no type needs now. */
export async function removeOldModules(root: string, modules: readonly Module[], agents: readonly Agent[]): Promise<string[]> {
  const kept = new Set(modules.map(({ file }) => file));
  const lines: string[] = [];
  for (const folder of skillFolders(agents)) lines.push(...(await removeModules(root, folder, kept)));
  return lines;
}

/** True when the file under the root is one init could have added to, and it holds what `added` looks for. */
async function holds(root: string, path: string, added: SettingsFile['added']): Promise<boolean> {
  if ((await linkedPart(root, path)) !== undefined) return false;
  const info = await lstat(join(root, path)).catch(() => undefined);
  if (info === undefined || !info.isFile() || info.size > MAX_BYTES) return false;
  const text = await readFile(join(root, path), 'utf8').catch(() => '');
  return added(text);
}

/**
 * For the agents of `saved` that are not chosen: deletes the skills and modules no chosen agent reads, and names each
 * instruction or settings file no chosen agent uses that still holds what init added. Those files are left unchanged.
 */
export async function dropAgents(
  root: string,
  saved: readonly Agent[],
  chosen: readonly Agent[],
  commands: HookCommands,
): Promise<string[]> {
  const dropped = [...new Set(saved)].filter((agent) => !chosen.includes(agent));
  const lines: string[] = [];
  const usedFolders = skillFolders(chosen);
  for (const folder of skillFolders(dropped)) {
    if (usedFolders.has(folder)) continue;
    for (const name of Object.values(SKILL_NAMES)) lines.push(...(await removeGenerated(root, skillPath(folder, name))));
    lines.push(...(await removeModules(root, folder, new Set())));
  }
  const used = new Set(chosen.flatMap((agent) => AGENT_FILES[agent].settings));
  for (const { path, added } of settingsFiles(commands)) {
    const owners = dropped.filter((agent) => AGENT_FILES[agent].settings.includes(path));
    if (owners.length === 0 || used.has(path) || !(await holds(root, path, added))) continue;
    lines.push(`kept: ${path} still holds what init added for ${owners.join(', ')}`);
  }
  return lines;
}

/**
 * For a project that saved no agents: one line that names the skill folders of an earlier version that no chosen agent
 * uses. They stay as they are.
 */
export async function leftoverSkills(root: string, chosen: readonly Agent[]): Promise<string[]> {
  const used = skillFolders(chosen);
  const found: string[] = [];
  for (const folder of new Set(Object.values(AGENT_FILES).map(({ skills }) => skills))) {
    if (used.has(folder)) continue;
    for (const name of Object.values(SKILL_NAMES)) {
      const path = skillPath(folder, name);
      // A folder behind a link can be one a chosen agent uses, so it is not offered for deletion.
      if ((await linkedPart(root, path)) !== undefined) continue;
      if ((await lstat(join(root, path)).catch(() => undefined))?.isFile() === true) found.push(`${folder}/${name}/`);
    }
  }
  if (found.length === 0) return [];
  return [`leftover: no chosen agent uses ${found.join(', ')}, so you can delete ${found.length === 1 ? 'it' : 'them'}`];
}

/**
 * Writes a target of init, and returns false when the path leads through a link, or when a link put there meanwhile
 * leads outside the project. A link can take its place after any check, so the file is opened without being emptied, and
 * gets content only when its real path is inside the project and still names the file that is open. A file that `wx`
 * creates through such a link stays empty.
 */
async function writeChecked(root: string, path: string, data: Buffer, isNew: boolean): Promise<boolean> {
  if ((await linkedPart(root, path)) !== undefined) return false;
  const full = join(root, path);
  await mkdir(dirname(full), { recursive: true });
  // `wx` fails for a file or a link that appeared meanwhile, so it is neither overwritten nor followed.
  const file = await open(full, isNew ? 'wx' : 'r+');
  try {
    if (!(await realInsideRoot(root, path))) return false;
    const [held, named] = await Promise.all([file.stat({ bigint: true }), stat(full, { bigint: true })]);
    if (!held.isFile() || held.ino !== named.ino || held.nlink > 1n) return false;
    await file.truncate(0);
    await file.writeFile(data);
    return true;
  } finally {
    await file.close();
  }
}

/** Applies one change under the root. Returns the lines to print: none when the file already holds everything. */
export async function applyChange(root: string, { path, change, refusal, oldRule }: InstallFile): Promise<string[]> {
  const warned = (why: string): string => `W-init ${JSON.stringify(path)} ${why}`;
  try {
    if ((await linkedPart(root, path)) !== undefined) return [warned(NOT_WRITTEN)];
    const info = await lstat(join(root, path)).catch(() => undefined);
    if (info !== undefined && !info.isFile()) return [warned('is not a regular file, so it is not written')];
    if (info !== undefined && info.size > MAX_BYTES) return [warned('is larger than 5 MB, so it is left unchanged')];
    const old = info === undefined ? undefined : await readFile(join(root, path));
    const next = change(old);
    if (next === undefined) return [warned(refusal ?? 'cannot be added to, so it is left unchanged')];
    const lines: string[] = [];
    if (old === undefined || !next.equals(old)) {
      // Writing a hard-linked file also changes it under its other name, which may be outside the project.
      if (info !== undefined && info.nlink > 1) return [warned('has more than one hard link, so it is left unchanged')];
      if (!(await writeChecked(root, path, next, info === undefined))) return [warned(NOT_WRITTEN)];
      lines.push(`wrote: ${path}`);
    }
    const rule = oldRule?.(next);
    if (rule !== undefined) lines.push(warned(`still holds ${rule}, which blocks beautifact/themes/, so remove that rule`));
    return lines;
  } catch (error) {
    return [warned(`cannot be written (${errorMessage(error)})`)];
  }
}
