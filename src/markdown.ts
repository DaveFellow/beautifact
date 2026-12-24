// A small Markdown block reader: headings, paragraphs, lists, fences, HTML, and hint lines.
import { parseCloseLine, parseHintLine } from './hint.js';
import type { Node } from './model.js';
import { escapeHtml } from './text.js';

export interface Line {
  text: string;
  /** Index of the line in the source file. */
  no: number;
  /** How many characters were cut off the start of the source line. */
  col: number;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^`\s]*)/;
const HEADING_OPEN = /^ {0,3}(#{1,6})/;
const isBlankChar = (char: string): boolean => char === ' ' || char === '\t';

/** An ATX heading line as its level and text, found by scanning, so a long line never backtracks. */
function parseHeading(text: string): { level: number; text: string } | undefined {
  const open = HEADING_OPEN.exec(text);
  if (!open) return undefined;
  const level = (open[1] as string).length;
  let start = open[0].length;
  if (start < text.length && !isBlankChar(text.charAt(start))) return undefined;
  while (start < text.length && isBlankChar(text.charAt(start))) start += 1;
  let end = text.length;
  while (end > start && isBlankChar(text.charAt(end - 1))) end -= 1;
  let marks = end;
  while (marks > start && text.charAt(marks - 1) === '#') marks -= 1;
  if (marks < end && marks > start && isBlankChar(text.charAt(marks - 1))) {
    end = marks;
    while (end > start && isBlankChar(text.charAt(end - 1))) end -= 1;
  }
  return { level, text: text.slice(start, end) };
}
/** Lists nest this deep; a marker below that stays text. */
const MAX_LIST_DEPTH = 32;
const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])( *)/;
const HTML_START = /^ {0,3}<[A-Za-z!?/]/;
const COMMENT_START = /^ {0,3}<!--/;
const SVG_OPEN = /^ {0,3}<svg/i;
const SVG_CLOSE = '</svg>';

/** Splits source text into lines, dropping a leading byte order mark and each carriage return. */
export function toLines(source: string): Line[] {
  return source.split('\n').map((raw, no) => {
    const bom = no === 0 && raw.startsWith('﻿') ? 1 : 0;
    return { text: raw.slice(bom).replace(/\r$/, ''), no, col: bom };
  });
}

const isBlank = (line: Line): boolean => line.text.trim() === '';

/** The source line of the last line in `lines[at..next)` that is not blank. */
function lastFilled(lines: readonly Line[], at: number, next: number): number {
  let i = next - 1;
  while (i > at && isBlank(lines[i] as Line)) i -= 1;
  return (lines[i] as Line).no;
}
const indentOf = (text: string): number => (/^ */.exec(text) as RegExpExecArray)[0].length;

function dedent(line: Line, width: number): Line {
  const cut = Math.min(width, indentOf(line.text));
  return { text: line.text.slice(cut), no: line.no, col: line.col + cut };
}

function itemOf(text: string): { ordered: boolean; marker: string; width: number; rest: string; start: number } | undefined {
  const match = ITEM.exec(text);
  if (!match) return undefined;
  const [prefix, indent, marker, gap] = match as unknown as [string, string, string, string];
  const rest = text.slice(prefix.length);
  if (gap === '' && rest !== '') return undefined;
  const ordered = /\d/.test(marker);
  return {
    ordered,
    marker: marker.slice(-1),
    width: indent.length + marker.length + Math.max(1, Math.min(gap.length, 4)),
    rest,
    start: ordered ? parseInt(marker, 10) : 1,
  };
}

/** True when a line is an opening or a closing hint. */
function hintOrClose(text: string): boolean {
  return parseHintLine(text, 0) !== undefined || parseCloseLine(text, 0) !== undefined;
}

/** True when a line cannot continue a paragraph. */
function interrupts(text: string): boolean {
  const item = itemOf(text);
  return (
    parseHeading(text) !== undefined ||
    FENCE.test(text) ||
    hintOrClose(text) ||
    (item !== undefined && item.rest !== '' && (!item.ordered || item.start === 1))
  );
}

const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;

function closesFence(text: string, fence: string): boolean {
  const closing = FENCE_CLOSE.exec(text)?.[1];
  return closing !== undefined && closing[0] === fence[0] && closing.length >= fence.length;
}

/** The fence still open after `text`, when ordinary HTML is tracking a fence so a hint inside it stays text. */
function fenceAfter(text: string, fence: string | undefined): string | undefined {
  if (fence !== undefined) return closesFence(text, fence) ? undefined : fence;
  return FENCE.exec(text)?.[1];
}

function readFence(lines: Line[], at: number, match: RegExpExecArray): [Node, number] {
  const fence = match[1] as string;
  const first = lines[at] as Line;
  const body: string[] = [];
  let i = at + 1;
  while (i < lines.length && !closesFence((lines[i] as Line).text, fence)) {
    body.push((lines[i] as Line).text);
    i += 1;
  }
  return [{ kind: 'code', lang: match[2] as string, text: body.join('\n'), line: first.no }, i < lines.length ? i + 1 : i];
}

/** True when `text` opens a real `svg` element: `<svg` then a space, `>`, `/`, or the line end. */
function svgOpens(text: string): boolean {
  const open = SVG_OPEN.exec(text);
  if (open === null) return false;
  const next = text.charAt(open[0].length);
  return next === '' || next === ' ' || next === '>' || next === '/';
}

/** True when `text` holds a closing `svg` tag. */
function svgCloses(text: string): boolean {
  return text.includes('<') && text.toLowerCase().includes(SVG_CLOSE);
}

/**
 * For each line, the first `</svg>` at or after it that comes before a hint line at this container's level.
 * A hint on its own line counts, with at most 3 leading spaces, even when it sits inside a code fence.
 * A hint after a list marker, or one indented 4 or more spaces, is nested and does not count.
 * The value is -1 when such a hint line or the end of the file comes first, so the opener stays ordinary HTML.
 * One backward pass: `parseBlocks` calls this once, then each opener looks up its own line.
 */
function nextSvgClose(lines: readonly { text: string }[]): number[] {
  const end = lines.length;
  const closeAt = new Array<number>(end);
  let nextClose = end;
  let nextHint = end;
  for (let i = end - 1; i >= 0; i -= 1) {
    const text = lines[i]?.text ?? '';
    const hintAfter = nextHint;
    if (svgCloses(text)) nextClose = i;
    closeAt[i] = nextClose < hintAfter ? nextClose : -1;
    if (hintOrClose(text)) nextHint = i;
  }
  return closeAt;
}

/** The close index from `nextSvgClose`, or undefined when that line has no live close. */
function closeAtLine(closeAt: readonly number[], at: number): number | undefined {
  const found = closeAt[at];
  return found !== undefined && found >= 0 ? found : undefined;
}

/** True when `text` is one live SVG: a real `svg` element through its first `</svg>` line, with no hint line before that close. */
export function isSvgBlock(text: string): boolean {
  const lines = text.split('\n').map((line) => ({ text: line }));
  return svgOpens(lines[0]?.text ?? '') && closeAtLine(nextSvgClose(lines), 0) !== undefined;
}

/**
 * Reads a raw HTML block.
 * A closed SVG runs through its `</svg>` line, and every line in between is part of it, fence lines included.
 * Anything else stops at a blank line or at a hint line, whichever comes first, so the hint starts its own block.
 * A hint inside a fence does not end the block: the fence keeps that line as text, and the unclosed SVG stays escaped.
 */
function readHtml(lines: Line[], at: number, closeAt: () => readonly number[]): [Node, number] {
  const first = lines[at] as Line;
  const close = svgOpens(first.text) ? closeAtLine(closeAt(), at) : undefined;
  const body: string[] = [];
  let i = at;
  let fence: string | undefined;
  while (i < lines.length) {
    const line = lines[i] as Line;
    if (close !== undefined) {
      if (i > close) break;
    } else if (isBlank(line) || (i > at && fence === undefined && hintOrClose(line.text))) break;
    body.push(line.text);
    if (close === undefined) fence = fenceAfter(line.text, fence);
    i += 1;
  }
  return [{ kind: 'html', text: body.join('\n'), line: first.no }, i];
}

function readList(lines: Line[], at: number, depth: number): [Node, number] {
  const first = lines[at] as Line;
  const head = itemOf(first.text) as NonNullable<ReturnType<typeof itemOf>>;
  const items: Node[][] = [];
  let i = at;
  while (i < lines.length) {
    const line = lines[i] as Line;
    const item = itemOf(line.text);
    if (item?.ordered !== head.ordered || item.marker !== head.marker) break;
    const cut = line.text.length - item.rest.length;
    const body: Line[] = [{ text: item.rest, no: line.no, col: line.col + cut }];
    i += 1;
    while (i < lines.length) {
      const next = lines[i] as Line;
      if (isBlank(next)) {
        let j = i;
        while (j < lines.length && isBlank(lines[j] as Line)) j += 1;
        if (j >= lines.length || indentOf((lines[j] as Line).text) < item.width) break;
        for (let k = i; k < j; k += 1) body.push({ ...(lines[k] as Line), text: '' });
        i = j;
      } else if (indentOf(next.text) >= item.width) {
        body.push(dedent(next, item.width));
        i += 1;
      } else if (!isBlank(lines[i - 1] as Line) && !interrupts(next.text) && !itemOf(next.text)) {
        body.push({ ...next, text: next.text.trimStart(), col: next.col + (next.text.length - next.text.trimStart().length) });
        i += 1;
      } else break;
    }
    items.push(parseBlocks(body, depth + 1));
    let j = i;
    while (j < lines.length && isBlank(lines[j] as Line)) j += 1;
    const following = j < lines.length ? itemOf((lines[j] as Line).text) : undefined;
    if (following?.ordered === head.ordered && following.marker === head.marker) i = j;
    else break;
  }
  return [{ kind: 'list', ordered: head.ordered, start: head.start, items, line: first.no }, i];
}

/** Reads the lines of one container into nodes. Hint lines stay in place as `hint` nodes. */
export function parseBlocks(lines: Line[], depth = 0): Node[] {
  // Computed on the first SVG opener only: most containers hold none.
  let closeAts: number[] | undefined;
  const closeAt = (): readonly number[] => (closeAts ??= nextSvgClose(lines));
  const nodes: Node[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] as Line;
    const text = line.text;
    if (isBlank(line)) {
      i += 1;
      continue;
    }
    const fence = FENCE.exec(text);
    if (fence) {
      const [node, next] = readFence(lines, i, fence);
      nodes.push({ ...node, end: lastFilled(lines, i, next) });
      i = next;
      continue;
    }
    const hint = parseHintLine(text, line.no);
    if (hint) {
      hint.idAt += line.col;
      nodes.push({ kind: 'hint', hint, line: line.no });
      i += 1;
      continue;
    }
    const close = parseCloseLine(text, line.no);
    if (close) {
      nodes.push({ kind: 'close', close, line: line.no });
      i += 1;
      continue;
    }
    const heading = parseHeading(text);
    if (heading) {
      nodes.push({ kind: 'heading', level: heading.level, text: heading.text, line: line.no });
      i += 1;
      continue;
    }
    if (depth < MAX_LIST_DEPTH && itemOf(text)) {
      const [node, next] = readList(lines, i, depth);
      nodes.push({ ...node, end: lastFilled(lines, i, next) });
      i = next;
      continue;
    }
    if (COMMENT_START.test(text)) {
      // An HTML comment that is not a hint is invisible, so it leaves no node.
      while (i < lines.length && !(lines[i] as Line).text.includes('-->')) i += 1;
      i += 1;
      continue;
    }
    if (HTML_START.test(text)) {
      const [node, next] = readHtml(lines, i, closeAt);
      nodes.push({ ...node, end: lastFilled(lines, i, next) });
      i = next;
      continue;
    }
    const paragraph = [text.trim()];
    const from = i;
    i += 1;
    while (i < lines.length && !isBlank(lines[i] as Line) && !interrupts((lines[i] as Line).text)) {
      paragraph.push((lines[i] as Line).text.trim());
      i += 1;
    }
    nodes.push({ kind: 'paragraph', text: paragraph.join('\n'), line: line.no, end: lastFilled(lines, from, i) });
  }
  return nodes;
}

const WEB_PREFIX = /^https?:\/\//;

/** Next index of `search` at or after `from`, remembered so repeated asks over one line cost one pass. */
class Finder {
  private at = -2;
  private readonly pattern: RegExp | undefined;
  constructor(private readonly text: string, private readonly search: string | RegExp) {
    this.pattern = typeof search === 'string' ? undefined : new RegExp(search.source, 'g');
  }

  next(from: number): number {
    if (this.at === -1 || this.at >= from) return this.at;
    if (this.pattern === undefined) this.at = this.text.indexOf(this.search as string, from);
    else {
      this.pattern.lastIndex = from;
      this.at = this.pattern.exec(this.text)?.index ?? -1;
    }
    return this.at;
  }
}

interface Inline {
  /** Where the match ends. */
  end: number;
  html: string;
}

// The target between `start` and the closing parenthesis at `paren`, or undefined when it is not a safe link target.
// `space` is the first whitespace at or after `start`. Only a target that is accepted is copied, so a long line of
// rejected targets stays linear.
function linkTarget(text: string, start: number, paren: number, space: number, bad: number): string | undefined {
  const spaced = space >= 0 && space < paren;
  const head = text.slice(start, start + 8);
  const web = WEB_PREFIX.exec(head);
  if (web) return paren - start > web[0].length && !spaced ? text.slice(start, paren) : undefined;
  if (head.startsWith('#')) return spaced ? undefined : text.slice(start, paren);
  if (paren === start || head.startsWith('//')) return undefined;
  return bad < 0 || bad >= paren ? text.slice(start, paren) : undefined;
}

/** Renders inline Markdown to HTML: code, bold, and safe links. Raw HTML is shown as text. */
export function renderInline(source: string): string {
  const ticks = new Finder(source, '`');
  const bold = new Finder(source, '**');
  const closes = new Finder(source, ']');
  const parens = new Finder(source, ')');
  const spaces = new Finder(source, /\s/);
  const bad = new Finder(source, /[^\w./-]/);
  const breaks = new Finder(source, /[\n\r\u2028\u2029]/);
  let out = '';
  let last = 0;
  let i = 0;
  const found = (): Inline | undefined => {
    const char = source.charAt(i);
    if (char === '`') {
      const end = ticks.next(i + 1);
      return end > i + 1 ? { end: end + 1, html: `<code>${escapeHtml(source.slice(i + 1, end))}</code>` } : undefined;
    }
    if (char === '*' && source.charAt(i + 1) === '*') {
      const end = bold.next(i + 3);
      const broken = breaks.next(i + 2);
      if (end < 0 || (broken >= 0 && broken < end)) return undefined;
      return { end: end + 2, html: `<strong>${renderInline(source.slice(i + 2, end))}</strong>` };
    }
    if (char === '[') {
      const close = closes.next(i + 1);
      if (close <= i + 1 || source.charAt(close + 1) !== '(') return undefined;
      const paren = parens.next(close + 2);
      if (paren < 0) return undefined;
      const target = linkTarget(source, close + 2, paren, spaces.next(close + 2), bad.next(close + 2));
      if (target === undefined) {
        // A protocol-relative target is not a link: only its text is shown.
        if (source.startsWith('//', close + 2)) return { end: paren + 1, html: renderInline(source.slice(i + 1, close)) };
        return undefined;
      }
      return { end: paren + 1, html: `<a href="${escapeHtml(target)}">${renderInline(source.slice(i + 1, close))}</a>` };
    }
    return undefined;
  };
  while (i < source.length) {
    const inline = found();
    if (inline === undefined) i += 1;
    else {
      out += escapeHtml(source.slice(last, i)) + inline.html;
      i = inline.end;
      last = i;
    }
  }
  return out + escapeHtml(source.slice(last));
}
