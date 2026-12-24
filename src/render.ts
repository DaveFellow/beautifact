// Writes one self-contained HTML page for a parsed source file.
import { posix } from 'node:path';
import { headTags, NO_ASSETS, type AssetPlan } from './assets.js';
import { issueLine, type Doc } from './document.js';
import { eventScriptTag } from './events.js';
import type { CitationMark } from './hint.js';
import { isSvgBlock, renderInline } from './markdown.js';
import type { Block, BlockNode, CodeNode, HeadingNode, ListNode, Node } from './model.js';
import { itemsOf, splitItem } from './items.js';
import { rawContentEnd, readStartTag } from './template-html.js';
import { byteSize, concat, joined, MAX_PAGE_BYTES, PageTooLarge, textOf, type Html } from './page-parts.js';
import { renderCompiled, type Scope, type SlotValue, type TemplateItem, type Writes } from './template.js';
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
  /** The theme's event names, for the event script every page loads. */
  events: readonly string[];
  /** Collects the report lines the page writer finds, one per block and placeholder. */
  warnings: Map<string, string>;
}

const DIAGRAM = 'diagram';
const MERMAID = 'mermaid';

/** What one page keeps while it is written. */
interface PageRender {
  /** Rendered block HTML, so a nested block is written at most once. */
  blocks: Map<Block, Html>;
  /** The bytes `blocks` holds, so many sibling blocks stop at the page limit too. */
  held: number;
  warnings: Map<string, string>;
}

const attrs = (pairs: [string, string | undefined][]): string =>
  pairs.map(([name, value]) => (value === undefined || value === '' ? '' : ` ${name}="${escapeHtml(value)}"`)).join('');

function renderItem(item: Node[], inDiagram: boolean, page: PageRender): Html {
  return joined(item, (node, index) => (index === 0 && node.kind === 'paragraph' ? renderInline(node.text) : renderNode(node, inDiagram, page)));
}

function renderNodes(nodes: Node[], inDiagram: boolean, page: PageRender): Html {
  type Frame = { nodes: Node[]; i: number; parts: Html[] };
  const stack: Frame[] = [{ nodes, i: 0, parts: [] }];
  while (stack.length > 0) {
    const frame = stack[stack.length - 1] as Frame;
    if (frame.i >= frame.nodes.length) {
      const html = joined(frame.parts, (part) => part, '\n');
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
  return `<pre class="${MERMAID}">${escapeHtml(node.text)}</pre>`;
}

function renderCode(node: CodeNode): string {
  const lang = node.lang === '' ? '' : ` class="language-${escapeHtml(node.lang)}"`;
  return `<pre><code${lang}>${escapeHtml(node.text)}</code></pre>`;
}

function renderNode(node: Node, inDiagram: boolean, page: PageRender): Html {
  switch (node.kind) {
    case 'heading':
      return `<h${node.level}>${renderInline(node.text)}</h${node.level}>`;
    case 'paragraph':
      return `<p>${renderInline(node.text)}</p>`;
    case 'list': {
      const tag = node.ordered ? 'ol' : 'ul';
      return concat(`<${tag}>`, joined(node.items, (item) => concat('<li>', renderItem(item, inDiagram, page), '</li>')), `</${tag}>`);
    }
    case 'code':
      return inDiagram && node.lang === MERMAID ? renderMermaid(node) : renderCode(node);
    case 'html':
      // A closed SVG in a diagram block is written as the source wrote it, with no checks.
      return inDiagram && isSvgBlock(node.text) ? node.text : `<pre class="html">${escapeHtml(node.text)}</pre>`;
    case 'slot':
      return renderNodes(node.children, inDiagram, page);
    default:
      return renderBlock((node as BlockNode).block, page);
  }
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
  const cited = (mark: CitationMark): string => block.cites.filter((cite) => cite.mark === mark).map((cite) => cite.id).join(' ');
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

function renderItemBody(item: ReturnType<typeof splitItem>, inDiagram: boolean, page: PageRender): Html {
  if (item.labelMd === '' && !item.bold) return renderItem(item.item, inDiagram, page);
  const lead = item.bodyLead === undefined || item.bodyLead === '' ? '' : renderInline(item.bodyLead);
  const rest = renderNodes(item.bodyRest, inDiagram, page);
  if (lead === '') return rest;
  if (rest === '') return lead;
  return concat(lead, '\n', rest);
}

function themeItems(nodes: Node[], block: Block, page: PageRender): TemplateItem[] {
  const inDiagram = block.type === DIAGRAM;
  return itemsOf(nodes).map((itemNodes) => {
    const split = splitItem(itemNodes);
    const labelHtml = split.labelMd === '' ? '' : renderInline(split.labelMd);
    let wholeHtml: Html | undefined;
    let bodyHtml: Html | undefined;
    let wholeText: string | undefined;
    let bodyText: string | undefined;
    const whole = (): Html => (wholeHtml ??= renderItem(itemNodes, inDiagram, page));
    const body = (): Html => (bodyHtml ??= renderItemBody(split, inDiagram, page));
    return {
      labelHtml,
      labelText: plainText(split.labelMd),
      name: split.name,
      get bodyHtml() {
        return body();
      },
      get bodyText() {
        return (bodyText ??= plainFromHtml(textOf(body())));
      },
      get wholeHtml() {
        return whole();
      },
      get wholeText() {
        return (wholeText ??= plainFromHtml(textOf(whole())));
      },
    };
  });
}

/**
 * Splits a block's body into remaining body nodes and the parts sent to each slot.
 * Walks list items and slot children in source order, and stops at nested typed blocks.
 */
function splitSlots(block: Block, bodyNodes: Node[]): { body: Node[]; parts: Map<string, Node[]> } {
  const written = block.themeView.template?.slots ?? new Set<string>();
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

/** `body` without the items the template writes from its first list: all with `{{#each items}}`, or one for each `{{items.<name>}}`. */
function withoutWrittenItems(writes: Writes, body: Node[]): Node[] {
  const at = body.findIndex((node) => node.kind === 'list');
  const list = body[at];
  if (list?.kind !== 'list' || (!writes.items && writes.lookups.size === 0)) return body;
  const items = writes.items ? [] : [...list.items];
  for (const name of writes.lookups) {
    const found = items.findIndex((item) => splitItem(item).name === name);
    if (found >= 0) items.splice(found, 1);
  }
  const left = items.length === 0 ? [] : [{ ...list, items }];
  return [...body.slice(0, at), ...left, ...body.slice(at + 1)];
}

/** The nodes `{{rest}}` writes: what no other placeholder of the template writes. `body` no longer holds slot content. */
function restNodes(writes: Writes, heading: HeadingNode | undefined, body: Node[]): Node[] {
  const kept = writes.body ? [] : withoutWrittenItems(writes, body);
  return heading === undefined || writes.title ? kept : [heading, ...kept];
}

function themeScope(block: Block, writes: Writes, heading: HeadingNode | undefined, bodyNodes: Node[], slotParts: Map<string, Node[]>, page: PageRender): Scope {
  let bodyHtml: Html | undefined;
  let bodyText: string | undefined;
  let restHtml: Html | undefined;
  let restText: string | undefined;
  let items: TemplateItem[] | undefined;
  let slots: Map<string, SlotValue> | undefined;
  const html = (): Html => (bodyHtml ??= renderNodes(bodyNodes, block.type === DIAGRAM, page));
  const rest = (): Html => (restHtml ??= renderNodes(restNodes(writes, heading, bodyNodes), block.type === DIAGRAM, page));
  const slotMap = (): Map<string, SlotValue> => {
    if (slots !== undefined) return slots;
    slots = new Map();
    for (const [name, nodes] of slotParts) {
      let slotHtml: Html | undefined;
      let slotText: string | undefined;
      const htmlOf = (): Html => (slotHtml ??= renderNodes(nodes, block.type === DIAGRAM, page));
      slots.set(name, {
        get html() {
          return htmlOf();
        },
        get text() {
          return (slotText ??= plainFromHtml(textOf(htmlOf())));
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
      return (bodyText ??= plainFromHtml(textOf(html())));
    },
    get restHtml() {
      return rest();
    },
    get restText() {
      return (restText ??= plainFromHtml(textOf(rest())));
    },
    get items() {
      return (items ??= themeItems(bodyNodes, block, page));
    },
    get slots() {
      return slotMap();
    },
    idPrefix: block.pageId ?? `line-${block.hint.line + 1}`,
    warn: (placeholder) => {
      const label = block.id ?? `"${block.title}"`;
      const message = `${placeholder} is not a plain CSS value, so it is empty`;
      page.warnings.set(`${block.hint.line} ${placeholder}`, issueLine({ code: 'css-value', label, message, warning: true }));
    },
  };
}

/** A block through its template, or a plain div when the template cannot be used. */
function renderWithTemplate(block: Block, page: PageRender): Html {
  const view = block.themeView;
  const heading = block.children[0]?.kind === 'heading' ? block.children[0] : undefined;
  const rawBody = heading === undefined ? block.children : block.children.slice(1);
  const attributes = themeAttrs(block, view.variant);
  if (view.template === undefined) {
    const bodyHtml = renderNodes(rawBody, block.type === DIAGRAM, page);
    const head = heading === undefined ? '' : renderNode(heading, block.type === DIAGRAM, page);
    const inner = head === '' ? bodyHtml : bodyHtml === '' ? head : concat(head, '\n', bodyHtml);
    return concat(`<div${attributes}>`, inner, '</div>');
  }
  const split = splitSlots(block, rawBody);
  return renderCompiled(view.template, themeScope(block, view.template.writes, heading, split.body, split.parts, page), attributes);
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

function renderBlock(block: Block, page: PageRender): Html {
  const cached = page.blocks.get(block);
  if (cached !== undefined) return cached;
  const html = renderWithTemplate(block, page);
  // The children go first, so their bytes are not counted a second time inside this block.
  for (const child of directChildBlocks(block)) {
    page.held -= byteSize(page.blocks.get(child) ?? '');
    page.blocks.delete(child);
  }
  page.blocks.set(block, html);
  page.held += byteSize(html);
  if (page.held > MAX_PAGE_BYTES) throw new PageTooLarge();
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

const TOOL_DIR = 'beautifact';
const SHELL_TOKEN = /\{\{(page\.content|page\.title|root|theme\.path)\}\}/g;

function isHtmlSpace(char: string): boolean {
  return char === ' ' || char === '\t' || char === '\n' || char === '\r' || char === '\f';
}

function isLetter(char: string): boolean {
  return /^[A-Za-z]$/.test(char);
}

/** The index just after the next `>`, or the end of the text. */
function afterClose(html: string, from: number): number {
  const at = html.indexOf('>', from);
  return at < 0 ? html.length : at + 1;
}

/** The index just after the comment at `from`. A browser also ends one at `<!-->`, `<!--->`, and `--!>`. */
function commentEnd(html: string, from: number): number {
  // The two short forms. Anywhere later, `<!` and `-` before a `>` do not end a comment.
  if (html.startsWith('>', from + 4)) return from + 5;
  if (html.startsWith('->', from + 4)) return from + 6;
  const closer = /--!?>/g;
  closer.lastIndex = from + 4;
  return closer.exec(html) === null ? html.length : closer.lastIndex;
}

/** The elements a browser keeps in the head that load nothing. A `link` can load, so it is not one of them. */
const QUIET_HEAD_TAGS = new Set(['html', 'base', 'basefont', 'bgsound', 'meta', 'title', 'noframes']);
/** Those of them whose content is text. */
const TEXT_HEAD_TAGS = new Set(['title', 'noframes']);
/** The end tags that make a browser leave the place where the head is. */
const HEAD_ENDERS = /^<\/(?:head|body|html|br)(?=[ \t\n\f\r/>])/i;

interface ShellInsert {
  at: number;
  /** True when `at` is just after an existing `<head>`, so the items stay unwrapped. */
  insideHead: boolean;
}

/**
 * Where the build's head items go, found before any placeholder is filled.
 * That is just after `<head>`, or earlier: before the first script, style, or `link`, the first element or text that ends
 * the head in a browser, or `<body>`. A shell with none of these gets them after its doctype.
 */
function shellInsert(html: string): ShellInsert {
  const before = (at: number): ShellInsert => ({ at, insideHead: false });
  let doctypeAt: number | undefined;
  // A byte order mark is not text to a browser.
  let i = html.startsWith('\uFEFF') ? 1 : 0;
  while (i < html.length) {
    const char = html.charAt(i);
    const next = html.charAt(i + 1);
    if (char !== '<') {
      if (!isHtmlSpace(char)) return before(i);
      i += 1;
    } else if (html.startsWith('<!--', i)) {
      i = commentEnd(html, i);
    } else if (next === '!' || next === '?') {
      const end = afterClose(html, i + 2);
      if (doctypeAt === undefined && /^<!doctype[ \t\n\f\r/>]/i.test(html.slice(i, i + 10))) doctypeAt = end;
      i = end;
    } else if (next === '/' && !isLetter(html.charAt(i + 2))) {
      // `</>`, or a comment such as `</ p>`.
      i = afterClose(html, i + 2);
    } else if (next !== '/' && !isLetter(next)) {
      return before(i);
    } else {
      const closing = next === '/';
      if (closing && HEAD_ENDERS.test(html.slice(i, i + 7))) return before(i);
      // It reads an end tag too, so a `>` inside a quoted attribute does not end either kind.
      const { token } = readStartTag(html, i);
      const length = token?.location?.endOffset;
      if (token === undefined || length === undefined) break;
      const name = token.tagName;
      if (!closing && name === 'head') return { at: i + length, insideHead: true };
      if (!closing && !QUIET_HEAD_TAGS.has(name)) return before(i);
      i += length;
      if (!closing && TEXT_HEAD_TAGS.has(name)) i = rawContentEnd(html, i, name) ?? html.length;
    }
  }
  return before(doctypeAt ?? 0);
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
function pageContent(doc: Doc, page: PageInput, rendered: PageRender): Html {
  const index = JSON.stringify(page.index).replace(/</g, '\\u003c');
  return concat(
    `<main data-route="${escapeHtml(page.source)}">\n`,
    renderNodes(doc.nodes, false, rendered),
    `\n</main>\n<script type="application/json" id="bf-index">${index}</script>\n`,
  );
}

/** The policy, the event script, and the asset tags. */
function assetHead(page: PageInput): string {
  return headTags(page.assets ?? NO_ASSETS, page.pagePath ?? '', eventScriptTag(page.events));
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

function shellToken(key: string, doc: Doc, page: PageInput, themeName: string, rendered: PageRender): Html {
  if (key === 'page.content') return pageContent(doc, page, rendered);
  if (key === 'page.title') return escapeHtml(artifactTitle(doc, page.source));
  const pagePath = page.pagePath ?? '';
  if (key === 'root') return relativeDir(pagePath, TOOL_DIR);
  if (key === 'theme.path') return relativeDir(pagePath, `${TOOL_DIR}/themes/${themeName}`);
  return '';
}

/** Fills shell placeholders in one pass, so a value is not read again. */
function fillShell(html: string, doc: Doc, page: PageInput, themeName: string, rendered: PageRender): Html {
  // `split` puts each captured name at an odd place.
  return joined(html.split(SHELL_TOKEN), (piece, at) => (at % 2 === 0 ? piece : shellToken(piece, doc, page, themeName, rendered)));
}

/**
 * One page wrapped in `theme.html`.
 * Placeholders are filled only in the shell text around the insertion point.
 * The build's head items are spliced in as written, so a source path cannot expand one.
 */
function renderShell(doc: Doc, page: PageInput, shell: string, themeName: string, rendered: PageRender): Html {
  const insert = shellInsert(shell);
  const items = shellHead(page);
  const middle = insert.insideHead ? items : `<head>${items}</head>`;
  const before = fillShell(shell.slice(0, insert.at), doc, page, themeName, rendered);
  const after = fillShell(shell.slice(insert.at), doc, page, themeName, rendered);
  return concat(before, middle, after);
}

/** The whole page. The same source and config always give the same bytes. It throws `PageTooLarge` past the limit. */
export function renderPage(doc: Doc, page: PageInput): string {
  const rendered: PageRender = { blocks: new Map(), held: 0, warnings: page.warnings };
  prerender(doc.nodes, rendered);
  if (page.shell !== undefined && page.themeName !== undefined) return textOf(renderShell(doc, page, page.shell, page.themeName, rendered));
  const h1 = doc.nodes.find((node) => node.kind === 'heading' && node.level === 1);
  const title = h1?.kind === 'heading' ? h1.text.replace(/[`*]/g, '') : page.source;
  const index = JSON.stringify(page.index).replace(/</g, '\\u003c');
  const head = `<!doctype html>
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
`;
  const tail = `
</main>
<script type="application/json" id="bf-index">${index}</script>
</body>
</html>
`;
  return textOf(concat(head, renderNodes(doc.nodes, false, rendered), tail));
}
