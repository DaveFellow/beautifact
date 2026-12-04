import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { tree } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';
import { claudeCall, cursorCall, cursorEdit, expectNoAgentOutput, HOOK_CONFIG, MUST_TASK_CONFIG, runHook, SOURCE_P } from '../support/hook.js';

const PAGE = pagePathFor('docs/login.md');

describe('Auto and manual modes', () => {
  it('001-S03-T6.1 «Auto rebuilds a watched write»', async () => {
    // Test 001-S03-T6.1 «Auto rebuilds a watched write»: each time, the page holds `30 min` and not `15 min`
    for (const tool of ['Write', 'Edit', 'MultiEdit']) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
      await build({ root: project.root, files: ['docs/login.md'] });
      project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

      await runHook(project, claudeCall(project.path('docs/login.md'), tool));

      const html = project.text(PAGE) ?? '';
      expect(html, `page holds 30 min (${tool})`).toContain('30 min');
      expect(html, `page holds 15 min (${tool})`).not.toContain('15 min');
    }
  });

  it('001-S03-T6.2 «Auto rebuilds a watched write»', async () => {
    // Test 001-S03-T6.2 «Auto rebuilds a watched write»: each time, the page holds `30 min`, and no agent output
    const calls: [string, (path: string) => string][] = [
      ['Cursor edit', cursorEdit],
      ['Cursor call Write', (path) => cursorCall(path, 'Write')],
      ['Cursor call StrReplace', (path) => cursorCall(path, 'StrReplace')],
      ['Cursor call Edit', (path) => cursorCall(path, 'Edit')],
    ];
    for (const [label, call] of calls) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
      await build({ root: project.root, files: ['docs/login.md'] });
      project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

      const run = await runHook(project, call(project.path('docs/login.md')));

      expect(project.text(PAGE) ?? '', `page holds 30 min (${label})`).toContain('30 min');
      expectNoAgentOutput(run, label);
    }
  });

  it('001-S03-T6.3 «Manual flags a stale page»', async () => {
    // Test 001-S03-T6.3 «Manual flags a stale page»: the hook gives no agent output, and prints no prompt; the page bytes and `beautyfact/history/` are unchanged by the hook; `bf status` lists the page for `docs/login.md` as stale
    const project = makeProject({ 'docs/login.md': SOURCE_P }, { ...MUST_TASK_CONFIG, mode: 'manual' });
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write('docs/login.md', SOURCE_P.replace('15 min', '30 min'));
    const pageBefore = project.bytes(PAGE);
    const historyBefore = tree(project, 'beautyfact/history');

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));
    const status = await runSplit(project, ['status']);

    expectNoAgentOutput(run);
    expect(project.bytes(PAGE), 'page bytes').toEqual(pageBefore);
    expect(tree(project, 'beautyfact/history'), 'beautyfact/history/').toEqual(historyBefore);
    const stale = status.out.filter((line) => /stale/i.test(line) && line.includes('docs/login.md') && line.includes(PAGE));
    expect(stale, 'status lines listing the page as stale').toHaveLength(1);
  });
});
