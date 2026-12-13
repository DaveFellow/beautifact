import { describe, expect, it } from 'vitest';
import { FRESH_INSTALL, LINE, linesNaming, linesOf, makeRoot, OPENSPEC_PROJECT, runBfIn } from '../support/install.js';

/** Line files that end each line with a carriage return and a newline. */
const CRLF_FILES: Record<string, string> = { 'CLAUDE.md': '# Demo\r\n', 'AGENTS.md': '# Agents\r\n' };

describe('Line in CRLF files', () => {
  it('001-S04-T12.4 «Second run re-syncs the legend»', async () => {
    // Test 001-S04-T12.4 «Second run re-syncs the legend»: after the second run, `CLAUDE.md` and `AGENTS.md` have the same bytes as after the first run, each holds the line exactly once, and no line of the second run's output names either file
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, ...CRLF_FILES });
    await runBfIn(root, FRESH_INSTALL);
    const first = new Map(Object.keys(CRLF_FILES).map((path) => [path, root.bytes(path)]));

    const second = await runBfIn(root, FRESH_INSTALL);

    for (const path of Object.keys(CRLF_FILES)) {
      expect(first.get(path), `${path} exists after the first run`).toBeDefined();
      expect(root.bytes(path), `${path} bytes`).toEqual(first.get(path));
      expect(linesOf(root.text(path)).filter((line) => line === LINE), `the line in ${path}`).toHaveLength(1);
      expect(linesNaming(second, path), `second run lines naming ${path}`).toEqual([]);
    }
  });
});
