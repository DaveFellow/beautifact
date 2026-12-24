// Large and deeply nested sources. Left out of mutation runs (`vitest.stryker.config.mjs`), which slow them past their limits.
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { limitLines } from '../support/page-size.js';
import { makeProject, pagePathFor, type Project } from '../support/project.js';

const SOURCE = 'docs/spec.md';
const BUDGET_MS = 3_000;
const LEVELS = 20_000;
const REQ = 'beautifact/themes/default/req/default.html';
const CLOSE = '<!-- /bf -->\n';

async function timedBuild(project: Project): Promise<{ report: string[]; html: string; elapsed: number }> {
  const start = performance.now();
  const result = await build({ root: project.root, files: [SOURCE] });
  const elapsed = performance.now() - start;
  expect(result.ok, 'build exits 0').toBe(true);
  return { report: result.report, html: project.text(pagePathFor(SOURCE)) ?? '', elapsed };
}

/** The numbers of the `<p>P<n></p>` paragraphs, in page order. */
function paragraphs(html: string): number[] {
  return Array.from(html.matchAll(/<p>P(\d+)<\/p>/g), (match) => Number(match[1]));
}

/** True when `found` is `1..count`, in order. */
function counts(found: readonly number[], count: number): boolean {
  return found.length === count && found.every((value, index) => value === index + 1);
}

/** `levels` closed ranges with bare closes, each with the paragraph `P<n>` before the next range. */
function nested(levels: number, hint: (n: number) => string): string {
  const open: string[] = [];
  for (let n = 1; n <= levels; n += 1) open.push(`${hint(n)}\nP${String(n)}\n\n`);
  return `${open.join('')}${CLOSE.repeat(levels)}`;
}

function occurrences(html: string, pattern: RegExp): number {
  return html.match(pattern)?.length ?? 0;
}

describe('Page output of large sources', () => {
  it('008-S03-T1.5 «Large normal page is written»', async () => {
    // Test 008-S03-T1.5 «Large normal page is written»: the page holds the first and the last block; no limit line.
    const size = 4_000_000;
    let source = '';
    let last = 0;
    for (let n = 0; ; n += 1) {
      const id = `r${n.toString(36).padStart(3, '0')}`;
      const block = `### Requirement: Item ${String(n)}\n<!-- bf:req ${id} -->\nWHEN attempt ${String(n)} fails THE SYSTEM SHALL lock for 15 min\n\n`;
      if (source.length + block.length > size) break;
      source += block;
      last = n;
    }
    // Lengthens the last paragraph until the source has exactly the size.
    source = `${source.slice(0, -2)}${'.'.repeat(size - source.length)}\n\n`;
    expect(Buffer.byteLength(source)).toBe(size);
    const project = makeProject({ [SOURCE]: source });

    const { report, html } = await timedBuild(project);

    expect(limitLines(report)).toEqual([]);
    expect(html.includes('id="r000"'), 'first block').toBe(true);
    expect(html.includes(`id="r${last.toString(36).padStart(3, '0')}"`), 'last block').toBe(true);
    expect(html.includes(`WHEN attempt ${String(last)} fails`), 'last block text').toBe(true);
  }, 120_000);
});

describe('Deep nesting builds in time', () => {
  it('008-S03-T2.1 «Deeply nested ranges»', async () => {
    // Test 008-S03-T2.1 «Deeply nested ranges»: the build ends within 3 s; the page holds `P1` to `P20000`, once each and in order; opening and closing tags of the block element are 20,000 each.
    const project = makeProject({ [SOURCE]: nested(LEVELS, () => '<!-- bf:req -->') });

    const { html, elapsed } = await timedBuild(project);

    expect(counts(paragraphs(html), LEVELS), 'P1 to P20000, once each and in order').toBe(true);
    expect(occurrences(html, /<article[\s>]/g), 'opening tags').toBe(LEVELS);
    expect(occurrences(html, /<\/article>/g), 'closing tags').toBe(LEVELS);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  }, 600_000);

  it('008-S03-T2.2 «Deeply nested ranges»', async () => {
    // Test 008-S03-T2.2 «Deeply nested ranges»: the page is written with all 100,000 paragraphs, and no `E-` line names the source; no time is checked.
    const levels = 100_000;
    const source = nested(levels, () => '<!-- bf:req -->');
    expect(Buffer.byteLength(source)).toBeLessThan(5_000_000);
    const project = makeProject({ [SOURCE]: source });

    const { report, html } = await timedBuild(project);

    expect(report.filter((line) => line.startsWith('E-') && line.includes(SOURCE))).toEqual([]);
    expect(counts(paragraphs(html), levels), 'all 100,000 paragraphs').toBe(true);
  }, 1_800_000);

  it('008-S03-T2.3 «Deeply nested ranges»', async () => {
    // Test 008-S03-T2.3 «Deeply nested ranges»: the build ends within 3 s; the paragraphs are on the page from the innermost to the outermost, once each.
    const id = (n: number): string => `a${n.toString(36).padStart(3, '0')}`;
    const parts: string[] = [];
    for (let n = 1; n <= LEVELS; n += 1) parts.push(`<!-- bf:req ${id(n)} -->\n`);
    for (let n = LEVELS; n >= 1; n -= 1) parts.push(`P${String(n)}\n\n<!-- /bf ${id(n)} -->\n\n`);
    const project = makeProject({
      [REQ]: '<article>before {{body}} after</article>\n',
      [SOURCE]: parts.join(''),
    });

    const { html, elapsed } = await timedBuild(project);

    const found = paragraphs(html);
    expect(counts([...found].reverse(), LEVELS), 'innermost to outermost, once each').toBe(true);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  }, 600_000);

  it('008-S03-T2.4 «Deeply nested ranges»', async () => {
    // Test 008-S03-T2.4 «Deeply nested ranges»: the build ends within 3 s, and the page holds all 20,000 paragraphs, once each.
    const project = makeProject({
      [REQ]: '<div>{{slot.more}}<hr>{{body}}</div>\n',
      [SOURCE]: nested(LEVELS, (n) => (n === 1 ? '<!-- bf:req -->' : '<!-- bf:req #more -->')),
    });

    const { html, elapsed } = await timedBuild(project);

    const found = paragraphs(html).sort((a, b) => a - b);
    expect(counts(found, LEVELS), 'all 20,000 paragraphs, once each').toBe(true);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  }, 600_000);
});
