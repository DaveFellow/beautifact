import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { PAGE, SPEC, makeThemeProject, manualConfig } from './themes-fixture.js';

const LENGTH = 100_000;
const HALF = LENGTH / 2;
const FIRST_UNIT = '<!-- bf:note -->\nA\n';
const SECOND_UNIT = '<!-- /bf zz99 -->\n';
const OPEN_HINT = '<!-- bf:note -->';
const CLOSE_HINT = '<!-- /bf zz99 -->';
const REQ = '<bf-req><div class="body">{{body}}</div></bf-req>\n';
const NOTE = '<aside>{{body}}</aside>\n';

describe('Closing hints performance', () => {
  it('004-S05-T3.6 «Close with an unknown id»', async () => {
    // Test 004-S05-T3.6 «Close with an unknown id»: The build succeeds, finishes within 500 ms, and writes the page (RNF-07). At least one `W-` line names `/bf zz99`. The text `/bf zz99` is nowhere on the page, and the closing `B` paragraph is on it.
    const firstHalf = `${FIRST_UNIT.repeat(2630)}${OPEN_HINT}\n${'A'.repeat(12)}\n`;
    const secondHalf = `${SECOND_UNIT.repeat(2777)}${'B'.repeat(14)}`;
    const source = `${firstHalf}${secondHalf}`;
    expect(firstHalf, 'first half').toHaveLength(HALF);
    expect(secondHalf, 'second half').toHaveLength(HALF);
    expect(source, 'generated source').toHaveLength(LENGTH);
    for (const line of source.split('\n')) {
      if (line.includes('<!--')) {
        expect(line === OPEN_HINT || line === CLOSE_HINT, `hint line ${line}`).toBe(true);
      }
    }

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
    expect(!(project.text(PAGE) ?? '').includes('/bf zz99'), 'closing hint on the page').toBe(true);
    expect((project.text(PAGE) ?? '').includes('B'.repeat(14)), 'closing B paragraph').toBe(true);
    expect(project.bytes(PAGE) !== undefined, `${PAGE} is written`).toBe(true);
    expect(elapsed).toBeLessThan(500);
  }, 60_000);
});
