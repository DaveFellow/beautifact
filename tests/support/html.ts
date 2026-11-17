// A small, tolerant HTML reader for asserting on written pages. Test support only.

export interface HtmlElement {
  kind: 'element';
  tag: string;
  attrs: Map<string, string>;
  children: HtmlNode[];
  parent: HtmlElement | undefined;
}

export interface HtmlText {
  kind: 'text';
  value: string;
  parent: HtmlElement;
}

export type HtmlNode = HtmlElement | HtmlText;

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
]);
const RAW_TEXT_TAGS = new Set(['script', 'style']);
const HIDDEN_TEXT_TAGS = new Set(['script', 'style', 'template']);

const OPEN_TAG =
  /<([a-zA-Z][^\s/>]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/y;
const CLOSE_TAG = /<\/([a-zA-Z][^\s/>]*)\s*>/y;
const ATTRIBUTE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) return String.fromCodePoint(parseInt(body.slice(2), 16));
    if (body.startsWith('#')) return String.fromCodePoint(parseInt(body.slice(1), 10));
    return NAMED_ENTITIES[body.toLowerCase()] ?? whole;
  });
}

function parseAttributes(source: string): Map<string, string> {
  const attrs = new Map<string, string>();
  for (const match of source.matchAll(ATTRIBUTE)) {
    const name = (match[1] ?? '').toLowerCase();
    if (name === '' || attrs.has(name)) continue;
    attrs.set(name, decodeEntities(match[2] ?? match[3] ?? match[4] ?? ''));
  }
  return attrs;
}

/** Parses an HTML string into a tree whose root has the tag `#document`. */
export function parseHtml(html: string): HtmlElement {
  const document: HtmlElement = { kind: 'element', tag: '#document', attrs: new Map(), children: [], parent: undefined };
  let current = document;
  let text = '';
  let i = 0;

  const flushText = (): void => {
    if (text !== '') current.children.push({ kind: 'text', value: decodeEntities(text), parent: current });
    text = '';
  };

  while (i < html.length) {
    if (html[i] !== '<') {
      text += html[i];
      i += 1;
      continue;
    }
    if (html.startsWith('<!--', i)) {
      flushText();
      const end = html.indexOf('-->', i + 4);
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith('<!', i) || html.startsWith('<?', i)) {
      flushText();
      const end = html.indexOf('>', i);
      i = end < 0 ? html.length : end + 1;
      continue;
    }
    CLOSE_TAG.lastIndex = i;
    const close = CLOSE_TAG.exec(html);
    if (close) {
      flushText();
      const name = (close[1] ?? '').toLowerCase();
      let node: HtmlElement | undefined = current;
      while (node && node.tag !== name) node = node.parent;
      if (node?.parent) current = node.parent;
      i = CLOSE_TAG.lastIndex;
      continue;
    }
    OPEN_TAG.lastIndex = i;
    const open = OPEN_TAG.exec(html);
    if (open) {
      flushText();
      const tag = (open[1] ?? '').toLowerCase();
      const element: HtmlElement = {
        kind: 'element',
        tag,
        attrs: parseAttributes(open[2] ?? ''),
        children: [],
        parent: current,
      };
      current.children.push(element);
      i = OPEN_TAG.lastIndex;
      const selfClosing = open[3] === '/' || VOID_TAGS.has(tag);
      if (selfClosing) continue;
      if (RAW_TEXT_TAGS.has(tag)) {
        const end = html.toLowerCase().indexOf(`</${tag}`, i);
        const stop = end < 0 ? html.length : end;
        if (stop > i) element.children.push({ kind: 'text', value: html.slice(i, stop), parent: element });
        const closeEnd = end < 0 ? html.length : html.indexOf('>', end);
        i = closeEnd < 0 ? html.length : closeEnd + 1;
        continue;
      }
      current = element;
      continue;
    }
    text += '<';
    i += 1;
  }
  flushText();
  return document;
}

export function descendants(root: HtmlElement): HtmlElement[] {
  const found: HtmlElement[] = [];
  const walk = (node: HtmlElement): void => {
    for (const child of node.children) {
      if (child.kind === 'element') {
        found.push(child);
        walk(child);
      }
    }
  };
  walk(root);
  return found;
}

export function ancestors(node: HtmlNode): HtmlElement[] {
  const found: HtmlElement[] = [];
  let parent = node.parent;
  while (parent) {
    found.push(parent);
    parent = parent.parent;
  }
  return found;
}

/** True when `inner` sits strictly inside `outer`. */
export function contains(outer: HtmlElement, inner: HtmlNode): boolean {
  return ancestors(inner).includes(outer);
}

export function closest(node: HtmlNode, test: (element: HtmlElement) => boolean): HtmlElement | undefined {
  return ancestors(node).find(test);
}

export function attr(element: HtmlElement, name: string): string | undefined {
  return element.attrs.get(name.toLowerCase());
}

export function classes(element: HtmlElement): string[] {
  return (attr(element, 'class') ?? '').split(/\s+/).filter((name) => name !== '');
}

/** Visible text: every text node outside script, style, and template, joined by spaces, whitespace collapsed. */
export function textOf(element: HtmlElement): string {
  const parts: string[] = [];
  const walk = (node: HtmlElement): void => {
    if (HIDDEN_TEXT_TAGS.has(node.tag)) return;
    for (const child of node.children) {
      if (child.kind === 'text') parts.push(child.value);
      else walk(child);
    }
  };
  walk(element);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
