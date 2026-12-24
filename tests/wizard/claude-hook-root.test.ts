import { describe, expect, it } from 'vitest';
import { installAgents, linesAbout } from '../support/agents.js';
import { claudeCall, runAsClaudeCode, writtenClaudeHook } from '../support/hook.js';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  claudeHookEntry,
  countOf,
  DENY_RULES,
  expectOnlyCommandReplaced,
  makeRoot,
  OPENSPEC_PROJECT,
  readJson,
} from '../support/install.js';
import { OPENSPEC_WATCH } from '../support/project.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
/** «A copy» of beautifact in a folder. */
const COPY = 'node_modules/beautifact/dist/bin.js';

/** The Claude Code hook command an earlier version wrote, relative to the current folder. */
const RELATIVE_HOOK = 'node node_modules/beautifact/dist/bin.js hook';

const relativeEntry = { matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command: RELATIVE_HOOK }] };
const doneEntry = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo done' }] };
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
const claudeHooks = (...entries: unknown[]): string => json({ hooks: { PostToolUse: entries } });
const marking = (marker: string): string => `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'ran');\n`;

describe('Project copy in hooks', () => {
  it('008-S10-T4.7 «Copy inside a subfolder is not run»', async () => {
    // Test 008-S10-T4.7 «Copy inside a subfolder is not run»: The marker of the root copy exists, and the marker of the subfolder copy does not.
    const { parent, root } = makeRoot();
    root.write(COPY, marking(parent.path('root-copy-ran')));
    root.write(`packages/app/${COPY}`, marking(parent.path('app-copy-ran')));
    await installAgents(root, 'claude');

    runAsClaudeCode(writtenClaudeHook(root), root, root.path('packages/app'), claudeCall(root.path('openspec/project.md')));

    expect(parent.text('root-copy-ran'), 'the marker of the root copy').toBe('ran');
    expect(parent.text('app-copy-ran'), 'the marker of the subfolder copy').toBeUndefined();
  }, 60_000);
});

describe('Relative hooks', () => {
  it('008-S10-T5.8 «Relative hook is updated»', async () => {
    // Test 008-S10-T5.8 «Relative hook is updated»: `PostToolUse` equals the `echo done` entry, then the Claude entry; the text before and after the old command value is unchanged, byte for byte; the second run leaves the same bytes.
    const settings = {
      model: 'opus',
      permissions: { allow: ['Bash(npm test)'], deny: [...DENY_RULES] },
      hooks: {
        PostToolUse: [doneEntry, relativeEntry],
        Stop: [{ hooks: [{ type: 'command', command: 'echo stop' }] }],
      },
      env: { DEMO: '1' },
    };
    const old = `${JSON.stringify(settings, null, '\t')}\n`.replace(/\n/g, '\r\n');
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [COPY]: '', [CLAUDE_SETTINGS]: old });

    await installAgents(root, 'claude');

    expect(at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), 'PostToolUse').toEqual([doneEntry, CLAUDE_HOOK_ENTRY]);
    expectOnlyCommandReplaced(root, CLAUDE_SETTINGS, old, RELATIVE_HOOK);
    const first = root.bytes(CLAUDE_SETTINGS);

    await installAgents(root, 'claude');

    expect(root.bytes(CLAUDE_SETTINGS), 'bytes after the second run').toEqual(first);
  });

  it('008-S10-T5.9 «Relative hook is updated»', async () => {
    // Test 008-S10-T5.9 «Relative hook is updated»: Your own `node` entry is unchanged, the Claude entry for the root copy is there exactly once, and nothing else is in the list.
    const own = {
      matcher: 'Write|Edit|MultiEdit',
      hooks: [{ type: 'command', command: 'node', args: ['${CLAUDE_PROJECT_DIR}/tools/fmt.js', 'hook'] }],
    };
    const moved = claudeHookEntry('../node_modules/beautifact');
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [COPY]: '', [CLAUDE_SETTINGS]: claudeHooks(own, moved, relativeEntry) });

    await installAgents(root, 'claude');

    const entries = at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse');
    expect(entries, 'PostToolUse').toHaveLength(2);
    expect(countOf(entries, own), 'your own entry').toBe(1);
    expect(countOf(entries, CLAUDE_HOOK_ENTRY), 'the Claude entry').toBe(1);
  });

  it('008-S10-T5.10 «Relative hook is updated»', async () => {
    // Test 008-S10-T5.10 «Relative hook is updated»: `.claude/settings.json` keeps its bytes, and one line reads `kept: .claude/settings.json still holds what init added for claude`.
    const config = { framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, agents: ['claude', 'cursor'] };
    const settings = claudeHooks(CLAUDE_HOOK_ENTRY);
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, 'beautifact/config.json': json(config), [CLAUDE_SETTINGS]: settings });

    const run = await installAgents(root, 'cursor');

    expect(root.text(CLAUDE_SETTINGS)).toBe(settings);
    expect(linesAbout(run, 'kept:', CLAUDE_SETTINGS)).toEqual([`kept: ${CLAUDE_SETTINGS} still holds what init added for claude`]);
  });
});
