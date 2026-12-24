import { describe, expect, it } from 'vitest';
import { installAgents } from '../support/agents.js';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  claudeHookEntry,
  countOf,
  DENY_RULES,
  makeRoot,
  OPENSPEC_PROJECT,
  readJson,
} from '../support/install.js';
import { OPENSPEC_WATCH } from '../support/project.js';
import { ANTIGRAVITY_HOOKS, GUARD_ENTRY } from '../support/read-blocks.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
/** «A copy» of beautifact in a folder. */
const COPY = 'node_modules/beautifact/dist/bin.js';
/** `<path>`: the root copy as a Claude Code hook names it. `${CLAUDE_PROJECT_DIR}` is literal text. */
const ROOT_PATH = '${CLAUDE_PROJECT_DIR}/' + COPY;
/** The same for a copy in the configured folder `../shared`. */
const SHARED_PATH = '${CLAUDE_PROJECT_DIR}/../shared/' + COPY;

const doneEntry = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo done' }] };
const mineEntry = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo mine' }] };
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** A hook of your own under `PostToolUse`, with the matcher init uses. */
const ownEntry = (command: string, args: string[]) => ({
  matcher: 'Write|Edit|MultiEdit',
  hooks: [{ type: 'command', command, args }],
});

describe('Relative hooks', () => {
  it('008-S10-T5.15 «Relative hook is updated»', async () => {
    // Test 008-S10-T5.15 «Relative hook is updated»: The file equals its old text, byte for byte, with only that path value replaced by `${CLAUDE_PROJECT_DIR}/../shared/<tail>`.
    const settings = {
      model: 'opus',
      permissions: { allow: ['Bash(npm test)'], deny: [...DENY_RULES] },
      hooks: {
        PostToolUse: [doneEntry, claudeHookEntry(), mineEntry],
        Stop: [{ hooks: [{ type: 'command', command: 'echo stop' }] }],
      },
      env: { DEMO: '1' },
    };
    const old = `${JSON.stringify(settings, null, '\t')}\n`.replace(/\n/g, '\r\n');
    const config = { framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, installDir: '../shared/node_modules/beautifact' };
    const { parent, root } = makeRoot({ ...OPENSPEC_PROJECT, 'beautifact/config.json': json(config), [CLAUDE_SETTINGS]: old });
    parent.write(`shared/${COPY}`, '');

    await installAgents(root, 'claude');

    const expected = old.replace(JSON.stringify(ROOT_PATH), () => JSON.stringify(SHARED_PATH));
    expect(root.bytes(CLAUDE_SETTINGS)?.toString('utf8'), CLAUDE_SETTINGS).toBe(expected);
  });

  it('008-S10-T5.12 «Relative hook is updated»', async () => {
    // Test 008-S10-T5.12 «Relative hook is updated»: All six `PostToolUse` entries and the `PreToolUse` entry are unchanged; the Claude entry and the new guard are each there exactly once; `PostToolUse` has 7 entries and `PreToolUse` has 2.
    const own = [
      ownEntry('bun', [ROOT_PATH, 'hook']),
      ownEntry('node', [ROOT_PATH, 'hook', '--verbose']),
      ownEntry('node', [ROOT_PATH, 'guard']),
      ownEntry('node', ['./' + ROOT_PATH, 'hook']),
      ownEntry('node', [ROOT_PATH + '.bak', 'hook']),
      ownEntry('npx --no-install bf hook', ['--mine']),
    ];
    const ownGuard = {
      matcher: 'read_file',
      hooks: [{ type: 'command', command: 'npx --no-install bf guard', args: ['--mine'], timeout: 10 }],
    };
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      [COPY]: '',
      [CLAUDE_SETTINGS]: json({ hooks: { PostToolUse: own } }),
      [ANTIGRAVITY_HOOKS]: json({ beautifact: { PreToolUse: [ownGuard] } }),
    });

    await installAgents(root, 'claude,antigravity');

    const entries = at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse');
    expect(entries, 'PostToolUse').toHaveLength(7);
    for (const entry of own) expect(countOf(entries, entry), JSON.stringify(entry)).toBe(1);
    expect(countOf(entries, CLAUDE_HOOK_ENTRY), 'the Claude entry').toBe(1);

    const guards = at(readJson(root, ANTIGRAVITY_HOOKS), 'beautifact', 'PreToolUse');
    expect(guards, 'PreToolUse').toHaveLength(2);
    expect(countOf(guards, ownGuard), 'your own guard entry').toBe(1);
    expect(countOf(guards, GUARD_ENTRY), 'the new guard').toBe(1);
  });
});
