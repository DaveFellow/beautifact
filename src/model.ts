// The tree the parser builds from a source file.
import type { Citation, CloseHint, Hint } from './hint.js';
import type { ThemeView } from './theme.js';
import type { TypeConfig } from './types.js';

interface NodeBase {
  /** Index of the first source line, counted from 0. */
  line: number;
  /** Classes a modifier-only hint added. */
  classes: string[];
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

/** A part of a block that a variant's child element carries. */
export interface ChildPart {
  part: string;
  tag: string;
  functions: string[];
}

export interface Block {
  type: string;
  config: TypeConfig;
  hint: Hint;
  variant?: string;
  /** The type's base classes, then the valid modifiers. */
  classes: string[];
  /** The id the hint wrote. */
  id?: string;
  /** The id the page carries: the hint's id, or its replacement. */
  pageId?: string;
  title: string;
  /** The heading and what follows it, or the one element the hint typed. */
  children: Node[];
  cites: Citation[];
  /** `data-on` and `data-call` values, one per resolved event. */
  on: string[];
  call: string[];
  parts: ChildPart[];
  topLevel: boolean;
  /** True when a heading above it starts with «REMOVED». */
  removed: boolean;
  /** Set when the theme engine renders this block. Absent on the legacy path. */
  themeView?: ThemeView;
}
