import { performance } from 'node:perf_hooks';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { makeProject, pagePathFor } from '../support/project.js';

const LENGTH = 100_000;
const LONG_PAGE = pagePathFor('docs/long.md');
const FENCE = '```';

/** One line of exactly 100,000 characters: `prefix`, then `unit` repeated and cut to length. */
function longLine(prefix: string, unit: string): string {
  const line = `${prefix}${unit.repeat(Math.ceil((LENGTH - prefix.length) / unit.length))}`.slice(0, LENGTH);
  expect(line, 'generated line').toHaveLength(LENGTH);
  return line;
}

/** Builds `docs/long.md` holding `line`, and returns the elapsed time and whether the page was written. */
async function timedBuild(line: string): Promise<{ elapsed: number; written: boolean }> {
  const project = makeProject({ 'docs/long.md': `${line}\n` });
  const start = performance.now();
  await build({ root: project.root, files: ['docs/long.md'] });
  const elapsed = performance.now() - start;
  return { elapsed, written: project.bytes(LONG_PAGE) !== undefined };
}

const NOISE = ['<', '!', '-', '[', ']', '(', ')', '*', '_', '`', '#', '\\', '|', ':', '/', 'a', ' '];

describe('Long lines', () => {
  it('T23.1 a 100,000-character unclosed hint line builds within 500 ms', async () => {
    // Test T23.1 «Long line builds in time»: the build finishes within `500 ms` and writes `beautyfact/docs/docs/long.html`
    const { elapsed, written } = await timedBuild(longLine('<!-- bf:req.', 'a.'));

    expect(written, `${LONG_PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T23.2 a 100,000-character heading of open link brackets builds within 500 ms', async () => {
    // Test T23.2 «Long line builds in time»: the build finishes within `500 ms` and writes `beautyfact/docs/docs/long.html`
    const { elapsed, written } = await timedBuild(longLine('## ', '[a]('));

    expect(written, `${LONG_PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T23.3 a 100,000-character fence line of backticks builds within 500 ms', async () => {
    // Test T23.3 «Long line builds in time»: the build finishes within `500 ms` and writes `beautyfact/docs/docs/long.html`
    const { elapsed, written } = await timedBuild(longLine(FENCE, '`a'));

    expect(written, `${LONG_PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);

  it('T23.4 any generated 100,000-character line that starts like a hint, heading, or fence builds within 500 ms', async () => {
    // Test T23.4 «Long line builds in time»: each `bf build docs/long.md` finishes within `500 ms` and writes `beautyfact/docs/docs/long.html`
    const runs = fc.array(fc.tuple(fc.constantFrom(...NOISE), fc.integer({ min: 1, max: 64 })), { minLength: 1, maxLength: 200 });
    await fc.assert(
      fc.asyncProperty(fc.constantFrom('<!-- bf:', '## ', FENCE), runs, async (prefix, pieces) => {
        const unit = pieces.map(([char, count]) => char.repeat(count)).join('');
        const { elapsed, written } = await timedBuild(longLine(prefix, unit));

        expect(written, `${LONG_PAGE} is written`).toBe(true);
        expect(elapsed).toBeLessThan(500);
      }),
      { numRuns: 15 },
    );
  }, 60_000);
});
