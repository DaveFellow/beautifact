import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { claudeCall, expectNoAgentOutput, HOOK_CONFIG, runHook } from '../support/hook.js';

const SESSION_SOURCE = '## Session timeout\n<!-- bf:sec x8r5 -->\n';

describe('Hook and the watch list patterns', () => {
  it('001-S03-T1.8 «Watched write rebuilds with no agent output»', async () => {
    // Test 001-S03-T1.8 «Watched write rebuilds with no agent output»: `beautifact/docs/notes.html` exists and holds `x8r5`, and there is no agent output.
    const project = makeProject({ 'notes.md': SESSION_SOURCE }, { ...HOOK_CONFIG, watch: ['*.md'] });

    const run = await runHook(project, claudeCall(project.path('notes.md')));

    expect(project.text(pagePathFor('notes.md')) ?? '', `${pagePathFor('notes.md')} holds x8r5`).toContain('x8r5');
    expectNoAgentOutput(run);
  });

  it('001-S03-T1.9 «Watched write rebuilds with no agent output»', async () => {
    // Test 001-S03-T1.9 «Watched write rebuilds with no agent output»: the page holds `30 min` and not `15 min`, and there is no agent output.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, { ...HOOK_CONFIG, watch: ['docs/*.md', 'notes/*.md'] });
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));

    const html = project.text(pagePathFor('docs/login.md')) ?? '';
    expect(html, 'page').toContain('30 min');
    expect(html, 'page').not.toContain('15 min');
    expectNoAgentOutput(run);
  });
});
