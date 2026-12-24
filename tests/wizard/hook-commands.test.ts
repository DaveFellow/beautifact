import { mkdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { installAgents, linesAbout } from '../support/agents.js';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  claudeHookEntry,
  DENY_RULES,
  expectOnlyCommandReplaced,
  makeRoot,
  OPENSPEC_PROJECT,
  readJson,
} from '../support/install.js';
import { OPENSPEC_WATCH, Project, SHARED_CONFIG } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
const CURSOR_HOOKS = '.cursor/hooks.json';
const AGY_HOOKS = '.agents/hooks.json';
/** «A copy» of beautifact in a folder. */
const COPY = 'node_modules/beautifact/dist/bin.js';

const OLD_HOOK = 'npx --no-install bf hook';
const OLD_GUARD = 'npx --no-install bf guard';
const ROOT_HOOK = 'node node_modules/beautifact/dist/bin.js hook';
const ROOT_GUARD = 'node ../node_modules/beautifact/dist/bin.js guard';
const MISSING_COPY_LINE =
  'W-hook beautifact is not in a node_modules folder of this project, so the hooks cannot run; install it in the project';

const claudeEntry = (command: string) => ({ matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command }] });
const cursorToolEntry = (command: string) => ({ matcher: 'Write|StrReplace|Edit', command });
const guardEntry = (command: string) => ({ matcher: 'read_file', hooks: [{ type: 'command', command, timeout: 10 }] });
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const hookWarnings = (run: SplitRun): string[] => run.lines.filter((line) => line.startsWith('W-hook'));

/** Asserts the three hook files hold `claude` for Claude Code, `hook` for Cursor, and `guard` for Antigravity. */
function expectCommands(root: Project, claude: unknown, hook: string, guard: string): void {
  expect(at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), 'Claude hook').toEqual([claude]);
  expect(at(readJson(root, CURSOR_HOOKS), 'hooks'), 'Cursor hooks').toEqual({
    postToolUse: [cursorToolEntry(hook)],
    afterFileEdit: [{ command: hook }],
  });
  expect(at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse'), 'Antigravity hook').toEqual([guardEntry(guard)]);
}

describe('Project copy in hooks', () => {
  it('008-S10-T4.3 «Copy in a parent folder»', async () => {
    // Test 008-S10-T4.3 «Copy in a parent folder»: The Claude hook runs `node` with `${CLAUDE_PROJECT_DIR}/../node_modules/beautifact/dist/bin.js` and `hook`; both Cursor hooks run `node ../node_modules/beautifact/dist/bin.js hook`; the Antigravity hook runs `node ../../node_modules/beautifact/dist/bin.js guard`; no `W-hook` line.
    const { parent, root } = makeRoot();
    parent.write(COPY, '');
    root.write(COPY, '');
    mkdirSync(root.path('app/node_modules'), { recursive: true });
    const app = new Project(root.path('app'), SHARED_CONFIG);

    const run = await installAgents(app, 'claude,cursor,antigravity');

    expectCommands(
      app,
      claudeHookEntry('../node_modules/beautifact'),
      'node ../node_modules/beautifact/dist/bin.js hook',
      'node ../../node_modules/beautifact/dist/bin.js guard',
    );
    expect(hookWarnings(run), 'W-hook lines').toEqual([]);
  });

  it('008-S10-T4.4 «Global command is not used»', async () => {
    // Test 008-S10-T4.4 «Global command is not used»: The three files hold the commands of a copy in the root, exactly one `W-hook` line says to install beautifact in the project, exit 0; with `--agents codex`, no `W-hook` line.
    const { root } = makeRoot();

    const run = await installAgents(root, 'claude,cursor,antigravity');

    expectCommands(root, CLAUDE_HOOK_ENTRY, ROOT_HOOK, ROOT_GUARD);
    expect(hookWarnings(run), 'W-hook lines').toEqual([MISSING_COPY_LINE]);

    const codex = await installAgents(makeRoot().root, 'codex');

    expect(hookWarnings(codex), 'W-hook lines for codex').toEqual([]);
  });
});

describe('Old hooks', () => {
  it('008-S10-T5.1 «Old hook is updated»', async () => {
    // Test 008-S10-T5.1 «Old hook is updated»: `PostToolUse` equals the `echo done` entry, then the Claude entry; the text of `.claude/settings.json` before and after the old command value is unchanged, byte for byte.
    const done = { matcher: 'Bash', hooks: [{ type: 'command', command: 'echo done' }] };
    const settings = {
      model: 'opus',
      permissions: { allow: ['Bash(npm test)'], deny: [...DENY_RULES] },
      hooks: {
        PostToolUse: [done, claudeEntry(OLD_HOOK)],
        Stop: [{ hooks: [{ type: 'command', command: 'echo stop' }] }],
      },
      env: { DEMO: '1' },
    };
    const old = `${JSON.stringify(settings, null, '\t')}\n`.replace(/\n/g, '\r\n');
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CLAUDE_SETTINGS]: old });

    await installAgents(root, 'claude');

    expect(at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), 'PostToolUse').toEqual([done, CLAUDE_HOOK_ENTRY]);
    expectOnlyCommandReplaced(root, CLAUDE_SETTINGS, old, OLD_HOOK);
  });

  it('008-S10-T5.2 «Old hook is updated»', async () => {
    // Test 008-S10-T5.2 «Old hook is updated»: Each new command is there once per event, no old command is left, and the other hooks are unchanged.
    const format = { command: './format.sh' };
    const lint = { matcher: 'run_command', hooks: [{ type: 'command', command: './lint.sh', timeout: 5 }] };
    const cursor = {
      version: 1,
      hooks: {
        postToolUse: [format, cursorToolEntry(OLD_HOOK)],
        afterFileEdit: [{ command: OLD_HOOK }, format],
        stop: [format],
      },
    };
    const antigravity = { beautifact: { PreToolUse: [guardEntry(OLD_GUARD), lint] }, linter: { PreToolUse: [lint] } };
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CURSOR_HOOKS]: json(cursor), [AGY_HOOKS]: json(antigravity) });

    await installAgents(root, 'cursor,antigravity');

    expect(readJson(root, CURSOR_HOOKS), 'Cursor hooks').toEqual({
      version: 1,
      hooks: {
        postToolUse: [format, cursorToolEntry(ROOT_HOOK)],
        afterFileEdit: [{ command: ROOT_HOOK }, format],
        stop: [format],
      },
    });
    expect(readJson(root, AGY_HOOKS), 'Antigravity hooks').toEqual({
      beautifact: { PreToolUse: [guardEntry(ROOT_GUARD), lint] },
      linter: { PreToolUse: [lint] },
    });
  });

  it('008-S10-T5.3 «Old hook is updated»', async () => {
    // Test 008-S10-T5.3 «Old hook is updated»: The new entry is there once; the old one and the one with the moved path are gone; your own `&& echo done` command stays, and so does the `echo mine` command beside the old one.
    const own = claudeEntry(`${OLD_HOOK} && echo done`);
    const moved = claudeEntry('node ../node_modules/beautifact/dist/bin.js hook');
    const mine = claudeEntry('echo mine');
    const old = claudeEntry(OLD_HOOK);
    const shared = { ...old, hooks: [...old.hooks, ...mine.hooks] };
    const settings = { hooks: { PostToolUse: [shared, CLAUDE_HOOK_ENTRY, own, moved] } };
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CLAUDE_SETTINGS]: json(settings), [COPY]: '' });

    await installAgents(root, 'claude');

    const entries = at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse');
    expect(entries, 'PostToolUse').toHaveLength(3);
    expect(entries, 'PostToolUse').toEqual(expect.arrayContaining([CLAUDE_HOOK_ENTRY, own, mine]));
  });

  it('008-S10-T5.4 «Old hook is updated»', async () => {
    // Test 008-S10-T5.4 «Old hook is updated»: `.cursor/hooks.json` keeps its bytes, and one `kept:` line names it for `cursor`.
    const config = { framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, agents: ['claude', 'cursor'] };
    const hooks = json({
      version: 1,
      hooks: { postToolUse: [cursorToolEntry(OLD_HOOK)], afterFileEdit: [{ command: OLD_HOOK }] },
    });
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, 'beautifact/config.json': json(config), [CURSOR_HOOKS]: hooks });

    const run = await installAgents(root, 'claude');

    expect(root.text(CURSOR_HOOKS)).toBe(hooks);
    expect(linesAbout(run, 'kept:', CURSOR_HOOKS)).toEqual([`kept: ${CURSOR_HOOKS} still holds what init added for cursor`]);
  });
});
