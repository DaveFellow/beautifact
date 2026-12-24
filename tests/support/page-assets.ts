// Shared values for change 003 slice 2: page assets and trusted sources. Test support only.
import dgram from 'node:dgram';
import dns from 'node:dns';
import http from 'node:http';
import http2 from 'node:http2';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import net from 'node:net';
import { posix } from 'node:path';
import tls from 'node:tls';
import { expect, vi } from 'vitest';
import { attr, descendants, type HtmlElement } from './html.js';
import { CONFIG_PATH, namesConfigLine, planConfig } from './open-design.js';
import { makeProject, type Page, type Project } from './project.js';
import { runSplit, type SplitRun } from './split-run.js';

export { CONFIG_PATH, namesConfigLine };

/** The `docs/login.md` source of the slice 2 plan. */
export const LOGIN_MD = `## Login
<!-- bf:sec m4q1 -->
Users sign in with email.
`;

/** The `docs/signup.md` source of the slice 2 plan. */
export const SIGNUP_MD = `## Signup
<!-- bf:sec s5p2 -->
Users create an account.
`;

export const LOGIN_PAGE = 'beautifact/docs/docs/login.html';
export const SIGNUP_PAGE = 'beautifact/docs/docs/signup.html';

/** `'self'`, `file:`, `'unsafe-inline'`, `'unsafe-eval'`, `data:`, and `blob:`. */
export const BASE_SOURCES = ["'self'", 'file:', "'unsafe-inline'", "'unsafe-eval'", 'data:', 'blob:'];

/** The `assets` and `trustedSources` values of one config. A field left `undefined` is absent from the config. */
export interface AssetFields {
  assets?: unknown;
  trustedSources?: unknown;
}

/** The written config text, and the 1-based config line of each list item. */
export interface AssetConfig {
  text: string;
  assetLines: number[];
  trustLines: number[];
}

/** One field as config lines: a list puts each item on its own line; any other value stays on the key's line. */
function fieldLines(key: string, value: unknown, last: boolean): string[] {
  const comma = last ? '' : ',';
  if (Array.isArray(value)) {
    if (value.length === 0) return [`  ${JSON.stringify(key)}: []${comma}`];
    return [
      `  ${JSON.stringify(key)}: [`,
      ...value.map((item, index) => `    ${JSON.stringify(item)}${index < value.length - 1 ? ',' : ''}`),
      `  ]${comma}`,
    ];
  }
  return [`  ${JSON.stringify(key)}: ${JSON.stringify(value)}${comma}`];
}

/**
 * The plan config (the shared config watching `docs/*.md`) with the given `assets` and `trustedSources`.
 * Each list item sits on its own line.
 */
export function assetConfig(fields: AssetFields): AssetConfig {
  const base = JSON.stringify(planConfig(), null, 2).split('\n');
  expect(base.at(-1)).toBe('}');
  const head = base.slice(0, -1);
  const extra: [string, unknown][] = [];
  if (fields.assets !== undefined) extra.push(['assets', fields.assets]);
  if (fields.trustedSources !== undefined) extra.push(['trustedSources', fields.trustedSources]);
  if (extra.length === 0) return { text: `${base.join('\n')}\n`, assetLines: [], trustLines: [] };
  const lines = [...head.slice(0, -1), `${head.at(-1) ?? ''},`];
  const assetLines: number[] = [];
  const trustLines: number[] = [];
  extra.forEach(([key, value], index) => {
    const start = lines.length + 1;
    const added = fieldLines(key, value, index === extra.length - 1);
    if (Array.isArray(value)) {
      const target = key === 'assets' ? assetLines : trustLines;
      value.forEach((_item, itemIndex) => target.push(start + 1 + itemIndex));
    }
    lines.push(...added);
  });
  lines.push('}');
  const text = `${lines.join('\n')}\n`;
  JSON.parse(text);
  return { text, assetLines, trustLines };
}

/** A project with `docs/login.md`, `docs/signup.md`, the given files, and the plan config with these fields. */
export function assetProject(
  fields: AssetFields,
  files: Record<string, string | Uint8Array> = {},
): { project: Project; config: AssetConfig } {
  const project = makeProject({ 'docs/login.md': LOGIN_MD, 'docs/signup.md': SIGNUP_MD, ...files }, planConfig());
  const config = assetConfig(fields);
  project.write(CONFIG_PATH, config.text);
  return { project, config };
}

/** Runs `bf build docs/login.md`. */
export function buildLogin(project: Project): Promise<SplitRun> {
  return runSplit(project, ['build', 'docs/login.md']);
}

/** Runs `bf build --all`, which writes both pages. */
export function buildAll(project: Project): Promise<SplitRun> {
  return runSplit(project, ['build', '--all']);
}

/** The `head` element of the page. Asserts there is exactly one. */
export function headOf(page: Page): HtmlElement {
  const heads = page.elements().filter((element) => element.tag === 'head');
  expect(heads, 'the head element').toHaveLength(1);
  return heads[0] as HtmlElement;
}

/** True for an asset tag: a `link` element, or a `script` element with a `src` attribute. */
export function isAssetTag(element: HtmlElement): boolean {
  return element.tag === 'link' || (element.tag === 'script' && element.attrs.has('src'));
}

/** The asset tags inside `root`, in document order. */
export function assetTagsIn(root: HtmlElement): HtmlElement[] {
  return descendants(root).filter(isAssetTag);
}

/** The asset tags anywhere on the page, in document order. */
export function pageAssetTags(page: Page): HtmlElement[] {
  return page.elements().filter(isAssetTag);
}

/** The asset tags inside the page's `head`, in document order. */
export function headAssetTags(page: Page): HtmlElement[] {
  return assetTagsIn(headOf(page));
}

/** Every attribute of the element, as a plain object. */
export function attributesOf(element: HtmlElement): Record<string, string> {
  return Object.fromEntries(element.attrs);
}

/** A short label for an asset tag: `<tag> <src or href>`. */
export function label(element: HtmlElement): string {
  return `${element.tag} ${attr(element, 'src') ?? attr(element, 'href') ?? ''}`;
}

/** The `script` elements on the page whose `src` is exactly `src`. */
export function scriptsWithSrc(page: Page, src: string): HtmlElement[] {
  return page.elements().filter((element) => element.tag === 'script' && attr(element, 'src') === src);
}

/** The `link` elements on the page whose `href` is exactly `href`. */
export function linksWithHref(page: Page, href: string): HtmlElement[] {
  return page.elements().filter((element) => element.tag === 'link' && attr(element, 'href') === href);
}

/** Each `href` or `src` on the page that holds `part`, as `<tag> <name>=<value>`. */
export function urlsHolding(page: Page, part: string): string[] {
  return page.elements().flatMap((element) =>
    ['href', 'src']
      .filter((name) => (attr(element, name) ?? '').includes(part))
      .map((name) => `${element.tag} ${name}=${attr(element, name) ?? ''}`),
  );
}

/** The policies on the page: `meta` elements whose `http-equiv` is `Content-Security-Policy`, compared without case. */
export function policiesIn(root: HtmlElement): HtmlElement[] {
  return descendants(root).filter(
    (element) => element.tag === 'meta' && (attr(element, 'http-equiv') ?? '').toLowerCase() === 'content-security-policy',
  );
}

/** The policy's `content`, split at `;`, each part trimmed, empty parts dropped. */
export function directivesOf(policy: HtmlElement): string[] {
  return (attr(policy, 'content') ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

/**
 * Asserts the page has exactly one policy, inside the `head`, with exactly three directives: one `default-src`,
 * `form-action 'none'`, and `base-uri 'self'`. Returns the `default-src` sources (the words after `default-src`), sorted.
 */
export function defaultSrcSources(page: Page): string[] {
  const policies = policiesIn(page.doc);
  expect(policies, 'policies on the page').toHaveLength(1);
  expect(policiesIn(headOf(page)), 'policies in the head').toHaveLength(1);
  const directives = directivesOf(policies[0] as HtmlElement);
  expect(directives, 'policy directives').toHaveLength(3);
  expect(directives, 'the form-action directive').toContain("form-action 'none'");
  expect(directives, 'the base-uri directive').toContain("base-uri 'self'");
  const defaults = directives.map((directive) => directive.split(/\s+/)).filter((words) => words[0] === 'default-src');
  expect(defaults, 'default-src directives').toHaveLength(1);
  return [...new Set((defaults[0] ?? []).slice(1))].sort();
}

/** The given sources as a sorted set, to compare with `defaultSrcSources`. */
export function sourceSet(sources: string[]): string[] {
  return [...new Set(sources)].sort();
}

/** The lines of `run` that the fresh run does not hold, counted as a multiset. */
export function addedLines(run: SplitRun, fresh: SplitRun): string[] {
  const pool = [...fresh.lines];
  const added: string[] = [];
  for (const line of run.lines) {
    const index = pool.indexOf(line);
    if (index >= 0) pool.splice(index, 1);
    else added.push(line);
  }
  return added;
}

/** Asserts the run has exactly `count` more lines than the fresh run, and returns those lines. */
export function expectMoreLines(run: SplitRun, fresh: SplitRun, count: number): string[] {
  const added = addedLines(run, fresh);
  expect(run.lines.length - fresh.lines.length, `output lines beyond the fresh copy: ${JSON.stringify(added)}`).toBe(count);
  expect(added, 'lines the fresh copy does not print').toHaveLength(count);
  return added;
}

/** Asserts the run has the same lines as the fresh run, compared as a multiset. */
export function expectSameLines(run: SplitRun, fresh: SplitRun): void {
  expect([...run.lines].sort()).toEqual([...fresh.lines].sort());
}

/** The report lines that name `beautifact/config.json` and that line number. */
export function configLineReports(run: SplitRun, lineNumber: number): string[] {
  return run.lines.filter((line) => namesConfigLine(line, lineNumber));
}

/** The project path an asset path reaches, read from the folder of `pagePath`. Both paths are relative to the project root. */
export function reachedFrom(pagePath: string, assetPath: string): string {
  return posix.normalize(posix.join(posix.dirname(pagePath), assetPath));
}

/** Replaces every network and DNS entry point with a recorder that refuses the call. Restore with `restoreNetwork`. */
export function trapNetwork(): string[] {
  const attempts: string[] = [];
  const entryPoints: [string, object, string][] = [
    ['net', net, 'connect'],
    ['net', net, 'createConnection'],
    ['net.Socket', net.Socket.prototype, 'connect'],
    ['tls', tls, 'connect'],
    ['http', http, 'request'],
    ['http', http, 'get'],
    ['https', https, 'request'],
    ['https', https, 'get'],
    ['http2', http2, 'connect'],
    ['dgram', dgram, 'createSocket'],
    ['dns', dns, 'lookup'],
    ['dns', dns, 'resolve'],
    ['dns', dns, 'resolve4'],
    ['dns', dns, 'resolve6'],
    ['dns', dns, 'resolveAny'],
    ['dns.promises', dns.promises, 'lookup'],
    ['dns.promises', dns.promises, 'resolve'],
    ['dns.promises', dns.promises, 'resolve4'],
    ['dns.promises', dns.promises, 'resolve6'],
    ['globalThis', globalThis, 'fetch'],
  ];
  for (const [owner, target, name] of entryPoints) {
    vi.spyOn(target as Record<string, (...args: unknown[]) => unknown>, name).mockImplementation(() => {
      attempts.push(`${owner}.${name}`);
      throw new Error(`network trapped: ${owner}.${name}`);
    });
  }
  syncBuiltinESMExports();
  return attempts;
}

/** Puts back every entry point `trapNetwork` replaced. */
export function restoreNetwork(): void {
  vi.restoreAllMocks();
  syncBuiltinESMExports();
}
