// The hook lists of an agent's settings file. A hook that init wrote before is updated or removed where it stands, so
// every other character of the file stays as it is.
import { isDeepStrictEqual } from 'node:util';
import { withEntry, withMember } from './json-insert.js';

type Path = readonly (string | number)[];

/** Where a value starts and ends in the text, and the values inside an object or an array. */
interface Span {
  start: number;
  end: number;
  members: { key: string | undefined; value: Span }[];
}

/** What a hook runs: a shell command line, or a program with its arguments. */
export interface HookRun {
  command: string;
  args?: readonly string[];
}

/** One hook of a list: the path of the object that holds its command, that command, and its `args` value, if any. */
interface Hook {
  path: Path;
  command: string;
  args: unknown;
}

// A string, a bracket, or a literal. Colons and commas only separate these, so they are passed over.
const TOKEN = /"[^"\\]*(?:\\.[^"\\]*)*"|[{}[\]]|[^\s{}[\]:,"]+/g;

/** The spans of a text that `JSON.parse` accepts. */
function spanTree(text: string): Span {
  const tokens = [...text.matchAll(TOKEN)];
  let next = 0;
  const take = (): string => tokens[next++]?.[0] ?? '';
  const value = (): Span => {
    const start = tokens[next]?.index ?? text.length;
    const open = take();
    const members: Span['members'] = [];
    if (open === '{' || open === '[') {
      const close = open === '{' ? '}' : ']';
      while (next < tokens.length && tokens[next]?.[0] !== close) {
        const key = open === '{' ? (JSON.parse(take()) as string) : undefined;
        members.push({ key, value: value() });
      }
      next += 1;
    }
    const last = tokens[next - 1];
    return { start, end: (last?.index ?? 0) + (last?.[0].length ?? 0), members };
  };
  return value();
}

/** The span at `path`. With a repeated key, the last one counts, as in `JSON.parse`. */
function spanAt(text: string, path: Path): Span | undefined {
  let span: Span | undefined = spanTree(text);
  for (const step of path) {
    span = typeof step === 'number' ? span?.members[step]?.value : span?.members.findLast(({ key }) => key === step)?.value;
  }
  return span;
}

/** The value at `key` of an object, or undefined. */
const member = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;

/** The hooks of the list at `path`: each entry's own command, or each command in its `hooks` list. */
function hooksAt(text: string, path: readonly string[]): Hook[] {
  let list: unknown;
  try {
    list = path.reduce<unknown>(member, JSON.parse(text.replace(/^\uFEFF/, '')));
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry: unknown, index) => {
    const nested = member(entry, 'hooks');
    const held: [Path, unknown][] = Array.isArray(nested)
      ? nested.map((hook: unknown, at) => [[...path, index, 'hooks', at], hook])
      : [[[...path, index], entry]];
    return held.flatMap(([hookPath, hook]) => {
      const command = member(hook, 'command');
      return typeof command === 'string' ? [{ path: hookPath, command, args: member(hook, 'args') }] : [];
    });
  });
}

/** The text without the element `index` of the array at `path`, and without one of the commas around it. */
function without(text: string, path: Path, index: number): string {
  const members = spanAt(text, path)?.members ?? [];
  const own = members[index]?.value;
  if (own === undefined) return text;
  const previous = members[index - 1]?.value;
  const next = members[index + 1]?.value;
  const from = next === undefined && previous !== undefined ? previous.end : own.start;
  return `${text.slice(0, from)}${text.slice(next?.start ?? own.end)}`;
}

/** The text without one hook. An entry whose only hook it is goes with it. */
function withoutHook(text: string, path: readonly string[], hook: Hook): string {
  const [index, , at] = hook.path.slice(path.length);
  if (typeof index !== 'number') return text;
  const siblings = spanAt(text, [...path, index, 'hooks'])?.members.length ?? 0;
  return typeof at === 'number' && siblings > 1 ? without(text, [...path, index, 'hooks'], at) : without(text, path, index);
}

/**
 * The text whose hook `hook` runs `run`. Only the values that differ change, so the rest keeps its layout. An old `args`
 * list differs only in its path, the first value.
 */
function updated(text: string, hook: Hook, run: HookRun): string {
  const replace = (path: Path, value: string | undefined): string => {
    const span = spanAt(text, path);
    return span === undefined ? text : `${text.slice(0, span.start)}${JSON.stringify(value)}${text.slice(span.end)}`;
  };
  if (hook.args !== undefined) return replace([...hook.path, 'args', 0], run.args?.[0]);
  const next = replace([...hook.path, 'command'], run.command);
  const object = run.args === undefined ? undefined : spanAt(next, hook.path);
  return object === undefined ? next : withMember(next, object.start, 'args', run.args);
}

/**
 * The text whose list at `path` runs `run`. A hook that runs something old is updated to it, or is removed when the list
 * already runs it. `entry` is added only when no hook of the list runs it. Undefined when the text is not a JSON object,
 * or a key on the path holds another kind.
 */
export function withHook(
  text: string,
  path: readonly string[],
  entry: unknown,
  run: HookRun,
  isOld: (command: string, args: unknown) => boolean,
): string | undefined {
  const runs = (hook: Hook): boolean => hook.command === run.command && isDeepStrictEqual(hook.args, run.args);
  const outdated = (hook: Hook): boolean => !runs(hook) && isOld(hook.command, hook.args);
  const held = (content: string): boolean => hooksAt(content, path).some(runs);
  let next = text;
  const first = hooksAt(next, path).find(outdated);
  if (first !== undefined && !held(next)) next = updated(next, first, run);
  // From the last one back, so the paths of the others stay right.
  for (let hook = hooksAt(next, path).findLast(outdated); hook !== undefined; hook = hooksAt(next, path).findLast(outdated)) {
    next = withoutHook(next, path, hook);
  }
  return held(next) ? next : withEntry(next, path, entry);
}
