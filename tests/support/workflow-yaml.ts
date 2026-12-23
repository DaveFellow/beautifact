// A small reader for the YAML of a GitHub workflow. It throws on syntax it does not know. Test support only.

export type Yaml = string | number | boolean | null | Yaml[] | { [key: string]: Yaml };

const ITEM = /^-( |$)/;
const PAIR = /^("[^"]*"|'[^']*'|[\w./-]+)[ \t]*:(?:[ \t]+(.*))?$/;

const indentOf = (line: string): number => line.length - line.trimStart().length;

/** The value on a line, without its comment. */
function withoutComment(raw: string): string {
  const text = raw.trim();
  const quoted = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')\s*(#.*)?$/.exec(text);
  return quoted?.[1] ?? text.replace(/(^|\s)#.*$/, '').trim();
}

/** Parses one workflow file. */
export function readYaml(source: string): Yaml {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let next = 0;

  const fail = (what: string): never => {
    throw new Error(`The test reader does not know this YAML, near line ${next + 1}: ${what}`);
  };
  const line = (): string => lines[next] ?? '';

  /** Skips blank and comment lines, and returns the indent of the next line, or -1 at the end. */
  const peek = (): number => {
    while (next < lines.length && /^\s*(#.*)?$/.test(line())) next += 1;
    if (next >= lines.length) return -1;
    if (/^ *\t/.test(line())) fail('a tab indents the line');
    return indentOf(line());
  };

  const scalar = (text: string): Yaml => {
    if (text.startsWith("'")) {
      const match = /^'((?:[^']|'')*)'$/.exec(text) ?? fail(text);
      return (match[1] ?? '').replaceAll("''", "'");
    }
    if (text.startsWith('"')) {
      if (!/^"(?:[^"\\]|\\.)*"$/.test(text)) fail(text);
      return JSON.parse(text) as string;
    }
    if (/^[&*!%@`|>\]},[{]/.test(text) || /^[-?]( |$)/.test(text) || /: |:$/.test(text)) fail(text);
    if (text === 'true' || text === 'false') return text === 'true';
    if (text === 'null' || text === '~') return null;
    return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text;
  };

  /** A value that sits on one line: a scalar, or a flat flow list or flow mapping. */
  const inline = (text: string): Yaml => {
    const flow = /^(\[(.*)\]|\{(.*)\})$/.exec(text);
    if (flow === null) return scalar(text);
    const inner = (flow[2] ?? flow[3] ?? '').trim();
    const parts = inner === '' ? [] : inner.split(',').map((part) => part.trim());
    if (flow[2] !== undefined) return parts.map(scalar);
    return Object.fromEntries(
      parts.map((part) => {
        const pair = PAIR.exec(part) ?? fail(text);
        return [(pair[1] ?? '').replace(/^["']|["']$/g, ''), scalar(pair[2] ?? '')];
      }),
    );
  };

  /** A `|` or `>` text: the lines indented more than its key. */
  const blockText = (parent: number, style: string, chomp: string): string => {
    const body: string[] = [];
    while (next < lines.length && (line().trim() === '' || indentOf(line()) > parent)) {
      body.push(line());
      next += 1;
    }
    const first = body.find((text) => text.trim() !== '');
    const indent = first === undefined ? 0 : indentOf(first);
    const kept = body.map((text) => text.slice(indent));
    while (kept.length > 0 && kept[kept.length - 1]?.trim() === '') kept.pop();
    let text = kept.join('\n');
    // A folded text joins neighbouring lines with a space. A more indented line keeps its line break.
    if (style === '>') text = text.replace(/(?<=\S)\n(?=\S)/g, ' ').replace(/(?<=\S)\n(?=\n+\S)/g, '');
    return chomp === '-' || text === '' ? text : `${text}\n`;
  };

  const value = (raw: string, indent: number): Yaml => {
    const text = withoutComment(raw);
    if (text === '') {
      const child = peek();
      if (child > indent) return block(child);
      return child === indent && ITEM.test(line().slice(child)) ? sequence(child) : null;
    }
    const long = /^([|>])([-+]?)$/.exec(text);
    return long === null ? inline(text) : blockText(indent, long[1] ?? '', long[2] ?? '');
  };

  const sequence = (indent: number): Yaml[] => {
    const list: Yaml[] = [];
    while (peek() === indent && ITEM.test(line().slice(indent))) {
      const rest = line()
        .slice(indent + 1)
        .trimStart();
      const column = line().length - rest.length;
      if (rest === '' || rest.startsWith('#')) {
        next += 1;
        list.push(peek() > indent ? block(peek()) : null);
      } else if (ITEM.test(rest) || PAIR.test(rest)) {
        lines[next] = ' '.repeat(column) + rest;
        list.push(block(column));
      } else {
        next += 1;
        list.push(value(rest, indent));
      }
    }
    if (peek() > indent) fail(line());
    return list;
  };

  const mapping = (indent: number): { [key: string]: Yaml } => {
    const map: { [key: string]: Yaml } = {};
    while (peek() === indent && !ITEM.test(line().slice(indent))) {
      const pair = PAIR.exec(line().slice(indent).trimEnd()) ?? fail(line());
      const key = (pair[1] ?? '').replace(/^["']|["']$/g, '');
      if (Object.hasOwn(map, key)) fail(`a second \`${key}\` key`);
      next += 1;
      map[key] = value(pair[2] ?? '', indent);
    }
    if (peek() > indent) fail(line());
    return map;
  };

  const block = (indent: number): Yaml => (ITEM.test(line().slice(indent)) ? sequence(indent) : mapping(indent));

  const first = peek();
  if (first !== 0) fail('the file does not start with a key');
  const document = block(0);
  if (peek() !== -1) fail(line());
  return document;
}
