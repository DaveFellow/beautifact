import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { PAGE, SPEC, makeThemeProject, manualConfig } from './themes-fixture.js';

const LENGTH = 100_000;
const FIRST_UNIT = '<!-- bf:note -->\nA\n';
const SECOND_UNIT = '<!-- /bf zz99 -->\n';
const REQ = '<bf-req><div class="body">{{body}}</div></bf-req>\n';
const NOTE = '<aside>{{body}}</aside>\n';

/** Repeats `unit` until `out` would pass `limit`, then cuts to `limit`. */
function fill(unit: string, limit: number, prefix = ''): string {
  let out = prefix;
  while (out.length + unit.length <= limit) out += unit;
  return out.length < limit ? `${out}${unit.slice(0, limit - out.length)}` : out;
}

describe('Closing hints performance', () => {
  it('004-S05-T3.6 «Close with an unknown id»', async () => {
    // Test 004-S05-T3.6 «Close with an unknown id»: The build finishes within 500 ms and writes the page (RNF-07).
    const firstHalf = fill(FIRST_UNIT, LENGTH / 2);
    const source = fill(SECOND_UNIT, LENGTH, firstHalf);
    expect(source, 'generated source').toHaveLength(LENGTH);
    expect(source.slice(0, LENGTH / 2).includes('<!-- bf:note -->')).toBe(true);
    expect(source.slice(LENGTH / 2).includes('<!-- /bf zz99 -->')).toBe(true);

    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/note/default.html': NOTE,
      [SPEC]: source,
    });

    const start = performance.now();
    const result = await build({ root: project.root, files: [SPEC] });
    const elapsed = performance.now() - start;

    expect(result.ok).toBe(true);
    expect(result.report.some((line) => line.startsWith('W-') && line.includes('/bf zz99'))).toBe(true);
    expect((project.text(PAGE) ?? '').includes('/bf zz99'), 'closing hint on the page').toBe(false);
    expect(project.bytes(PAGE) !== undefined, `${PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);
});
