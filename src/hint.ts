// The hint language: `<!-- bf:type/variant.mod id|event ^depends ~mentions >builds #slot $name:value -->` on its own line.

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
  /** Hint variables. A bare `$name` is the string `true`. The last value wins. */
  variables: Record<string, string>;
  /** Names set more than once in this hint. */
  duplicateVariables: string[];
  /** Tokens that start with `$` and are not a variable. */
  badVariables: string[];
  /** Slot name from `#name`, when the token matches `^[a-z][a-z0-9-]*$`. */
  slot?: string;
  /** Tokens that start with `#` and are not a slot name. */
  badSlots: string[];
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
const VAR_NAME = /^[A-Za-z][A-Za-z0-9-]*$/;
const SLOT_NAME = /^[a-z][a-z0-9-]*$/;

function eventRef(segment: string): EventRef {
  const colon = segment.indexOf(':');
  return colon < 0 ? { name: segment } : { on: segment.slice(0, colon), name: segment.slice(colon + 1) };
}

/** Splits hint content on whitespace, keeping a quoted variable value in one token. */
function hintTokens(content: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quoting = false;
  let started = false;
  for (let i = 0; i < content.length; i += 1) {
    const char = content.charAt(i);
    if (quoting) {
      current += char;
      if (char === '\\' && content.charAt(i + 1) === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') quoting = false;
      continue;
    }
    if (/\s/.test(char)) {
      if (started) tokens.push(current);
      current = '';
      started = false;
      continue;
    }
    started = true;
    current += char;
    if (char === '"') quoting = true;
  }
  if (started) tokens.push(current);
  return tokens;
}

/** The quoted text with `\"` read as a quote, or undefined when a raw quote sits inside it. */
function quotedValue(raw: string): string | undefined {
  if (!raw.startsWith('"') || !raw.endsWith('"') || raw.length < 2) return undefined;
  let value = '';
  const inner = raw.slice(1, -1);
  for (let i = 0; i < inner.length; i += 1) {
    const char = inner.charAt(i);
    if (char === '\\' && inner.charAt(i + 1) === '"') {
      value += '"';
      i += 1;
    } else if (char === '"') return undefined;
    else value += char;
  }
  return value;
}

/** `$name`, `$name:value`, or `$name:"text"`. Undefined when the token is not one of those forms. */
function parseVariable(token: string): { name: string; value: string } | undefined {
  const body = token.slice(1);
  const colon = body.indexOf(':');
  const name = colon < 0 ? body : body.slice(0, colon);
  if (!VAR_NAME.test(name)) return undefined;
  if (colon < 0) return { name, value: 'true' };
  const raw = body.slice(colon + 1);
  if (raw.startsWith('"')) {
    const value = quotedValue(raw);
    return value === undefined ? undefined : { name, value };
  }
  return { name, value: raw };
}

/** A closing hint: `<!-- /bf -->`, `<!-- /bf id -->`, or a malformed close that names extra text. */
export interface CloseHint {
  line: number;
  /** The id this close names, when it names exactly one. */
  id?: string;
  /** The text a warning names: `/bf`, `/bf id`, or the malformed inner text. */
  label: string;
  /** True when the close has extra text and closes nothing. */
  bad: boolean;
}

const CLOSE_OPEN = /^ {0,3}<!--[ \t]*\/bf/;

/** Splits a closing-hint line by scanning from the ends, so a long line never backtracks. */
function splitCloseLine(text: string): { content: string } | undefined {
  const open = CLOSE_OPEN.exec(text)?.[0];
  if (open === undefined) return undefined;
  const next = text.charAt(open.length);
  if (next !== '' && next !== ' ' && next !== '\t' && next !== '\r' && !text.startsWith('-->', open.length)) return undefined;
  let end = text.length;
  while (end > open.length && /[ \t\r]/.test(text.charAt(end - 1))) end -= 1;
  if (end - open.length < 3 || !text.startsWith('-->', end - 3)) return undefined;
  end -= 3;
  while (end > open.length && /[ \t]/.test(text.charAt(end - 1))) end -= 1;
  const content = text.slice(open.length, end);
  if (LINE_BREAKS.test(content) || content.includes('-->') || content.includes('<!--')) return undefined;
  return { content };
}

/** Reads one source line. Returns undefined when the line is not a closing hint on its own line. */
export function parseCloseLine(text: string, line: number): CloseHint | undefined {
  const split = splitCloseLine(text);
  if (split === undefined) return undefined;
  const tokens = hintTokens(split.content);
  if (tokens.length === 0) return { line, label: '/bf', bad: false };
  if (tokens.length === 1) return { line, id: tokens[0] as string, label: `/bf ${tokens[0] as string}`, bad: false };
  return { line, label: `/bf ${tokens.join(' ')}`, bad: true };
}

/** Reads one source line. Returns undefined when the line is not a hint on its own line. `#` is a slot only when `themed` is true. */
export function parseHintLine(text: string, line: number, themed = false): Hint | undefined {
  const split = splitHintLine(text);
  if (!split || split.content.includes('-->') || split.content.includes('<!--')) return undefined;
  const tokens = hintTokens(split.content);
  const first = tokens[0];
  if (first === undefined) return undefined;
  const slotOnly = themed && first.startsWith('#');
  const [headPart, ...firstEvents] = first.split('|') as [string, ...string[]];
  const head = slotOnly ? undefined : HEAD.exec(headPart);
  if (!slotOnly && !head) return undefined;
  const variables: Record<string, string> = {};
  const duplicateVariables = new Set<string>();
  const badVariables: string[] = [];
  const badSlots: string[] = [];
  const cites: Citation[] = [];
  const events = slotOnly ? [] : firstEvents.filter((segment) => segment !== '').map(eventRef);
  let id: string | undefined;
  let slot: string | undefined;
  let sawId = false;
  const takeSlot = (token: string): void => {
    const name = token.slice(1);
    if (SLOT_NAME.test(name)) slot = name;
    else badSlots.push(token);
  };
  if (slotOnly) takeSlot(first);
  for (const token of tokens.slice(1)) {
    if (token.startsWith('$')) {
      const parsed = parseVariable(token);
      if (parsed === undefined) badVariables.push(token);
      else {
        if (Object.hasOwn(variables, parsed.name)) duplicateVariables.add(parsed.name);
        variables[parsed.name] = parsed.value;
      }
      continue;
    }
    if (themed && token.startsWith('#')) {
      takeSlot(token);
      continue;
    }
    const cited = CITATION.exec(token);
    if (cited?.[1] !== undefined && cited[2] !== undefined) {
      cites.push({ mark: cited[1] as CitationMark, id: cited[2] });
      continue;
    }
    if (!sawId) {
      sawId = true;
      const [idPart, ...idEvents] = token.split('|');
      if (idPart !== undefined && idPart !== '') id = idPart;
      events.push(...idEvents.filter((segment) => segment !== '').map(eventRef));
    }
  }
  const hint: Hint = {
    line,
    mods: slotOnly ? [] : (head?.[3] as string).split('.').filter((mod) => mod !== ''),
    events,
    cites,
    variables,
    duplicateVariables: [...duplicateVariables],
    badVariables,
    badSlots,
    idAt: split.open.length + (slotOnly ? first.length : headPart.length),
  };
  if (!slotOnly && head?.[1] !== undefined) hint.type = head[1];
  if (!slotOnly && head?.[2] !== undefined) hint.variant = head[2];
  if (id !== undefined) hint.id = id;
  if (slot !== undefined) hint.slot = slot;
  return hint;
}
