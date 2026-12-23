// Shared fixtures for the theme event tests (change 004, slice 6). Test support only.
import { expect } from 'vitest';
import type { PageElement, PageRun } from '../support/page-run.js';
import { only } from './themes-fixture.js';

/** A shell whose `head` holds one inline script for each of `scripts`, and whose footer sits outside every block. */
export function eventShell(...scripts: string[]): string {
  const inline = scripts.map((code) => `<script>\n${code}\n</script>`).join('');
  return `<!doctype html><html><head><title>{{page.title}}</title>${inline}</head><body>{{page.content}}<footer><p>Foot.</p></footer></body></html>`;
}

/** The source of a handler that records its calls in `window.calls`. */
export function handler(name: string): string {
  return `function ${name}(event, element) { window.calls.push({ name: '${name}', event: event, element: element }); }`;
}

/** A theme script that defines the handlers and registers them with one `beautifact.on` call. */
export function register(...names: string[]): string {
  return `window.calls = window.calls || [];\n${names.map(handler).join('\n')}\nbeautifact.on({ ${names.join(', ')} });`;
}

/** The T1.1 `req` template: one button that calls `copyLink`. */
export const BUTTON_REQ = '<article><button on:click="copyLink">Copy</button>{{body}}</article>\n';

export interface HandlerCall {
  name: string;
  event: unknown;
  element: unknown;
}

/** The calls the recording handlers got, in order. */
export function calls(page: PageRun): HandlerCall[] {
  return Array.from((page.window.calls ?? []) as ArrayLike<HandlerCall>);
}

export function called(page: PageRun): string[] {
  return calls(page).map((call) => call.name);
}

export function onlyElement(page: PageRun, tag: string): PageElement {
  return only(page.byTag(tag), tag);
}

/** Asserts exactly one `console` call since index `from`, a warning that names `name`. */
export function expectOneWarning(page: PageRun, name: string, from = 0): void {
  const since = page.console.slice(from);
  expect(since.map((call) => call.method), `console calls for ${name}`).toEqual(['warn']);
  expect(since[0]?.text, 'warning text').toMatch(new RegExp(`(?<![A-Za-z0-9-])${name}(?![A-Za-z0-9-])`));
}
