import { describe, expect, it } from 'vitest';
import { makeProject } from '../support/project.js';
import { blockLines, claudeCall, claudePrompt, MUST_TASK_CONFIG, quotedText, runHook, SOURCE_P } from '../support/hook.js';

const BODY = 'WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min';

const codes = (from: number, to: number): string[] =>
  Array.from({ length: to - from + 1 }, (_, at) => String.fromCodePoint(from + at));

/** The invisible characters of design.md «Prompt content»: variation selectors, soft hyphen, fillers, and the other hidden marks. */
const INVISIBLE = [
  ...codes(0xfe00, 0xfe0f),
  ...codes(0xe0100, 0xe01ef),
  '­',
  '͏',
  'ᅟ',
  'ᅠ',
  '᠎',
  '⁥',
  ...codes(0x206a, 0x206f),
  'ㅤ',
  ...codes(0xfff9, 0xfffb),
];
const INVISIBLE_SET = new Set(INVISIBLE);

/** Every invisible character found in `text`, as code points. */
function invisibleIn(text: string): string[] {
  return [...text].filter((char) => INVISIBLE_SET.has(char)).map((char) => `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase()}`);
}

describe('Invisible characters in the prompt', () => {
  it('001-S03-T3.7 «Prompt carries source text as cleaned data»', async () => {
    // Test 001-S03-T3.7 «Prompt carries source text as cleaned data»: the `k7m2` line's JSON string parses to text that holds `Login lockout` and `WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min`; the prompt holds none of the listed invisible characters
    const hidden = INVISIBLE.join('');
    const source = SOURCE_P.replace('### Requirement: Login lockout', `### Requirement: Log${hidden}in lockout`).replace(
      BODY,
      BODY.replace('failed', `fail${hidden}ed`),
    );
    const project = makeProject({ 'docs/login.md': source }, MUST_TASK_CONFIG);

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));

    const prompt = claudePrompt(run);
    const found = blockLines(prompt).filter((line) => line.includes('k7m2'));
    expect(found, 'block lines naming k7m2').toHaveLength(1);
    const text = quotedText(found[0] ?? '');
    expect(text, 'JSON string on the k7m2 line').toBeTypeOf('string');
    expect(text, 'quoted text').toContain('Login lockout');
    expect(text, 'quoted text').toContain(BODY);
    expect(invisibleIn(prompt), 'invisible characters in the prompt').toEqual([]);
  });
});
