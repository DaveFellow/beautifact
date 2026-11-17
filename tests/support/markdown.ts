// fast-check generators of hinted Markdown files. Test support only.
import fc from 'fast-check';

export interface GeneratedMarkdown {
  /** The file bytes: optional BOM, LF or CRLF endings, trailing spaces. */
  bytes: Buffer;
  /** Indexes, in `text.split('\n')`, of the lines that are real hints (not inside a fence). */
  hintLines: number[];
}

type PartKind = 'sec' | 'req' | 'reqEvent' | 'steps' | 'fence';

interface Part {
  kind: PartKind;
  id: string | undefined;
  title: string;
}

const idArbitrary = fc.stringMatching(/^[a-z][a-z0-9]{3}$/);
const titleArbitrary = fc
  .array(fc.constantFrom('Login', 'lockout', 'timer', 'session', 'reset', 'email', 'counter'), {
    minLength: 1,
    maxLength: 4,
  })
  .map((words) => words.join(' '));
const trailingArbitrary = fc.constantFrom('', ' ', '  ', '\t');

function partArbitrary(withIds: boolean): fc.Arbitrary<Part> {
  return fc.record({
    kind: fc.constantFrom<PartKind>('sec', 'req', 'reqEvent', 'steps', 'fence'),
    id: withIds ? fc.option(idArbitrary, { nil: undefined }) : fc.constant(undefined),
    title: titleArbitrary,
  });
}

/** Each line of a part, and whether it is a real hint. */
function renderPart(part: Part): [string, boolean][] {
  const id = part.id === undefined ? '' : ` ${part.id}`;
  switch (part.kind) {
    case 'sec':
      return [[`## ${part.title}`, false], [`<!-- bf:sec${id} -->`, true], ['', false], [`${part.title} text.`, false], ['', false]];
    case 'req':
      return [
        [`### Requirement: ${part.title}`, false],
        [`<!-- bf:req.must${id} -->`, true],
        [`WHEN ${part.title} fails THE SYSTEM SHALL lock for 15 min`, false],
        ['', false],
      ];
    case 'reqEvent':
      return [
        [`### Requirement: ${part.title}`, false],
        [`<!-- bf:req/card.must${id}|openModal -->`, true],
        [`WHEN ${part.title} fails THE SYSTEM SHALL lock for 30 min`, false],
        ['', false],
      ];
    case 'steps':
      return [[`<!-- bf:steps${id} -->`, true], [`1. ${part.title}`, false], [`2. ${part.title}`, false], ['', false]];
    case 'fence':
      return [['```markdown', false], [`<!-- bf:req${id} -->`, false], ['```', false], ['', false]];
  }
}

/**
 * Hinted Markdown files with an optional BOM, LF or CRLF endings, trailing spaces, and fences that hold hint-like lines.
 * With `withIds` false, no hint carries an id.
 */
export function hintedMarkdown(withIds: boolean): fc.Arbitrary<GeneratedMarkdown> {
  return fc
    .record({
      parts: fc.array(partArbitrary(withIds), { minLength: 1, maxLength: 6 }),
      trailing: fc.array(trailingArbitrary, { minLength: 40, maxLength: 40 }),
      crlf: fc.boolean(),
      bom: fc.boolean(),
    })
    .map(({ parts, trailing, crlf, bom }) => {
      const rendered: [string, boolean][] = [['# Login spec', false], ['', false], ...parts.flatMap(renderPart)];
      const eol = crlf ? '\r\n' : '\n';
      const lines = rendered.map(([line], index) => `${line}${trailing[index % trailing.length] ?? ''}`);
      const hintLines = rendered.flatMap(([, isHint], index) => (isHint ? [index] : []));
      const text = `${bom ? '﻿' : ''}${lines.join(eol)}${eol}`;
      return { bytes: Buffer.from(text, 'utf8'), hintLines };
    });
}
