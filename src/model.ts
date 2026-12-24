// The tree the parser builds from a source file.
import type { Citation, CloseHint, Hint } from './hint.js';
import type { ThemeView } from './theme.js';

interface NodeBase {
  /** Index of the first source line, counted from 0. */
  line: number;
  /** Index of the last source line that is not blank, on a node that can span several lines. */
  end?: number;
}

export interface HeadingNode extends NodeBase {
  kind: 'heading';
  level: number;
  text: string;
}

export interface ParagraphNode extends NodeBase {
  kind: 'paragraph';
  text: string;
}

export interface ListNode extends NodeBase {
  kind: 'list';
  ordered: boolean;
  start: number;
  items: Node[][];
}

export interface CodeNode extends NodeBase {
  kind: 'code';
  lang: string;
  text: string;
}

export interface HtmlNode extends NodeBase {
  kind: 'html';
  text: string;
}

/** A hint line, before it is matched to what it types. */
export interface HintNode extends NodeBase {
  kind: 'hint';
  hint: Hint;
}

/** A closing hint line, before it is matched to an open hint. */
export interface CloseNode extends NodeBase {
  kind: 'close';
  close: CloseHint;
}

export interface BlockNode extends NodeBase {
  kind: 'block';
  block: Block;
}

/** Content a slot-only hint sends to the nearest hinted block around it. */
export interface SlotNode extends NodeBase {
  kind: 'slot';
  slot: string;
  children: Node[];
}

export type Node = HeadingNode | ParagraphNode | ListNode | CodeNode | HtmlNode | HintNode | CloseNode | BlockNode | SlotNode;

export interface Block {
  type: string;
  hint: Hint;
  /** The id the hint wrote. */
  id?: string;
  /** The id the page carries: the hint's id, or its replacement. */
  pageId?: string;
  title: string;
  /** The heading and what follows it, or the one element the hint typed. */
  children: Node[];
  cites: Citation[];
  topLevel: boolean;
  /** The variation that renders the block. */
  themeView: ThemeView;
  /** The first source line of the block, counted from 0: its heading for a section, else its hint. */
  start: number;
  /** The last source line of the block: its last content line, or its closing hint. */
  end: number;
}
