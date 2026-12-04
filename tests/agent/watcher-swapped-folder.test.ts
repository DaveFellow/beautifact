import { renameSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { HOOK_CONFIG, pause, waitFor } from '../support/hook.js';
import { whileWatching, writeFromAnotherProcess } from '../support/watcher.js';

describe('File watcher: a watched folder swapped for another', () => {
  it('001-S03-T4.13 «Archive is rebuilt by the watcher»', async () => {
    // Test 001-S03-T4.13 «Archive is rebuilt by the watcher»: within `2 s`, `beautyfact/docs/docs/specs/plan.html` holds `x8r5`. `beautyfact/docs/docs/specs/login.html` holds `30 min` and not `15 min`.
    const project = makeProject(
      { 'docs/specs/login.md': LOGIN_SOURCE, 'tmp/specs/plan.md': '## Session timeout\n<!-- bf:sec x8r5 -->\n' },
      { ...HOOK_CONFIG, watch: ['docs/**/*.md'] },
    );
    await build({ root: project.root, files: ['docs/specs/login.md'] });
    const planPage = pagePathFor('docs/specs/plan.md');
    const loginPage = pagePathFor('docs/specs/login.md');

    await whileWatching(project, async () => {
      renameSync(project.path('docs/specs'), project.path('old-specs'));
      renameSync(project.path('tmp/specs'), project.path('docs/specs'));
      await pause(500);
      writeFromAnotherProcess(project.path('docs/specs/login.md'), LOGIN_SOURCE.replace('15 min', '30 min'));

      const rebuilt = await waitFor(() => {
        const login = project.text(loginPage) ?? '';
        return (project.text(planPage)?.includes('x8r5') ?? false) && login.includes('30 min') && !login.includes('15 min');
      });
      expect(project.text(planPage) ?? '', `${planPage} within 2 s`).toContain('x8r5');
      const login = project.text(loginPage) ?? '';
      expect(rebuilt && login.includes('30 min'), `${loginPage} holds 30 min within 2 s`).toBe(true);
      expect(login, `${loginPage} after the rewrite`).not.toContain('15 min');
    });
  }, 20_000);
});
