// Temporary beautyfact projects and page readers. Test support only.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { expect, onTestFinished } from 'vitest';
import type { Config } from '../../src/index.js';
import { ancestors, attr, classes, contains, descendants, parseHtml, textOf, type HtmlElement, type HtmlNode } from './html.js';

/** The `specs.md` §7 config, watching `docs/*.md`, plus the test types `sec`, `steps`, and `diagram`. */
export const SHARED_CONFIG: Config = {
  framework: 'openspec',
  mode: 'auto',
  practice: ['must-task', 'task-done-when', 'removed-reason'],
  watch: ['docs/*.md'],
  types: {
    req: {
      tag: 'article',
      class: ['card'],
      mods: ['wide', 'warn', 'must', 'should', 'could', 'wont'],
      variants: {
        card: {
          events: [{ name: 'openModal', on: 'click', call: 'button.open' }],
          children: { button: { tag: 'button', functions: ['open'] } },
        },
      },
    },
    ac: { tag: 'dl', fields: ['given', 'when', 'then', 'and', 'but'] },
    sec: { tag: 'section' },
    steps: { tag: 'ol' },
    diagram: { tag: 'figure' },
  },
};

/** The two OpenSpec watch patterns of the `specs.md` §7 config. */
export const OPENSPEC_WATCH = ['openspec/changes/*/{proposal,design,tasks}.md', 'openspec/changes/*/specs/**/spec.md'];

/** The `specs.md` §7 «Source» example. */
export const LOGIN_SOURCE = `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req/card.must.warn k7m2|openModal ^m4q1 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked and a **timer** is shown
- **But** the failed-attempt counter is not reset

### Tasks
<!-- bf:steps t2n8 >k7m2 -->
1. Add lockout counter
2. Show the timer
`;

/** The page path for a source path, both relative to the project root. */
export function pagePathFor(source: string): string {
  return `beautyfact/docs/${source.replace(/\.md$/, '.html')}`;
}

/** An id source for `identify`: the given proposals first, then fresh ids. */
export function idSource(first: string[]): () => string {
  const queue = [...first];
  let next = 0;
  return () => {
    const proposal = queue.shift();
    if (proposal !== undefined) return proposal;
    next += 1;
    return `q${next.toString(36).padStart(3, '0')}`;
  };
}

export interface IndexEntry {
  title?: string;
  file?: string;
  status?: string;
}

export class Page {
  readonly doc: HtmlElement;

  constructor(
    readonly html: string,
    private readonly config: Config,
  ) {
    this.doc = parseHtml(html);
  }

  elements(): HtmlElement[] {
    return descendants(this.doc);
  }

  find(id: string): HtmlElement | undefined {
    return this.elements().find((element) => attr(element, 'id') === id);
  }

  /** The element with that id. Asserts it exists. */
  get(id: string): HtmlElement {
    const element = this.find(id);
    expect(element, `element with id ${id}`).toBeDefined();
    return element as HtmlElement;
  }

  /** Every element whose attribute `name` equals `value`. */
  withAttr(name: string, value: string): HtmlElement[] {
    return this.elements().filter((element) => attr(element, name) === value);
  }

  /** The heading (h1 to h6) whose visible text is exactly `text`. Asserts it exists. */
  heading(text: string): HtmlElement {
    const found = this.elements().find((element) => /^h[1-6]$/.test(element.tag) && textOf(element) === text);
    expect(found, `heading «${text}»`).toBeDefined();
    return found as HtmlElement;
  }

  /** The nearest `tag` element around the heading whose text is `headingText`. Asserts it exists. */
  blockByHeading(headingText: string, tag: string): HtmlElement {
    const heading = this.heading(headingText);
    const block = ancestors(heading).find((element) => element.tag === tag);
    expect(block, `${tag} around heading «${headingText}»`).toBeDefined();
    return block as HtmlElement;
  }

  /**
   * The artifact root: the outermost element with `data-route` that holds another `data-route` element.
   * When none holds another (a page with no hinted top-level block), the outermost `data-route` element.
   */
  artifactRoot(): HtmlElement | undefined {
    const routed = this.elements().filter((element) => element.attrs.has('data-route'));
    const holding = routed.find((outer) => routed.some((inner) => inner !== outer && contains(outer, inner)));
    return holding ?? routed.find((element) => !routed.some((outer) => outer !== element && contains(outer, element)));
  }

  /** Ancestors of `node` strictly inside the artifact root. */
  innerAncestors(node: HtmlNode): HtmlElement[] {
    const root = this.artifactRoot();
    const found: HtmlElement[] = [];
    let parent = node.parent;
    while (parent && parent !== root && parent.tag !== '#document') {
      found.push(parent);
      parent = parent.parent;
    }
    return parent === root ? found : found.filter((element) => !['html', 'body'].includes(element.tag));
  }

  /** True when the element carries a type from the config: a configured tag or a configured class. */
  isTyped(element: HtmlElement): boolean {
    const types = Object.values(this.config.types);
    const tags = new Set(types.map((type) => type.tag));
    const typeClasses = new Set(types.flatMap((type) => type.class ?? []));
    return tags.has(element.tag) || classes(element).some((name) => typeClasses.has(name));
  }

  /** Typed elements around `node`, strictly inside the artifact root. */
  typedAncestors(node: HtmlNode): HtmlElement[] {
    return this.innerAncestors(node).filter((element) => this.isTyped(element));
  }

  /** The embedded JSON index: the `script type="application/json"` holding id → title, file, status. */
  jsonIndex(): Record<string, IndexEntry> {
    const script = this.elements().find(
      (element) => element.tag === 'script' && attr(element, 'type') === 'application/json',
    );
    expect(script, 'embedded JSON index').toBeDefined();
    const body = (script?.children ?? []).map((child) => (child.kind === 'text' ? child.value : '')).join('');
    const parsed: unknown = JSON.parse(body);
    return parsed as Record<string, IndexEntry>;
  }
}

export class Project {
  constructor(
    readonly root: string,
    private config: Config,
  ) {}

  path(path: string): string {
    return join(this.root, path);
  }

  write(path: string, content: string | Uint8Array): void {
    mkdirSync(dirname(this.path(path)), { recursive: true });
    writeFileSync(this.path(path), content);
  }

  writeConfig(config: Config): void {
    this.config = config;
    this.write('beautyfact/config.json', `${JSON.stringify(config, null, 2)}\n`);
  }

  remove(path: string): void {
    rmSync(this.path(path), { force: true });
  }

  bytes(path: string): Buffer | undefined {
    return existsSync(this.path(path)) ? readFileSync(this.path(path)) : undefined;
  }

  text(path: string): string | undefined {
    return this.bytes(path)?.toString('utf8');
  }

  /** The written page for a source. Asserts it exists. */
  page(source = 'docs/login.md'): Page {
    const html = this.text(pagePathFor(source));
    expect(html, `page ${pagePathFor(source)} is written`).toBeTypeOf('string');
    return new Page(html ?? '', this.config);
  }

  /** Every file under `dir` (relative path → bytes). */
  snapshot(dir = ''): Map<string, Buffer> {
    const files = new Map<string, Buffer>();
    const start = this.path(dir);
    if (!existsSync(start)) return files;
    const walk = (folder: string): void => {
      for (const name of readdirSync(folder)) {
        const full = join(folder, name);
        if (statSync(full).isDirectory()) walk(full);
        else files.set(relative(this.root, full).split(sep).join('/'), readFileSync(full));
      }
    };
    walk(start);
    return files;
  }
}

/** A fresh project folder with `beautyfact/config.json` and the given files. Removed when the test ends. */
export function makeProject(files: Record<string, string | Uint8Array> = {}, config: Config = SHARED_CONFIG): Project {
  const root = mkdtempSync(join(tmpdir(), 'bf-project-'));
  onTestFinished(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const project = new Project(root, config);
  project.writeConfig(config);
  for (const [path, content] of Object.entries(files)) project.write(path, content);
  return project;
}
