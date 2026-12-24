// Adds to a JSON text by inserting characters only, so every character already there stays, in order.
import { isDeepStrictEqual } from 'node:util';

interface Member {
  /** Absent for an array element. */
  key?: string;
  /** Where the value starts, and the position right after it. */
  start: number;
  end: number;
}

interface Container {
  open: number;
  close: number;
  members: Member[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

// The scanners below run only over text that `JSON.parse` has accepted.
function skipSpace(text: string, from: number): number {
  let at = from;
  while (at < text.length && ' \t\r\n\uFEFF'.includes(text.charAt(at))) at += 1;
  return at;
}

function skipString(text: string, from: number): number {
  let at = from + 1;
  while (at < text.length && text.charAt(at) !== '"') at += text.charAt(at) === '\\' ? 2 : 1;
  return at + 1;
}

function skipValue(text: string, from: number): number {
  let depth = 0;
  let at = from;
  while (at < text.length) {
    const char = text.charAt(at);
    if (char === '"') at = skipString(text, at);
    else if (char === '{' || char === '[') {
      depth += 1;
      at += 1;
    } else if (char === '}' || char === ']') {
      depth -= 1;
      at += 1;
    } else if (depth > 0) at += 1;
    else {
      // A number, `true`, `false`, or `null`.
      while (at < text.length && !',}] \t\r\n'.includes(text.charAt(at))) at += 1;
    }
    if (depth === 0) break;
  }
  return at;
}

/** The members of the object or array that opens at `open`. */
function scan(text: string, open: number): Container {
  const isObject = text.charAt(open) === '{';
  const members: Member[] = [];
  let at = skipSpace(text, open + 1);
  while (at < text.length && text.charAt(at) !== '}' && text.charAt(at) !== ']') {
    let key: string | undefined;
    if (isObject) {
      const keyEnd = skipString(text, at);
      key = JSON.parse(text.slice(at, keyEnd)) as string;
      // Past the colon.
      at = skipSpace(text, skipSpace(text, keyEnd) + 1);
    }
    const end = skipValue(text, at);
    members.push({ ...(key === undefined ? {} : { key }), start: at, end });
    at = skipSpace(text, end);
    if (text.charAt(at) === ',') at = skipSpace(text, at + 1);
  }
  return { open, close: at, members };
}

// Inserts one member after the last one, laid out as its neighbors are: on its own line, or on the same line.
function insert(text: string, { open, close, members }: Container, key: string | undefined, value: unknown): string {
  const last = members.at(-1);
  const broken = (last === undefined ? text.trim() : text.slice(open, close)).includes('\n');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const unit = /\n([ \t]+)\S/.exec(text)?.[1] ?? '  ';
  const lineStart = text.lastIndexOf('\n', open) + 1;
  const base = /^[ \t]*/.exec(text.slice(lineStart, open))?.[0] ?? '';
  const label = key === undefined ? '' : `${JSON.stringify(key)}:${broken ? ' ' : ''}`;
  const body = broken ? JSON.stringify(value, null, unit).replace(/\n/g, `${eol}${base}${unit}`) : JSON.stringify(value);
  const lead = `${last === undefined ? '' : ','}${broken ? `${eol}${base}${unit}` : ''}`;
  const tail = broken && last === undefined ? `${eol}${base}` : '';
  const at = last === undefined ? open + 1 : last.end;
  return `${text.slice(0, at)}${lead}${label}${body}${tail}${text.slice(at)}`;
}

/** The text with `key` added as the last member of the object that opens at `open`, in text that `JSON.parse` accepts. */
export const withMember = (text: string, open: number, key: string, value: unknown): string =>
  insert(text, scan(text, open), key, value);

/** The object a JSON text holds, or undefined when it does not parse or holds something else. A leading BOM is allowed. */
function parseObject(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The text with `entry` in the array at `path`, creating the keys that are missing. The text is unchanged when the
 * array already holds that entry, or holds it below the last `after` entry when one is given. Undefined when the text
 * is not a JSON object, or a key on the path holds another kind.
 */
export function withEntry(text: string, path: readonly string[], entry: unknown, after?: unknown): string | undefined {
  let node: unknown = parseObject(text);
  let start = skipSpace(text, 0);
  for (const [index, key] of path.entries()) {
    if (!isRecord(node)) return undefined;
    const container = scan(text, start);
    if (!Object.hasOwn(node, key)) {
      const nested = path.slice(index + 1).reduceRight<unknown>((value, name) => ({ [name]: value }), [entry]);
      return insert(text, container, key, nested);
    }
    node = node[key];
    // With a repeated key, the last one counts, as in `JSON.parse`.
    start = container.members.findLast((member) => member.key === key)?.start ?? start;
  }
  if (!Array.isArray(node)) return undefined;
  const items: unknown[] = node;
  const from = after === undefined ? 0 : items.findLastIndex((item) => isDeepStrictEqual(item, after)) + 1;
  const held = items.slice(from).some((item) => isDeepStrictEqual(item, entry));
  return held ? text : insert(text, scan(text, start), undefined, entry);
}

/**
 * The text with the top-level `key` holding `value`: only the old value is replaced, or the key is added. Undefined
 * when the text is not a JSON object.
 */
export function withValue(text: string, key: string, value: unknown): string | undefined {
  const data = parseObject(text);
  if (data === undefined) return undefined;
  const container = scan(text, skipSpace(text, 0));
  // With a repeated key, the last one counts, as in `JSON.parse`.
  const member = container.members.findLast((one) => one.key === key);
  if (member === undefined) return insert(text, container, key, value);
  if (isDeepStrictEqual(data[key], value)) return text;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const unit = /\n([ \t]+)\S/.exec(text)?.[1] ?? '  ';
  const base = /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', member.start) + 1, member.start))?.[0] ?? '';
  // A value written over several lines stays that way.
  const body = text.slice(member.start, member.end).includes('\n')
    ? JSON.stringify(value, null, unit).replace(/\n/g, `${eol}${base}`)
    : JSON.stringify(value);
  return `${text.slice(0, member.start)}${body}${text.slice(member.end)}`;
}

/** The text with the top-level `key` added when it is missing. Undefined when the text is not a JSON object. */
export function withKey(text: string, key: string, value: unknown): string | undefined {
  const data = parseObject(text);
  if (data === undefined) return undefined;
  return Object.hasOwn(data, key) ? text : insert(text, scan(text, skipSpace(text, 0)), key, value);
}
