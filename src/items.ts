// List items a theme template loops over: the first top-level list of a block, with each item's label and body.
import type { Block, Node } from './model.js';
import { plainText } from './text.js';

/** One item of a block's first top-level list, split into label and body source. */
export interface SplitItem {
  /** Markdown of the label. Empty when a one-line item has no bold label. */
  labelMd: string;
  /** Trimmed, lowercased plain text of the label. */
  name: string;
  /** True when the label came from leading bold text. */
  bold: boolean;
  /** The item's nodes, in source order. */
  item: Node[];
  /**
   * Remaining text of the first paragraph after the label.
   * Undefined when the first node is not a paragraph, or when a multi-line item's first line is the whole first paragraph.
   */
  bodyLead: string | undefined;
  /** Nodes after the first paragraph. */
  bodyRest: Node[];
  /** Source text of the body, for Gherkin export. */
  bodySource: string;
}

const GHERKIN_STEP = /^(given|when|then|and|but)$/;

/** Leading `**label**` on one line, matching the inline Markdown reader. */
function leadingBold(text: string): { inner: string; rest: string } | undefined {
  if (!text.startsWith('**')) return undefined;
  const end = text.indexOf('**', 2);
  if (end < 3) return undefined;
  const inner = text.slice(2, end);
  if (inner.includes('\n')) return undefined;
  return { inner, rest: text.slice(end + 2).replace(/^\s+/, '') };
}

function nodeSource(node: Node): string {
  if (node.kind === 'heading' || node.kind === 'paragraph' || node.kind === 'code' || node.kind === 'html') return node.text;
  if (node.kind === 'list') return node.items.map((item) => item.map(nodeSource).join('\n')).join('\n');
  return '';
}

function bodySourceOf(lead: string | undefined, rest: Node[]): string {
  const parts = [lead ?? '', ...rest.map(nodeSource)].filter((part) => part !== '');
  return parts.join('\n').trim();
}

function named(labelMd: string): string {
  return plainText(labelMd).toLowerCase();
}

/** Splits one list item into its label and body, following the theme item rules. */
export function splitItem(item: Node[]): SplitItem {
  const first = item[0];
  if (first?.kind !== 'paragraph') {
    return {
      labelMd: '',
      name: '',
      bold: false,
      item,
      bodyLead: undefined,
      bodyRest: item,
      bodySource: item.map(nodeSource).join('\n').trim(),
    };
  }
  const bold = leadingBold(first.text);
  if (bold !== undefined) {
    const bodyRest = item.slice(1);
    return {
      labelMd: bold.inner,
      name: named(bold.inner),
      bold: true,
      item,
      bodyLead: bold.rest,
      bodyRest,
      bodySource: bodySourceOf(bold.rest, bodyRest),
    };
  }
  const breakAt = first.text.indexOf('\n');
  if (breakAt >= 0 || item.length > 1) {
    const labelMd = breakAt >= 0 ? first.text.slice(0, breakAt) : first.text;
    const bodyLead = breakAt >= 0 ? first.text.slice(breakAt + 1) : undefined;
    const bodyRest = item.slice(1);
    return {
      labelMd,
      name: named(labelMd),
      bold: false,
      item,
      bodyLead,
      bodyRest,
      bodySource: bodySourceOf(bodyLead, bodyRest),
    };
  }
  return {
    labelMd: '',
    name: '',
    bold: false,
    item,
    bodyLead: first.text,
    bodyRest: [],
    bodySource: first.text.trim(),
  };
}

/** The items of the first list in `nodes`. */
export function itemsOf(nodes: Node[]): Node[][] {
  for (const node of nodes) {
    if (node.kind === 'list') return node.items;
  }
  return [];
}

/** The items of the first list at the top level of the block's content, after its heading. */
export function topLevelItems(block: Block): Node[][] {
  const start = block.children[0]?.kind === 'heading' ? 1 : 0;
  return itemsOf(block.children.slice(start));
}

/** True when `name` is a Gherkin step label. */
export function isGherkinName(name: string): boolean {
  return GHERKIN_STEP.test(name);
}
