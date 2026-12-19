// Temporary theme projects for the themes tests. Test support only.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, onTestFinished } from 'vitest';
import { build, type BuildResult } from '../../src/index.js';
import { attr, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import { pagePathFor } from '../support/project.js';

export const SPEC = 'docs/spec.md';
export const PAGE = pagePathFor(SPEC);

const THEME_RAN = '__bfThemeRan';

export interface ThemeProject {
  root: string;
  write(path: string, content: string): void;
  path(relativePath: string): string;
  bytes(relativePath: string): Buffer | undefined;
  text(relativePath: string): string | undefined;
  /** Makes `linkPath` a symlink to `target`. `target` is absolute. */
  link(linkPath: string, target: string): void;
}

/** `beautifact/config.json` for a manual project. `theme` is omitted when absent. */
export function manualConfig(theme?: string): string {
  const config: Record<string, unknown> = {
    mode: 'manual',
    watch: ['docs/**/*.md'],
  };
  if (theme !== undefined) config.theme = theme;
  return `${JSON.stringify(config, null, 2)}\n`;
}

/** The page shell seeded into every theme folder that `files` creates without its own `theme.html`. */
export const MINIMAL_SHELL =
  '<!doctype html><html><head><title>{{page.title}}</title></head><body>{{page.content}}</body></html>\n';

const THEME_FILE = /^beautifact\/themes\/([^/]+)\//;

export interface ThemeProjectOptions {
  /** Set to `false` to leave a theme folder without `theme.html` unless `files` holds one. Defaults to `true`. */
  seedShell?: boolean;
}

/**
 * A fresh project with `config` written as given. Removed when the test ends.
 * Every `beautifact/themes/<name>/` folder that `files` creates gets a minimal valid `theme.html`,
 * unless `files` already holds that theme's `theme.html` or `options.seedShell` is `false`.
 */
export function makeThemeProject(
  config: string,
  files: Record<string, string> = {},
  options: ThemeProjectOptions = {},
): ThemeProject {
  const root = mkdtempSync(join(tmpdir(), 'bf-theme-'));
  onTestFinished(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const project: ThemeProject = {
    root,
    path: (relativePath) => join(root, relativePath),
    write(relativePath, content) {
      const full = join(root, relativePath);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    },
    bytes(relativePath) {
      const full = join(root, relativePath);
      return existsSync(full) ? readFileSync(full) : undefined;
    },
    text(relativePath) {
      return this.bytes(relativePath)?.toString('utf8');
    },
    link(linkPath, target) {
      const full = join(root, linkPath);
      mkdirSync(dirname(full), { recursive: true });
      symlinkSync(target, full);
    },
  };
  project.write('beautifact/config.json', config);
  for (const [path, content] of Object.entries(files)) project.write(path, content);
  if (options.seedShell !== false) {
    const themes = new Set<string>();
    for (const path of Object.keys(files)) {
      const name = THEME_FILE.exec(path)?.[1];
      if (name !== undefined) themes.add(name);
    }
    for (const name of themes) {
      const shell = `beautifact/themes/${name}/theme.html`;
      if (!Object.hasOwn(files, shell)) project.write(shell, MINIMAL_SHELL);
    }
  }
  return project;
}

/** Builds `docs/spec.md` and asserts the command would exit 0. */
export async function buildSpec(project: ThemeProject): Promise<BuildResult> {
  const result = await build({ root: project.root, files: [SPEC] });
  expect(result.ok, 'build exits 0').toBe(true);
  return result;
}

/** The written page. Asserts `beautifact/docs/docs/spec.html` exists. */
export function pageHtml(project: ThemeProject): string {
  const html = project.text(PAGE);
  expect(html, `${PAGE} is written`).toBeTypeOf('string');
  return html ?? '';
}

export function byTag(source: string | HtmlElement, tag: string): HtmlElement[] {
  const root = typeof source === 'string' ? parseHtml(source) : source;
  return descendants(root).filter((element) => element.tag === tag);
}

export function childTag(element: HtmlElement, tag: string): HtmlElement[] {
  return element.children.flatMap((child) => (child.kind === 'element' && child.tag === tag ? [child] : []));
}

export function only<T>(items: readonly T[], label: string): T {
  expect(items, label).toHaveLength(1);
  return items[0] as T;
}

export function withId(source: string | HtmlElement, id: string): HtmlElement {
  const root = typeof source === 'string' ? parseHtml(source) : source;
  const found = descendants(root).find((element) => attr(element, 'id') === id);
  expect(found, `element with id ${id}`).toBeDefined();
  return found as HtmlElement;
}

export function expectTyped(element: HtmlElement, type: string, variant: string): void {
  expect(attr(element, 'data-type'), `${element.tag} data-type`).toBe(type);
  expect(attr(element, 'data-variant'), `${element.tag} data-variant`).toBe(variant);
}

export function expectRouted(element: HtmlElement): void {
  expect(attr(element, 'data-route') ?? '', `${element.tag} data-route`).not.toBe('');
}

/** Visible text of `html`, with script and style skipped. */
export function visibleText(html: string): string {
  return textOf(parseHtml(html));
}

/** Raw text of an element's children, with no entity decoding beyond the parser. */
export function rawText(element: HtmlElement): string {
  return element.children.map((child) => (child.kind === 'text' ? child.value : '')).join('');
}

export function scriptSource(element: HtmlElement): string {
  return rawText(only(childTag(element, 'script'), `${element.tag} script`));
}

/** True when `token` appears in `line` as its own name, not as part of a longer name. */
export function names(line: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^A-Za-z0-9-])${escaped}(?:[^A-Za-z0-9-]|$)`).test(line);
}

function isThemeLine(line: string, prefix: string, tokens: readonly string[]): boolean {
  return line.startsWith(prefix) && tokens.every((token) => names(line, token)) && !line.includes('not a usable config');
}

/** The one report line with `prefix` that names every token. */
export function oneReport(report: readonly string[], prefix: string, tokens: readonly string[]): void {
  const lines = report.filter((line) => isThemeLine(line, prefix, tokens));
  expect(lines, `${prefix} line naming ${tokens.join(', ')}`).toHaveLength(1);
}

/** The one `E-` line that names `file` and `lineNo`. */
export function oneIssue(report: readonly string[], file: string, lineNo: number): void {
  const lineNoPattern = new RegExp(`(?:^|\\D)${String(lineNo)}(?:\\D|$)`);
  const lines = report.filter((line) => isThemeLine(line, 'E-', [file]) && lineNoPattern.test(line));
  expect(lines, `${file} line ${String(lineNo)}`).toHaveLength(1);
}

/** No theme error, theme warning, or near-variation fix. */
export function expectClean(report: readonly string[]): void {
  const diagnostics = report.filter((line) => line.startsWith('E-') || line.startsWith('W-') || line.startsWith('fixed:'));
  expect(diagnostics, 'theme warnings, errors, and fixes').toEqual([]);
}

export function expectNoPrefix(report: readonly string[], prefix: string): void {
  expect(
    report.filter((line) => line.startsWith(prefix)),
    prefix,
  ).toEqual([]);
}

export function clearThemeRan(): void {
  Reflect.deleteProperty(globalThis, THEME_RAN);
}

/** True when the build process assigned `globalThis.__bfThemeRan`. */
export function themeRan(): boolean {
  return Object.hasOwn(globalThis, THEME_RAN);
}
