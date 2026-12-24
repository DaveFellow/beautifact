// Runs the side menu scripts of the `webawesome` theme on a built page, in `node:vm` with a small fake DOM. Test support only.
import { cpSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { expect } from 'vitest';
import { attr, descendants, parseHtml } from './html.js';
import { makeProject, pagePathFor } from './project.js';
import { runSplit } from './split-run.js';

const WEBAWESOME = fileURLToPath(new URL('../../themes/webawesome/', import.meta.url));
const THIRD = 'notes/third.md';

class Element {
  readonly attributes = new Map<string, string>();
  readonly dataset: Record<string, string> = {};
  children: (Element | string)[] = [];

  constructor(readonly tag: string) {}

  setAttribute(name: string, value: unknown): void {
    this.attributes.set(name, String(value));
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  append(...nodes: (Element | string)[]): void {
    this.children.push(...nodes);
  }

  addEventListener(): void {
    // The test fires no event.
  }

  /** The fake page has no titles, so the outline is empty. */
  querySelectorAll(): Element[] {
    return [];
  }

  get textContent(): string {
    return this.children.map((child) => (typeof child === 'string' ? child : child.textContent)).join('');
  }

  set textContent(text: string) {
    this.children = [text];
  }

  /** Every element under this one, in order. */
  elements(): Element[] {
    return this.children.flatMap((child) => (typeof child === 'string' ? [] : [child, ...child.elements()]));
  }
}

export interface MenuLink {
  /** The text the person reads. */
  name: string;
  /** The `href` as the script set it. */
  href: string;
}

export interface Menu {
  /** The links under «Other files» on the third page, in order. */
  links: MenuLink[];
  /** The source whose page the link leads to, or undefined when it leads to the page of no source. */
  target: (link: MenuLink) => string | undefined;
}

/** The address of a path in the project, as a browser that opened the page from disk has it. */
const address = (path: string, base = 'file:///project/'): string => new URL(path, base).href;

/**
 * Builds each source and then a third page with the shipped `webawesome` theme, runs `helpers.js` and `navigation.js`
 * on the third page, and calls `buildNavigation()`.
 */
export async function sideMenu(sources: string[]): Promise<Menu> {
  const files = Object.fromEntries(
    [...sources, THIRD].map((source, index) => [source, `## Part ${index}\n<!-- bf:sec s${index}aa -->\nText.\n`]),
  );
  const project = makeProject(files, { mode: 'manual', watch: ['**/*.md'], theme: 'webawesome' });
  cpSync(WEBAWESOME, project.path('beautifact/themes/webawesome'), { recursive: true });
  for (const argv of [['build', ...sources], ['build', THIRD]]) {
    const run = await runSplit(project, argv);
    expect({ code: run.code, err: run.err }, `bf ${argv.join(' ')}`).toEqual({ code: 0, err: [] });
  }

  const written = descendants(parseHtml(project.text(pagePathFor(THIRD)) ?? ''));
  const root = written.find((element) => element.tag === 'wa-page');
  const meta = written.find((element) => element.tag === 'meta' && attr(element, 'name') === 'bf-source');
  const index = written.find((element) => element.tag === 'script' && attr(element, 'id') === 'bf-index');
  expect([root, meta, index], 'wa-page, bf-source, and bf-index of the written page').not.toContain(undefined);

  const page = new Element('wa-page');
  page.dataset.root = (root && attr(root, 'data-root')) ?? '';
  const nav = new Element('nav');
  const found = new Map<string, unknown>([
    ['wa-page', page],
    ['main', new Element('main')],
    ['meta[name="bf-source"]', { content: meta && attr(meta, 'content') }],
  ]);
  const byId = new Map<string, unknown>([
    ['bf-nav', nav],
    ['bf-index', { textContent: (index?.children ?? []).map((child) => (child.kind === 'text' ? child.value : '')).join('') }],
  ]);
  const context = createContext({
    document: {
      querySelector: (selector: string) => found.get(selector) ?? null,
      getElementById: (id: string) => byId.get(id) ?? null,
      createElement: (tag: string) => new Element(tag),
    },
    Node: { ELEMENT_NODE: 1, TEXT_NODE: 3 },
    IntersectionObserver: class {
      observe(): void {
        // The test scrolls nothing.
      }
    },
  });
  for (const script of ['helpers.js', 'navigation.js']) {
    runInContext(readFileSync(project.path(`beautifact/themes/webawesome/_assets/js/${script}`), 'utf8'), context);
  }
  runInContext('buildNavigation()', context);

  const others = nav
    .elements()
    .find((element) => element.children.some((child) => typeof child !== 'string' && child.textContent === 'Other files'));
  expect(others, '«Other files» in #bf-nav').toBeDefined();
  const links = (others?.elements() ?? [])
    .filter((element) => element.tag === 'a')
    .map((element) => ({ name: element.textContent, href: element.getAttribute('href') ?? '' }));

  return {
    links,
    target: (link) => {
      const reached = address(link.href, address(pagePathFor(THIRD)));
      return sources.find((source) => reached === address(pagePathFor(source)));
    },
  };
}
