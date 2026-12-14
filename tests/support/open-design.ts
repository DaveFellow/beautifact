// Shared values for change 003 slice 1: open tags and live diagrams. Test support only.
import { expect } from 'vitest';
import type { Config } from '../../src/index.js';
import { attr, descendants, type HtmlElement } from './html.js';
import { SHARED_CONFIG, type Page, type Project } from './project.js';
import { runSplit, type SplitRun } from './split-run.js';

export const CONFIG_PATH = 'beautifact/config.json';

/** The `specs.md` §7 config watching `docs/*.md`, with `sec` (`section`, class `area`), `steps` (`ol`), and `diagram` (`figure`). */
export function planConfig(): Config {
  const config = structuredClone(SHARED_CONFIG);
  config.types['sec'] = { tag: 'section', class: ['area'] };
  config.types['steps'] = { tag: 'ol' };
  config.types['diagram'] = { tag: 'figure' };
  return config;
}

export type TagTarget = 'sec' | 'steps' | 'req' | 'button';

/** The plan config with one type tag, or the `req/card` child `button` tag, set to `tag`. */
export function configWithTag(target: TagTarget, tag: string, config: Config = planConfig()): Config {
  const copy = structuredClone(config);
  if (target === 'button') {
    const button = copy.types['req']?.variants?.['card']?.children?.['button'];
    expect(button, 'the req/card child button').toBeDefined();
    if (button) button.tag = tag;
  } else {
    const type = copy.types[target];
    expect(type, `the type ${target}`).toBeDefined();
    if (type) type.tag = tag;
  }
  return copy;
}

/** Runs `bf build docs/login.md` from the project root. */
export function buildLogin(project: Project): Promise<SplitRun> {
  return runSplit(project, ['build', 'docs/login.md']);
}

/** The 1-based line number in `beautifact/config.json` of the line that sets `"tag"` to `tag`. */
export function tagLine(project: Project, tag: string): number {
  const lines = (project.text(CONFIG_PATH) ?? '').split('\n');
  const index = lines.findIndex((line) => line.includes(`"tag": ${JSON.stringify(tag)}`));
  expect(index, `config line with "tag": ${JSON.stringify(tag)}`).toBeGreaterThanOrEqual(0);
  return index + 1;
}

/** True when the line names the config file and that line number. */
export function namesConfigLine(line: string, lineNumber: number): boolean {
  return line.includes(CONFIG_PATH) && new RegExp(`(^|\\D)${lineNumber}(\\D|$)`).test(line);
}

/** Every attribute name on the page that starts with `on`. */
export function handlerAttributes(page: Page): string[] {
  return page.elements().flatMap((element) => [...element.attrs.keys()].filter((name) => name.startsWith('on')));
}

/** Asserts that every `script` element on the page is the parser's own JSON index, and that there is exactly one. */
export function expectOnlyIndexScript(page: Page): void {
  const scripts = page.elements().filter((element) => element.tag === 'script');
  expect(scripts, 'script elements: only the JSON index').toHaveLength(1);
  expect(scripts.map((script) => attr(script, 'type'))).toEqual(['application/json']);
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
