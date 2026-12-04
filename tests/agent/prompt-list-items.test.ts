import { describe, expect, it } from 'vitest';
import { makeProject } from '../support/project.js';
import { blockLines, claudeCall, claudePrompt, HOOK_CONFIG, outsideQuotes, quotedText, runHook } from '../support/hook.js';

/**
 * `## Tasks` with a list whose first item holds a task hint and the text `Add the lockout counter`, with no "done when".
 * A task is a `steps` block (specs.md RF-24), so the hint is `bf:steps`.
 */
const TASKS_SOURCE = `## Tasks
<!-- bf:sec m4q1 -->

- Lockout

  <!-- bf:steps t2n8 -->
  1. Add the lockout counter
- Session
`;

describe('Prompt for a block inside a list item', () => {
  it('001-S03-T2.6 «Subagent gets only the failing lines»', async () => {
    // Test 001-S03-T2.6 «Subagent gets only the failing lines»: the prompt has one block line. It names `task-done-when` and `t2n8`, and its JSON string parses to text that holds `Add the lockout counter`.
    const project = makeProject({ 'docs/login.md': TASKS_SOURCE }, { ...HOOK_CONFIG, practice: ['task-done-when'] });

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));

    const blocks = blockLines(claudePrompt(run));
    expect(blocks, 'block lines').toHaveLength(1);
    const line = blocks[0] ?? '';
    expect(outsideQuotes(line), 'block line outside the quotes').toContain('task-done-when');
    expect(outsideQuotes(line), 'block line outside the quotes').toContain('t2n8');
    expect(quotedText(line), 'JSON string on the block line').toContain('Add the lockout counter');
  });
});
