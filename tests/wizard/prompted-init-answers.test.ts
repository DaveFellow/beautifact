import { describe, expect, it } from 'vitest';
import { OPENSPEC_WATCH } from '../support/project.js';
import { isPlainFile, LISTED_FILES, makeRoot, readJson, runBfIn } from '../support/install.js';

const CONFIG = 'beautifact/config.json';

describe('Prompted init answers', () => {
  it('001-S04-T13.1 «Framework folder is proposed»', async () => {
    // Test 001-S04-T13.1 «Framework folder is proposed»: `beautifact/config.json` has `framework` `"openspec"`, `mode` `"auto"`, and `watch` equal to the OpenSpec watch list. All 17 listed files exist. Exit code 0.
    const { root } = makeRoot();

    const run = await runBfIn(root, ['init'], 'y\nauto\nclaude\ncursor\n');

    expect(readJson(root, CONFIG), CONFIG).toMatchObject({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH });
    for (const file of LISTED_FILES) expect(isPlainFile(root, file), `${file} exists`).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });
});
