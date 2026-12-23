import { describe, expect, it } from 'vitest';
import { isPlainFile, LISTED_FILES, makeRoot, readJson, runBfIn } from '../support/install.js';

const CONFIG = 'beautifact/config.json';

describe('Init flags without a framework folder', () => {
  it('001-S04-T13.2 «Yes flag writes without questions»', async () => {
    // Test 001-S04-T13.2 «Yes flag writes without questions»: (a) `beautifact/config.json` has `framework` `"speckit"`, `mode` `"auto"`, and `watch` exactly `["specs/*/{spec,plan,tasks}.md"]`, and all 17 listed files exist. (b) `beautifact/config.json` has no `framework` key, `mode` `"manual"`, and `watch` `[]`, and all 17 listed files exist. Both exit with code 0.
    const speckit = makeRoot({}).root;
    const none = makeRoot({}).root;

    const a = await runBfIn(speckit, ['init', '--framework', 'speckit', '--mode', 'auto', '--yes']);
    const b = await runBfIn(none, ['init', '--framework', 'none', '--mode', 'manual', '--yes']);

    const aConfig = readJson(speckit, CONFIG);
    expect(aConfig, `(a) ${CONFIG}`).toMatchObject({ framework: 'speckit', mode: 'auto' });
    expect((aConfig as { watch?: unknown } | undefined)?.watch, `(a) ${CONFIG} watch`).toEqual(['specs/*/{spec,plan,tasks}.md']);
    for (const file of LISTED_FILES) expect(isPlainFile(speckit, file), `(a) ${file} exists`).toBe(true);
    expect(a.code, '(a) exit code').toBe(0);

    const bConfig = readJson(none, CONFIG);
    expect(bConfig, `(b) ${CONFIG}`).toMatchObject({ mode: 'manual' });
    expect(bConfig, `(b) ${CONFIG} has no framework key`).not.toHaveProperty('framework');
    expect((bConfig as { watch?: unknown } | undefined)?.watch, `(b) ${CONFIG} watch`).toEqual([]);
    for (const file of LISTED_FILES) expect(isPlainFile(none, file), `(b) ${file} exists`).toBe(true);
    expect(b.code, '(b) exit code').toBe(0);
  });
});
