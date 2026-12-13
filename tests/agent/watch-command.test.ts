// `bf watch` runs in this test's own process and has no stop handle, so it lives alone in this file.
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';
import { HOOK_CONFIG, waitFor } from '../support/hook.js';
import { writeFromAnotherProcess } from '../support/watcher.js';

const PAGE = pagePathFor('docs/login.md');

describe('The bf watch command', () => {
  it('001-S03-T4.7 «Archive is rebuilt by the watcher»', async () => {
    // Test 001-S03-T4.7 «Archive is rebuilt by the watcher»: the command prints `watching for writes, press Ctrl+C to stop`. Within `2 s`, `beautifact/docs/docs/login.html` holds `30 min` and not `15 min`.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    await build({ root: project.root, files: ['docs/login.md'] });

    const run = await runSplit(project, ['watch']);
    expect(run.out).toContain('watching for writes, press Ctrl+C to stop');
    writeFromAnotherProcess(project.path('docs/login.md'), LOGIN_SOURCE.replace('15 min', '30 min'));

    const rebuilt = await waitFor(() => {
      const html = project.text(PAGE) ?? '';
      return html.includes('30 min') && !html.includes('15 min');
    });
    expect(rebuilt, `${PAGE} holds 30 min and not 15 min within 2 s`).toBe(true);
  }, 20_000);
});
