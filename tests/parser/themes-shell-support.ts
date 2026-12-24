// Shared readers for the page shell tests (change 004, slice 2). Test support only.
import { posix } from 'node:path';
import { expect } from 'vitest';
import { attr, textOf, type HtmlElement } from '../support/html.js';
import {
  byTag,
  childTag,
  expectRouted,
  expectTyped,
  only,
  type ThemeProject,
} from './themes-fixture.js';

/** A `config.json` for a manual project that watches `watch` and names `theme`, with any extra keys. */
export function shellConfig(theme: string, extra: Record<string, unknown> = {}, watch: string[] = ['docs/**/*.md']): string {
  return `${JSON.stringify({ mode: 'manual', watch, theme, ...extra }, null, 2)}\n`;
}

/** The only element with this tag inside `source`. */
export function single(source: string | HtmlElement, tag: string): HtmlElement {
  return only(byTag(source, tag), tag);
}

/** The element children of `parent`, in document order. */
export function elementChildren(parent: HtmlElement): HtmlElement[] {
  return parent.children.flatMap((child) => (child.kind === 'element' ? [child] : []));
}

export function isCharset(element: HtmlElement): boolean {
  return element.tag === 'meta' && (attr(element, 'charset') ?? '').toLowerCase() === 'utf-8';
}

export function isPolicy(element: HtmlElement): boolean {
  return element.tag === 'meta' && (attr(element, 'http-equiv') ?? '').toLowerCase() === 'content-security-policy';
}

/** `'self'`, `file:`, `'unsafe-inline'`, `'unsafe-eval'`, `data:`, and `blob:`, plus `origins`, sorted. */
export function restrictiveSources(origins: readonly string[]): string[] {
  return ["'self'", 'file:', "'unsafe-inline'", "'unsafe-eval'", 'data:', 'blob:', ...origins].sort();
}

/**
 * Asserts `policy` has exactly three directives: one `default-src`, `form-action 'none'`, and `base-uri 'self'`.
 * Returns the `default-src` sources, sorted.
 */
export function policySources(policy: HtmlElement): string[] {
  const directives = (attr(policy, 'content') ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part !== '');
  expect(directives, 'policy directives').toHaveLength(3);
  expect(directives, 'the form-action directive').toContain("form-action 'none'");
  expect(directives, 'the base-uri directive').toContain("base-uri 'self'");
  const defaults = directives.map((directive) => directive.split(/\s+/)).filter((words) => words[0] === 'default-src');
  expect(defaults, 'default-src directives').toHaveLength(1);
  return [...new Set((defaults[0] ?? []).slice(1))].sort();
}

/** The index of the first item that passes `test`. Asserts there is one. */
export function indexOfElement(items: readonly HtmlElement[], test: (element: HtmlElement) => boolean, label: string): number {
  const found = items.findIndex(test);
  expect(found, label).toBeGreaterThanOrEqual(0);
  return found;
}

/** Where a link or script target lands, as a project path, read from the folder of the page at `pagePath`. */
export function reached(pagePath: string, target: string | undefined): string {
  expect(target, `target from ${pagePath}`).toBeTypeOf('string');
  return posix.normalize(posix.join(posix.dirname(pagePath), target ?? ''));
}

/** The shell's own stylesheet link, `theme.css`, inside `head`. */
export function themeLink(head: HtmlElement): HtmlElement {
  const links = byTag(head, 'link').filter((link) => attr(link, 'rel') === 'stylesheet' && (attr(link, 'href') ?? '').includes('theme.css'));
  return only(links, 'shell stylesheet link');
}

/**
 * No warning, error, or fix line, except the report line for the unhinted `# <title>` heading.
 * An H1 with no hint is reported by the build before and after the page shell exists, so the plan's «no warnings» cannot cover it.
 */
export function expectCleanBesidesHeading(report: readonly string[], ...titles: string[]): void {
  const headings = titles.map((title) => `E-missing-hint "${title}"`);
  const diagnostics = report.filter((line) => /^(E-|W-|fixed:)/.test(line) && !headings.some((heading) => line.startsWith(heading)));
  expect(diagnostics, 'warnings, errors, and fixes besides the unhinted heading').toEqual([]);
}

/** Asserts `page` is written with the built-in shell, holding one `bf-req` whose paragraph reads `text`. */
export function expectBuiltInShell(project: ThemeProject, page: string, text: string): void {
  const html = project.text(page);
  expect(html, `${page} is written`).toBeTypeOf('string');
  const source = html ?? '';
  expect(source.trimStart().toLowerCase().startsWith('<!doctype html>'), `${page} starts with a doctype`).toBe(true);
  const head = single(source, 'head');
  expect(elementChildren(head).some(isCharset), `${page} head holds the charset`).toBe(true);
  const main = single(source, 'main');
  expectRouted(main);
  const req = single(main, 'bf-req');
  expectTyped(req, 'req', 'default');
  expect(textOf(only(childTag(req, 'p'), 'p'))).toBe(text);
}
