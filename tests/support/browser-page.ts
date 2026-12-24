// Reads a written page the way a browser does, with `parse5`. Test support only.
import { parse, type DefaultTreeAdapterTypes } from 'parse5';

export interface BrowserElement {
  tag: string;
  attrs: ReadonlyMap<string, string>;
  /** Element children, in document order. */
  children: BrowserElement[];
  /** The element's own text nodes, joined. */
  text: string;
}

export interface BrowserPage {
  /** `no-quirks`, `quirks`, or `limited-quirks`. */
  mode: string;
  head: BrowserElement;
  body: BrowserElement;
  /** Every element of the page, in document order. */
  all: BrowserElement[];
}

function read(node: DefaultTreeAdapterTypes.Element, all: BrowserElement[]): BrowserElement {
  const element: BrowserElement = {
    tag: node.tagName,
    attrs: new Map(node.attrs.map((attribute) => [attribute.name, attribute.value])),
    children: [],
    text: '',
  };
  all.push(element);
  for (const child of node.childNodes) {
    if ('tagName' in child) element.children.push(read(child, all));
    else if (child.nodeName === '#text' && 'value' in child) element.text += child.value;
  }
  return element;
}

export function browserPage(html: string): BrowserPage {
  const document = parse(html);
  const root = document.childNodes.find((node): node is DefaultTreeAdapterTypes.Element => 'tagName' in node);
  if (root === undefined) throw new Error('the page has no root element');
  const all: BrowserElement[] = [];
  const top = read(root, all);
  const head = top.children.find((child) => child.tag === 'head');
  const body = top.children.find((child) => child.tag === 'body');
  if (head === undefined || body === undefined) throw new Error('the page has no head or no body');
  return { mode: document.mode, head, body, all };
}

export const isCharsetMeta = (element: BrowserElement): boolean =>
  element.tag === 'meta' && (element.attrs.get('charset') ?? '').toLowerCase() === 'utf-8';

export const isPolicyMeta = (element: BrowserElement): boolean =>
  element.tag === 'meta' && (element.attrs.get('http-equiv') ?? '').toLowerCase() === 'content-security-policy';

/** The built-in script that defines `window.beautifact`. */
export const isEventScript = (element: BrowserElement): boolean =>
  element.tag === 'script' && !element.attrs.has('src') && element.text.includes('window.beautifact');
