// Runs a written page's inline scripts in a `node:vm` context with a small fake DOM, and fires events on it.
// Test support only. It reads the script text from the page as it is, and never rewrites it.
import { createContext, runInContext, type Context } from 'node:vm';
import { descendants, parseHtml, type HtmlElement } from './html.js';

/** One `console` call a page script made. */
export interface ConsoleCall {
  method: string;
  /** The arguments, joined with a space. */
  text: string;
}

export type TargetKind = 'window' | 'document' | 'element';

/** One `addEventListener` call a page script made. */
export interface AddedListener {
  target: TargetKind;
  type: string;
}

export interface EventOptions {
  bubbles?: boolean;
  cancelable?: boolean;
  composed?: boolean;
  detail?: unknown;
}

type Callback = (this: unknown, event: PageEvent) => unknown;
type Listener = Callback | { handleEvent: Callback };

interface Registration {
  listener: Listener;
  capture: boolean;
  once: boolean;
}

interface State {
  /** The last document position a query can see. */
  limit: number;
  positions: Map<HtmlElement, number>;
  wrapped: Map<HtmlElement, PageElement>;
  console: ConsoleCall[];
  errors: string[];
  added: AddedListener[];
  timers: (() => unknown)[];
}

const CONSOLE_METHODS = [
  'log', 'info', 'warn', 'error', 'debug', 'trace', 'dir', 'table', 'group', 'groupCollapsed', 'groupEnd', 'count',
  'countReset', 'time', 'timeEnd', 'timeLog',
];

export class PageEvent {
  readonly bubbles: boolean;
  readonly cancelable: boolean;
  readonly composed: boolean;
  readonly detail: unknown;
  readonly isTrusted = true;
  readonly timeStamp = 0;
  target: unknown = null;
  currentTarget: unknown = null;
  eventPhase = 0;
  defaultPrevented = false;
  stopped = false;
  stoppedNow = false;
  path: unknown[] = [];

  constructor(readonly type: string, options: EventOptions = {}) {
    this.bubbles = options.bubbles ?? false;
    this.cancelable = options.cancelable ?? false;
    this.composed = options.composed ?? false;
    this.detail = options.detail ?? null;
  }

  get srcElement(): unknown {
    return this.target;
  }

  preventDefault(): void {
    if (this.cancelable) this.defaultPrevented = true;
  }

  stopPropagation(): void {
    this.stopped = true;
  }

  stopImmediatePropagation(): void {
    this.stopped = true;
    this.stoppedNow = true;
  }

  composedPath(): unknown[] {
    return [...this.path];
  }
}

function captures(options: unknown): boolean {
  if (typeof options === 'boolean') return options;
  return typeof options === 'object' && options !== null && (options as { capture?: unknown }).capture === true;
}

class FakeTarget {
  readonly registrations = new Map<string, Registration[]>();

  constructor(
    readonly state: State,
    readonly kind: TargetKind,
  ) {}

  readonly addEventListener = (type: string, listener: Listener | null, options?: unknown): void => {
    this.state.added.push({ target: this.kind, type });
    if (listener === null) return;
    const list = this.registrations.get(type) ?? [];
    const capture = captures(options);
    if (list.some((entry) => entry.listener === listener && entry.capture === capture)) return;
    const once = typeof options === 'object' && options !== null && (options as { once?: unknown }).once === true;
    list.push({ listener, capture, once });
    this.registrations.set(type, list);
  };

  readonly removeEventListener = (type: string, listener: Listener, options?: unknown): void => {
    const capture = captures(options);
    const list = this.registrations.get(type) ?? [];
    this.registrations.set(
      type,
      list.filter((entry) => entry.listener !== listener || entry.capture !== capture),
    );
  };

  /** The `on<type>` property a script assigned, such as `onload`. */
  property(type: string): unknown {
    return (this as unknown as Record<string, unknown>)[`on${type}`];
  }

  /** Listeners attached now for `type`, an `on<type>` property included. */
  count(type: string): number {
    return (this.registrations.get(type) ?? []).length + (typeof this.property(type) === 'function' ? 1 : 0);
  }
}

function selectorTest(selector: string): (element: PageElement) => boolean {
  const tests = String(selector)
    .split(',')
    .map((part) => part.trim())
    .map((part) => {
      if (part === '*') return () => true;
      const name = /^\[\s*([A-Za-z][A-Za-z0-9-]*)\s*\]$/.exec(part)?.[1];
      if (name === undefined) throw new Error(`unsupported selector in the test page: ${String(selector)}`);
      return (element: PageElement) => element.hasAttribute(name);
    });
  return (element) => tests.some((test) => test(element));
}

export class FakeNode extends FakeTarget {
  static readonly ELEMENT_NODE = 1;
  static readonly TEXT_NODE = 3;
  static readonly DOCUMENT_NODE = 9;
}

export class PageElement extends FakeNode {
  readonly nodeType = 1;
  readonly tagName: string;
  readonly nodeName: string;
  readonly localName: string;
  parentNode: PageElement | PageDocument | null = null;

  constructor(
    state: State,
    private readonly source: HtmlElement,
  ) {
    super(state, 'element');
    this.localName = source.tag;
    this.tagName = source.tag.toUpperCase();
    this.nodeName = this.tagName;
  }

  get parentElement(): PageElement | null {
    return this.parentNode instanceof PageElement ? this.parentNode : null;
  }

  get children(): PageElement[] {
    return this.source.children
      .flatMap((child) => (child.kind === 'element' ? [wrap(this.state, child)] : []))
      .filter((child) => visible(this.state, child.source));
  }

  get childNodes(): PageElement[] {
    return this.children;
  }

  get id(): string {
    return this.getAttribute('id') ?? '';
  }

  get textContent(): string {
    const read = (node: HtmlElement): string =>
      node.children.map((child) => (child.kind === 'text' ? child.value : read(child))).join('');
    return read(this.source);
  }

  get text(): string {
    return this.textContent;
  }

  getAttribute(name: string): string | null {
    return this.source.attrs.get(String(name).toLowerCase()) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.source.attrs.has(String(name).toLowerCase());
  }

  /** Lowercase names, as a browser reads them from HTML. */
  getAttributeNames(): string[] {
    return [...this.source.attrs.keys()];
  }

  get attributes(): unknown {
    const list = [...this.source.attrs].map(([name, value]) => ({
      name,
      localName: name,
      nodeName: name,
      value,
      nodeValue: value,
    }));
    return Object.assign(list, {
      item: (index: number) => list[index] ?? null,
      getNamedItem: (name: string) => list.find((entry) => entry.name === name.toLowerCase()) ?? null,
    });
  }

  get dataset(): Record<string, string> {
    const data: Record<string, string> = {};
    for (const [name, value] of this.source.attrs) {
      if (!name.startsWith('data-')) continue;
      data[name.slice(5).replace(/-([a-z])/g, (_whole, letter: string) => letter.toUpperCase())] = value;
    }
    return data;
  }

  matches(selector: string): boolean {
    return selectorTest(selector)(this);
  }

  closest(selector: string): PageElement | null {
    const test = selectorTest(selector);
    if (test(this)) return this;
    for (let node = this.parentElement; node !== null; node = node.parentElement) {
      if (test(node)) return node;
    }
    return null;
  }

  contains(other: unknown): boolean {
    for (let node = other; node instanceof PageElement; node = node.parentNode) {
      if (node === this) return true;
    }
    return false;
  }

  querySelectorAll(selector: string): PageElement[] {
    return within(this.state, this.source).filter(selectorTest(selector));
  }

  querySelector(selector: string): PageElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  getElementsByTagName(tag: string): PageElement[] {
    return within(this.state, this.source).filter((element) => tag === '*' || element.localName === tag.toLowerCase());
  }
}

/** Has no `closest` and no `getAttribute`, as in a browser. */
export class PageDocument extends FakeNode {
  readonly nodeType = 9;
  readonly nodeName = '#document';
  readonly parentNode = null;
  readonly parentElement = null;
  readyState: 'loading' | 'interactive' | 'complete' = 'loading';
  currentScript: PageElement | null = null;
  defaultView: unknown = null;

  constructor(
    state: State,
    private readonly tree: HtmlElement,
  ) {
    super(state, 'document');
  }

  private all(): PageElement[] {
    return within(this.state, this.tree);
  }

  private first(tag: string): PageElement | null {
    return this.all().find((element) => element.localName === tag) ?? null;
  }

  get documentElement(): PageElement | null {
    return this.first('html') ?? this.all()[0] ?? null;
  }

  get head(): PageElement | null {
    return this.first('head');
  }

  get body(): PageElement | null {
    return this.first('body');
  }

  get children(): PageElement[] {
    return this.all().filter((element) => element.parentNode === this);
  }

  get childNodes(): PageElement[] {
    return this.children;
  }

  querySelectorAll(selector: string): PageElement[] {
    return this.all().filter(selectorTest(selector));
  }

  querySelector(selector: string): PageElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  getElementsByTagName(tag: string): PageElement[] {
    return this.all().filter((element) => tag === '*' || element.localName === tag.toLowerCase());
  }

  getElementById(id: string): PageElement | null {
    return this.all().find((element) => element.getAttribute('id') === id) ?? null;
  }

  contains(other: unknown): boolean {
    return other === this || other instanceof PageElement;
  }
}

function visible(state: State, element: HtmlElement): boolean {
  return (state.positions.get(element) ?? Number.POSITIVE_INFINITY) <= state.limit;
}

function wrap(state: State, source: HtmlElement): PageElement {
  const known = state.wrapped.get(source);
  if (known !== undefined) return known;
  const element = new PageElement(state, source);
  state.wrapped.set(source, element);
  return element;
}

function within(state: State, root: HtmlElement): PageElement[] {
  return descendants(root)
    .filter((element) => visible(state, element))
    .map((element) => wrap(state, element));
}

function textOfScript(script: HtmlElement): string {
  return script.children.map((child) => (child.kind === 'text' ? child.value : '')).join('');
}

/** A script element whose code is in the page and is not the JSON data a page embeds. */
function isInline(script: HtmlElement): boolean {
  return !script.attrs.has('src') && (script.attrs.get('type') ?? '').trim().toLowerCase() !== 'application/json';
}

function printed(value: unknown): string {
  try {
    return String(value);
  } catch {
    return '[unprintable]';
  }
}

export class PageRun {
  readonly document: PageDocument;
  private readonly state: State;
  private readonly sandbox: Record<string, unknown>;
  private readonly context: Context;
  private readonly windowTarget: FakeTarget;

  constructor(private readonly tree: HtmlElement) {
    const state: State = {
      limit: -1,
      positions: new Map(descendants(tree).map((element, index) => [element, index])),
      wrapped: new Map(),
      console: [],
      errors: [],
      added: [],
      timers: [],
    };
    this.state = state;
    this.document = new PageDocument(state, tree);
    for (const element of descendants(tree)) {
      const parent = element.parent;
      wrap(state, element).parentNode = parent === undefined || parent === tree ? this.document : wrap(state, parent);
    }

    const record = (method: string, args: unknown[]): void => {
      state.console.push({ method, text: args.map(printed).join(' ') });
    };
    const console: Record<string, (...args: unknown[]) => void> = {
      assert: (condition, ...args) => {
        if (!condition) record('assert', args);
      },
    };
    for (const method of CONSOLE_METHODS) console[method] = (...args) => record(method, args);

    const later = (callback: unknown): number => {
      if (typeof callback === 'function') state.timers.push(callback as () => unknown);
      return state.timers.length;
    };
    const windowTarget = new FakeTarget(state, 'window');
    this.sandbox = {
      console,
      document: this.document,
      addEventListener: windowTarget.addEventListener,
      removeEventListener: windowTarget.removeEventListener,
      dispatchEvent: (event: PageEvent) => this.dispatch(windowTarget, event),
      setTimeout: later,
      setInterval: () => 0,
      clearTimeout: () => undefined,
      clearInterval: () => undefined,
      queueMicrotask: later,
      requestAnimationFrame: later,
      requestIdleCallback: later,
      CSS: { escape: (value: string) => value },
      EventTarget: FakeTarget,
      Node: FakeNode,
      Element: PageElement,
      HTMLElement: PageElement,
      Document: PageDocument,
      HTMLDocument: PageDocument,
      Event: PageEvent,
      CustomEvent: PageEvent,
    };
    // A window's `on<type>` property is a global, so it is read from the sandbox.
    windowTarget.property = (type) => this.sandbox[`on${type}`];
    this.windowTarget = windowTarget;
    this.context = createContext(this.sandbox, { microtaskMode: 'afterEvaluate' });
    runInContext('globalThis.window = globalThis.self = globalThis.top = globalThis.parent = globalThis;', this.context);
    this.document.defaultView = this.window;
  }

  /** The page's global object, where `window`, `self`, and `globalThis` point. */
  get window(): Record<string, unknown> {
    const global: unknown = runInContext('globalThis', this.context);
    return global as Record<string, unknown>;
  }

  get console(): ConsoleCall[] {
    return this.state.console;
  }

  /** Errors thrown by page scripts and listeners. */
  get errors(): string[] {
    return this.state.errors;
  }

  get added(): AddedListener[] {
    return this.state.added;
  }

  /** Every element of the page with this tag, in document order. */
  byTag(tag: string): PageElement[] {
    return this.document.getElementsByTagName(tag);
  }

  /** How many listeners for `type` are attached now to the document. */
  documentListeners(type: string): number {
    return this.document.count(type);
  }

  /** Runs `code` as one more script of the loaded page. */
  run(code: string): void {
    this.execute(code);
    this.drain();
  }

  /** Fires one event on `target` the way a browser does, and returns the event object. */
  fire(target: PageElement | PageDocument, type: string, options: EventOptions = {}): PageEvent {
    const event = new PageEvent(type, options);
    this.dispatch(target, event);
    this.drain();
    return event;
  }

  click(element: PageElement): PageEvent {
    return this.fire(element, 'click', { bubbles: true, cancelable: true, composed: true });
  }

  /** Runs every inline script in document order, then fires `DOMContentLoaded` and `load`. */
  load(): void {
    for (const script of descendants(this.tree)) {
      if (script.tag === 'script' && isInline(script)) this.runElement(script);
    }
    this.state.limit = Number.POSITIVE_INFINITY;
    this.document.readyState = 'interactive';
    this.dispatch(this.document, new PageEvent('readystatechange'));
    this.dispatch(this.document, new PageEvent('DOMContentLoaded', { bubbles: true }));
    this.document.readyState = 'complete';
    this.dispatch(this.document, new PageEvent('readystatechange'));
    this.dispatch(this.windowTarget, new PageEvent('load'));
    this.drain();
  }

  /** Runs one script element while the document holds only what comes up to it. */
  runElement(script: HtmlElement): void {
    this.state.limit = this.state.positions.get(script) ?? Number.POSITIVE_INFINITY;
    this.document.currentScript = wrap(this.state, script);
    this.execute(textOfScript(script));
    this.document.currentScript = null;
  }

  private execute(code: string): void {
    try {
      runInContext(code, this.context);
    } catch (error) {
      this.state.errors.push(printed(error));
    }
  }

  private drain(): void {
    runInContext('undefined', this.context);
    for (let turns = 0; turns < 1000; turns += 1) {
      const next = this.state.timers.shift();
      if (next === undefined) return;
      try {
        next();
      } catch (error) {
        this.state.errors.push(printed(error));
      }
      runInContext('undefined', this.context);
    }
  }

  private dispatch(target: FakeTarget, event: PageEvent): boolean {
    const path: FakeTarget[] = [target];
    if (target instanceof PageElement) {
      for (let node = target.parentElement; node !== null; node = node.parentElement) path.push(node);
      path.push(this.document);
    }
    if (target !== this.windowTarget) path.push(this.windowTarget);
    const shown = (node: FakeTarget): unknown => (node === this.windowTarget ? this.window : node);
    event.target = shown(target);
    event.path = path.map(shown);
    const visit = (node: FakeTarget, capture: boolean, phase: number): void => {
      if (event.stopped) return;
      event.eventPhase = phase;
      event.currentTarget = shown(node);
      this.invoke(node, event, capture);
    };
    for (let i = path.length - 1; i > 0; i -= 1) visit(path[i] as FakeTarget, true, 1);
    if (!event.stopped) {
      event.eventPhase = 2;
      event.currentTarget = shown(target);
      this.invoke(target, event, true);
      if (!event.stoppedNow) this.invoke(target, event, false);
    }
    if (event.bubbles) for (const node of path.slice(1)) visit(node, false, 3);
    event.eventPhase = 0;
    event.currentTarget = null;
    return !event.defaultPrevented;
  }

  private invoke(node: FakeTarget, event: PageEvent, capture: boolean): void {
    const list = (node.registrations.get(event.type) ?? []).filter((entry) => entry.capture === capture);
    const property = capture ? undefined : node.property(event.type);
    if (typeof property === 'function') list.push({ listener: property as Callback, capture, once: false });
    for (const entry of list) {
      if (event.stoppedNow) return;
      if (entry.once) node.removeEventListener(event.type, entry.listener, capture);
      try {
        if (typeof entry.listener === 'function') entry.listener.call(event.currentTarget, event);
        else entry.listener.handleEvent.call(entry.listener, event);
      } catch (error) {
        this.state.errors.push(printed(error));
      }
    }
  }
}

/** Loads a written page: its inline scripts run, then the load events fire. */
export function runPage(html: string): PageRun {
  const page = new PageRun(parseHtml(html));
  page.load();
  return page;
}

/** True when `script`, run alone in `tree`, defines `beautifact.on`. */
export function definesBeautifactOn(tree: HtmlElement, script: HtmlElement): boolean {
  if (!isInline(script)) return false;
  const page = new PageRun(tree);
  page.runElement(script);
  page.run("globalThis.__bfDefinesOn = typeof beautifact !== 'undefined' && typeof beautifact.on === 'function';");
  return page.window.__bfDefinesOn === true;
}

/** The inline scripts of a parsed page that define `beautifact.on` when they run alone. */
export function eventScripts(tree: HtmlElement): HtmlElement[] {
  return descendants(tree).filter((element) => element.tag === 'script' && definesBeautifactOn(tree, element));
}
