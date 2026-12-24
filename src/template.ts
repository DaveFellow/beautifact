// Theme templates: `{{ }}` placeholders, conditions, loops, and one root element. The build reads them as text.
// parse5 says where the tags are. This file reads the `{{ }}` parts and writes the page.
import { html, type Token } from 'parse5';
import { contentNamespace, decodeAttribute, hasRawContent, leavesForeignContent, rawContentEnd, readStartTag } from './template-html.js';
import {
  codeUrls,
  CSS_VALUE,
  inCodeUrl,
  otherSchemes,
  readDecoded,
  readText,
  readValue,
  startStates,
  URL_ATTRS,
  urlShape,
  writtenUrls,
  type UrlShape,
} from './template-values.js';
import { concat, joined, textOf, type Html } from './page-parts.js';
import { escapeHtml } from './text.js';

/** Where a placeholder is written. Attribute values are escaped. Text content keeps HTML for `title`, `body`, and `rest`. */
type Where = 'text' | 'attr';

interface TextPart {
  kind: 'text';
  text: string;
  line: number;
}

/** What every placeholder that writes a value holds. */
interface Placed {
  where: Where;
  /** True when the placeholder starts a URL attribute, so an unsafe scheme renders empty. */
  url?: boolean;
  /** True inside a `style` attribute or element, so a value with CSS syntax renders empty. */
  css?: boolean;
  line: number;
}

interface VarPart extends Placed {
  kind: 'var';
  name: string;
  fallback?: string;
}

interface HtmlPart extends Placed {
  kind: 'html';
  key: 'title' | 'body' | 'rest';
}

interface SlotPart extends Placed {
  kind: 'slot';
  name: string;
}

interface ItemPart extends Placed {
  kind: 'item';
  key: 'whole' | 'label' | 'name' | 'body';
}

interface LookupPart extends Placed {
  kind: 'lookup';
  name: string;
}

interface IndexPart extends Placed {
  kind: 'index';
}

interface IdPart extends Placed {
  kind: 'id';
}

/** The value of an attribute that holds URLs, when a placeholder writes into it. It is checked as a whole. */
interface AddressPart {
  kind: 'address';
  shape: UrlShape;
  parts: Part[];
  line: number;
}

interface EachPart {
  kind: 'each';
  body: Part[];
  line: number;
}

/** One rendered list item a template can write. */
export interface TemplateItem {
  labelHtml: string;
  labelText: string;
  name: string;
  bodyHtml: Html;
  bodyText: string;
  wholeHtml: Html;
  wholeText: string;
}

interface Cond {
  not: boolean;
  key: 'var' | 'title' | 'body' | 'rest' | 'items' | 'slot';
  name: string;
}

interface IfPart {
  kind: 'if';
  test: Cond;
  yes: Part[];
  no: Part[];
  line: number;
}

interface ElPart {
  kind: 'element';
  tag: string;
  open: Part[];
  children: Part[];
  line: number;
}

type Part = TextPart | ValuePart | AddressPart | IfPart | EachPart | ElPart;

type ValuePart = VarPart | HtmlPart | SlotPart | ItemPart | LookupPart | IndexPart | IdPart;

/** The block content the template writes itself, which `{{rest}}` leaves out. Slots are listed in `Compiled.slots`. */
export interface Writes {
  title: boolean;
  body: boolean;
  items: boolean;
  /** Item names written with `{{items.name}}`. */
  lookups: ReadonlySet<string>;
}

export interface Compiled {
  root: ElPart;
  writes: Writes;
  /** Variables the template writes with `{{$name}}` and no default. */
  written: ReadonlySet<string>;
  /** Variables the template writes or tests, including `{{#if $name}}` and defaults. */
  used: ReadonlySet<string>;
  /** Slot names the template writes with `{{slot.name}}`. A condition alone does not count. */
  slots: ReadonlySet<string>;
  /** Event names the template attaches with `on:<event>`, written as the template writes them. */
  events: ReadonlySet<string>;
}

/** Rendered slot content a template can write. */
export interface SlotValue {
  html: Html;
  text: string;
}

export interface Scope {
  vars: Readonly<Record<string, string>>;
  titleHtml: string;
  titleText: string;
  bodyHtml: Html;
  bodyText: string;
  /** The body without what the template writes itself. */
  restHtml: Html;
  restText: string;
  items: readonly TemplateItem[];
  /** Named slots. A `Map` so names such as `constructor` never read `Object.prototype`. */
  slots: ReadonlyMap<string, SlotValue>;
  /** Prefix for `{{id}}`: the block id, or `line-<N>` when the block has none. */
  idPrefix: string;
  item?: TemplateItem;
  index?: number;
  /** Reports a value that is not written because it is not plain CSS. */
  warn: (placeholder: string) => void;
}

export interface TemplateNote {
  code: string;
  label: string;
  message: string;
  warning: boolean;
}

const VAR_NAME = /^[A-Za-z][A-Za-z0-9-]*$/;
const SLOT_NAME = /^[a-z][a-z0-9-]*$/;
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const KNOWN_META = new Set(['description']);
const BUILD_ATTRS = new Set(['id', 'data-type', 'data-variant', 'data-route', 'data-depends', 'data-mentions', 'data-builds']);
const INLINE_EVENT = /^on[a-z]+$/i;
const HTML_SPACE = /[ \t\n\f\r]/;
const TAG_NAME = /^<([A-Za-z][A-Za-z0-9-]*)/;
const ATTR_NAME = /^[A-Za-z_:][A-Za-z0-9_.:-]*/;
const DOCTYPE = /^<!doctype\b/i;
/** What a browser reads as markup in a `<script>` inside SVG or MathML, apart from comments and CDATA. */
const SCRIPT_MARKUP = /<[A-Za-z!?/]/;
// A browser also ends a comment at `<!-->`, `<!--->`, and `--!>`.
const SCRIPT_TEXT = /<!\[CDATA\[[\s\S]*?\]\]>|<!--(?:-?>|[\s\S]*?--!?>)/g;
const SCRIPT_IN_FOREIGN = 'markup in a script inside svg or math';
const EVENT_ATTR = /^on:/i;
/** An event name, and a handler name. */
const EVENT_NAME = /^[A-Za-z][A-Za-z0-9-]*$/;
/** A `{{` that is not written as `\{{`. */
const PLACEHOLDER = /(?<!\\)\{\{/;

interface IfFrame {
  test: Cond;
  yes: Part[];
  no: Part[];
  inElse: boolean;
  line: number;
}

interface ElFrame {
  tag: string;
  open: Part[];
  children: Part[];
  line: number;
  /** The namespace of the content, as written. A tag that leaves SVG or MathML does not change it. */
  namespace: html.NS;
  /** Where the content ends, when a browser can read it as text. No tag may pass this point. */
  rawEnd?: number;
}

interface EachFrame {
  body: Part[];
  line: number;
}

interface State {
  source: string;
  file: string;
  i: number;
  line: number;
  buffer: string;
  bufferLine: number;
  lists: Part[][];
  ifs: IfFrame[];
  els: ElFrame[];
  eachs: EachFrame[];
  notes: TemplateNote[];
  error?: { line: number; message: string };
  wroteBuildAttr: boolean;
  events: Set<string>;
  /** True once a tag such as `<p>` is written in SVG or MathML. A browser then closes elements early. */
  leftForeign: boolean;
  /** The line of a script with markup that is inside SVG or MathML but is read as HTML. */
  foreignScript?: number;
  /** The first tag that passes the closing tag of an open element, reported when nothing after it is wrong. */
  passed?: { line: number; message: string };
  /** The attribute names of the tag being read, as `start → end`. */
  attributeEnds: ReadonlyMap<number, number>;
  /** The name of the tag being read, in lower case. */
  tag: string;
}

function note(file: string, line: number, message: string): TemplateNote {
  return { code: 'template', label: `${file}:${line}`, message, warning: false };
}

function fail(state: State, line: number, message: string): void {
  state.error ??= { line, message };
}

function current(state: State): Part[] {
  return state.lists.at(-1) ?? [];
}

function add(state: State, part: Part): void {
  current(state).push(part);
}

function flush(state: State): void {
  if (state.buffer === '') return;
  add(state, { kind: 'text', text: state.buffer, line: state.bufferLine });
  state.buffer = '';
}

function take(state: State, count: number): string {
  const text = state.source.slice(state.i, state.i + count);
  for (const char of text) if (char === '\n') state.line += 1;
  state.i += count;
  return text;
}

function skipComment(state: State): void {
  const end = state.source.indexOf('-->', state.i + 4);
  if (end < 0) {
    fail(state, state.line, 'unclosed comment');
    state.i = state.source.length;
    return;
  }
  take(state, end + 3 - state.i);
}

/** Reads the leading metadata comment. Returns its description, when it has one. */
function readMeta(state: State): string | undefined {
  let description: string | undefined;
  const start = state.i;
  const startLine = state.line;
  while (state.i < state.source.length && /[ \t\r\n]/.test(state.source.charAt(state.i))) take(state, 1);
  if (!state.source.startsWith('<!--', state.i)) {
    state.i = start;
    state.line = startLine;
    return undefined;
  }
  const end = state.source.indexOf('-->', state.i + 4);
  if (end < 0) {
    fail(state, state.line, 'unclosed comment');
    state.i = state.source.length;
    return undefined;
  }
  const body = state.source.slice(state.i + 4, end);
  for (const rawLine of body.split('\n')) {
    const match = /^([A-Za-z][A-Za-z0-9-]*)\s*:\s*([\s\S]*)$/.exec(rawLine.trim());
    if (match?.[1] === 'description') description = match[2];
    if (match?.[1] !== undefined && !KNOWN_META.has(match[1])) {
      state.notes.push({
        code: 'metadata',
        label: state.file,
        message: `${match[1]} is not a metadata key`,
        warning: true,
      });
    }
  }
  take(state, end + 3 - state.i);
  return description;
}

function condOf(expr: string): Cond | undefined {
  const not = expr.startsWith('!');
  const body = (not ? expr.slice(1) : expr).trim();
  if (body === 'title' || body === 'body' || body === 'rest' || body === 'items') return { not, key: body, name: body };
  if (body.startsWith('slot.')) {
    const name = body.slice(5);
    return SLOT_NAME.test(name) ? { not, key: 'slot', name } : undefined;
  }
  if (body.startsWith('$') && VAR_NAME.test(body.slice(1))) return { not, key: 'var', name: body.slice(1) };
  return undefined;
}

function varOf(expr: string, where: Where, line: number): VarPart | undefined {
  const eq = expr.indexOf('=');
  const name = (eq < 0 ? expr : expr.slice(0, eq)).trim();
  if (!expr.startsWith('$') || !VAR_NAME.test(name.slice(1))) return undefined;
  const part: VarPart = { kind: 'var', name: name.slice(1), where, line };
  if (eq >= 0) part.fallback = expr.slice(eq + 1).trim();
  return part;
}

type Mustache =
  | { kind: 'part'; part: ValuePart }
  | { kind: 'if-open'; test: Cond; line: number }
  | { kind: 'else'; line: number }
  | { kind: 'if-close'; line: number }
  | { kind: 'each-open'; line: number }
  | { kind: 'each-close'; line: number };

function loopPart(inner: string, where: Where, line: number): ValuePart | undefined {
  if (inner === 'item') return { kind: 'item', key: 'whole', where, line };
  if (inner === 'item.label') return { kind: 'item', key: 'label', where, line };
  if (inner === 'item.name') return { kind: 'item', key: 'name', where, line };
  if (inner === 'item.body') return { kind: 'item', key: 'body', where, line };
  if (inner === 'index') return { kind: 'index', where, line };
  if (inner === 'id') return { kind: 'id', where, line };
  return undefined;
}

/** Reads one `{{ ... }}` at `state.i`. Undefined when it is not valid there. */
function readMustache(state: State, where: Where): Mustache | undefined {
  const line = state.line;
  const end = state.source.indexOf('}}', state.i + 2);
  if (end < 0) {
    fail(state, line, 'unclosed placeholder');
    state.i = state.source.length;
    return undefined;
  }
  const inner = state.source.slice(state.i + 2, end).trim();
  take(state, end + 2 - state.i);
  if (inner === '#if' || inner.startsWith('#if ')) {
    const test = condOf(inner.slice(3).trim());
    if (test === undefined) fail(state, line, `unknown condition ${inner}`);
    return test === undefined ? undefined : { kind: 'if-open', test, line };
  }
  if (inner === ':else') return { kind: 'else', line };
  if (inner === '/if') return { kind: 'if-close', line };
  if (inner === '#each' || inner.startsWith('#each ')) {
    const target = inner.slice('#each'.length).trim();
    if (target !== 'items') fail(state, line, target === '' ? 'each needs items' : `each ${target} is not items`);
    return target === 'items' ? { kind: 'each-open', line } : undefined;
  }
  if (inner === '/each') return { kind: 'each-close', line };
  if (inner.startsWith('#') || inner.startsWith('/')) {
    fail(state, line, `unknown block ${inner}`);
    return undefined;
  }
  if (inner === 'title' || inner === 'body' || inner === 'rest') return { kind: 'part', part: { kind: 'html', key: inner, where, line } };
  const loop = loopPart(inner, where, line);
  if (loop !== undefined) {
    if (state.eachs.length === 0) {
      fail(state, line, `${inner} is only valid inside a loop`);
      return undefined;
    }
    return { kind: 'part', part: loop };
  }
  if (inner.startsWith('items.')) {
    const name = inner.slice('items.'.length);
    if (!SLOT_NAME.test(name)) {
      fail(state, line, `bad item lookup ${inner}`);
      return undefined;
    }
    return { kind: 'part', part: { kind: 'lookup', name, where, line } };
  }
  if (inner.startsWith('slot.')) {
    const name = inner.slice('slot.'.length);
    if (!SLOT_NAME.test(name)) {
      fail(state, line, `bad slot ${inner}`);
      return undefined;
    }
    return { kind: 'part', part: { kind: 'slot', name, where, line } };
  }
  const variable = inner.startsWith('$') ? varOf(inner, where, line) : undefined;
  if (variable !== undefined) return { kind: 'part', part: variable };
  fail(state, line, `unknown placeholder ${inner}`);
  return undefined;
}

function applyMustache(state: State, mustache: Mustache): void {
  if (mustache.kind === 'part') {
    if (state.els.some((frame) => frame.tag.toLowerCase() === 'style')) mustache.part.css = true;
    add(state, mustache.part);
    return;
  }
  if (mustache.kind === 'if-open') {
    const frame: IfFrame = { test: mustache.test, yes: [], no: [], inElse: false, line: mustache.line };
    state.ifs.push(frame);
    state.lists.push(frame.yes);
    return;
  }
  if (mustache.kind === 'else') {
    const frame = state.ifs.at(-1);
    if (frame === undefined || frame.inElse) fail(state, mustache.line, 'else without if');
    else if (state.lists.at(-1) !== frame.yes) fail(state, mustache.line, 'crossed block');
    else {
      frame.inElse = true;
      state.lists.pop();
      state.lists.push(frame.no);
    }
    return;
  }
  if (mustache.kind === 'if-close') {
    const frame = state.ifs.at(-1);
    if (frame === undefined) fail(state, mustache.line, 'closing if without if');
    else if (state.lists.at(-1) !== (frame.inElse ? frame.no : frame.yes)) fail(state, mustache.line, 'crossed block');
    else {
      state.ifs.pop();
      state.lists.pop();
      add(state, { kind: 'if', test: frame.test, yes: frame.yes, no: frame.no, line: frame.line });
    }
    return;
  }
  if (mustache.kind === 'each-open') {
    if (state.eachs.length > 0) fail(state, mustache.line, 'loop inside a loop');
    else {
      const frame: EachFrame = { body: [], line: mustache.line };
      state.eachs.push(frame);
      state.lists.push(frame.body);
    }
    return;
  }
  const frame = state.eachs.at(-1);
  if (frame === undefined) fail(state, mustache.line, 'closing each without each');
  else if (state.lists.at(-1) !== frame.body) fail(state, mustache.line, 'crossed block');
  else {
    state.eachs.pop();
    state.lists.pop();
    add(state, { kind: 'each', body: frame.body, line: frame.line });
  }
}

/** True when a browser can still read SVG or MathML inside `frame`, though the namespaces here say HTML. */
function staysForeign(frame: ElFrame): boolean {
  const tag = frame.tag.toLowerCase();
  if (tag === 'mglyph' || tag === 'malignmark') return true;
  // A condition can drop the `encoding` that makes `annotation-xml` hold HTML.
  return tag === 'annotation-xml' && frame.open.some((part) => part.kind === 'if');
}

function readScript(state: State, element: ElPart, parent: html.NS): void {
  const closeAt = rawContentEnd(state.source, state.i, element.tag);
  if (closeAt === undefined) {
    fail(state, element.line, 'unclosed script');
    state.i = state.source.length;
    return;
  }
  const raw = state.source.slice(state.i, closeAt);
  // In SVG and MathML a script holds markup, so it could end somewhere else than it does here.
  if (SCRIPT_MARKUP.test(raw.replace(SCRIPT_TEXT, ''))) {
    const foreign = inForeign(state);
    if (parent !== html.NS.HTML || (foreign && state.els.some(staysForeign))) {
      stopTag(state, element.line, SCRIPT_IN_FOREIGN);
      return;
    }
    if (foreign) state.foreignScript ??= element.line;
  }
  for (const char of raw) if (char === '\n') state.line += 1;
  state.i = closeAt;
  const closer = /^<\/script\s*>/i.exec(state.source.slice(state.i));
  if (closer === null) {
    fail(state, state.line, 'unclosed script');
    return;
  }
  take(state, closer[0].length);
  if (!stopPastRawEnd(state, state.i)) element.children.push({ kind: 'text', text: raw, line: element.line });
}

function finishTag(state: State, tag: string, open: Part[], line: number, selfClosing: boolean, token: Token.TagToken): void {
  if (state.lists.at(-1) !== open) {
    const each = state.eachs.at(-1);
    fail(state, line, each !== undefined && state.lists.at(-1) === each.body ? 'unclosed each in a tag' : 'unclosed if in a tag');
    return;
  }
  state.lists.pop();
  const element: ElPart = { kind: 'element', tag, open, children: [], line };
  const parent = state.els.at(-1)?.namespace ?? html.NS.HTML;
  if (leavesForeignContent(parent, token)) state.leftForeign = true;
  if (selfClosing || VOID_TAGS.has(tag.toLowerCase())) {
    add(state, element);
    return;
  }
  if (tag.toLowerCase() === 'script') {
    readScript(state, element, parent);
    add(state, element);
    return;
  }
  const frame: ElFrame = { tag, open, children: element.children, line, namespace: contentNamespace(parent, token) };
  // The content is read as markup here, with every check, because a browser can read it so: with scripts off, inside
  // `select`, or inside the SVG of a parent template. `rawEnd` covers the browser that reads it as text.
  if (hasRawContent(tag)) frame.rawEnd = rawContentEnd(state.source, state.i, tag) ?? state.source.length;
  state.els.push(frame);
  state.lists.push(element.children);
}

// Marks or rejects a placeholder written inside a quoted attribute value.
function guardAttribute(state: State, part: ValuePart, attribute: string, valueStart: boolean, line: number): void {
  if (INLINE_EVENT.test(attribute) || attribute === 'srcdoc') {
    fail(state, line, `placeholder in the ${attribute} attribute`);
    return;
  }
  if (attribute === 'style') part.css = true;
  if (valueStart && URL_ATTRS.has(attribute)) part.url = true;
}

/** True when a literal `:` can follow a placeholder that starts the URL, with no literal `/`, `?`, or `#` between them. */
function valueStartsScheme(value: Part[]): boolean {
  let found = false;
  // `open` is true while such a placeholder is written and nothing has ended the place of the scheme.
  const walk = (parts: Part[], open: boolean): boolean => {
    let now = open;
    for (const part of parts) {
      if (part.kind === 'text') {
        for (const char of decodeAttribute(part.text)) {
          if (char === '/' || char === '?' || char === '#') now = false;
          else if (char === ':' && now) found = true;
        }
      } else if (part.kind === 'if') {
        const yes = walk(part.yes, now);
        const no = walk(part.no, now);
        now = yes || no;
      } else if (part.kind === 'each') {
        // A second pass, because one item can follow another.
        const once = walk(part.body, now) || now;
        now = walk(part.body, once) || once;
      } else if ('url' in part && part.url === true) now = true;
    }
    return now;
  };
  walk(value, false);
  return found;
}

/** True when a placeholder can be inside a `javascript:`, `vbscript:`, or `data:` URL that the template writes. */
function valueInCodeUrl(value: Part[], shape: UrlShape): boolean {
  let found = false;
  const walk = (parts: Part[], states: Set<string>): Set<string> => {
    let now = states;
    for (const part of parts) {
      if (part.kind === 'text') now = readText(now, part.text, shape);
      else if (part.kind === 'if') now = new Set([...walk(part.yes, now), ...walk(part.no, now)]);
      else if (part.kind === 'each') {
        const once = new Set([...now, ...walk(part.body, now)]);
        now = new Set([...once, ...walk(part.body, once)]);
      } else {
        if (inCodeUrl(now)) found = true;
        const valued = readValue(now, shape);
        // A default is the template's own text. It is written escaped, so it holds no character reference.
        const fallback = part.kind === 'var' ? part.fallback : undefined;
        now = fallback === undefined ? valued : new Set([...valued, ...readDecoded(now, fallback, shape)]);
      }
    }
    return now;
  };
  walk(value, startStates(shape));
  return found;
}

/** Ends the value of an attribute that holds URLs, which `state` collected in its own list. */
function endAddress(state: State, attribute: string, shape: UrlShape, line: number): void {
  flush(state);
  const parts = state.lists.pop() ?? [];
  if (parts.every((part) => part.kind === 'text')) {
    for (const part of parts) add(state, part);
  } else if (URL_ATTRS.has(attribute) && valueStartsScheme(parts)) {
    stopTag(state, line, `a value can start the URL scheme before a : in ${attribute}`);
  } else if (valueInCodeUrl(parts, shape)) {
    stopTag(state, line, `placeholder inside a script or data URL in ${attribute}`);
  } else add(state, { kind: 'address', shape, parts, line });
}

interface BranchFrame {
  start: boolean;
  yesEnd: boolean;
  inElse: boolean;
}

// Keeps the "still at the start of the value" flag per `{{#if}}` branch inside a quoted attribute.
// After a block, the flag stays true when any branch can leave the value start untouched.
function trackBranch(branches: BranchFrame[], kind: Mustache['kind'], valueStart: boolean): boolean {
  if (kind === 'if-open' || kind === 'each-open') {
    branches.push({ start: valueStart, yesEnd: valueStart, inElse: false });
    return valueStart;
  }
  const frame = branches[branches.length - 1];
  if (frame === undefined) return valueStart;
  if (kind === 'else') {
    frame.yesEnd = valueStart;
    frame.inElse = true;
    return frame.start;
  }
  if (kind === 'if-close') {
    branches.pop();
    return frame.inElse ? frame.yesEnd || valueStart : valueStart || frame.start;
  }
  if (kind === 'each-close') {
    branches.pop();
    return valueStart || frame.start;
  }
  return valueStart;
}

function stopTag(state: State, line: number, message: string): void {
  fail(state, line, message);
  state.i = state.source.length;
}

function appendTag(state: State, text: string): void {
  if (text === '') return;
  if (state.buffer === '') state.bufferLine = state.line;
  state.buffer += text;
}

function skipTagSpace(state: State): boolean {
  let skipped = false;
  while (state.i < state.source.length && HTML_SPACE.test(state.source.charAt(state.i))) {
    appendTag(state, state.source.charAt(state.i));
    take(state, 1);
    skipped = true;
  }
  return skipped;
}

function peekMustacheInner(state: State): string | undefined {
  if (!state.source.startsWith('{{', state.i) || state.source.startsWith('\\{{', state.i)) return undefined;
  const end = state.source.indexOf('}}', state.i + 2);
  if (end < 0) return undefined;
  return state.source.slice(state.i + 2, end).trim();
}

function inStyle(state: State): boolean {
  return state.els.at(-1)?.tag.toLowerCase() === 'style';
}

function inForeign(state: State): boolean {
  return state.els.some((frame) => frame.namespace !== html.NS.HTML);
}

/** The open element that a browser can end before `end`, because it can read the content as text. */
function endedBefore(state: State, end: number): ElFrame | undefined {
  return state.els.find((frame) => frame.rawEnd !== undefined && end > frame.rawEnd);
}

function passedMessage(frame: ElFrame): string {
  return `markup passes the closing tag of ${frame.tag}`;
}

/** Reports markup that ends at `end`, past the closing tag of an open element. */
function stopPastRawEnd(state: State, end: number): boolean {
  const frame = endedBefore(state, end);
  if (frame !== undefined) stopTag(state, state.line, passedMessage(frame));
  return frame !== undefined;
}

/**
 * Reads the `<` of a tag that ends at `end` as text, when that is past the closing tag of an open element. A browser
 * can read such a tag as markup, or as the text of that element, so the template is refused. Reading on as text
 * reports a problem that comes after the closing tag.
 */
function readPassingTag(state: State, end: number): boolean {
  const frame = endedBefore(state, end);
  if (frame === undefined) return false;
  state.passed ??= { line: state.line, message: passedMessage(frame) };
  appendTag(state, '<');
  take(state, 1);
  return true;
}

/** True when a `{{ }}` part could complete a closing tag that starts with the `<` at `state.i`. */
function splicesClosingTag(state: State): boolean {
  return state.els.some((frame) => {
    if (frame.rawEnd === undefined) return false;
    const closing = `</${frame.tag.toLowerCase()}`;
    for (let at = 1; at <= closing.length; at += 1) {
      if (state.source.startsWith('{{', state.i + at)) return true;
      if (state.source.charAt(state.i + at).toLowerCase() !== closing.charAt(at)) return false;
    }
    return false;
  });
}

function readDoctype(state: State): boolean {
  if (!DOCTYPE.test(state.source.slice(state.i))) return false;
  const end = state.source.indexOf('>', state.i);
  if (endedBefore(state, end < 0 ? state.source.length : end + 1) !== undefined) return false;
  const text = end < 0 ? state.source.slice(state.i) : state.source.slice(state.i, end + 1);
  appendTag(state, text);
  take(state, text.length);
  return true;
}

function canStartUnquoted(state: State): boolean {
  if (state.i >= state.source.length) return false;
  if (state.source.startsWith('\\{{', state.i) || state.source.startsWith('{{', state.i)) return false;
  const char = state.source.charAt(state.i);
  return char !== '"' && char !== "'" && char !== '>' && char !== '=' && char !== '{' && !HTML_SPACE.test(char);
}

function readUnquotedValue(state: State): void {
  while (state.i < state.source.length && state.error === undefined) {
    if (state.source.startsWith('\\{{', state.i) || state.source.startsWith('{{', state.i)) {
      stopTag(state, state.line, 'placeholder in an unquoted attribute');
      return;
    }
    const char = state.source.charAt(state.i);
    if (char === '"' || char === "'") {
      stopTag(state, state.line, 'quote in an unquoted attribute');
      return;
    }
    if (HTML_SPACE.test(char) || char === '>') return;
    appendTag(state, char);
    take(state, 1);
  }
}

function readQuotedValue(state: State, attribute: string): void {
  const quote = state.source.charAt(state.i);
  const line = state.line;
  appendTag(state, quote);
  take(state, 1);
  const shape = urlShape(state.tag, attribute);
  if (shape !== undefined) {
    flush(state);
    state.lists.push([]);
  }
  let valueStart = true;
  const quoteIfs = state.ifs.length;
  const quoteEachs = state.eachs.length;
  const branches: BranchFrame[] = [];
  while (state.i < state.source.length && state.error === undefined) {
    if (state.source.startsWith('\\{{', state.i)) {
      appendTag(state, '{{');
      valueStart = false;
      take(state, 3);
      continue;
    }
    if (state.source.startsWith('{{', state.i)) {
      const at = state.line;
      flush(state);
      const mustache = readMustache(state, 'attr');
      if (mustache === undefined) {
        if (state.error === undefined) stopTag(state, at, 'placeholder in an unquoted attribute');
        return;
      }
      if (
        ((mustache.kind === 'else' || mustache.kind === 'if-close') && state.ifs.length <= quoteIfs) ||
        (mustache.kind === 'each-close' && state.eachs.length <= quoteEachs)
      ) {
        stopTag(state, at, mustache.kind === 'each-close' ? 'unclosed each in a tag' : 'unclosed if in a tag');
        return;
      }
      if (mustache.kind === 'part') guardAttribute(state, mustache.part, attribute, valueStart, at);
      applyMustache(state, mustache);
      valueStart = trackBranch(branches, mustache.kind, valueStart);
      continue;
    }
    const char = state.source.charAt(state.i);
    if (char === quote) {
      if (state.eachs.length > quoteEachs) fail(state, state.line, 'unclosed each in a tag');
      else if (state.ifs.length > quoteIfs) fail(state, state.line, 'unclosed if in a tag');
      else if (shape !== undefined) endAddress(state, attribute, shape, line);
      appendTag(state, char);
      take(state, 1);
      return;
    }
    if (char === '<' && splicesClosingTag(state)) {
      stopTag(state, state.line, 'placeholder inside a closing tag');
      return;
    }
    appendTag(state, char);
    if (!/[\s\p{Cc}]/u.test(char)) valueStart = false;
    take(state, 1);
  }
}

/** The handler as written at `state.i`, without its quotes. Undefined when a quoted value never closes. */
function writtenValue(state: State): string | undefined {
  const quote = state.source.charAt(state.i);
  if (quote !== '"' && quote !== "'") return /^[^ \t\n\f\r>]*/.exec(state.source.slice(state.i))?.[0];
  const end = state.source.indexOf(quote, state.i + 1);
  return end < 0 ? undefined : state.source.slice(state.i + 1, end);
}

/**
 * Checks the `on:<event>="<handler>"` attribute whose value starts at `state.i`.
 * A value with a placeholder is only known at render time, so the page script reports an unknown handler.
 */
function checkHandler(state: State, name: string, line: number): void {
  const value = writtenValue(state);
  if (value === undefined || PLACEHOLDER.test(value) || EVENT_NAME.test(value)) return;
  stopTag(state, line, `bad handler name in ${name}`);
}

/** Reads one complete attribute. Returns whether the next item needs HTML whitespace. */
function readAttribute(state: State): boolean {
  const end = state.attributeEnds.get(state.i);
  const name = end === undefined ? undefined : ATTR_NAME.exec(state.source.slice(state.i, end))?.[0];
  if (name === undefined) {
    stopTag(state, state.line, 'bad character in a tag');
    return true;
  }
  const line = state.line;
  const event = EVENT_ATTR.test(name) ? name.replace(EVENT_ATTR, '') : undefined;
  if (event !== undefined && !EVENT_NAME.test(event)) {
    stopTag(state, line, `bad event name in ${name}`);
    return true;
  }
  appendTag(state, event === undefined ? name : `data-on-${event}`);
  take(state, name.length);
  if (state.els.length === 0 && BUILD_ATTRS.has(name.toLowerCase())) state.wroteBuildAttr = true;
  const skippedAfterName = skipTagSpace(state);
  if (state.source.charAt(state.i) !== '=') {
    if (event !== undefined) stopTag(state, line, `${name} needs a handler`);
    return !skippedAfterName;
  }
  appendTag(state, '=');
  take(state, 1);
  skipTagSpace(state);
  if (event !== undefined) {
    state.events.add(event);
    checkHandler(state, name, line);
    if (state.error !== undefined) return true;
  }
  if (state.i >= state.source.length) {
    stopTag(state, state.line, 'missing attribute value');
    return true;
  }
  const char = state.source.charAt(state.i);
  if (
    char === '>' ||
    (char === '/' && state.source.charAt(state.i + 1) === '>') ||
    state.source.startsWith('{{', state.i) ||
    state.source.startsWith('\\{{', state.i)
  ) {
    stopTag(
      state,
      state.line,
      state.source.startsWith('{{', state.i) || state.source.startsWith('\\{{', state.i)
        ? 'placeholder in an unquoted attribute'
        : 'missing attribute value',
    );
    return true;
  }
  if (char === '"' || char === "'") {
    readQuotedValue(state, name.toLowerCase());
    return false;
  }
  if (!canStartUnquoted(state)) {
    stopTag(state, state.line, 'missing attribute value');
    return true;
  }
  readUnquotedValue(state);
  return true;
}

function readIfInTag(state: State, entryNeedSpace: boolean): boolean {
  flush(state);
  const mustache = readMustache(state, 'text');
  if (mustache === undefined || mustache.kind !== 'if-open') {
    if (state.error === undefined) stopTag(state, state.line, 'placeholder inside a tag');
    return entryNeedSpace;
  }
  applyMustache(state, mustache);
  const thenNeedSpace = readTagItems(state, false, entryNeedSpace);
  if (state.error !== undefined) return thenNeedSpace;
  let hasElse = false;
  let elseNeedSpace = entryNeedSpace;
  if (peekMustacheInner(state) === ':else') {
    hasElse = true;
    flush(state);
    const otherwise = readMustache(state, 'text');
    if (otherwise === undefined || otherwise.kind !== 'else') {
      if (state.error === undefined) stopTag(state, state.line, 'else without if');
      return thenNeedSpace;
    }
    applyMustache(state, otherwise);
    elseNeedSpace = readTagItems(state, false, entryNeedSpace);
    if (state.error !== undefined) return elseNeedSpace;
  }
  if (peekMustacheInner(state) !== '/if') {
    stopTag(state, mustache.line, 'unclosed if in a tag');
    return thenNeedSpace;
  }
  flush(state);
  const close = readMustache(state, 'text');
  if (close === undefined || close.kind !== 'if-close') {
    if (state.error === undefined) stopTag(state, state.line, 'unclosed if in a tag');
    return thenNeedSpace;
  }
  applyMustache(state, close);
  return hasElse ? thenNeedSpace || elseNeedSpace : thenNeedSpace || entryNeedSpace;
}

interface TagItems {
  needSpace: boolean;
  closed: boolean;
  selfClosing: boolean;
}

function readTagItems(state: State, topLevel: boolean, startNeedSpace: boolean): boolean {
  let needSpace = startNeedSpace;
  while (state.i < state.source.length && state.error === undefined) {
    if (skipTagSpace(state)) needSpace = false;
    if (state.i >= state.source.length) break;
    const char = state.source.charAt(state.i);
    if (topLevel && char === '>') return needSpace;
    if (topLevel && char === '/' && state.source.charAt(state.i + 1) === '>') return needSpace;
    if (!topLevel && (char === '>' || (char === '/' && state.source.charAt(state.i + 1) === '>'))) {
      stopTag(state, state.line, 'unclosed if in a tag');
      return needSpace;
    }
    if (char === '/' && state.source.charAt(state.i + 1) !== '>') {
      appendTag(state, '/');
      take(state, 1);
      needSpace = false;
      continue;
    }
    if (!topLevel) {
      const inner = peekMustacheInner(state);
      if (inner === ':else' || inner === '/if') return needSpace;
    }
    if (state.source.startsWith('{{', state.i)) {
      const inner = peekMustacheInner(state);
      if (inner === '#if' || inner?.startsWith('#if ') === true) {
        if (needSpace) {
          stopTag(state, state.line, 'condition needs a space');
          return needSpace;
        }
        needSpace = readIfInTag(state, needSpace);
        continue;
      }
      flush(state);
      const at = state.line;
      const mustache = readMustache(state, 'text');
      if (mustache === undefined) {
        if (state.error === undefined) stopTag(state, at, 'placeholder inside a tag');
        return needSpace;
      }
      if (mustache.kind === 'else' || mustache.kind === 'if-close') {
        applyMustache(state, mustache);
        continue;
      }
      stopTag(state, at, 'placeholder inside a tag');
      return needSpace;
    }
    if (/[A-Za-z_:]/.test(char)) {
      if (needSpace) {
        stopTag(state, state.line, 'attribute needs a space');
        return needSpace;
      }
      needSpace = readAttribute(state);
      continue;
    }
    if (char === '"' || char === "'") {
      stopTag(state, state.line, 'quote outside an attribute value');
      return needSpace;
    }
    stopTag(state, state.line, 'bad character in a tag');
    return needSpace;
  }
  return needSpace;
}

function closeOpeningTag(state: State): TagItems {
  const scanned = { needSpace: true, closed: false, selfClosing: false };
  scanned.needSpace = readTagItems(state, true, true);
  if (state.error !== undefined) return scanned;
  if (state.i >= state.source.length) return scanned;
  const char = state.source.charAt(state.i);
  if (char === '>') {
    take(state, 1);
    scanned.closed = true;
    return scanned;
  }
  if (char === '/' && state.source.charAt(state.i + 1) === '>') {
    take(state, 2);
    scanned.closed = true;
    scanned.selfClosing = true;
  }
  return scanned;
}

function readTag(state: State): void {
  if (state.source.startsWith('</', state.i)) {
    const closer = /^<\/\s*([A-Za-z][\w:-]*)\s*>/.exec(state.source.slice(state.i));
    if (closer?.[1] === undefined) {
      fail(state, state.line, 'bad closing tag');
      state.i += 2;
      return;
    }
    const frame = state.els.at(-1);
    if (frame === undefined || frame.tag.toLowerCase() !== closer[1].toLowerCase()) fail(state, state.line, 'mismatched closing tag');
    else if (state.lists.at(-1) !== frame.children) {
      const each = state.eachs.at(-1);
      const iff = state.ifs.at(-1);
      if (each !== undefined && state.lists.at(-1) === each.body) fail(state, each.line, 'unclosed each');
      else if (iff !== undefined && state.lists.at(-1) === (iff.inElse ? iff.no : iff.yes)) fail(state, iff.line, 'unclosed if');
      else fail(state, state.line, 'crossed block');
    } else {
      state.els.pop();
      state.lists.pop();
      add(state, { kind: 'element', tag: frame.tag, open: frame.open, children: frame.children, line: frame.line });
    }
    take(state, closer[0].length);
    return;
  }
  if (readDoctype(state)) return;
  const opened = TAG_NAME.exec(state.source.slice(state.i));
  const tag = opened?.[1];
  if (tag === undefined || opened?.[0] === undefined) {
    if (inStyle(state)) {
      const next = state.source.charAt(state.i + 1);
      if (!(HTML_SPACE.test(next) || next === '=' || (next >= '0' && next <= '9'))) {
        fail(state, state.line, 'bare < in style');
        return;
      }
    }
    if (state.buffer === '') state.bufferLine = state.line;
    state.buffer += inStyle(state) ? '<' : '&lt;';
    take(state, 1);
    return;
  }
  const line = state.line;
  const { token, attributeEnds } = readStartTag(state.source, state.i);
  const end = token?.location?.endOffset;
  // A tag that never closes reaches the end of the file.
  if (readPassingTag(state, end === undefined ? state.source.length : state.i + end)) return;
  state.attributeEnds = attributeEnds;
  state.tag = tag.toLowerCase();
  take(state, opened[0].length);
  const open: Part[] = [];
  state.lists.push(open);
  const scanned = closeOpeningTag(state);
  flush(state);
  if (state.error === undefined) stopPastRawEnd(state, state.i);
  if ((!scanned.closed || token === undefined) && state.error === undefined) fail(state, line, 'unclosed tag');
  if (state.error === undefined && token !== undefined) finishTag(state, tag, open, line, scanned.selfClosing, token);
}

interface Collected {
  used: Set<string>;
  written: Set<string>;
  slots: Set<string>;
  lookups: Set<string>;
  writes: { title: boolean; body: boolean; items: boolean };
}

/** What the template writes, in every branch. A condition alone writes nothing. */
function collect(parts: Part[], found: Collected): void {
  for (const part of parts) {
    if (part.kind === 'var') {
      found.used.add(part.name);
      if (part.fallback === undefined) found.written.add(part.name);
    } else if (part.kind === 'html') {
      if (part.key !== 'rest') found.writes[part.key] = true;
    } else if (part.kind === 'slot') {
      found.slots.add(part.name);
    } else if (part.kind === 'lookup') {
      found.lookups.add(part.name);
    } else if (part.kind === 'if') {
      if (part.test.key === 'var') found.used.add(part.test.name);
      collect(part.yes, found);
      collect(part.no, found);
    } else if (part.kind === 'each') {
      found.writes.items = true;
      collect(part.body, found);
    } else if (part.kind === 'address') {
      collect(part.parts, found);
    } else if (part.kind === 'element') {
      collect(part.open, found);
      collect(part.children, found);
    }
  }
}

/** Parses one variation file. A broken template has notes and no compiled tree. */
export function parseTemplate(source: string, file: string): { compiled?: Compiled; description?: string; notes: TemplateNote[] } {
  const top: Part[] = [];
  const state: State = {
    source,
    file,
    i: 0,
    line: 1,
    buffer: '',
    bufferLine: 1,
    lists: [top],
    ifs: [],
    els: [],
    eachs: [],
    notes: [],
    wroteBuildAttr: false,
    events: new Set(),
    leftForeign: false,
    attributeEnds: new Map(),
    tag: '',
  };
  const description = readMeta(state);
  const meta = description === undefined ? {} : { description };
  while (state.i < state.source.length && state.error === undefined) {
    if (state.source.startsWith('\\{{', state.i)) {
      if (state.buffer === '') state.bufferLine = state.line;
      state.buffer += '{{';
      take(state, 3);
    } else if (state.source.startsWith('{{', state.i)) {
      flush(state);
      const mustache = readMustache(state, 'text');
      if (mustache !== undefined) applyMustache(state, mustache);
    } else if (state.source.startsWith('<!--', state.i)) {
      flush(state);
      skipComment(state);
    } else if (state.source.charAt(state.i) === '<') {
      flush(state);
      readTag(state);
    } else {
      if (state.buffer === '') state.bufferLine = state.line;
      state.buffer += state.source.charAt(state.i);
      take(state, 1);
    }
  }
  flush(state);
  // Checked at the end, because a loop repeats what comes before the tag that leaves.
  if (state.error === undefined && state.leftForeign && state.foreignScript !== undefined) {
    fail(state, state.foreignScript, SCRIPT_IN_FOREIGN);
  }
  if (state.error === undefined && state.passed !== undefined) fail(state, state.passed.line, state.passed.message);
  if (state.error === undefined && state.ifs.length > 0) fail(state, state.ifs[0]?.line ?? state.line, 'unclosed if');
  if (state.error === undefined && state.eachs.length > 0) fail(state, state.eachs[0]?.line ?? state.line, 'unclosed each');
  if (state.error === undefined && state.els.length > 0) fail(state, state.els[0]?.line ?? state.line, 'unclosed element');
  if (state.error !== undefined) {
    state.notes.push(note(file, state.error.line, state.error.message));
    return { ...meta, notes: state.notes };
  }
  const significant = top.filter((part) => part.kind !== 'text' || part.text.trim() !== '');
  const root = significant[0];
  if (significant.length !== 1 || root?.kind !== 'element') {
    state.notes.push(note(file, root?.line ?? 1, 'template needs one root element'));
    return { ...meta, notes: state.notes };
  }
  if (state.wroteBuildAttr) {
    state.notes.push(note(file, root.line, 'template writes a build attribute'));
    return { ...meta, notes: state.notes };
  }
  const found: Collected = { used: new Set(), written: new Set(), slots: new Set(), lookups: new Set(), writes: { title: false, body: false, items: false } };
  collect([root], found);
  const compiled: Compiled = { root, written: found.written, used: found.used, slots: found.slots, writes: { ...found.writes, lookups: found.lookups }, events: state.events };
  return { compiled, ...meta, notes: state.notes };
}

function truthy(cond: Cond, scope: Scope): boolean {
  let value = false;
  if (cond.key === 'var') {
    if (Object.hasOwn(scope.vars, cond.name)) {
      const stored = scope.vars[cond.name] ?? '';
      value = stored !== '' && stored !== 'false';
    }
  } else if (cond.key === 'title') value = scope.titleText !== '';
  else if (cond.key === 'body') value = scope.bodyHtml !== '';
  else if (cond.key === 'rest') value = scope.restHtml !== '';
  else if (cond.key === 'items') value = scope.items.length > 0;
  else if (cond.key === 'slot') value = (scope.slots.get(cond.name)?.html ?? '') !== '';
  return cond.not ? !value : value;
}

/** True when a URL value is empty, a fragment, a web link, or a relative path: the targets `linkTarget` in `markdown.ts` also allows. */
function safeUrl(value: string): boolean {
  const url = value.replace(/^[\s\p{Cc}]+/u, '');
  if (/[\t\r\n]/.test(url)) return false;
  if (url === '' || url.startsWith('#') || /^https?:\/\//i.test(url)) return true;
  if (/^[\\/]{2}/.test(url)) return false;
  return !/^[^/?#]*:/.test(url);
}

function attrValue(raw: string, part: ValuePart): string {
  return part.url === true && !safeUrl(raw) ? '' : escapeHtml(raw);
}

/** The placeholder as the template writes it, for a report line. */
function placeholderName(part: ValuePart): string {
  if (part.kind === 'var') return `$${part.name}`;
  if (part.kind === 'html') return part.key;
  if (part.kind === 'slot') return `slot.${part.name}`;
  if (part.kind === 'item') return part.key === 'whole' ? 'item' : `item.${part.key}`;
  return part.kind === 'lookup' ? `items.${part.name}` : part.kind;
}

/**
 * Writes one value from the hint or the content. A text position keeps `html`, unless it is CSS.
 * With `stand`, each value that is not empty is written as `stand`, to learn what the template writes around it.
 */
function writeValue(part: ValuePart, scope: Scope, stand: string | undefined, text: () => string, html?: () => Html): Html {
  if (html !== undefined && part.where === 'text' && part.css !== true) return html();
  const raw = text();
  if (stand !== undefined) return raw === '' ? '' : stand;
  if (part.css === true && !CSS_VALUE.test(raw)) {
    scope.warn(placeholderName(part));
    return '';
  }
  return attrValue(raw, part);
}

function lookupItem(scope: Scope, name: string): TemplateItem | undefined {
  return scope.items.find((item) => item.name === name);
}

/** Each branch reads only its own value, so an unwritten one stays uncomputed. */
function renderValue(part: ValuePart, scope: Scope, stand: string | undefined): Html {
  const write = (text: () => string, html?: () => Html): Html => writeValue(part, scope, stand, text, html);
  if (part.kind === 'var') {
    // The default is the template's own text, so it is not checked as a value.
    if (!Object.hasOwn(scope.vars, part.name)) return attrValue(part.fallback ?? '', part);
    return write(() => scope.vars[part.name] ?? '');
  }
  if (part.kind === 'html') {
    if (part.key === 'title') return write(() => scope.titleText, () => scope.titleHtml);
    if (part.key === 'body') return write(() => scope.bodyText, () => scope.bodyHtml);
    return write(() => scope.restText, () => scope.restHtml);
  }
  if (part.kind === 'slot') {
    const stored = scope.slots.get(part.name);
    return stored === undefined ? '' : write(() => stored.text, () => stored.html);
  }
  if (part.kind === 'item') {
    const item = scope.item;
    if (item === undefined) return '';
    if (part.key === 'name') return write(() => item.name);
    if (part.key === 'label') return write(() => item.labelText, () => item.labelHtml);
    if (part.key === 'body') return write(() => item.bodyText, () => item.bodyHtml);
    return write(() => item.wholeText, () => item.wholeHtml);
  }
  if (part.kind === 'lookup') {
    const item = lookupItem(scope, part.name);
    return item === undefined ? '' : write(() => item.bodyText, () => item.bodyHtml);
  }
  if (part.kind === 'index') return write(() => String(scope.index ?? ''));
  return write(() => `${scope.idPrefix}-${String(scope.index ?? '')}`);
}

/**
 * An attribute value that holds URLs. It is empty when a value would give it a scheme the template does not write.
 * The template's own schemes are those it writes both with every value left out and with a harmless one.
 */
function renderAddress(part: AddressPart, scope: Scope): string {
  const written = textOf(renderParts(part.parts, scope));
  const urls = writtenUrls(written, part.shape);
  const found = otherSchemes(urls);
  if (found.length === 0) return written;
  const bare = writtenUrls(textOf(renderParts(part.parts, scope, '')), part.shape);
  // A URL that can hold code must be one the template writes by itself, character for character.
  if (!codeUrls(urls).every((url) => bare.includes(url))) return '';
  const without = otherSchemes(bare);
  const harmless = otherSchemes(writtenUrls(textOf(renderParts(part.parts, scope, 'x1')), part.shape));
  return [...found, ...harmless].every((scheme) => without.includes(scheme) && harmless.includes(scheme)) ? written : '';
}

/** A loop iteration keeps the parent scope lazy, so unread `body` and `items` stay uncomputed. */
function loopScope(scope: Scope, item: TemplateItem, index: number): Scope {
  return {
    vars: scope.vars,
    titleHtml: scope.titleHtml,
    titleText: scope.titleText,
    get bodyHtml() {
      return scope.bodyHtml;
    },
    get bodyText() {
      return scope.bodyText;
    },
    get restHtml() {
      return scope.restHtml;
    },
    get restText() {
      return scope.restText;
    },
    get items() {
      return scope.items;
    },
    get slots() {
      return scope.slots;
    },
    idPrefix: scope.idPrefix,
    item,
    index,
    warn: scope.warn,
  };
}

function renderPart(part: Part, scope: Scope, stand: string | undefined): Html {
  if (part.kind === 'text') return part.text;
  if (part.kind === 'if') return renderParts(truthy(part.test, scope) ? part.yes : part.no, scope, stand);
  if (part.kind === 'each') {
    return joined(scope.items, (item, at) => renderParts(part.body, loopScope(scope, item, at + 1), stand));
  }
  if (part.kind === 'address') return renderAddress(part, scope);
  if (part.kind !== 'element') return renderValue(part, scope, stand);
  const open = renderParts(part.open, scope, stand);
  if (VOID_TAGS.has(part.tag.toLowerCase())) return concat(`<${part.tag}`, open, '>');
  return concat(`<${part.tag}`, open, '>', renderParts(part.children, scope, stand), `</${part.tag}>`);
}

function renderParts(parts: Part[], scope: Scope, stand?: string): Html {
  return joined(parts, (part) => renderPart(part, scope, stand));
}

/** Fills `compiled` and writes `attrs` on its root element. `attrs` already starts with a space when it is not empty. */
export function renderCompiled(compiled: Compiled, scope: Scope, attrs: string): Html {
  const root = compiled.root;
  const open = renderParts(root.open, scope);
  const children = renderParts(root.children, scope);
  if (VOID_TAGS.has(root.tag.toLowerCase())) return concat(`<${root.tag}`, open, attrs, '>');
  return concat(`<${root.tag}`, open, attrs, '>', children, `</${root.tag}>`);
}
