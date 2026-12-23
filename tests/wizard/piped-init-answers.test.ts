import { describe, expect, it } from 'vitest';
import { OPENSPEC_WATCH } from '../support/project.js';
import { frameworkMessage, isPlainFile, LISTED_FILES, makeRoot, readJson, runBfIn } from '../support/install.js';

const CONFIG = 'beautifact/config.json';

describe('Piped init answers', () => {
  it('001-S04-T12.1 «Yes flag writes without questions»', async () => {
    // Test 001-S04-T12.1 «Yes flag writes without questions»: no output line holds `[Y/n]` or `[auto]`. `beautifact/config.json` has `framework` `"openspec"`, `mode` `"auto"`, and `watch` equal to the OpenSpec watch list. All 17 listed files exist. Exit code 0.
    const { root } = makeRoot();

    const run = await runBfIn(root, ['init', '--yes'], '');

    expect(run.lines.filter((line) => line.includes('[Y/n]') || line.includes('[auto]')), 'lines holding a question').toEqual([]);
    expect(readJson(root, CONFIG), CONFIG).toMatchObject({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH });
    for (const file of LISTED_FILES) expect(isPlainFile(root, file), `${file} exists`).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });

  it('001-S04-T12.2 «Framework folder is proposed»', async () => {
    // Test 001-S04-T12.2 «Framework folder is proposed»: (a) `beautifact/config.json` has `mode` `"manual"`, its `framework` is not `"openspec"`, its `watch` is not the OpenSpec watch list, and no line holds the OpenSpec framework message. (b) `framework` `"openspec"`, `mode` `"manual"`, and `watch` equal to the OpenSpec watch list. Both exit with code 0.
    const declined = makeRoot().root;
    const accepted = makeRoot().root;

    const no = await runBfIn(declined, ['init'], 'n\nmanual\nclaude\ncursor\n');
    const yes = await runBfIn(accepted, ['init'], 'y\nmanual\nclaude\ncursor\n');

    const noConfig = readJson(declined, CONFIG);
    expect(noConfig, `(a) ${CONFIG}`).toMatchObject({ mode: 'manual' });
    expect(noConfig, `(a) ${CONFIG} framework`).not.toMatchObject({ framework: 'openspec' });
    expect(noConfig, `(a) ${CONFIG} watch`).not.toMatchObject({ watch: OPENSPEC_WATCH });
    expect(no.lines.filter((line) => line.includes(frameworkMessage('OpenSpec'))), '(a) lines holding the OpenSpec message').toEqual([]);
    expect(no.code, '(a) exit code').toBe(0);

    expect(readJson(accepted, CONFIG), `(b) ${CONFIG}`).toMatchObject({ framework: 'openspec', mode: 'manual', watch: OPENSPEC_WATCH });
    expect(yes.code, '(b) exit code').toBe(0);
  });
});
