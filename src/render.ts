// Writes one self-contained HTML page for a parsed source file.
import { headTags, NO_ASSETS, type AssetPlan } from './assets.js';
import type { Doc } from './document.js';
import { gherkinStep } from './document.js';
import { isSvgBlock, renderInline } from './markdown.js';
import type { Block, BlockNode, CodeNode, HeadingNode, Node } from './model.js';
import { renderCompiled, type Scope } from './template.js';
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
}

const RELATION = { '^': 'depends', '~': 'mentions', '>': 'builds' } as const;
const CONTAINER: Record<string, string> = { ol: 'li', ul: 'li', dl: 'div' };
const DIAGRAM = 'diagram';
const MERMAID = 'mermaid';

const attrs = (pairs: [string, string | undefined][]): string =>
  pairs.map(([name, value]) => (value === undefined || value === '' ? '' : ` ${name}="${escapeHtml(value)}"`)).join('');

const classAttr = (classes: string[]): string => attrs([['class', classes.join(' ')]]);

function renderItem(item: Node[], inDiagram: boolean): string {
  return item.map((node, index) => (index === 0 && node.kind === 'paragraph' ? renderInline(node.text) : renderNode(node, inDiagram))).join('');
}

function renderNodes(nodes: Node[], inDiagram = false): string {
  return nodes.map((node) => renderNode(node, inDiagram)).join('\n');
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

function renderNode(node: Node, inDiagram = false): string {
  const cls = classAttr(node.classes);
  switch (node.kind) {
    case 'heading':
      return `<h${node.level}${cls}>${renderInline(node.text)}</h${node.level}>`;
    case 'paragraph':
      return `<p${cls}>${renderInline(node.text)}</p>`;
    case 'list': {
      const tag = node.ordered ? 'ol' : 'ul';
      return `<${tag}${cls}>${node.items.map((item) => `<li>${renderItem(item, inDiagram)}</li>`).join('')}</${tag}>`;
    }
    case 'code':
      return inDiagram && node.lang === MERMAID ? renderMermaid(node) : renderCode(node, cls);
    case 'html':
      // A closed SVG in a diagram block is written as the source wrote it, with no checks.
      return inDiagram && isSvgBlock(node.text) ? node.text : `<pre class="html">${escapeHtml(node.text)}</pre>`;
    default:
      return renderBlock((node as BlockNode).block);
  }
}

function renderFields(block: Block, allowed: string[], inDiagram: boolean): string {
  return block.children
    .map((node) => {
      if (node.kind !== 'list') return `<div>${renderNode(node, inDiagram)}</div>`;
      return node.items
        .map((item) => {
          const step = gherkinStep(item, allowed);
          if (!step) return `<div><dd>${renderItem(item, inDiagram)}</dd></div>`;
          const rest = [{ ...(item[0] as Node & { kind: 'paragraph' }), text: step.text }, ...item.slice(1)];
          return `<div data-field="${step.field}"><dt>${step.label}</dt><dd>${renderItem(rest, inDiagram)}</dd></div>`;
        })
        .join('');
    })
    .join('');
}

function renderBody(block: Block): string {
  const tag = block.config.tag;
  const inDiagram = block.type === DIAGRAM;
  if (block.config.fields !== undefined) return renderFields(block, block.config.fields, inDiagram);
  if (tag !== 'ol' && tag !== 'ul') return renderNodes(block.children, inDiagram);
  return block.children
    .map((node) => (node.kind === 'list' ? node.items.map((item) => `<li>${renderItem(item, inDiagram)}</li>`).join('') : `<li>${renderNode(node, inDiagram)}</li>`))
    .join('');
}

function plainFromHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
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

function themeScope(block: Block, heading: HeadingNode | undefined, bodyHtml: string): Scope {
  return {
    vars: block.hint.variables,
    titleHtml: heading === undefined ? '' : renderInline(heading.text),
    titleText: heading === undefined ? '' : plainText(heading.text),
    bodyHtml,
    bodyText: plainFromHtml(bodyHtml),
  };
}

/** A themed block: its template, or a plain div when the template cannot be used. No hidden citation links. */
function renderThemed(block: Block): string {
  const view = block.themeView;
  if (view === undefined) return '';
  const heading = block.children[0]?.kind === 'heading' ? block.children[0] : undefined;
  const bodyNodes = heading === undefined ? block.children : block.children.slice(1);
  const bodyHtml = renderNodes(bodyNodes, block.type === DIAGRAM);
  const attributes = themeAttrs(block, view.variant);
  if (view.template === undefined) {
    const head = heading === undefined ? '' : renderNode(heading, block.type === DIAGRAM);
    const inner = head === '' ? bodyHtml : bodyHtml === '' ? head : `${head}\n${bodyHtml}`;
    return `<div${attributes}>${inner}</div>`;
  }
  return renderCompiled(view.template, themeScope(block, heading, bodyHtml), attributes);
}

function renderBlock(block: Block): string {
  if (block.themeView !== undefined) return renderThemed(block);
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
  return `<${tag}${open}${classAttr(block.classes)}>${refsHtml}${renderBody(block)}${partsHtml}</${tag}>`;
}

/** The whole page. The same source and config always give the same bytes. */
export function renderPage(doc: Doc, page: PageInput): string {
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
${headTags(page.assets ?? NO_ASSETS, page.pagePath ?? '')}</head>
<body>
<main data-route="${escapeHtml(page.source)}">
${renderNodes(doc.nodes)}
</main>
<script type="application/json" id="bf-index">${index}</script>
</body>
</html>
`;
}
