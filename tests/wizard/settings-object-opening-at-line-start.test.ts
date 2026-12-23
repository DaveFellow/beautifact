import { describe, expect, it } from 'vitest';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  countOf,
  DENY_RULES,
  FRESH_INSTALL,
  makeRoot,
  onlyInserted,
  OPENSPEC_PROJECT,
  readJson,
  runBfIn,
} from '../support/install.js';

const SETTINGS = '.claude/settings.json';

describe('Settings object that opens at the start of a line', () => {
  it('001-S04-T14.1 «Init keeps what a settings file already holds»', async () => {
    // Test 001-S04-T14.1 «Init keeps what a settings file already holds»: `.claude/settings.json` parses as JSON. The old bytes all appear in their old order. `permissions.allow` is `["Bash(npm test)"]`. `permissions.deny` holds each of the five deny rules exactly once. `hooks.PostToolUse` holds the Claude Code hook entry exactly once. Exit code 0.
    const old = '{"permissions": {\n  "allow": ["Bash(npm test)"]\n}}\n';
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [SETTINGS]: old });

    const run = await runBfIn(root, FRESH_INSTALL);

    const settings = readJson(root, SETTINGS);
    expect(settings, `${SETTINGS} parses as JSON`).toBeDefined();
    expect(onlyInserted(Buffer.from(old), root.bytes(SETTINGS)), 'old bytes stay in order').toBe(true);
    expect(at(settings, 'permissions', 'allow'), 'permissions.allow').toEqual(['Bash(npm test)']);
    for (const rule of DENY_RULES) expect(countOf(at(settings, 'permissions', 'deny'), rule), `deny holds ${rule}`).toBe(1);
    expect(countOf(at(settings, 'hooks', 'PostToolUse'), CLAUDE_HOOK_ENTRY), 'PostToolUse holds the Claude Code hook entry').toBe(1);
    expect(run.code, 'exit code').toBe(0);
  });
});
