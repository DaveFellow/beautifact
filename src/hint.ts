// The hint language: `<!-- bf:type/variant.mod id|event ^depends ~mentions >builds -->` on its own line.

export type CitationMark = '^' | '~' | '>';

export interface Citation {
  mark: CitationMark;
  id: string;
}

export interface EventRef {
  /** The trigger, when the hint names both sides: `click:openModal`. */
  on?: string;
  name: string;
}

export interface Hint {
  /** Index of the hint line in the source, counted from 0. */
  line: number;
  /** Absent in a modifier-only hint. */
  type?: string;
  variant?: string;
  mods: string[];
  id?: string;
  events: EventRef[];
  cites: Citation[];
  /** Column in the source line where ` <id>` goes when the hint has none. */
  idAt: number;
}

const HINT_OPEN = /^ {0,3}<!--[ \t]*bf:/;
const LINE_BREAKS = /[\r\u2028\u2029]/;

/** Splits a hint line into its opening and its content by scanning from the ends, so a long line never backtracks. */
function splitHintLine(text: string): { open: string; content: string } | undefined {
  const open = HINT_OPEN.exec(text)?.[0];
  if (open === undefined) return undefined;
  let end = text.length;
  while (end > open.length && /[ \t\r]/.test(text.charAt(end - 1))) end -= 1;
  if (end - open.length < 3 || !text.startsWith('-->', end - 3)) return undefined;
  end -= 3;
  while (end > open.length && /[ \t]/.test(text.charAt(end - 1))) end -= 1;
  const content = text.slice(open.length, end);
  if (content === '' || /\s/.test(content.charAt(0)) || LINE_BREAKS.test(content)) return undefined;
  return { open, content };
}
const HEAD = /^([A-Za-z][\w-]*)?(?:\/([\w-]+))?((?:\.[\w-]+)*)$/;
const CITATION = /^([\^~>])(.+)$/;

function eventRef(segment: string): EventRef {
  const colon = segment.indexOf(':');
  return colon < 0 ? { name: segment } : { on: segment.slice(0, colon), name: segment.slice(colon + 1) };
}

/** Reads one source line. Returns undefined when the line is not a hint on its own line. */
export function parseHintLine(text: string, line: number): Hint | undefined {
  const split = splitHintLine(text);
  if (!split || split.content.includes('-->') || split.content.includes('<!--')) return undefined;
  const { content } = split;
  const [first, second, ...rest] = content.split(/\s+/) as [string, ...string[]];
  const [headPart, ...firstEvents] = first.split('|') as [string, ...string[]];
  const head = HEAD.exec(headPart);
  if (!head) return undefined;
  const hasIdToken = second !== undefined && !CITATION.test(second);
  const [idPart, ...secondEvents] = (hasIdToken ? second : '').split('|');
  const events = [...firstEvents, ...secondEvents].filter((segment) => segment !== '').map(eventRef);
  const citationTokens = hasIdToken ? rest : [second, ...rest];
  const cites: Citation[] = [];
  for (const token of citationTokens) {
    const cited = CITATION.exec(token ?? '');
    if (cited) cites.push({ mark: cited[1] as CitationMark, id: cited[2] as string });
  }
  const hint: Hint = {
    line,
    mods: (head[3] as string).split('.').filter((mod) => mod !== ''),
    events,
    cites,
    idAt: split.open.length + headPart.length,
  };
  if (head[1] !== undefined) hint.type = head[1];
  if (head[2] !== undefined) hint.variant = head[2];
  if (idPart !== undefined && idPart !== '') hint.id = idPart;
  return hint;
}
