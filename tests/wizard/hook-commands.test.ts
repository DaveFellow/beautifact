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
import { OPENSPEC_WATCH, type Project } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
const CURSOR_HOOKS = '.cursor/hooks.json';
const AGY_HOOKS = '.agents/hooks.json';
const CONFIG = 'beautifact/config.json';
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
const THREE_AGENTS = 'claude,cursor,antigravity';
/** A config that names `installDir`, as the project holds it before init runs. */
const configWith = (installDir: unknown): string => json({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, installDir });
/** A `node` hook of Claude Code whose first argument is `path`. */
const argsEntry = (path: string) => ({
  matcher: 'Write|Edit|MultiEdit',
  hooks: [{ type: 'command', command: 'node', args: [path, 'hook'] }],
});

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
  it('008-S10-T4.4 «Global command is not used»', async () => {
    // Test 008-S10-T4.4 «Global command is not used»: The three files hold the commands of a copy in the root, exactly one `W-hook` line says to install beautifact in the project, exit 0; with `--agents codex`, no `W-hook` line.
    const { root } = makeRoot();

    const run = await installAgents(root, 'claude,cursor,antigravity');

    expectCommands(root, CLAUDE_HOOK_ENTRY, ROOT_HOOK, ROOT_GUARD);
    expect(hookWarnings(run), 'W-hook lines').toEqual([MISSING_COPY_LINE]);

    const codex = await installAgents(makeRoot().root, 'codex');

    expect(hookWarnings(codex), 'W-hook lines for codex').toEqual([]);
  });

  it('008-S10-T4.11 «Configured folder»', async () => {
    // Test 008-S10-T4.11 «Configured folder»: Claude arg `${CLAUDE_PROJECT_DIR}/../shared(x86)/<tail>`, unquoted; Cursor `node "../shared(x86)/<tail>" hook`; Antigravity `node "../../shared(x86)/<tail>" guard`; no `W-hook` line; `installDir` is still in the config; the second run leaves the bytes of the three hook files.
    const { parent, root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: configWith('../shared(x86)/node_modules/beautifact'), [COPY]: '' });
    parent.write(`shared(x86)/${COPY}`, '');

    const run = await installAgents(root, THREE_AGENTS);

    expectCommands(
      root,
      claudeHookEntry('../shared(x86)/node_modules/beautifact'),
      `node "../shared(x86)/${COPY}" hook`,
      `node "../../shared(x86)/${COPY}" guard`,
    );
    expect(hookWarnings(run), 'W-hook lines').toEqual([]);
    expect(at(readJson(root, CONFIG), 'installDir'), 'installDir in the config').toBe('../shared(x86)/node_modules/beautifact');
    const files = [CLAUDE_SETTINGS, CURSOR_HOOKS, AGY_HOOKS];
    const first = files.map((path) => root.bytes(path));

    await installAgents(root, THREE_AGENTS);

    expect(files.map((path) => root.bytes(path)), 'the three hook files after the second run').toEqual(first);
  });

  it('008-S10-T4.12 «Configured folder»', async () => {
    // Test 008-S10-T4.12 «Configured folder»: Claude arg `${CLAUDE_PROJECT_DIR}/tools/bf/<tail>`; Cursor `node tools/bf/<tail> hook`; Antigravity `node ../tools/bf/<tail> guard`; no quotes, and no `W-hook` line.
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: configWith('tools\\bf\\node_modules\\beautifact'), [`tools/bf/${COPY}`]: '' });

    const run = await installAgents(root, THREE_AGENTS);

    expectCommands(root, claudeHookEntry('tools/bf/node_modules/beautifact'), `node tools/bf/${COPY} hook`, `node ../tools/bf/${COPY} guard`);
    expect(hookWarnings(run), 'W-hook lines').toEqual([]);
  });

  it('008-S10-T4.13 «Configured folder»', async () => {
    // Test 008-S10-T4.13 «Configured folder»: With `<abs>` as that path written with `/`, Claude arg `<abs>/<tail>`, unquoted; Cursor `node "<abs>/<tail>" hook`; Antigravity `node "<abs>/<tail>" guard`; exactly one `W-hook` line, the missing-copy line; exit 0.
    const installDir =
      process.platform === 'win32'
        ? 'C:\\bf José (x86)\\tools\\node_modules\\beautifact'
        : '/bf José (x86)/tools/node_modules/beautifact';
    const target = `${installDir.replaceAll('\\', '/')}/dist/bin.js`;
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: configWith(installDir), [COPY]: '' });

    const run = await installAgents(root, THREE_AGENTS);

    expectCommands(root, argsEntry(target), `node "${target}" hook`, `node "${target}" guard`);
    expect(hookWarnings(run), 'W-hook lines').toEqual([MISSING_COPY_LINE]);
  });

  it('008-S10-T4.14 «Copy in a parent folder is not used»', async () => {
    // Test 008-S10-T4.14 «Copy in a parent folder is not used»: The three files hold the root commands, exactly one `W-hook` line is the missing-copy line, and the marker does not exist.
    const { parent, root } = makeRoot();
    const marker = JSON.stringify(parent.path('parent-copy-ran'));
    parent.write(COPY, `require('node:fs').writeFileSync(${marker}, 'ran');\n`);

    const run = await installAgents(root, THREE_AGENTS);
    runAsClaudeCode(writtenClaudeHook(root), root, root.root, claudeCall(root.path('openspec/project.md')));

    expectCommands(root, CLAUDE_HOOK_ENTRY, ROOT_HOOK, ROOT_GUARD);
    expect(hookWarnings(run), 'W-hook lines').toEqual([MISSING_COPY_LINE]);
    expect(parent.text('parent-copy-ran'), 'the marker of the parent copy').toBeUndefined();
  }, 60_000);

  it('008-S10-T4.15 «Unusable configured folder»', async () => {
    // Test 008-S10-T4.15 «Unusable configured folder»: Each run prints exactly one `W-` line, which names `installDir`; the three files hold exactly the root commands; exit 0.
    const unusable: unknown[] = ['tools; del x', 'tools"x', '$HOME/x', '%TEMP%', 'tools&x', 'tools\n', '', 42, null];

    for (const installDir of unusable) {
      const label = `installDir ${JSON.stringify(installDir)}`;
      const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: configWith(installDir), [COPY]: '' });

      const run = await installAgents(root, THREE_AGENTS);

      const warnings = run.lines.filter((line) => line.startsWith('W-'));
      expect(warnings, `W- lines for ${label}`).toHaveLength(1);
      expect(warnings[0], `the W- line for ${label}`).toContain('installDir');
      expectCommands(root, CLAUDE_HOOK_ENTRY, ROOT_HOOK, ROOT_GUARD);
    }
  }, 60_000);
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

  it('008-S10-T5.13 «Old hook is updated»', async () => {
    // Test 008-S10-T5.13 «Old hook is updated»: Each list holds exactly two entries: your own, unchanged, and the new one, `node tools/<tail> hook` or `node ../tools/<tail> guard`.
    const olds = (name: string, root: string): string[] => [
      root,
      `node "../../old (x86)/${COPY}" ${name}`,
      `node "C:/old tools/${COPY}" ${name}`,
      `node /opt/old/${COPY} ${name}`,
    ];
    const own = (name: string): string => `node "../old tools/${COPY}" ${name} --verbose`;
    const hooks = [...olds('hook', ROOT_HOOK), own('hook')];
    const cursor = {
      version: 1,
      hooks: { postToolUse: hooks.map(cursorToolEntry), afterFileEdit: hooks.map((command) => ({ command })) },
    };
    const antigravity = { beautifact: { PreToolUse: [...olds('guard', ROOT_GUARD), own('guard')].map(guardEntry) } };
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      [CONFIG]: configWith('tools/node_modules/beautifact'),
      [`tools/${COPY}`]: '',
      [CURSOR_HOOKS]: json(cursor),
      [AGY_HOOKS]: json(antigravity),
    });

    await installAgents(root, 'cursor,antigravity');

    const hook = `node tools/${COPY} hook`;
    const lists: [string, unknown, unknown, unknown][] = [
      ['postToolUse', at(readJson(root, CURSOR_HOOKS), 'hooks', 'postToolUse'), cursorToolEntry(own('hook')), cursorToolEntry(hook)],
      ['afterFileEdit', at(readJson(root, CURSOR_HOOKS), 'hooks', 'afterFileEdit'), { command: own('hook') }, { command: hook }],
      [
        'PreToolUse',
        at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse'),
        guardEntry(own('guard')),
        guardEntry(`node ../tools/${COPY} guard`),
      ],
    ];
    for (const [name, list, mine, added] of lists) {
      expect(list, name).toHaveLength(2);
      expect(countOf(list, mine), `${name}: your own entry`).toBe(1);
      expect(countOf(list, added), `${name}: the new entry`).toBe(1);
    }
  });

  it('008-S10-T5.14 «Old hook is updated»', async () => {
    // Test 008-S10-T5.14 «Old hook is updated»: `PostToolUse` holds exactly two entries: your own, unchanged, and the Claude entry for the root copy.
    const olds = ['${CLAUDE_PROJECT_DIR}/../old (x86)/' + COPY, `C:/old tools/${COPY}`, `/opt/old/${COPY}`].map(argsEntry);
    const own = argsEntry('C:/old tools/fmt.js');
    const settings = json({ hooks: { PostToolUse: [...olds, own] } });
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [COPY]: '', [CLAUDE_SETTINGS]: settings });

    await installAgents(root, 'claude');

    const entries = at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse');
    expect(entries, 'PostToolUse').toHaveLength(2);
    expect(countOf(entries, own), 'your own entry').toBe(1);
    expect(countOf(entries, CLAUDE_HOOK_ENTRY), 'the Claude entry').toBe(1);
  });
});
