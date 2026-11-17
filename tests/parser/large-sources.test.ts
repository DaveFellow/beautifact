import { performance } from 'node:perf_hooks';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { makeProject, pagePathFor } from '../support/project.js';

const LENGTH = 100_000;
const BIG_PAGE = pagePathFor('docs/big.md');

/** Exactly 100,000 characters: `unit` repeated and cut to length. */
function repeated(unit: string): string {
  return unit.repeat(Math.ceil(LENGTH / unit.length)).slice(0, LENGTH);
}

/** Builds `docs/big.md` holding exactly `source`, and returns the elapsed time and whether the page was written. */
async function timedBuild(source: string): Promise<{ elapsed: number; written: boolean }> {
  expect(source, 'generated source').toHaveLength(LENGTH);
  const project = makeProject({ 'docs/big.md': source });
  const start = performance.now();
  await build({ root: project.root, files: ['docs/big.md'] });
  const elapsed = performance.now() - start;
  return { elapsed, written: project.bytes(BIG_PAGE) !== undefined };
}

const LINE_CHARS = ['[', ']', '(', ')', '-', '/', '*', '#', '>', '<', '!', '`', 'a', ' ', '\r'];

/**
 * Exactly 100,000 characters of lines of 1 to 80 characters, each ending with LF.
 * Lines hold at most 79 generated characters, so the closing `a` keeps the last line within 80.
 */
const bigSource = fc
  .array(fc.array(fc.constantFrom(...LINE_CHARS), { minLength: 1, maxLength: 79 }), { minLength: 1, maxLength: 200 })
  .map((lines) => {
    const block = lines.map((chars) => `${chars.join('')}\n`).join('');
    return `${block.repeat(Math.ceil(LENGTH / block.length)).slice(0, LENGTH - 2)}a\n`;
  });

describe('Large sources', () => {
  it('T27.1 100,000 characters of lines holding one open bracket build within 500 ms', async () => {
    // Test T27.1 «Large source builds in time»: the build finishes within `500 ms` and writes `beautyfact/docs/docs/big.html`
    const { elapsed, written } = await timedBuild(repeated('[\n'));

    expect(written, `${BIG_PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T27.2 100,000 characters of list lines holding a bare CR build within 500 ms', async () => {
    // Test T27.2 «Large source builds in time»: the build finishes within `500 ms` and writes `beautyfact/docs/docs/big.html`
    const { elapsed, written } = await timedBuild(repeated('- a\rb\n'));

    expect(written, `${BIG_PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T27.3 100,000 characters of unclosed protocol-relative link lines build within 500 ms', async () => {
    // Test T27.3 «Large source builds in time»: the build finishes within `500 ms` and writes `beautyfact/docs/docs/big.html`
    const { elapsed, written } = await timedBuild(repeated('[a](//\n'));

    expect(written, `${BIG_PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T27.4 one 100,000-character line of unclosed protocol-relative links builds within 500 ms', async () => {
    // Test T27.4 «Large source builds in time»: the build finishes within `500 ms` and writes `beautyfact/docs/docs/big.html`
    const { elapsed, written } = await timedBuild(repeated('[a](//'));

    expect(written, `${BIG_PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T27.5 one 100,000-character list line of spaces with a bare CR builds within 500 ms', async () => {
    // Test T27.5 «Large source builds in time»: the build finishes within `500 ms` and writes `beautyfact/docs/docs/big.html`
    const { elapsed, written } = await timedBuild(`-${' '.repeat(99_997)}\rx`);

    expect(written, `${BIG_PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T27.6 any generated 100,000-character source of short Markdown-like lines builds within 500 ms', async () => {
    // Test T27.6 «Large source builds in time»: each `bf build docs/big.md` finishes within `500 ms` and writes `beautyfact/docs/docs/big.html`
    await fc.assert(
      fc.asyncProperty(bigSource, async (source) => {
        const { elapsed, written } = await timedBuild(source);

        expect(written, `${BIG_PAGE} is written`).toBe(true);
        expect(elapsed).toBeLessThan(500);
      }),
      { numRuns: 15 },
    );
  }, 120_000);
});
