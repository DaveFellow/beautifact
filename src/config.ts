// The one JSON config, its adapters' watch lists, and the legend generated from it.
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { planAssets, type AssetPlan } from './assets.js';
import { globMatcher, jsonDepth, LINK_WORDS, linkedPart, MAX_BYTES, MAX_JSON_DEPTH, symlinkLine, writeGuarded } from './files.js';
import type { CommandOutput, Config, ConfigChoice, Framework, RootOptions, TypeConfig, WatchAddOptions } from './types.js';

export const CONFIG_PATH = 'beautifact/config.json';

const WATCH_LISTS: Record<Framework | 'none', string[]> = {
  none: [],
  openspec: ['openspec/changes/*/{proposal,design,tasks}.md', 'openspec/changes/*/specs/**/spec.md'],
  speckit: ['specs/*/{spec,plan,tasks}.md'],
};

const DEFAULT_TYPES: Record<string, TypeConfig> = {
  req: {
    tag: 'article',
    class: ['card'],
    mods: ['wide', 'warn', 'must', 'should', 'could', 'wont'],
    variants: {
      card: {
        events: [{ name: 'openModal', on: 'click', call: 'button.open' }],
        children: { button: { tag: 'button', functions: ['open'] } },
      },
    },
  },
  ac: { tag: 'dl', fields: ['given', 'when', 'then', 'and', 'but'] },
  sec: { tag: 'section' },
  steps: { tag: 'ol' },
  diagram: { tag: 'figure' },
};

const DEFAULT_PRACTICE: Config['practice'] = ['must-task', 'task-done-when', 'removed-reason'];

/** The adapter's default watch list. */
export function adapterWatchList(framework: Framework): string[] {
  return [...WATCH_LISTS[framework]];
}

/** The config for a framework choice. With «none», the config has no `framework` key. */
export function createConfig(choice: ConfigChoice): Config {
  return {
    ...(choice.framework === 'none' ? {} : { framework: choice.framework }),
    mode: choice.mode ?? 'auto',
    practice: [...DEFAULT_PRACTICE],
    watch: choice.watch ?? [...WATCH_LISTS[choice.framework]],
    types: structuredClone(DEFAULT_TYPES),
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
const shortKeys = (value: Record<string, unknown>): boolean => Object.keys(value).length <= MAX_LIST && Object.keys(value).every((key) => key.length <= MAX_TEXT);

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

function isVariant(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const { events, children } = value;
  const eventsOk =
    events === undefined ||
    (Array.isArray(events) &&
      events.length <= MAX_LIST &&
      events.every((event) => isRecord(event) && isText(event.name) && isText(event.on) && isText(event.call)));
  const childrenOk =
    children === undefined ||
    (isRecord(children) &&
      shortKeys(children) &&
      Object.values(children).every((child) => isRecord(child) && isText(child.tag) && isStrings(child.functions)));
  return eventsOk && childrenOk;
}

function isType(value: unknown): boolean {
  if (!isRecord(value) || !isText(value.tag)) return false;
  for (const key of ['class', 'mods', 'fields']) {
    if (value[key] !== undefined && !isStrings(value[key])) return false;
  }
  const { variants } = value;
  return variants === undefined || (isRecord(variants) && shortKeys(variants) && Object.values(variants).every(isVariant));
}

/** Checks every key that is present against the config schema, and defaults the keys whose absence would throw. */
function checkedConfig(value: unknown): Config | undefined {
  if (!isRecord(value)) return undefined;
  if (value.types === undefined) value.types = {};
  if (!isRecord(value.types) || !shortKeys(value.types)) return undefined;
  if (!Object.values(value.types).every(isType)) return undefined;
  value.watch ??= [];
  if (!isStrings(value.watch) || !value.watch.every(isGlob)) return undefined;
  value.practice ??= [...DEFAULT_PRACTICE];
  if (!isStrings(value.practice)) return undefined;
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

/** `bf legend`: the compact legend generated from `beautifact/config.json`. */
export async function legend(options: RootOptions): Promise<CommandOutput> {
  const loaded = await loadConfig(options.root);
  if ('line' in loaded) return { lines: [loaded.line] };
  return { lines: legendLines(loaded.config) };
}

/** The legend of a config, one string per line. */
export function legendLines(config: Config): string[] {
  const lines = [
    'Write a type hint on every block, and an id only on a block you cite.',
    'Hint, on its own line: <!-- bf:type/variant.mod id|event ^depends ~mentions >builds -->',
    'A heading takes a hint only as the first line right under it; that hint types the section with its heading.',
    'Types:',
  ];
  for (const [name, type] of Object.entries(config.types)) {
    const details = [
      `<${type.tag}>`,
      ...(type.mods ? [`mods ${type.mods.join(' ')}`] : []),
      ...(type.variants ? [`variants ${Object.keys(type.variants).join(' ')}`] : []),
      ...(type.fields ? [`fields ${type.fields.join(' ')}`] : []),
    ];
    lines.push(`- ${name} ${details.join('; ')}`);
  }
  return lines;
}

const TAG = /^[a-z][a-z0-9-]*$/;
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

/**
 * Reads the config and replaces each invalid type or child tag with `div`. Each replacement is an issue that
 * names the config line. The file on disk is never changed.
 */
export async function readCheckedConfig(root: string): Promise<{ config: Config; issues: ConfigIssue[]; assets: AssetPlan; themeName: string; themeExplicit: boolean } | { line: string }> {
  const loaded = await loadConfig(root);
  if ('line' in loaded) return loaded;
  const { config, text } = loaded;
  const lines = keyLines(text);
  const issues: ConfigIssue[] = [];
  const check = (owner: { tag: string }, label: string, path: string[]): void => {
    const { tag } = owner;
    if (typeof tag === 'string' && TAG.test(tag)) return;
    const line = lines.get([...path, 'tag'].join('\0')) ?? 1;
    issues.push({
      code: 'invalid-tag',
      label,
      message: `${CONFIG_PATH}:${line} tag ${JSON.stringify(tag)} is not allowed, so it renders as div`,
      warning: false,
    });
    owner.tag = 'div';
  };
  for (const [name, type] of Object.entries(config.types)) {
    check(type, name, ['types', name]);
    for (const [variantName, variant] of Object.entries(type.variants ?? {})) {
      for (const [childName, child] of Object.entries(variant.children ?? {})) {
        check(child, `${name}/${variantName}/${childName}`, ['types', name, 'variants', variantName, 'children', childName]);
      }
    }
  }
  const where = (path: string[]): string => `${CONFIG_PATH}:${lines.get(path.join('\0')) ?? 1}`;
  const planned = planAssets(config.assets, config.trustedSources, where);
  issues.push(...planned.issues);
  const theme = readTheme(config, lines, issues);
  return { config, issues, assets: planned.plan, themeName: theme.name, themeExplicit: theme.explicit };
}

/** The theme name the build will look up. An invalid `theme` is reported and the build uses `default` instead. The file is not changed. */
function readTheme(config: Config, lines: Map<string, number>, issues: ConfigIssue[]): { name: string; explicit: boolean } {
  if (!Object.hasOwn(config, 'theme')) return { name: 'default', explicit: false };
  const theme: unknown = config.theme;
  if (typeof theme === 'string' && THEME_NAME.test(theme)) return { name: theme, explicit: true };
  const line = lines.get('theme') ?? 1;
  issues.push({
    code: 'theme',
    label: `${CONFIG_PATH}:${line}`,
    message: `${JSON.stringify(theme)} is not a theme name, so the theme is default`,
    warning: false,
  });
  return { name: 'default', explicit: true };
}
