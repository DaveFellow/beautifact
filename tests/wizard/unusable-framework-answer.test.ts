import { describe, expect, it } from 'vitest';
import { isPlainFile, LISTED_FILES, makeRoot, runBfIn } from '../support/install.js';

const NO_ANSWER_LINE = 'init stopped: no usable answer, so nothing is written';

describe('Unusable answer to the framework question', () => {
  it('001-S04-T15.1 «Framework folder is proposed»', async () => {
    // Test 001-S04-T15.1 «Framework folder is proposed»: one output line is `init stopped: no usable answer, so nothing is written`. None of the 17 listed files exists. Exit code 0.
    const { root } = makeRoot();

    const run = await runBfIn(root, ['init'], 'maybe\nauto\n');

    expect(run.lines.filter((line) => line === NO_ANSWER_LINE), 'lines that say init stopped').toHaveLength(1);
    for (const file of LISTED_FILES) expect(isPlainFile(root, file), `${file} exists`).toBe(false);
    expect(run.code, 'exit code').toBe(0);
  });
});
