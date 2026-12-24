// What a value may add to a page: which CSS a value can hold, and which attributes hold URLs and with which schemes.
import { decodeAttribute } from './template-html.js';

/** The characters a value may hold inside a `style` attribute or a `style` element. */
export const CSS_VALUE = /^[A-Za-z0-9 #.%_-]*$/;

/** Attributes whose value is one URL, where a value at its start is checked too. */
export const URL_ATTRS: ReadonlySet<string> = new Set([
  'href',
  'src',
  'action',
  'formaction',
  'xlink:href',
  'data',
  'poster',
  'cite',
  'background',
]);

/** How an attribute holds its URLs. */
export type UrlShape = 'one' | 'candidates' | 'spaced' | 'listed' | 'refresh';

const ANIMATIONS = new Set(['animate', 'set']);
const ANIMATED = new Set(['to', 'from', 'by']);

/** How `attribute` of the element `tag` holds URLs, or undefined when it holds none. Both names are lower case. */
export function urlShape(tag: string, attribute: string): UrlShape | undefined {
  if (URL_ATTRS.has(attribute)) return 'one';
  if (attribute === 'srcset' || attribute === 'imagesrcset') return 'candidates';
  if (attribute === 'ping') return 'spaced';
  // Any `meta` counts, because its `http-equiv` can come later, or from a value.
  if (tag === 'meta' && attribute === 'content') return 'refresh';
  // An animation can write an `href`, and its `attributeName` can also come later, or from a value.
  if (!ANIMATIONS.has(tag)) return undefined;
  if (attribute === 'values') return 'listed';
  return ANIMATED.has(attribute) ? 'one' : undefined;
}

/** The image candidates of a `srcset`, split as a browser splits them. */
function candidates(value: string): string[] {
  const url = /[\t\n\f\r ,]*([^\t\n\f\r ]+)/y;
  // A comma inside `(…)` does not end a descriptor, and an unclosed `(` runs to the end of the value.
  const descriptor = /(?:\([^)]*(?:\)|$)|[^,(])*/y;
  const urls: string[] = [];
  for (let found = url.exec(value); found !== null; found = url.exec(value)) {
    const written = found[1] ?? '';
    let end = written.length;
    while (written.charAt(end - 1) === ',') end -= 1;
    urls.push(written.slice(0, end));
    // A comma at the end of a URL ends its candidate. Without one, a descriptor follows.
    if (end === written.length) {
      descriptor.lastIndex = url.lastIndex;
      descriptor.exec(value);
      url.lastIndex = descriptor.lastIndex;
    }
  }
  return urls;
}

/** The time of a refresh, and what separates it from its URL. */
const REFRESH_TIME = /^[\t\n\f\r ]*(?=[0-9.])[0-9.]*(?=[\t\n\f\r ;,]|$)[\t\n\f\r ]*[;,]?[\t\n\f\r ]*/;
const REFRESH_LABEL = /^url[\t\n\f\r ]*=[\t\n\f\r ]*/i;

/** The URL of a `meta` refresh, when `value` reads as one. */
function refreshUrl(value: string): string[] {
  const time = REFRESH_TIME.exec(value);
  if (time === null) return [];
  const rest = value.slice(time[0].length).replace(REFRESH_LABEL, '');
  const quote = rest.charAt(0);
  if (quote !== '"' && quote !== "'") return [rest];
  const end = rest.indexOf(quote, 1);
  return [rest.slice(1, end < 0 ? undefined : end)];
}

function urlsOf(value: string, shape: UrlShape): string[] {
  if (shape === 'candidates') return candidates(value);
  if (shape === 'spaced') return value.split(/[\t\n\f\r ]+/);
  if (shape === 'listed') return value.split(';');
  return shape === 'refresh' ? refreshUrl(value) : [value];
}

/** The URLs a browser reads in the attribute value written as `written`. */
export function writtenUrls(written: string, shape: UrlShape): string[] {
  return urlsOf(decodeAttribute(written), shape);
}

/** `url` as a browser reads its scheme, in lower case. */
function asRead(url: string): string {
  return url.replace(/^[\s\p{Cc}]+/u, '').replace(/[\t\n\r]/g, '').toLowerCase();
}

/** The schemes of `urls`, other than `http` and `https`. */
export function otherSchemes(urls: readonly string[]): string[] {
  return urls.flatMap((url) => {
    const scheme = /^([a-z][a-z0-9+.-]*):/.exec(asRead(url))?.[1];
    return scheme === undefined || scheme === 'http' || scheme === 'https' ? [] : [scheme];
  });
}

/** The `urls` that can hold code: `javascript:`, `vbscript:`, and `data:` that is not an image. */
export function codeUrls(urls: readonly string[]): string[] {
  return urls.filter((url) => {
    const read = asRead(url);
    return CODE_SCHEMES.some((scheme) => read.startsWith(scheme)) && !read.startsWith(IMAGE_DATA);
  });
}

// The text a template writes is read one character at a time, to see whether a placeholder can sit in a script or data
// URL. A state is what one URL holds so far: the start of such a scheme, `code` inside one, or `other` for any other URL.
// A `meta` refresh starts with its time: `head` before it, `time` in it, and `none` when the content is no refresh.

/** The schemes whose URL can hold code. */
const CODE_SCHEMES = ['javascript:', 'vbscript:', 'data:'];
/** The one kind of `data:` URL that may hold a value. */
const IMAGE_DATA = 'data:image/';
const SPACE = /[\t\n\f\r ]/;

/** The next state of one URL, as a browser reads its scheme. */
function readScheme(state: string, char: string): string {
  if (state === 'code' || state === 'other' || char === '\t' || char === '\n' || char === '\r') return state;
  // A browser drops the spaces and control characters in front of a URL.
  if (state === '' && char <= ' ') return state;
  const next = state + char.toLowerCase();
  if (state.startsWith('data:')) {
    if (next === IMAGE_DATA) return 'other';
    return IMAGE_DATA.startsWith(next) ? next : 'code';
  }
  if (next === 'javascript:' || next === 'vbscript:') return 'code';
  return CODE_SCHEMES.some((scheme) => scheme.startsWith(next)) ? next : 'other';
}

/** The next states of a `meta` `content` value, which holds a URL only after a time. */
function readRefresh(state: string, char: string): string {
  const separator = SPACE.test(char) || char === ';' || char === ',';
  if (state === 'none') return state;
  if (state === 'head' || state === 'time') {
    if (/[0-9.]/.test(char)) return 'time';
    if (state === 'head') return SPACE.test(char) ? 'head' : 'none';
    return separator ? '' : 'none';
  }
  if (state === '' && (separator || char === '"' || char === "'")) return state;
  // The URL can follow `url=`.
  return state === 'other' && char === '=' ? '' : readScheme(state, char);
}

/** The next states after `char`. In a list, `char` can also end one URL, so the next one starts. */
function readChar(state: string, char: string, shape: UrlShape): string[] {
  if (shape === 'refresh') return [readRefresh(state, char)];
  if (shape === 'listed' && char === ';') return [''];
  if ((shape === 'spaced' || shape === 'candidates') && SPACE.test(char)) return [''];
  // A comma ends an image candidate only after its descriptor, so both readings are kept.
  if (shape === 'candidates' && char === ',') return ['', readScheme(state, char)];
  return [readScheme(state, char)];
}

/** Where the URLs of an attribute value start. */
export function startStates(shape: UrlShape): Set<string> {
  return new Set([shape === 'refresh' ? 'head' : '']);
}

/** The states after `text`, the characters a browser reads. */
export function readDecoded(states: ReadonlySet<string>, text: string, shape: UrlShape): Set<string> {
  let now = new Set(states);
  for (const char of text) now = new Set([...now].flatMap((state) => readChar(state, char, shape)));
  return now;
}

/** The states after the template's own text `written`, with its character references. */
export function readText(states: ReadonlySet<string>, written: string, shape: UrlShape): Set<string> {
  return readDecoded(states, decodeAttribute(written), shape);
}

/** The states after a value. It can be empty, end a URL of a list, or be the time of a refresh. */
export function readValue(states: ReadonlySet<string>, shape: UrlShape): Set<string> {
  const now = new Set(states);
  if (shape === 'refresh') {
    if (states.has('head')) now.add('time');
    if (states.has('time')) now.add('');
  } else if (shape !== 'one') now.add('');
  return now;
}

/** True when one of `states` is inside a `javascript:`, `vbscript:`, or `data:` URL that is not an image. */
export function inCodeUrl(states: ReadonlySet<string>): boolean {
  return [...states].some((state) => state === 'code' || state.startsWith('data:'));
}
