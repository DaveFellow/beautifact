// Page assets and trusted sources: reads the two config fields into a plan, and writes the head tags for one page.
// The parser never reads or fetches an asset. It only writes the tags.
import { posix } from 'node:path';
import { writtenUrls } from './template-values.js';
import { escapeHtml } from './text.js';

/** One report line, shaped like a document issue. */
export interface AssetIssue {
  code: string;
  label: string;
  message: string;
  warning: boolean;
}

/** An attribute value: a string, or `true` for a bare attribute. */
type AttrValue = string | true;

/** One head tag, ready to write. A relative `path` is adjusted for each page. */
export interface AssetTag {
  tag: 'script' | 'link';
  attrs: [string, AttrValue][];
  /** The name of the attribute that holds the path. */
  pathAttr: 'src' | 'href';
  path: string;
  relative: boolean;
}

/** What every page gets in its head. */
export interface AssetPlan {
  tags: AssetTag[];
  /** The Content-Security-Policy content, or undefined when the list trusts every source. */
  policy: string | undefined;
}

export const NO_ASSETS: AssetPlan = { tags: [], policy: undefined };

/** The tool directory. A relative asset path starts here. */
const TOOL_DIR = 'beautifact';
const MAX_ASSETS = 1000;
const MAX_VALUE = 2048;
const MAX_KEYS = 64;
const ANY_SOURCE = '*';
const POLICY_BASE = ["'self'", 'file:', "'unsafe-inline'", "'unsafe-eval'", 'data:', 'blob:'];
/** What a restrictive policy blocks next to its sources: every form submission, and a `<base>` of another address. */
const POLICY_LIMITS = ["form-action 'none'", "base-uri 'self'"];
/** The schemes of an `imagesrcset` URL that can reach another host. */
const HOST_SCHEMES = new Set(['http:', 'https:', 'file:']);
const ASSET_ENDINGS = ['.css', '.js', '.mjs'];
const STYLESHEET_ENDING = '.css';

const GLOBAL_ATTRIBUTES = new Set([
  'accesskey', 'autocapitalize', 'autofocus', 'class', 'contenteditable', 'dir', 'draggable', 'enterkeyhint', 'hidden', 'id',
  'inert', 'inputmode', 'is', 'itemid', 'itemprop', 'itemref', 'itemscope', 'itemtype', 'lang', 'nonce', 'popover', 'role',
  'slot', 'spellcheck', 'style', 'tabindex', 'title', 'translate', 'writingsuggestions',
]);
const TAG_ATTRIBUTES: Record<AssetTag['tag'], Set<string>> = {
  script: new Set(['async', 'blocking', 'crossorigin', 'defer', 'fetchpriority', 'integrity', 'nomodule', 'referrerpolicy', 'src', 'type']),
  link: new Set([
    'as', 'blocking', 'color', 'crossorigin', 'disabled', 'fetchpriority', 'href', 'hreflang', 'imagesizes', 'imagesrcset',
    'integrity', 'media', 'referrerpolicy', 'rel', 'sizes', 'type',
  ]),
};
const ATTRIBUTE_NAME = /^[^\s"'<>/=]+$/;
const CONTROL = /\p{Cc}/u;
/** Whitespace or a control character anywhere in a path. */
const UNSAFE_PATH = /[\s\p{Cc}]/u;
const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const ORIGIN = /^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Where an item is: `beautifact/config.json:<line>` for a config path. */
export type Where = (path: string[]) => string;

const isStandardAttribute = (tag: AssetTag['tag'], name: string): boolean => {
  const lower = name.toLowerCase();
  return (
    GLOBAL_ATTRIBUTES.has(lower) ||
    TAG_ATTRIBUTES[tag].has(lower) ||
    /^on[a-z]+$/.test(lower) ||
    lower.startsWith('data-') ||
    lower.startsWith('aria-')
  );
};

/** The origin of a web URL string, or undefined when the string is not a web URL. */
function webOrigin(value: string): string | undefined {
  if (!/^https?:\/\//i.test(value)) return undefined;
  try {
    const url = new URL(value);
    return url.hostname === '' ? undefined : url.origin;
  } catch {
    return undefined;
  }
}

/**
 * True when the list lets a page load `url`, one candidate of an `imagesrcset`. A URL that names another host is listed
 * only when it is written as `http://` or `https://` and its origin is listed. Any other spelling of a host is not.
 */
function isListed(url: string, allowed: ReadonlySet<string>): boolean {
  // A browser drops the spaces and control characters in front of a URL.
  const read = url.replace(/^[^\u0021-\u{10FFFF}]+/u, '');
  // Two slashes of either kind start the name of a host.
  if (/^[/\\]{2}/.test(read)) return false;
  const scheme = SCHEME.exec(read)?.[0].toLowerCase();
  if (scheme === undefined || !HOST_SCHEMES.has(scheme)) return true;
  const origin = webOrigin(read);
  return origin !== undefined && allowed.has(origin);
}

/** The URLs a browser reads in the `imagesrcset` of a tag, as the page writes it. */
function srcsetUrls(tag: AssetTag): string[] {
  return tag.attrs.flatMap(([name, value]) =>
    name.toLowerCase() === 'imagesrcset' && value !== true ? writtenUrls(escapeHtml(value), 'candidates') : [],
  );
}

type PathKind = 'web' | 'relative' | 'wrong';

function pathKind(value: unknown): PathKind {
  if (typeof value !== 'string' || value === '' || value.length > MAX_VALUE || value.includes('\\') || UNSAFE_PATH.test(value)) return 'wrong';
  if (SCHEME.test(value)) return webOrigin(value) === undefined ? 'wrong' : 'web';
  return value.startsWith('/') ? 'wrong' : 'relative';
}

/** The target of a relative asset path inside or outside the project, as a normalized path from the project root. */
function projectPath(path: string): string {
  return posix.normalize(posix.join(TOOL_DIR, path));
}

const leavesRoot = (path: string): boolean => projectPath(path).split('/')[0] === '..';

/** The path that reaches the asset from the folder of `pagePath`. Both are relative to the project root. */
export function pathFromPage(pagePath: string, path: string): string {
  const target = projectPath(path).split('/');
  const from = posix.dirname(pagePath).split('/').filter((part) => part !== '.');
  let shared = 0;
  if (target[0] !== '..') {
    while (shared < from.length && shared < target.length - 1 && from[shared] === target[shared]) shared += 1;
  }
  const relative = [...from.slice(shared).map(() => '..'), ...target.slice(shared)].join('/');
  // A first segment with a colon would read as a URL scheme, so mark it as a relative reference.
  return (relative.split('/')[0] ?? '').includes(':') ? `./${relative}` : relative;
}

interface Entry {
  tag: AssetTag;
  odd: string[];
  /** True for a string entry. */
  plain: boolean;
  origin: string | undefined;
}

type Read = Entry | string;

function readString(value: string): Read {
  const kind = pathKind(value);
  if (kind === 'wrong') return 'is neither a web URL nor a relative path';
  const stylesheet = value.split(/[?#]/)[0]?.toLowerCase().endsWith(STYLESHEET_ENDING) ?? false;
  const tag: AssetTag = stylesheet
    ? { tag: 'link', attrs: [['rel', 'stylesheet'], ['href', value]], pathAttr: 'href', path: value, relative: kind === 'relative' }
    : { tag: 'script', attrs: [['type', 'module'], ['src', value]], pathAttr: 'src', path: value, relative: kind === 'relative' };
  return { tag, odd: [], plain: true, origin: kind === 'web' ? webOrigin(value) : undefined };
}

function readObject(value: Record<string, unknown>): Read {
  const keys = Object.keys(value);
  if (keys.length > MAX_KEYS) return 'has too many keys';
  if (new Set(keys.map((key) => key.toLowerCase())).size !== keys.length) return 'has two keys that differ only in case';
  const hasSrc = Object.hasOwn(value, 'src');
  const hasHref = Object.hasOwn(value, 'href');
  if (hasSrc && hasHref) return 'has both src and href';
  if (!hasSrc && !hasHref) return 'has neither src nor href';
  const tagName = hasSrc ? 'script' : 'link';
  const pathAttr = hasSrc ? 'src' : 'href';
  const path = value[pathAttr];
  const kind = pathKind(path);
  if (kind === 'wrong') return `has a ${pathAttr} that is neither a web URL nor a relative path`;
  const attrs: [string, AttrValue][] = [];
  const odd: string[] = [];
  for (const key of keys) {
    if (!ATTRIBUTE_NAME.test(key) || CONTROL.test(key)) return `has the attribute name ${JSON.stringify(key)}, which is not a valid HTML attribute name`;
    const item = value[key];
    if (typeof item === 'string' && item.length > MAX_VALUE) return `has a value for ${JSON.stringify(key)} that is too long`;
    if (item === false) continue;
    if (item !== true && typeof item !== 'string') return `has a value for ${JSON.stringify(key)} that is not a string or a boolean`;
    attrs.push([key, item]);
    if (!isStandardAttribute(tagName, key)) odd.push(key);
  }
  const has = (name: string): boolean => keys.some((key) => key.toLowerCase() === name);
  if (tagName === 'script' && !has('type')) attrs.push(['type', 'module']);
  if (tagName === 'link' && !has('rel')) attrs.push(['rel', 'stylesheet']);
  const tag: AssetTag = { tag: tagName, attrs, pathAttr, path: path as string, relative: kind === 'relative' };
  return { tag, odd, plain: false, origin: kind === 'web' ? webOrigin(path as string) : undefined };
}

/** The trusted sources: the origins, whether `*` is listed, and the issues of the list. */
function readTrusted(value: unknown, where: Where, issues: AssetIssue[]): { star: boolean; origins: string[] } {
  if (value === undefined) return { star: true, origins: [] };
  if (!Array.isArray(value)) {
    issues.push({
      code: 'trusted-sources',
      label: 'trustedSources',
      message: `${where(['trustedSources'])} ${JSON.stringify(value)} is not a list, so every source is trusted`,
      warning: true,
    });
    return { star: true, origins: [] };
  }
  let star = false;
  const origins: string[] = [];
  value.forEach((item, index) => {
    if (item === ANY_SOURCE) star = true;
    else if (typeof item === 'string' && ORIGIN.test(item) && webOrigin(item) !== undefined) origins.push(webOrigin(item) as string);
    else {
      issues.push({
        code: 'trusted-sources',
        label: 'trustedSources',
        message: `${where(['trustedSources', String(index)])} ${JSON.stringify(item)} is not * or a web origin, so it is ignored`,
        warning: false,
      });
    }
  });
  return { star, origins };
}

/** Reads `assets` and `trustedSources` into the plan every page shares, and the issues found on the way. */
export function planAssets(assets: unknown, trustedSources: unknown, where: Where): { plan: AssetPlan; issues: AssetIssue[] } {
  const issues: AssetIssue[] = [];
  const trusted = readTrusted(trustedSources, where, issues);
  const allowed = new Set(trusted.origins);
  const tags: AssetTag[] = [];
  if (assets !== undefined && !Array.isArray(assets)) {
    issues.push({ code: 'assets', label: 'assets', message: `${where(['assets'])} is not a list, so it is ignored`, warning: false });
  }
  const list = Array.isArray(assets) ? (assets as unknown[]) : [];
  if (list.length > MAX_ASSETS) {
    issues.push({ code: 'assets', label: 'assets', message: `${where(['assets'])} holds more than ${MAX_ASSETS} entries, so the rest are ignored`, warning: false });
  }
  list.slice(0, MAX_ASSETS).forEach((item, index) => {
    const at = where(['assets', String(index)]);
    const read = typeof item === 'string' ? readString(item) : isRecord(item) ? readObject(item) : 'is not a string or an object';
    if (typeof read === 'string') {
      issues.push({ code: 'asset-shape', label: 'assets', message: `${at} entry ${read}, so it is skipped`, warning: false });
      return;
    }
    const { tag } = read;
    const named = JSON.stringify(tag.path);
    // One line per entry: it names the `src` or `href` first, then the first URL of `imagesrcset`.
    const pathListed = read.origin === undefined || allowed.has(read.origin);
    const unlisted = trusted.star ? undefined : pathListed ? srcsetUrls(tag).find((url) => !isListed(url, allowed)) : tag.path;
    if (unlisted !== undefined) {
      issues.push({ code: 'asset-untrusted', label: JSON.stringify(unlisted), message: `${at} is not in trustedSources, so it is skipped`, warning: true });
      return;
    }
    const warn = (message: string): void => {
      issues.push({ code: 'asset-odd', label: named, message: `${at} ${message}`, warning: true });
    };
    if (read.odd.length > 0) {
      const names = read.odd.map((name) => JSON.stringify(name)).join(', ');
      warn(`has the attribute ${names}, which a ${tag.tag} tag does not use`);
    }
    const file = tag.path.split(/[?#]/)[0]?.toLowerCase() ?? '';
    if (read.plain && !ASSET_ENDINGS.some((ending) => file.endsWith(ending))) {
      warn('does not end in .css, .js, or .mjs, so use an object entry to say what it is');
    }
    if (tag.relative && leavesRoot(tag.path)) warn('leaves the project root');
    tags.push(tag);
  });
  const sources = `default-src ${[...POLICY_BASE, ...new Set(trusted.origins)].join(' ')}`;
  const policy = trusted.star ? undefined : [sources, ...POLICY_LIMITS].join('; ');
  return { plan: { tags, policy }, issues };
}

/**
 * The policy and asset tags of one page's head, one per line. `pagePath` is the page's path from the project root.
 * `first` is a tag that goes after the policy, which then governs it, and before the assets.
 */
export function headTags(plan: AssetPlan, pagePath: string, first?: string): string {
  const lines: string[] = [];
  if (plan.policy !== undefined) {
    lines.push(`<meta http-equiv="Content-Security-Policy" content="${escapeHtml(plan.policy)}">`);
  }
  if (first !== undefined) lines.push(first);
  for (const { tag, attrs, pathAttr, path, relative } of plan.tags) {
    const written = attrs
      .map(([name, value]) => {
        if (value === true) return ` ${name}`;
        const text = name === pathAttr && relative ? pathFromPage(pagePath, path) : value;
        return ` ${name}="${escapeHtml(text)}"`;
      })
      .join('');
    lines.push(tag === 'script' ? `<script${written}></script>` : `<link${written}>`);
  }
  return lines.length === 0 ? '' : `${lines.join('\n')}\n`;
}
