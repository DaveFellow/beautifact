// The one JSON config, its adapters' watch lists, and the legend generated from the theme it names.
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { planAssets, type AssetPlan } from './assets.js';
import { globMatcher, jsonDepth, LINK_WORDS, linkedPart, MAX_BYTES, MAX_JSON_DEPTH, symlinkLine, writeGuarded } from './files.js';
import { cleanLine, dataText } from './text.js';
import { openTheme, type ActiveTheme } from './theme.js';
import type { CommandOutput, Config, ConfigChoice, Framework, RootOptions, WatchAddOptions } from './types.js';

export const CONFIG_PATH = 'beautifact/config.json';

const WATCH_LISTS: Record<Framework | 'none', string[]> = {
  none: [],
  openspec: ['openspec/changes/*/{proposal,design,tasks}.md', 'openspec/changes/*/specs/**/spec.md'],
  speckit: ['specs/*/{spec,plan,tasks}.md'],
};

/** The adapter's default watch list. */
export function adapterWatchList(framework: Framework): string[] {
  return [...WATCH_LISTS[framework]];
}

/** The `history` of a new config: the versions each source keeps. */
const NEW_HISTORY = 15;

/** The config for a framework choice. With «none», the config has no `framework` key. */
export function createConfig(choice: ConfigChoice): Config {
  return {
    ...(choice.framework === 'none' ? {} : { framework: choice.framework }),
    mode: choice.mode ?? 'auto',
    watch: choice.watch ?? [...WATCH_LISTS[choice.framework]],
    history: NEW_HISTORY,
  };
}

/** The text of `beautifact/config.json` for a config. */
export function configText(config: Config): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}

function saveConfig(root: string, config: Config): Promise<string | undefined> {
  return writeGuarded(root, CONFIG_PATH, configText(config));
}

/** Writes `beautifact/config.json` under `root` for a framework choice. */
export async function writeConfig(root: string, choice: ConfigChoice): Promise<void> {
  const skipped = await saveConfig(root, createConfig(choice));
  if (skipped !== undefined) throw new Error(skipped);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const MAX_LIST = 1000;
const MAX_TEXT = 256;
const isText = (value: unknown): value is string => typeof value === 'string' && value.length <= MAX_TEXT;

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= MAX_LIST && value.every(isText);

/** True when `pattern` is a watch pattern that compiles. */
function isGlob(pattern: string): boolean {
  if (pattern.length > MAX_TEXT) return false;
  try {
    globMatcher(pattern);
    return true;
  } catch {
    return false;
  }
}

/** Checks every key that is present against the config schema, and defaults the keys whose absence would throw. */
function checkedConfig(value: unknown): Config | undefined {
  if (!isRecord(value)) return undefined;
  value.watch ??= [];
  if (!isStrings(value.watch) || !value.watch.every(isGlob)) return undefined;
  value.mode ??= 'auto';
  if (value.mode !== 'auto' && value.mode !== 'manual') return undefined;
  if (value.framework !== undefined && !isText(value.framework)) return undefined;
  return value as unknown as Config;
}

/** The config and its text, or the one line that says why the config is unusable. A symlink counts as absent. */
export async function loadConfig(root: string): Promise<{ config: Config; text: string } | { line: string }> {
  if ((await linkedPart(root, CONFIG_PATH)) !== undefined) return { line: symlinkLine(CONFIG_PATH, LINK_WORDS) };
  const unusable = { line: `E-config ${JSON.stringify(CONFIG_PATH)} is missing or not a usable config, so nothing is done` };
  const info = await stat(join(root, CONFIG_PATH)).catch(() => undefined);
  if (info === undefined || !info.isFile() || info.size > MAX_BYTES) return unusable;
  try {
    const text = await readFile(join(root, CONFIG_PATH), 'utf8');
    if (jsonDepth(text) > MAX_JSON_DEPTH) return unusable;
    const config = checkedConfig(JSON.parse(text));
    return config === undefined ? unusable : { config, text };
  } catch {
    return unusable;
  }
}

/** `bf watch add <glob>`: adds the pattern to `watch` in `beautifact/config.json`, once. */
export async function watchAdd(options: WatchAddOptions): Promise<CommandOutput> {
  const loaded = await loadConfig(options.root);
  if ('line' in loaded) return { lines: [loaded.line] };
  const { config } = loaded;
  if (!isGlob(options.pattern)) return { lines: [`E-watch ${JSON.stringify(options.pattern)} is not a valid watch pattern, so the config is unchanged`] };
  if (config.watch.includes(options.pattern)) return { lines: [`already watched: ${options.pattern}`] };
  config.watch.push(options.pattern);
  const skipped = await saveConfig(options.root, config);
  return { lines: [skipped ?? `watching: ${options.pattern}`] };
}

/** `bf legend`: the compact legend generated from the descriptions in the theme's template files. */
export async function legend(options: RootOptions): Promise<CommandOutput> {
  const read = await readCheckedConfig(options.root);
  if ('line' in read) return { lines: [read.line] };
  return { lines: legendLines(await openTheme(options.root, read.themeName)) };
}

/** A theme file is project data, so it reaches an agent as one line with no hidden characters. */
const themeText = (text: string): string => cleanLine(dataText(text));

/** A type or a variation as an agent reads it: its name, and its cleaned description, empty when it has none. */
export interface ThemeEntry {
  name: string;
  description: string;
}

/** A type, described by its default template, with its other variations. */
export interface TypeEntry extends ThemeEntry {
  variations: ThemeEntry[];
}

const byName = ([a]: [string, unknown], [b]: [string, unknown]): number => (a < b ? -1 : 1);
const themeEntry = (name: string, description: string | undefined): ThemeEntry => ({ name, description: themeText(description ?? '') });

/** The types of a theme and their variations, each sorted by name. */
export function typeEntries(theme: ActiveTheme): TypeEntry[] {
  return [...theme.types].sort(byName).map(([name, type]) => ({
    ...themeEntry(name, type.variations.get('default')?.description),
    variations: [...type.variations]
      .filter(([variation]) => variation !== 'default')
      .sort(byName)
      .map(([variation, file]) => themeEntry(variation, file.description)),
  }));
}

/** `name: description`, or the name alone. */
export const entryText = ({ name, description }: ThemeEntry): string => (description === '' ? name : `${name}: ${description}`);

/** The hint rule that opens the legend and the map of the main skill. */
export const HINT_RULE = 'Write a type hint on every block, and an id only on a block you cite.';

/** The legend of a theme, one string per line: each type and its variations, with their descriptions. */
export function legendLines(theme: ActiveTheme): string[] {
  const lines = [HINT_RULE];
  const types = typeEntries(theme);
  if (types.length === 0) return lines;
  lines.push('Types, each with its other variations (write type/variation):');
  for (const type of types) {
    lines.push(`- ${entryText(type)}`);
    for (const variation of type.variations) lines.push(`  - ${entryText(variation)}`);
  }
  return lines;
}

const THEME_NAME = /^[a-z][a-z0-9-]*$/;

/** A config problem, shaped like a document issue so the build reports it the same way. */
export interface ConfigIssue {
  code: string;
  label: string;
  message: string;
  warning: boolean;
}

/** The 1-based line of every key in a JSON text, by path (keys joined with a NUL). */
function keyLines(text: string): Map<string, number> {
  const lines = new Map<string, number>();
  const stack: { array: boolean; key: string; index: number; expectKey: boolean; started: boolean }[] = [];
  let line = 1;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i] as string;
    const top = stack.at(-1);
    if (top?.array && !top.started && !/[\s,\]]/.test(char)) {
      top.started = true;
      lines.set(stack.map((frame) => (frame.array ? String(frame.index) : frame.key)).join('\0'), line);
    }
    if (char === '\n') line += 1;
    else if (char === '"') {
      let end = i + 1;
      while (end < text.length && text[end] !== '"') end += text[end] === '\\' ? 2 : 1;
      if (top && !top.array && top.expectKey) {
        top.key = JSON.parse(text.slice(i, end + 1)) as string;
        top.expectKey = false;
        lines.set(stack.map((frame) => (frame.array ? String(frame.index) : frame.key)).join('\0'), line);
      }
      i = end;
    } else if (char === '{' || char === '[') stack.push({ array: char === '[', key: '', index: 0, expectKey: char === '{', started: false });
    else if (char === '}' || char === ']') stack.pop();
    else if (char === ',' && top) {
      if (top.array) {
        top.index += 1;
        top.started = false;
      } else top.expectKey = true;
    }
  }
  return lines;
}

/** `/`, or `/` and one name. */
const ROUTE = /^\/(?:[a-z0-9][a-z0-9-]*)?$/;

/**
 * An `installDir` init can use. The path lands in a shell command, so its characters are an allowlist. The letters leave
 * out modifier letters and U+01C0 to U+01C3, which look like punctuation. It does not start with two slashes, which name
 * a network share or a device, and a slash follows a drive letter.
 */
const INSTALL_DIR = /^(?![/\\]{2}|[A-Za-z]:(?![/\\]))(?:(?![\u01C0-\u01C3])[\p{Lu}\p{Ll}\p{Lt}\p{Lo}\p{Nd} ._():/\\-])+$/u;

/**
 * A text key that one command reads. A value that does not match `pattern` gives only a warning line: `code`, the line of
 * the key, the value, and `problem`. A project with no usable config has no such key.
 */
async function readTextKey(
  root: string,
  key: string,
  pattern: RegExp,
  code: string,
  problem: string,
): Promise<{ value?: string; warning?: string }> {
  const loaded = await loadConfig(root);
  if ('line' in loaded || !Object.hasOwn(loaded.config, key)) return {};
  const value = (loaded.config as unknown as Record<string, unknown>)[key];
  if (typeof value === 'string' && pattern.test(value)) return { value };
  const where = `${CONFIG_PATH}:${keyLines(loaded.text).get(key) ?? 1}`;
  return { warning: `${code} ${where} ${JSON.stringify(value)} ${problem}` };
}

/** The `route` under which `bf serve` gives pages clean addresses. An unusable one gives only the line that says so. */
export async function readRoute(root: string): Promise<{ route?: string | undefined; warning?: string | undefined }> {
  const { value, warning } = await readTextKey(root, 'route', ROUTE, 'W-route', 'is not "/" or "/" and one name, so there is no route');
  return { route: value, warning };
}

/** The `installDir` whose `node_modules` holds the copy the hooks run. An unusable one gives only the line that says so. */
export async function readInstallDir(root: string): Promise<{ installDir?: string | undefined; warning?: string | undefined }> {
  const problem = 'is not a folder path that init can use, so the project root is used';
  const { value, warning } = await readTextKey(root, 'installDir', INSTALL_DIR, 'W-installDir', problem);
  return { installDir: value, warning };
}

interface CheckedConfig {
  config: Config;
  issues: ConfigIssue[];
  assets: AssetPlan;
  themeName: string;
  /** The versions each source keeps, or undefined when every version is kept. */
  historyLimit: number | undefined;
}

/** Reads the config and checks its asset, theme, and history keys. Each problem is an issue. The file on disk is never changed. */
export async function readCheckedConfig(root: string): Promise<CheckedConfig | { line: string }> {
  const loaded = await loadConfig(root);
  if ('line' in loaded) return loaded;
  const { config, text } = loaded;
  const lines = keyLines(text);
  const issues: ConfigIssue[] = [];
  const where = (path: string[]): string => `${CONFIG_PATH}:${lines.get(path.join('\0')) ?? 1}`;
  const planned = planAssets(config.assets, config.trustedSources, where);
  issues.push(...planned.issues);
  const themeName = themeNameOf(config, lines, issues);
  return { config, issues, assets: planned.plan, themeName, historyLimit: historyLimitOf(config, where, issues) };
}

/** The history limit. A `history` that is not a whole number of 1 or more is reported, and every version is kept. */
function historyLimitOf(config: Config, where: (path: string[]) => string, issues: ConfigIssue[]): number | undefined {
  if (!Object.hasOwn(config, 'history')) return undefined;
  const { history } = config;
  if (typeof history === 'number' && Number.isInteger(history) && history >= 1) return history;
  issues.push({
    code: 'history',
    label: 'history',
    message: `${where(['history'])} ${JSON.stringify(history)} is not a whole number of 1 or more, so every version is kept`,
    warning: true,
  });
  return undefined;
}

/** The theme name the build will look up. An invalid `theme` is reported and the build uses `default` instead. The file is not changed. */
function themeNameOf(config: Config, lines: Map<string, number>, issues: ConfigIssue[]): string {
  if (!Object.hasOwn(config, 'theme')) return 'default';
  const theme: unknown = config.theme;
  if (typeof theme === 'string' && THEME_NAME.test(theme)) return theme;
  const line = lines.get('theme') ?? 1;
  issues.push({
    code: 'theme',
    label: `${CONFIG_PATH}:${line}`,
    message: `${JSON.stringify(theme)} is not a theme name, so the theme is default`,
    warning: false,
  });
  return 'default';
}
