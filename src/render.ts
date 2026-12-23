// Writes one self-contained HTML page for a parsed source file.
import { posix } from 'node:path';
import { headTags, NO_ASSETS, type AssetPlan } from './assets.js';
import type { Doc } from './document.js';
import { eventScriptTag } from './events.js';
import { gherkinStep } from './document.js';
import { isSvgBlock, renderInline } from './markdown.js';
import type { Block, BlockNode, CodeNode, HeadingNode, ListNode, Node } from './model.js';
import { itemsOf, splitItem } from './items.js';
import { renderCompiled, type Scope, type SlotValue, type TemplateItem } from './template.js';
import { escapeHtml, plainText } from './text.js';

export interface IndexEntry {
  title: string;
  file: string;
  status: 'active' | 'removed';
}

export interface PageInput {
  /** The source path, relative to the project root. */
  source: string;
  /** The SHA-256 of the source bytes. */
  hash: string;
  index: Record<string, IndexEntry>;
  /** The page's path from the project root, so relative asset paths can reach their files. */
  pagePath?: string;
  assets?: AssetPlan;
  /** `theme.html` when that shell holds `{{page.content}}` exactly once. */
  shell?: string;
  /** The theme folder name. `{{theme.path}}` is the path to `beautifact/themes/<themeName>`. */
  themeName?: string;
  /** The theme's event names. Set on every page of a project that uses the theme engine, which adds the event script. */
  events?: readonly string[];
}

const RELATION = { '^': 'depends', '~': 'mentions', '>': 'builds' } as const;
const CONTAINER: Record<string, string> = { ol: 'li', ul: 'li', dl: 'div' };
const DIAGRAM = 'diagram';
const MERMAID = 'mermaid';

/** Rendered block HTML for one page, so a nested block is written at most once. */
interface PageRender {
  blocks: Map<Block, string>;
  /** True while a themed block is being written, so SVG close detection matches the parse. */
  themed: boolean;
}

const attrs = (pairs: [string, string | undefined][]): string =>
  pairs.map(([name, value]) => (value === undefined || value === '' ? '' : ` ${name}="${escapeHtml(value)}"`)).join('');

const classAttr = (classes: string[]): string => attrs([['class', classes.join(' ')]]);

function renderItem(item: Node[], inDiagram: boolean, page: PageRender): string {
  return item.map((node, index) => (index === 0 && node.kind === 'paragraph' ? renderInline(node.text) : renderNode(node, inDiagram, page))).join('');
}

function renderNodes(nodes: Node[], inDiagram: boolean, page: PageRender): string {
  type Frame = { nodes: Node[]; i: number; parts: string[] };
  const stack: Frame[] = [{ nodes, i: 0, parts: [] }];
  while (stack.length > 0) {
    const frame = stack[stack.length - 1] as Frame;
    if (frame.i >= frame.nodes.length) {
      const html = frame.parts.join('\n');
      stack.pop();
      if (stack.length === 0) return html;
      (stack[stack.length - 1] as Frame).parts.push(html);
      continue;
    }
    const node = frame.nodes[frame.i] as Node;
    frame.i += 1;
    if (node.kind === 'slot') stack.push({ nodes: node.children, i: 0, parts: [] });
    else frame.parts.push(renderNode(node, inDiagram, page));
  }
  return '';
}

/** A `mermaid` fence in a diagram block: escaped source, so Mermaid reads the same text the fence held. */
function renderMermaid(node: CodeNode): string {
  const classes = [MERMAID, ...node.classes].join(' ');
  return `<pre class="${escapeHtml(classes)}">${escapeHtml(node.text)}</pre>`;
}

function renderCode(node: CodeNode, cls: string): string {
  const lang = node.lang === '' ? '' : ` class="language-${escapeHtml(node.lang)}"`;
  return `<pre${cls}><code${lang}>${escapeHtml(node.text)}</code></pre>`;
}

function renderNode(node: Node, inDiagram: boolean, page: PageRender): string {
  const cls = classAttr(node.classes);
  switch (node.kind) {
    case 'heading':
      return `<h${node.level}${cls}>${renderInline(node.text)}</h${node.level}>`;
    case 'paragraph':
      return `<p${cls}>${renderInline(node.text)}</p>`;
    case 'list': {
      const tag = node.ordered ? 'ol' : 'ul';
      return `<${tag}${cls}>${node.items.map((item) => `<li>${renderItem(item, inDiagram, page)}</li>`).join('')}</${tag}>`;
    }
    case 'code':
      return inDiagram && node.lang === MERMAID ? renderMermaid(node) : renderCode(node, cls);
    case 'html':
      // A closed SVG in a diagram block is written as the source wrote it, with no checks.
      return inDiagram && isSvgBlock(node.text, page.themed) ? node.text : `<pre class="html">${escapeHtml(node.text)}</pre>`;
    case 'slot':
      return renderNodes(node.children, inDiagram, page);
    default:
      return renderBlock((node as BlockNode).block, page);
  }
}

function renderFields(block: Block, allowed: string[], inDiagram: boolean, page: PageRender): string {
  return block.children
    .map((node) => {
      if (node.kind !== 'list') return `<div>${renderNode(node, inDiagram, page)}</div>`;
      return node.items
        .map((item) => {
          const step = gherkinStep(item, allowed);
          if (!step) return `<div><dd>${renderItem(item, inDiagram, page)}</dd></div>`;
          const rest = [{ ...(item[0] as Node & { kind: 'paragraph' }), text: step.text }, ...item.slice(1)];
          return `<div data-field="${step.field}"><dt>${step.label}</dt><dd>${renderItem(rest, inDiagram, page)}</dd></div>`;
        })
        .join('');
    })
    .join('');
}

function renderBody(block: Block, page: PageRender): string {
  const tag = block.config.tag;
  const inDiagram = block.type === DIAGRAM;
  if (block.config.fields !== undefined) return renderFields(block, block.config.fields, inDiagram, page);
  if (tag !== 'ol' && tag !== 'ul') return renderNodes(block.children, inDiagram, page);
  return block.children
    .map((node) => (node.kind === 'list' ? node.items.map((item) => `<li>${renderItem(item, inDiagram, page)}</li>`).join('') : `<li>${renderNode(node, inDiagram, page)}</li>`))
    .join('');
}

/** Replaces each tag with a space. One forward scan, so a long run of `<` with no `>` stays linear. */
function tagsToSpaces(html: string): string {
  let out = '';
  let i = 0;
  while (i < html.length) {
    const open = html.indexOf('<', i);
    if (open < 0) {
      out += html.slice(i);
      break;
    }
    const close = html.indexOf('>', open + 1);
    if (close < 0) {
      out += html.slice(i);
      break;
    }
    out += `${html.slice(i, open)} `;
    i = close + 1;
  }
  return out;
}

function plainFromHtml(html: string): string {
  return tagsToSpaces(html)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function themeAttrs(block: Block, variant: string): string {
  const cited = (mark: keyof typeof RELATION): string => block.cites.filter((cite) => cite.mark === mark).map((cite) => cite.id).join(' ');
  return attrs([
    ['id', block.pageId],
    ['data-type', block.type],
    ['data-variant', variant],
    ['data-route', block.topLevel ? `${block.pageId ?? `line-${block.hint.line + 1}`}` : undefined],
    ['data-depends', cited('^')],
    ['data-mentions', cited('~')],
    ['data-builds', cited('>')],
  ]);
}

function renderItemBody(item: ReturnType<typeof splitItem>, inDiagram: boolean, page: PageRender): string {
  if (item.labelMd === '' && !item.bold) return renderItem(item.item, inDiagram, page);
  const lead = item.bodyLead === undefined || item.bodyLead === '' ? '' : renderInline(item.bodyLead);
  const rest = renderNodes(item.bodyRest, inDiagram, page);
  if (lead === '') return rest;
  if (rest === '') return lead;
  return `${lead}\n${rest}`;
}

function themeItems(nodes: Node[], block: Block, page: PageRender): TemplateItem[] {
  const inDiagram = block.type === DIAGRAM;
  return itemsOf(nodes).map((itemNodes) => {
    const split = splitItem(itemNodes);
    const labelHtml = split.labelMd === '' ? '' : renderInline(split.labelMd);
    let wholeHtml: string | undefined;
    let bodyHtml: string | undefined;
    let wholeText: string | undefined;
    let bodyText: string | undefined;
    const whole = (): string => (wholeHtml ??= renderItem(itemNodes, inDiagram, page));
    const body = (): string => (bodyHtml ??= renderItemBody(split, inDiagram, page));
    return {
      labelHtml,
      labelText: plainText(split.labelMd),
      name: split.name,
      get bodyHtml() {
        return body();
      },
      get bodyText() {
        return (bodyText ??= plainFromHtml(body()));
      },
      get wholeHtml() {
        return whole();
      },
      get wholeText() {
        return (wholeText ??= plainFromHtml(whole()));
      },
    };
  });
}

/**
 * Splits a block's body into remaining body nodes and the parts sent to each slot.
 * Walks list items and slot children in source order, and stops at nested typed blocks.
 */
function splitSlots(block: Block, bodyNodes: Node[]): { body: Node[]; parts: Map<string, Node[]> } {
  const written = block.themeView?.template?.slots ?? new Set<string>();
  const parts = new Map<string, Node[]>();
  const slotList = (name: string): Node[] => {
    let list = parts.get(name);
    if (list === undefined) {
      list = [];
      parts.set(name, list);
    }
    return list;
  };
  type SeqJob = { kind: 'seq'; nodes: Node[]; i: number; target: Node[] };
  type ListJob = { kind: 'list'; node: ListNode; target: Node[]; pos: number; items: Node[][]; itemIndex: number; current: Node[] };
  const body: Node[] = [];
  const jobs: (SeqJob | ListJob)[] = [{ kind: 'seq', nodes: bodyNodes, i: 0, target: body }];
  while (jobs.length > 0) {
    const job = jobs[jobs.length - 1] as SeqJob | ListJob;
    if (job.kind === 'seq') {
      if (job.i >= job.nodes.length) {
        jobs.pop();
        continue;
      }
      const node = job.nodes[job.i] as Node;
      job.i += 1;
      if (node.kind === 'slot') {
        jobs.push({ kind: 'seq', nodes: node.children, i: 0, target: written.has(node.slot) ? slotList(node.slot) : job.target });
      } else if (node.kind === 'block' && node.block.hint.slot !== undefined) {
        const slot = node.block.hint.slot;
        (written.has(slot) ? slotList(slot) : job.target).push(node);
      } else if (node.kind === 'list') {
        const current: Node[] = [];
        jobs.push({ kind: 'list', node, target: job.target, pos: job.target.length, items: [], itemIndex: 0, current });
        if (node.items.length > 0) jobs.push({ kind: 'seq', nodes: node.items[0] as Node[], i: 0, target: current });
      } else job.target.push(node);
      continue;
    }
    if (job.node.items.length === 0) {
      job.target.splice(job.pos, 0, { ...job.node, items: [] });
      jobs.pop();
      continue;
    }
    const source = job.node.items[job.itemIndex] as Node[];
    if (job.current.length > 0 || source.length === 0) job.items.push(job.current);
    job.itemIndex += 1;
    if (job.itemIndex < job.node.items.length) {
      job.current = [];
      jobs.push({ kind: 'seq', nodes: job.node.items[job.itemIndex] as Node[], i: 0, target: job.current });
    } else {
      if (job.items.length > 0) job.target.splice(job.pos, 0, { ...job.node, items: job.items });
      jobs.pop();
    }
  }
  return { body, parts };
}

function themeScope(block: Block, heading: HeadingNode | undefined, bodyNodes: Node[], slotParts: Map<string, Node[]>, page: PageRender): Scope {
  let bodyHtml: string | undefined;
  let bodyText: string | undefined;
  let items: TemplateItem[] | undefined;
  let slots: Map<string, SlotValue> | undefined;
  const html = (): string => (bodyHtml ??= renderNodes(bodyNodes, block.type === DIAGRAM, page));
  const slotMap = (): Map<string, SlotValue> => {
    if (slots !== undefined) return slots;
    slots = new Map();
    for (const [name, nodes] of slotParts) {
      let slotHtml: string | undefined;
      let slotText: string | undefined;
      const htmlOf = (): string => (slotHtml ??= renderNodes(nodes, block.type === DIAGRAM, page));
      slots.set(name, {
        get html() {
          return htmlOf();
        },
        get text() {
          return (slotText ??= plainFromHtml(htmlOf()));
        },
      });
    }
    return slots;
  };
  return {
    vars: block.hint.variables,
    titleHtml: heading === undefined ? '' : renderInline(heading.text),
    titleText: heading === undefined ? '' : plainText(heading.text),
    get bodyHtml() {
      return html();
    },
    get bodyText() {
      return (bodyText ??= plainFromHtml(html()));
    },
    get items() {
      return (items ??= themeItems(bodyNodes, block, page));
    },
    get slots() {
      return slotMap();
    },
    idPrefix: block.pageId ?? `line-${block.hint.line + 1}`,
  };
}

/** A themed block: its template, or a plain div when the template cannot be used. No hidden citation links. */
function renderThemed(block: Block, page: PageRender): string {
  const view = block.themeView;
  if (view === undefined) return '';
  const heading = block.children[0]?.kind === 'heading' ? block.children[0] : undefined;
  const rawBody = heading === undefined ? block.children : block.children.slice(1);
  const attributes = themeAttrs(block, view.variant);
  if (view.template === undefined) {
    const bodyHtml = renderNodes(rawBody, block.type === DIAGRAM, page);
    const head = heading === undefined ? '' : renderNode(heading, block.type === DIAGRAM, page);
    const inner = head === '' ? bodyHtml : bodyHtml === '' ? head : `${head}\n${bodyHtml}`;
    return `<div${attributes}>${inner}</div>`;
  }
  const split = splitSlots(block, rawBody);
  return renderCompiled(view.template, themeScope(block, heading, split.body, split.parts, page), attributes);
}

/** Direct child blocks of `block`, including those inside lists and slots, but not inside nested typed blocks. */
function directChildBlocks(block: Block): Block[] {
  const found: Block[] = [];
  const stack: Node[][] = [block.children];
  while (stack.length > 0) {
    const nodes = stack.pop() as Node[];
    for (const node of nodes) {
      if (node.kind === 'block') found.push(node.block);
      else if (node.kind === 'slot') stack.push(node.children);
      else if (node.kind === 'list') {
        for (const item of node.items) stack.push(item);
      }
    }
  }
  return found;
}

function renderBlock(block: Block, page: PageRender): string {
  const cached = page.blocks.get(block);
  if (cached !== undefined) return cached;
  page.themed = block.themeView !== undefined;
  const html = block.themeView !== undefined ? renderThemed(block, page) : renderLegacy(block, page);
  page.blocks.set(block, html);
  for (const child of directChildBlocks(block)) page.blocks.delete(child);
  return html;
}

/** Blocks in post-order, walked with a stack so 1,000 nested blocks stay off the call stack. */
function blocksPostOrder(nodes: Node[]): Block[] {
  const post: Block[] = [];
  type Job = { kind: 'nodes'; nodes: Node[] } | { kind: 'block'; block: Block };
  const jobs: Job[] = [{ kind: 'nodes', nodes }];
  while (jobs.length > 0) {
    const job = jobs.pop() as Job;
    if (job.kind === 'block') {
      post.push(job.block);
      continue;
    }
    for (let i = job.nodes.length - 1; i >= 0; i -= 1) {
      const node = job.nodes[i] as Node;
      if (node.kind === 'block') {
        jobs.push({ kind: 'block', block: node.block });
        jobs.push({ kind: 'nodes', nodes: node.block.children });
      } else if (node.kind === 'slot') {
        jobs.push({ kind: 'nodes', nodes: node.children });
      } else if (node.kind === 'list') {
        for (let item = node.items.length - 1; item >= 0; item -= 1) jobs.push({ kind: 'nodes', nodes: node.items[item] as Node[] });
      }
    }
  }
  return post;
}

/** Renders nested blocks from the inside out, so a parent hits the cache instead of recursing. */
function prerender(nodes: Node[], page: PageRender): void {
  for (const block of blocksPostOrder(nodes)) renderBlock(block, page);
}

function renderLegacy(block: Block, page: PageRender): string {
  const tag = block.config.tag;
  const container = Object.hasOwn(CONTAINER, tag) ? CONTAINER[tag] : undefined;
  const wrap = (html: string, extra: string): string =>
    container === undefined ? html : `<${container}${extra}>${html}</${container}>`;
  const cited = (mark: keyof typeof RELATION): string =>
    block.cites.filter((cite) => cite.mark === mark).map((cite) => cite.id).join(' ');
  const open = attrs([
    ['id', block.pageId],
    ['data-type', block.type],
    ['data-variant', block.variant],
    ['data-route', block.topLevel ? `${block.pageId ?? `line-${block.hint.line + 1}`}` : undefined],
    ['data-on', block.on.join(' ')],
    ['data-call', block.call.join(' ')],
    ['data-depends', cited('^')],
    ['data-mentions', cited('~')],
    ['data-builds', cited('>')],
  ]);
  const refs = block.cites
    .map((cite) => `<a${attrs([['data-ref', cite.id], ['data-rel', RELATION[cite.mark]], ['href', `#${cite.id}`]])} hidden></a>`)
    .join('');
  const parts = block.parts
    .map((part) => {
      const fn = part.functions.join(' ');
      return `<${part.tag}${attrs([['data-part', part.part], ['data-fn', fn]])}>${escapeHtml(fn)}</${part.tag}>`;
    })
    .join('');
  const refsHtml = refs === '' ? '' : wrap(refs, ' hidden');
  const partsHtml = parts === '' ? '' : wrap(parts, '');
  return `<${tag}${open}${classAttr(block.classes)}>${refsHtml}${renderBody(block, page)}${partsHtml}</${tag}>`;
}

const TOOL_DIR = 'beautifact';
const SHELL_TOKEN = /\{\{(page\.content|page\.title|root|theme\.path)\}\}/g;

function isHtmlSpace(char: string): boolean {
  return char === ' ' || char === '\t' || char === '\n' || char === '\r' || char === '\f';
}

function isTagBoundary(char: string): boolean {
  return char === '>' || char === '/' || isHtmlSpace(char);
}

function isNameStart(char: string): boolean {
  return /^[A-Za-z]$/.test(char);
}

function isNameChar(char: string): boolean {
  return /^[A-Za-z0-9-]$/.test(char);
}

interface ShellTag {
  name: string;
  closing: boolean;
}

/** The tag at `<` when its name ends on whitespace, `/`, or `>`. `<head-bar>` is not `<head>`. */
function shellTag(html: string, index: number): ShellTag | undefined {
  let i = index + 1;
  let closing = false;
  if (html.charAt(i) === '/') {
    closing = true;
    i += 1;
  }
  if (!isNameStart(html.charAt(i))) return undefined;
  const start = i;
  i += 1;
  while (isNameChar(html.charAt(i))) i += 1;
  if (!isTagBoundary(html.charAt(i))) return undefined;
  return { name: html.slice(start, i).toLowerCase(), closing };
}

/** The index just after this tag's `>`. A `>` inside a quoted attribute does not end the tag. */
function shellTagEnd(html: string, index: number): number | undefined {
  let quote = '';
  for (let i = index + 1; i < html.length; i += 1) {
    const char = html.charAt(i);
    if (quote !== '') {
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '>') return i + 1;
  }
  return undefined;
}

/** The index just after the end tag that closes a raw `script` or `style` body. */
function rawEnd(html: string, from: number, name: string): number {
  const closer = `</${name}`;
  for (let i = from; i < html.length; i += 1) {
    if (html.charAt(i) !== '<') continue;
    if (html.slice(i, i + closer.length).toLowerCase() !== closer) continue;
    if (!isTagBoundary(html.charAt(i + closer.length))) continue;
    return shellTagEnd(html, i) ?? html.length;
  }
  return html.length;
}

function isDoctype(html: string, index: number): boolean {
  const word = '<!doctype';
  if (html.slice(index, index + word.length).toLowerCase() !== word) return false;
  return isTagBoundary(html.charAt(index + word.length));
}

interface ShellInsert {
  at: number;
  /** True when `at` is just after an existing `<head>`, so the items stay unwrapped. */
  insideHead: boolean;
}

/**
 * Where the build's head items go, found before any placeholder is filled.
 * Comments, declarations, quoted attributes, and raw `script` and `style` text are not tags.
 */
function shellInsert(html: string): ShellInsert {
  let doctypeAt: number | undefined;
  let i = 0;
  while (i < html.length) {
    if (html.charAt(i) !== '<') {
      i += 1;
      continue;
    }
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4);
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith('<!', i)) {
      const doctype = isDoctype(html, i);
      const end = html.indexOf('>', i + 2);
      if (doctype && doctypeAt === undefined && end >= 0) doctypeAt = end + 1;
      i = end < 0 ? html.length : end + 1;
      continue;
    }
    const tag = shellTag(html, i);
    if (tag === undefined) {
      i += 1;
      continue;
    }
    const end = shellTagEnd(html, i);
    if (end === undefined) return { at: doctypeAt ?? 0, insideHead: false };
    if (!tag.closing && tag.name === 'head') return { at: end, insideHead: true };
    if (!tag.closing && tag.name === 'body') return { at: i, insideHead: false };
    if (!tag.closing && (tag.name === 'script' || tag.name === 'style')) {
      i = rawEnd(html, end, tag.name);
      continue;
    }
    i = end;
  }
  return { at: doctypeAt ?? 0, insideHead: false };
}

/** The relative path from the folder of `fromFile` to `toDir`, with `/` and no trailing slash. */
function relativeDir(fromFile: string, toDir: string): string {
  const relative = posix.relative(posix.dirname(fromFile), toDir);
  return relative === '' ? '.' : relative;
}

/** The artifact title: the plain text of the first H1, or the source path when the file has none. */
function artifactTitle(doc: Doc, source: string): string {
  for (const node of doc.nodes) {
    if (node.kind === 'heading' && node.level === 1) return plainText(node.text);
  }
  return source;
}

/** The blocks of one page, inside `main`, plus the JSON index the page embeds. */
function pageContent(doc: Doc, page: PageInput, rendered: PageRender): string {
  const index = JSON.stringify(page.index).replace(/</g, '\\u003c');
  return `<main data-route="${escapeHtml(page.source)}">\n${renderNodes(doc.nodes, false, rendered)}\n</main>\n<script type="application/json" id="bf-index">${index}</script>\n`;
}

/** The policy, the event script when the page has one, and the asset tags. */
function assetHead(page: PageInput): string {
  const script = page.events === undefined ? undefined : eventScriptTag(page.events);
  return headTags(page.assets ?? NO_ASSETS, page.pagePath ?? '', script);
}

/**
 * Head items the build owns. Charset, then the policy, event script, and asset tags, then the source metas.
 * The shell's own head items follow these.
 */
function shellHead(page: PageInput): string {
  const assets = assetHead(page);
  const source = `<meta name="bf-source" content="${escapeHtml(page.source)}">\n<meta name="bf-source-hash" content="${page.hash}">\n`;
  return `<meta charset="utf-8">\n${assets}${source}`;
}

function shellToken(key: string, doc: Doc, page: PageInput, themeName: string, rendered: PageRender): string {
  if (key === 'page.content') return pageContent(doc, page, rendered);
  if (key === 'page.title') return escapeHtml(artifactTitle(doc, page.source));
  const pagePath = page.pagePath ?? '';
  if (key === 'root') return relativeDir(pagePath, TOOL_DIR);
  if (key === 'theme.path') return relativeDir(pagePath, `${TOOL_DIR}/themes/${themeName}`);
  return '';
}

/** Fills shell placeholders in one pass, so a value is not read again. */
function fillShell(html: string, doc: Doc, page: PageInput, themeName: string, rendered: PageRender): string {
  return html.replace(SHELL_TOKEN, (_whole, key: string) => shellToken(key, doc, page, themeName, rendered));
}

/**
 * One page wrapped in `theme.html`.
 * Placeholders are filled only in the shell text around the insertion point.
 * The build's head items are spliced in as written, so a source path cannot expand one.
 */
function renderShell(doc: Doc, page: PageInput, shell: string, themeName: string, rendered: PageRender): string {
  const insert = shellInsert(shell);
  const items = shellHead(page);
  const middle = insert.insideHead ? items : `<head>${items}</head>`;
  const before = fillShell(shell.slice(0, insert.at), doc, page, themeName, rendered);
  const after = fillShell(shell.slice(insert.at), doc, page, themeName, rendered);
  return `${before}${middle}${after}`;
}

/** The whole page. The same source and config always give the same bytes. */
export function renderPage(doc: Doc, page: PageInput): string {
  const rendered: PageRender = { blocks: new Map(), themed: false };
  if (doc.blocks.some((block) => block.themeView !== undefined)) prerender(doc.nodes, rendered);
  if (page.shell !== undefined && page.themeName !== undefined) return renderShell(doc, page, page.shell, page.themeName, rendered);
  const h1 = doc.nodes.find((node) => node.kind === 'heading' && node.level === 1);
  const title = h1?.kind === 'heading' ? h1.text.replace(/[`*]/g, '') : page.source;
  const index = JSON.stringify(page.index).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="bf-source" content="${escapeHtml(page.source)}">
<meta name="bf-source-hash" content="${page.hash}">
${assetHead(page)}</head>
<body>
<main data-route="${escapeHtml(page.source)}">
${renderNodes(doc.nodes, false, rendered)}
</main>
<script type="application/json" id="bf-index">${index}</script>
</body>
</html>
`;
}
