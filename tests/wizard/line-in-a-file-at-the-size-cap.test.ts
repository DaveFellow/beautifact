import { describe, expect, it } from 'vitest';
import { FRESH_INSTALL, LINE, linesNaming, makeRoot, runBfIn } from '../support/install.js';

/** Exactly the 5 MB cap: the largest file init still adds the line to. */
const AT_CAP_BYTES = 5_000_000;

describe('Line in a file at the size cap', () => {
  it('001-S04-T13.3 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 001-S04-T13.3 «Init leaves a target it cannot add to unchanged»: `CLAUDE.md` starts with its old bytes, unchanged, followed by the line and one newline. No `W-init` output line names `CLAUDE.md`. Exit code 0.
    const { root } = makeRoot();
    const old = Buffer.alloc(AT_CAP_BYTES, 'a');
    old[AT_CAP_BYTES - 1] = 0x0a;
    root.write('CLAUDE.md', old);

    const run = await runBfIn(root, FRESH_INSTALL);

    const expected = Buffer.concat([old, Buffer.from(`${LINE}\n`, 'utf8')]);
    expect(root.bytes('CLAUDE.md')?.equals(expected), 'CLAUDE.md is its old bytes, then the line and one newline').toBe(true);
    expect(linesNaming(run, 'CLAUDE.md').filter((line) => line.includes('W-init')), 'W-init lines naming CLAUDE.md').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  }, 30_000);
});
