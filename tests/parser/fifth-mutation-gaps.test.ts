import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { ancestors, contains, textOf, type HtmlElement } from '../support/html.js';
import { makeProject, pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';

const LENGTH = 100_000;
const BIG_PAGE = pagePathFor('docs/big.md');

describe('Mutation gaps, fifth run', () => {
  it('T42.1 hints inside list items nest their blocks inside the item that holds them', async () => {
    // Test T42.1 «Hint inside a list item nests»: element `a1b2` is inside element `w5j3`, within the item «Store the count». Element `w5j3` is inside element `t2n8`.
    const source = `<!-- bf:steps t2n8 -->
1. Add lockout counter
   <!-- bf:steps w5j3 -->
   1. Store the count
      <!-- bf:ac a1b2 -->
      - **When** 5 failed attempts
      - **Then** the count is stored
`;
    const project = makeProject({ 'docs/login.md': source });

    await runSplit(project, ['build', 'docs/login.md']);

    const page = project.page();
    const outer = page.get('t2n8');
    const middle = page.get('w5j3');
    const inner = page.get('a1b2');
    expect(contains(middle, inner), 'a1b2 is inside w5j3').toBe(true);
    const item = ancestors(inner).find(
      (element: HtmlElement) => element.tag === 'li' && textOf(element).trim().startsWith('Store the count'),
    );
    expect(item, 'the item «Store the count» around a1b2').toBeDefined();
    expect(contains(middle, item ?? page.doc), 'the item «Store the count» is inside w5j3').toBe(true);
    expect(contains(outer, middle), 'w5j3 is inside t2n8').toBe(true);
  });

  it('T42.2 100,000 characters of a list line followed by a lazy line build within 500 ms', async () => {
    // Test T42.2 «Large source builds in time»: the build finishes within `500 ms` and `beautyfact/docs/docs/big.html` is written.
    const unit = '- a\nb\n';
    const source = unit.repeat(Math.ceil(LENGTH / unit.length)).slice(0, LENGTH);
    expect(source, 'generated source').toHaveLength(LENGTH);
    const project = makeProject({ 'docs/big.md': source });

    const start = performance.now();
    await build({ root: project.root, files: ['docs/big.md'] });
    const elapsed = performance.now() - start;

    expect(project.bytes(BIG_PAGE), `${BIG_PAGE} is written`).toBeDefined();
    expect(elapsed).toBeLessThan(500);
  }, 60_000);
});
