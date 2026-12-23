import { describe, expect, it } from 'vitest';
import { frameworkMessage, FRESH_INSTALL, makeRoot, readJson, runBfIn, SPECKIT_QUESTION } from '../support/install.js';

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
    // Test 001-S04-T3.3 «Init states the files stay untouched»: the output holds the line `beautifact never changes OpenSpec files, so its commands and validation keep working.`
    const { root } = makeRoot();

    const run = await runBfIn(root, ['init'], '\n\n\n\n');

    expect(run.lines.some((line) => line.includes(frameworkMessage('OpenSpec'))), `output holds «${frameworkMessage('OpenSpec')}»`).toBe(true);
  });

  it('001-S04-T3.4 «Init states the files stay untouched»', async () => {
    // Test 001-S04-T3.4 «Init states the files stay untouched»: the T3.2 run prints `beautifact never changes Spec Kit files, so its commands and validation keep working.`; the fresh install prints `beautifact never changes OpenSpec files, so its commands and validation keep working.`
    const speckit = makeRoot(SPECKIT_PROJECT).root;
    const openspec = makeRoot().root;

    const found = await runBfIn(speckit, ['init'], '\n\n\n\n');
    const flagged = await runBfIn(openspec, FRESH_INSTALL);

    expect(found.lines.some((line) => line.includes(frameworkMessage('Spec Kit'))), 'Spec Kit run prints the Spec Kit message').toBe(true);
    expect(flagged.lines.some((line) => line.includes(frameworkMessage('OpenSpec'))), 'fresh install prints the OpenSpec message').toBe(true);
  });
});
