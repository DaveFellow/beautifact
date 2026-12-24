import { describe, expect, it } from 'vitest';
import { installAgents } from '../support/agents.js';
import { at, makeRoot, OPENSPEC_PROJECT, readJson } from '../support/install.js';
import { OPENSPEC_WATCH } from '../support/project.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
const CURSOR_HOOKS = '.cursor/hooks.json';
const AGY_HOOKS = '.agents/hooks.json';
const CONFIG = 'beautifact/config.json';
/** «A copy» of beautifact in a folder. */
const COPY = 'node_modules/beautifact/dist/bin.js';

/** An absolute folder, on every platform, that holds no copy. */
const INSTALL_DIR = '/bf-no-such-folder/tools/node_modules/beautifact';
const TARGET = `${INSTALL_DIR}/dist/bin.js`;
const MISSING_COPY_LINE =
  'W-hook beautifact is not in a node_modules folder of this project, so the hooks cannot run; install it in the project';

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

describe('Project copy in hooks: an absolute configured folder', () => {
  it('008-S10-T4.19 «Configured folder»', async () => {
    // Test 008-S10-T4.19 «Configured folder»: Claude arg `/bf-no-such-folder/tools/node_modules/beautifact/dist/bin.js`; Cursor `node /bf-no-such-folder/tools/node_modules/beautifact/dist/bin.js hook`; Antigravity the same with `guard`; the only `W-` line is the missing-copy `W-hook` line; exit 0.
    const config = json({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, installDir: INSTALL_DIR });
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: config, [COPY]: '' });

    const run = await installAgents(root, 'claude,cursor,antigravity');

    expect(at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), 'Claude hook').toEqual([
      { matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command: 'node', args: [TARGET, 'hook'] }] },
    ]);
    const hook = `node ${TARGET} hook`;
    expect(at(readJson(root, CURSOR_HOOKS), 'hooks'), 'Cursor hooks').toEqual({
      postToolUse: [{ matcher: 'Write|StrReplace|Edit', command: hook }],
      afterFileEdit: [{ command: hook }],
    });
    expect(at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse'), 'Antigravity hook').toEqual([
      { matcher: 'read_file', hooks: [{ type: 'command', command: `node ${TARGET} guard`, timeout: 10 }] },
    ]);
    expect(
      run.lines.filter((line) => line.startsWith('W-')),
      'W- lines',
    ).toEqual([MISSING_COPY_LINE]);
    expect(run.code, 'exit code').toBe(0);
  });
});
