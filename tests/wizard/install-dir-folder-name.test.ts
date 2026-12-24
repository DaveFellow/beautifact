import { describe, expect, it } from 'vitest';
import { installAgents, linesAbout } from '../support/agents.js';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  claudeHookEntry,
  countOf,
  isRecord,
  makeRoot,
  OPENSPEC_PROJECT,
  readJson,
} from '../support/install.js';
import { OPENSPEC_WATCH, type Project } from '../support/project.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
const CURSOR_HOOKS = '.cursor/hooks.json';
const AGY_HOOKS = '.agents/hooks.json';
const CONFIG = 'beautifact/config.json';
/** `<bin>`: the entry point inside a beautifact folder. */
const BIN = 'dist/bin.js';
/** «A copy» of beautifact in a folder. */
const COPY = `node_modules/beautifact/${BIN}`;
const THREE_AGENTS = 'claude,cursor,antigravity';

const ROOT_HOOK = `node ${COPY} hook`;
const ROOT_GUARD = `node ../${COPY} guard`;

const cursorToolEntry = (command: string) => ({ matcher: 'Write|StrReplace|Edit', command });
const guardEntry = (command: string) => ({ matcher: 'read_file', hooks: [{ type: 'command', command, timeout: 10 }] });
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
/** A config that names `installDir`, as the project holds it before init runs. */
const configWith = (installDir: string): string => json({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, installDir });
/** A `node` hook of Claude Code whose first argument is `path`. */
const argsEntry = (path: string) => ({
  matcher: 'Write|Edit|MultiEdit',
  hooks: [{ type: 'command', command: 'node', args: [path, 'hook'] }],
});
/** A Cursor hooks file that holds `command` in both events. */
const cursorFile = (command: string): string =>
  json({ version: 1, hooks: { postToolUse: [cursorToolEntry(command)], afterFileEdit: [{ command }] } });

/** Asserts the three hook files hold `claude` for Claude Code, `hook` for Cursor, and `guard` for Antigravity. */
function expectCommands(root: Project, claude: unknown, hook: string, guard: string, label: string): void {
  expect(at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), `Claude hook ${label}`).toEqual([claude]);
  expect(at(readJson(root, CURSOR_HOOKS), 'hooks'), `Cursor hooks ${label}`).toEqual({
    postToolUse: [cursorToolEntry(hook)],
    afterFileEdit: [{ command: hook }],
  });
  expect(at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse'), `Antigravity hook ${label}`).toEqual([guardEntry(guard)]);
}

describe('Project copy in hooks: installDir names the beautifact folder', () => {
  it('008-S10-T4.20 «Configured folder»', async () => {
    // Test 008-S10-T4.20 «Configured folder»: Claude arg `${CLAUDE_PROJECT_DIR}/<installDir>/<bin>`; Cursor `node tools/bf/<bin> hook` and `node "../bf (dev)/<bin>" hook`; Antigravity the same with one more `../` and `guard`; each hook once; no `W-` line; the second run leaves the bytes of the three files.
    const cases: { installDir: string; inside: Record<string, string>; outside: Record<string, string>; hook: string; guard: string }[] = [
      {
        installDir: 'tools/bf',
        inside: { [`tools/bf/${BIN}`]: '' },
        outside: {},
        hook: `node tools/bf/${BIN} hook`,
        guard: `node ../tools/bf/${BIN} guard`,
      },
      {
        installDir: '../bf (dev)',
        inside: {},
        outside: { [`bf (dev)/${BIN}`]: '' },
        hook: `node "../bf (dev)/${BIN}" hook`,
        guard: `node "../../bf (dev)/${BIN}" guard`,
      },
    ];

    for (const { installDir, inside, outside, hook, guard } of cases) {
      const label = `for installDir ${JSON.stringify(installDir)}`;
      const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: configWith(installDir), [COPY]: '', ...inside }, outside);

      const run = await installAgents(root, THREE_AGENTS);

      expectCommands(root, claudeHookEntry(installDir), hook, guard, label);
      expect(
        run.lines.filter((line) => line.startsWith('W-')),
        `W- lines ${label}`,
      ).toEqual([]);
      const files = [CLAUDE_SETTINGS, CURSOR_HOOKS, AGY_HOOKS];
      const first = files.map((path) => root.bytes(path));

      await installAgents(root, THREE_AGENTS);

      expect(files.map((path) => root.bytes(path)), `the three hook files after the second run ${label}`).toEqual(first);
    }
  });
});

describe('Old hooks: installDir names the beautifact folder', () => {
  it('008-S10-T5.17 «Old hook is updated»', async () => {
    // Test 008-S10-T5.17 «Old hook is updated»: Each hook list holds exactly one entry, the one with the absolute path.
    const { parent, root } = makeRoot(
      { ...OPENSPEC_PROJECT, [CONFIG]: configWith('../bf (dev)'), [COPY]: '' },
      { [`bf (dev)/${BIN}`]: '' },
    );
    await installAgents(root, THREE_AGENTS);
    expectCommands(
      root,
      claudeHookEntry('../bf (dev)'),
      `node "../bf (dev)/${BIN}" hook`,
      `node "../../bf (dev)/${BIN}" guard`,
      'after the first run',
    );
    const folder = parent.path('bf (dev)');
    const saved = readJson(root, CONFIG);
    root.write(CONFIG, json({ ...(isRecord(saved) ? saved : {}), installDir: folder }));

    await installAgents(root, THREE_AGENTS);

    const target = `${folder.replaceAll('\\', '/')}/${BIN}`;
    expectCommands(root, argsEntry(target), `node "${target}" hook`, `node "${target}" guard`, 'with the absolute path');
  });

  it('008-S10-T5.18 «Old hook is updated»', async () => {
    // Test 008-S10-T5.18 «Old hook is updated»: Each list holds exactly three entries: your own two, unchanged, and the new one for `tools/bf`.
    const others = ['tools/other', 'tools/my-beautifact'];
    const claudeOwn = others.map((folder) => claudeHookEntry(folder));
    const hooks = others.map((folder) => `node ${folder}/${BIN} hook`);
    const guards = others.map((folder) => guardEntry(`node ../${folder}/${BIN} guard`));
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      [CONFIG]: configWith('tools/bf'),
      [`tools/bf/${BIN}`]: '',
      [CLAUDE_SETTINGS]: json({ hooks: { PostToolUse: claudeOwn } }),
      [CURSOR_HOOKS]: json({
        version: 1,
        hooks: { postToolUse: hooks.map(cursorToolEntry), afterFileEdit: hooks.map((command) => ({ command })) },
      }),
      [AGY_HOOKS]: json({ beautifact: { PreToolUse: guards } }),
    });

    await installAgents(root, THREE_AGENTS);

    const hook = `node tools/bf/${BIN} hook`;
    const lists: [string, unknown, unknown[], unknown][] = [
      ['PostToolUse', at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), claudeOwn, claudeHookEntry('tools/bf')],
      ['postToolUse', at(readJson(root, CURSOR_HOOKS), 'hooks', 'postToolUse'), hooks.map(cursorToolEntry), cursorToolEntry(hook)],
      [
        'afterFileEdit',
        at(readJson(root, CURSOR_HOOKS), 'hooks', 'afterFileEdit'),
        hooks.map((command) => ({ command })),
        { command: hook },
      ],
      [
        'PreToolUse',
        at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse'),
        guards,
        guardEntry(`node ../tools/bf/${BIN} guard`),
      ],
    ];
    for (const [name, list, mine, added] of lists) {
      expect(list, name).toHaveLength(3);
      for (const entry of mine) expect(countOf(list, entry), `${name}: your own ${JSON.stringify(entry)}`).toBe(1);
      expect(countOf(list, added), `${name}: the new entry`).toBe(1);
    }
  });

  it('008-S10-T5.19 «Old hook is updated»', async () => {
    // Test 008-S10-T5.19 «Old hook is updated»: The three files hold exactly the root commands, each once.
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      [COPY]: '',
      [CLAUDE_SETTINGS]: json({ hooks: { PostToolUse: [claudeHookEntry('../beautifact')] } }),
      [CURSOR_HOOKS]: cursorFile(`node ../beautifact/${BIN} hook`),
      [AGY_HOOKS]: json({ beautifact: { PreToolUse: [guardEntry(`node ../../beautifact/${BIN} guard`)] } }),
    });

    await installAgents(root, THREE_AGENTS);

    expectCommands(root, CLAUDE_HOOK_ENTRY, ROOT_HOOK, ROOT_GUARD, 'after init');
  });

  it('008-S10-T5.20 «Old hook is updated»', async () => {
    // Test 008-S10-T5.20 «Old hook is updated»: `.cursor/hooks.json` keeps its bytes, and one line reads `kept: .cursor/hooks.json still holds what init added for cursor`.
    const config = { framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, agents: ['claude', 'cursor'] };
    const hooks = cursorFile(`node ../beautifact/${BIN} hook`);
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: json(config), [CURSOR_HOOKS]: hooks });

    const run = await installAgents(root, 'claude');

    expect(root.text(CURSOR_HOOKS), CURSOR_HOOKS).toBe(hooks);
    expect(linesAbout(run, 'kept:', CURSOR_HOOKS)).toEqual([`kept: ${CURSOR_HOOKS} still holds what init added for cursor`]);
  });

  it('008-S10-T5.21 «Old hook is updated»', async () => {
    // Test 008-S10-T5.21 «Old hook is updated»: `.cursor/hooks.json` keeps its bytes, and one line reads `kept: .cursor/hooks.json still holds what init added for cursor`.
    const config = { framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, installDir: 'tools/bf', agents: ['claude', 'cursor'] };
    const hooks = cursorFile(`node tools/bf/${BIN} hook`);
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: json(config), [`tools/bf/${BIN}`]: '', [CURSOR_HOOKS]: hooks });

    const run = await installAgents(root, 'claude');

    expect(root.text(CURSOR_HOOKS), CURSOR_HOOKS).toBe(hooks);
    expect(linesAbout(run, 'kept:', CURSOR_HOOKS)).toEqual([`kept: ${CURSOR_HOOKS} still holds what init added for cursor`]);
  });
});
