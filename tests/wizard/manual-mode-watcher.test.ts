import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { tree } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';
import { HOOK_CONFIG, pause } from '../support/hook.js';
import { whileWatching } from '../support/watcher.js';

const PAGE = pagePathFor('docs/login.md');

describe('Manual mode and the watcher', () => {
  it('001-S03-T6.4 «Manual flags a stale page»', async () => {
    // Test 001-S03-T6.4 «Manual flags a stale page»: the page bytes and `beautifact/history/` are unchanged, and `bf status` lists the page for `docs/login.md` as stale.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, { ...HOOK_CONFIG, mode: 'manual' });
    await build({ root: project.root, files: ['docs/login.md'] });
    const pageBefore = project.bytes(PAGE);
    const historyBefore = tree(project, 'beautifact/history');

    await whileWatching(project, async () => {
      project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));
      await pause(2000);
    });
    const status = await runSplit(project, ['status']);

    expect(project.bytes(PAGE), 'page bytes').toEqual(pageBefore);
    expect(tree(project, 'beautifact/history'), 'beautifact/history/').toEqual(historyBefore);
    const stale = status.out.filter((line) => /stale/i.test(line) && line.includes('docs/login.md') && line.includes(PAGE));
    expect(stale, 'status lines listing the page as stale').toHaveLength(1);
  }, 20_000);
});
