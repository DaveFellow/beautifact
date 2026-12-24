import { describe, expect, it } from 'vitest';
import { frameworkMessage, FRESH_INSTALL, makeRoot, PATCH_LINE, readJson, runBfIn, SPECKIT_QUESTION } from '../support/install.js';

const SPECKIT_PROJECT = { '.specify/memory/constitution.md': '# Constitution\n' };

describe('Framework detection', () => {
  it('001-S04-T3.2 «Framework folder is proposed»', async () => {
    // Test 001-S04-T3.2 «Framework folder is proposed»: the output holds `Use Spec Kit? [Y/n] `; `beautifact/config.json` has `framework` `"speckit"`, `mode` `"auto"`, and `watch` exactly `["specs/*/{spec,plan,tasks}.md"]`
    const { root } = makeRoot(SPECKIT_PROJECT);

    const run = await runBfIn(root, ['init'], '\n\n\n\n');

    expect(run.lines.join('\n'), 'output').toContain(SPECKIT_QUESTION);
    expect(readJson(root, 'beautifact/config.json'), 'beautifact/config.json').toMatchObject({
      framework: 'speckit',
      mode: 'auto',
      watch: ['specs/*/{spec,plan,tasks}.md'],
    });
  });

  it('001-S04-T3.3 «Init states the files stay untouched»', async () => {
    // Test 001-S04-T3.3 «Init states the files stay untouched»: the output holds the line `beautifact builds never change OpenSpec files, so its commands and validation keep working.`, and the line right after it is `bf patch changes one block, only when you run it.`
    const { root } = makeRoot();

    const run = await runBfIn(root, ['init'], '\n\n\n\n');

    expect(`\n${run.lines.join('\n')}\n`, 'output').toContain(`\n${frameworkMessage('OpenSpec')}\n${PATCH_LINE}\n`);
  });

  it('001-S04-T3.4 «Init states the files stay untouched»', async () => {
    // Test 001-S04-T3.4 «Init states the files stay untouched»: the T3.2 run prints `beautifact builds never change Spec Kit files, so its commands and validation keep working.`; the fresh install prints `beautifact builds never change OpenSpec files, so its commands and validation keep working.`; in both, the line right after it is `bf patch changes one block, only when you run it.`
    const speckit = makeRoot(SPECKIT_PROJECT).root;
    const openspec = makeRoot().root;

    const found = await runBfIn(speckit, ['init'], '\n\n\n\n');
    const flagged = await runBfIn(openspec, FRESH_INSTALL);

    expect(`\n${found.lines.join('\n')}\n`, 'Spec Kit run').toContain(`\n${frameworkMessage('Spec Kit')}\n${PATCH_LINE}\n`);
    expect(`\n${flagged.lines.join('\n')}\n`, 'fresh install').toContain(`\n${frameworkMessage('OpenSpec')}\n${PATCH_LINE}\n`);
  });
});
