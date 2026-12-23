// Shared values for change 003 slice 1: live diagrams. Test support only.
import { expect } from 'vitest';
import type { Config } from '../../src/index.js';
import { attr, descendants, type HtmlElement } from './html.js';
import { SHARED_CONFIG, type Page, type Project } from './project.js';
import { runSplit, type SplitRun } from './split-run.js';

export const CONFIG_PATH = 'beautifact/config.json';

/** The shared config watching `docs/*.md`. The shipped default theme renders `sec`, `steps`, and `diagram`. */
export function planConfig(): Config {
  return structuredClone(SHARED_CONFIG);
}

/** Runs `bf build docs/login.md` from the project root. */
export function buildLogin(project: Project): Promise<SplitRun> {
  return runSplit(project, ['build', 'docs/login.md']);
}

/** True when the line names the config file and that line number. */
export function namesConfigLine(line: string, lineNumber: number): boolean {
  return line.includes(CONFIG_PATH) && new RegExp(`(^|\\D)${lineNumber}(\\D|$)`).test(line);
}

/** Every attribute name on the page that starts with `on`. */
export function handlerAttributes(page: Page): string[] {
  return page.elements().flatMap((element) => [...element.attrs.keys()].filter((name) => name.startsWith('on')));
}

/**
 * Asserts that the page's only scripts are the parser's own two: the inline event script, with no `src`, and the
 * JSON index.
 */
export function expectOnlyIndexScript(page: Page): void {
  const scripts = page.elements().filter((element) => element.tag === 'script');
  expect(scripts, 'script elements: the event script and the JSON index').toHaveLength(2);
  expect(scripts.filter((script) => script.attrs.has('src')), 'scripts with a src').toEqual([]);
  const events = scripts.filter((script) => rawText(script).includes('window.beautifact'));
  expect(events, 'the inline event script').toHaveLength(1);
  expect(scripts.filter((script) => attr(script, 'type') === 'application/json'), 'the JSON index').toHaveLength(1);
  expect(page.jsonIndex()).toBeTypeOf('object');
}

/** Elements with that tag inside `root`. */
export function tagged(root: HtmlElement, tag: string): HtmlElement[] {
  return descendants(root).filter((element) => element.tag === tag);
}

/** Child elements of `element`. */
export function childElements(element: HtmlElement): HtmlElement[] {
  return element.children.filter((child): child is HtmlElement => child.kind === 'element');
}

/** The text nodes directly inside `element`, joined as written. */
export function rawText(element: HtmlElement): string {
  return element.children.map((child) => (child.kind === 'text' ? child.value : '')).join('');
}

/**
 * The text a browser reads from a `pre` element: its text nodes joined as written, without the one line break an
 * HTML parser drops right after the `pre` start tag. Then at most one final line break is removed.
 */
export function preText(pre: HtmlElement): string {
  const raw = rawText(pre);
  const afterStart = raw.startsWith('\r\n') ? raw.slice(2) : raw.startsWith('\n') ? raw.slice(1) : raw;
  return afterStart.replace(/\r?\n$/, '');
}

/** The `pre` elements with the class `mermaid` inside `root`. */
export function mermaidPres(root: HtmlElement): HtmlElement[] {
  return tagged(root, 'pre').filter((pre) => (attr(pre, 'class') ?? '').split(/\s+/).includes('mermaid'));
}

/** Number of non-overlapping occurrences of `part` in `text`. */
export function occurrences(text: string, part: string): number {
  return text.split(part).length - 1;
}
