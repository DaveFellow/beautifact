import { describe, expect, it } from 'vitest';
import { OPENSPEC_WATCH } from '../support/project.js';
import { at, CLAUDE_HOOK_ENTRY, countOf, CURSOR_HOOKS, FRESH_INSTALL, makeRoot, readJson, runBfIn } from '../support/install.js';

describe('Install without questions', () => {
  it('001-S04-T4.2 «Yes flag writes without questions»', async () => {
    // Test 001-S04-T4.2 «Yes flag writes without questions»: `beautifact/config.json` parses as JSON and holds `framework` `"openspec"`, `mode` `"manual"`, and `watch` equal to the OpenSpec watch list; it has no `types` key and no `practice` key
    const { root } = makeRoot();

    await runBfIn(root, ['init', '--framework', 'openspec', '--mode', 'manual', '--yes']);

    const config = readJson(root, 'beautifact/config.json');
    expect(config, 'beautifact/config.json').toMatchObject({
      framework: 'openspec',
      mode: 'manual',
      watch: OPENSPEC_WATCH,
    });
    expect(config, 'types').not.toHaveProperty('types');
    expect(config, 'practice').not.toHaveProperty('practice');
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
