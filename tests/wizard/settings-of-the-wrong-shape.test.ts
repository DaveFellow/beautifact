import { describe, expect, it } from 'vitest';
import { FRESH_INSTALL, isPlainFile, LISTED_FILES, linesNaming, makeRoot, runBfIn } from '../support/install.js';

const SETTINGS = '.claude/settings.json';
/** Settings files that parse as JSON but have no place where init can add its entries. */
const WRONG_SHAPES = ['{"hooks":[]}', '{"permissions":"deny"}', '[]'];

describe('Settings of the wrong shape', () => {
  it('001-S04-T12.3 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 001-S04-T12.3 «Init leaves a target it cannot add to unchanged»: in each run, `.claude/settings.json` bytes are unchanged, exactly one output line names `.claude/settings.json`, the other 16 listed files are written, and the command exits with code 0
    for (const shape of WRONG_SHAPES) {
      const { root } = makeRoot();
      const old = Buffer.from(shape, 'utf8');
      root.write(SETTINGS, old);

      const run = await runBfIn(root, FRESH_INSTALL);

      expect(root.bytes(SETTINGS)?.equals(old), `${shape}: ${SETTINGS} keeps its bytes`).toBe(true);
      expect(linesNaming(run, SETTINGS), `${shape}: lines naming ${SETTINGS}`).toHaveLength(1);
      for (const file of LISTED_FILES.filter((listed) => listed !== SETTINGS)) {
        expect(isPlainFile(root, file), `${shape}: ${file} is written`).toBe(true);
      }
      expect(run.code, `${shape}: exit code`).toBe(0);
    }
  });
});
