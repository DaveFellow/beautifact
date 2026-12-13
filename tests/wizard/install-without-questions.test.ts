import { describe, expect, it } from 'vitest';
import { OPENSPEC_WATCH, SHARED_CONFIG } from '../support/project.js';
import { at, CLAUDE_HOOK_ENTRY, countOf, CURSOR_HOOKS, FRESH_INSTALL, makeRoot, readJson, runBfIn } from '../support/install.js';

describe('Install without questions', () => {
  it('001-S04-T4.2 «Yes flag writes without questions»', async () => {
    // Test 001-S04-T4.2 «Yes flag writes without questions»: `beautifact/config.json` parses as JSON and holds `framework` `"openspec"` and `mode` `"manual"`; `practice` exactly `["must-task", "task-done-when", "removed-reason"]`; `watch` equal to the OpenSpec watch list; the types `req` and `ac` as in the `specs.md` §7 config, plus `sec` (tag `section`), `steps` (tag `ol`), and `diagram` (tag `figure`)
    const { root } = makeRoot();

    await runBfIn(root, ['init', '--framework', 'openspec', '--mode', 'manual', '--yes']);

    const config = readJson(root, 'beautifact/config.json');
    expect(config, 'beautifact/config.json').toMatchObject({
      framework: 'openspec',
      mode: 'manual',
      practice: ['must-task', 'task-done-when', 'removed-reason'],
      watch: OPENSPEC_WATCH,
    });
    expect(at(config, 'types', 'req'), 'type req').toEqual(SHARED_CONFIG.types.req);
    expect(at(config, 'types', 'ac'), 'type ac').toEqual(SHARED_CONFIG.types.ac);
    expect(at(config, 'types', 'sec', 'tag'), 'type sec tag').toBe('section');
    expect(at(config, 'types', 'steps', 'tag'), 'type steps tag').toBe('ol');
    expect(at(config, 'types', 'diagram', 'tag'), 'type diagram tag').toBe('figure');
  });

  it('001-S04-T4.3 «Yes flag writes without questions»', async () => {
    // Test 001-S04-T4.3 «Yes flag writes without questions»: `.claude/settings.json` has `hooks.PostToolUse` holding the Claude Code hook entry exactly once; `.cursor/hooks.json` parses to exactly the Cursor hooks object
    const { root } = makeRoot();

    await runBfIn(root, FRESH_INSTALL);

    const settings = readJson(root, '.claude/settings.json');
    expect(countOf(at(settings, 'hooks', 'PostToolUse'), CLAUDE_HOOK_ENTRY), 'Claude Code hook entries in hooks.PostToolUse').toBe(1);
    expect(readJson(root, '.cursor/hooks.json'), '.cursor/hooks.json').toEqual(CURSOR_HOOKS);
  });
});
