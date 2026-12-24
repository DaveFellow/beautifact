import { describe, expect, it } from 'vitest';
import { installAgents } from '../support/agents.js';
import { traceFsCalls } from '../support/fs-call-trace.js';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  claudeHookEntry,
  countOf,
  makeRoot,
  OPENSPEC_PROJECT,
  readJson,
} from '../support/install.js';
import { OPENSPEC_WATCH, type Project } from '../support/project.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
const CURSOR_HOOKS = '.cursor/hooks.json';
const AGY_HOOKS = '.agents/hooks.json';
const CONFIG = 'beautifact/config.json';
/** «A copy» of beautifact in a folder. */
const COPY = 'node_modules/beautifact/dist/bin.js';

const ROOT_HOOK = 'node node_modules/beautifact/dist/bin.js hook';
const ROOT_GUARD = 'node ../node_modules/beautifact/dist/bin.js guard';
const THREE_AGENTS = 'claude,cursor,antigravity';

const cursorToolEntry = (command: string) => ({ matcher: 'Write|StrReplace|Edit', command });
const guardEntry = (command: string) => ({ matcher: 'read_file', hooks: [{ type: 'command', command, timeout: 10 }] });
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
/** A config that names `installDir`, as the project holds it before init runs. */
const configWith = (installDir: string): string => json({ framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, installDir });

/** Asserts the three hook files hold `claude` for Claude Code, `hook` for Cursor, and `guard` for Antigravity. */
function expectCommands(root: Project, claude: unknown, hook: string, guard: string, label: string): void {
  expect(at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), `Claude hook ${label}`).toEqual([claude]);
  expect(at(readJson(root, CURSOR_HOOKS), 'hooks'), `Cursor hooks ${label}`).toEqual({
    postToolUse: [cursorToolEntry(hook)],
    afterFileEdit: [{ command: hook }],
  });
  expect(at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse'), `Antigravity hook ${label}`).toEqual([guardEntry(guard)]);
}

type Install = (root: Project, label: string) => ReturnType<typeof installAgents>;

/** Runs init while tracing the file system, and asserts it opens no network or device path. */
const installTraced: Install = async (root, label) => {
  const trace = traceFsCalls();
  const run = await installAgents(root, THREE_AGENTS);
  trace.stop();

  expect(trace.paths, `traced paths ${label}`).not.toEqual([]);
  const opened = trace.paths
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => path.startsWith('//') || path.includes('host.invalid') || path.includes('?/C:/tools'));
  expect(opened, `paths init opened ${label}`).toEqual([]);
  return run;
};

/**
 * Runs init in a fresh project, with a copy in the root, for each `installDir`, and asserts each one is refused: one `W-`
 * line that names `installDir`, and the root commands in the three files.
 */
async function expectRefused(
  installDirs: readonly string[],
  install: Install = (root) => installAgents(root, THREE_AGENTS),
): Promise<void> {
  for (const installDir of installDirs) {
    const label = `for installDir ${JSON.stringify(installDir)}`;
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: configWith(installDir), [COPY]: '' });

    const run = await install(root, label);

    const warnings = run.lines.filter((line) => line.startsWith('W-'));
    expect(warnings, `W- lines ${label}`).toHaveLength(1);
    expect(warnings[0], `the W- line ${label}`).toContain('installDir');
    expectCommands(root, CLAUDE_HOOK_ENTRY, ROOT_HOOK, ROOT_GUARD, label);
  }
}

describe('Project copy in hooks: what installDir may name', () => {
  it('008-S10-T4.16 «Network share is refused»', async () => {
    // Test 008-S10-T4.16 «Network share is refused»: Exactly one `W-` line, which names `installDir`; the three files hold exactly the root commands; exit 0; init opens nothing at that path.
    await expectRefused(
      ['//host.invalid/share', '\\\\host.invalid\\share', '\\/host.invalid/share', '//./UNC/host.invalid/share', '//?/C:/tools'],
      installTraced,
    );
  }, 120_000);

  it('008-S10-T4.17 «Unusable configured folder»', async () => {
    // Test 008-S10-T4.17 «Unusable configured folder»: Each run prints exactly one `W-` line, which names `installDir`; the three files hold exactly the root commands; exit 0.
    await expectRefused(['C:tools', 'tools\u01C0x', 'tools\u02BAx']);
  }, 60_000);

  it('008-S10-T4.18 «Configured folder»', async () => {
    // Test 008-S10-T4.18 «Configured folder»: Cursor `node ./-tools/node_modules/beautifact/dist/bin.js hook`; Claude arg and Antigravity as for any relative folder; no `W-hook` line.
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [CONFIG]: configWith('-tools/node_modules/beautifact'), [`-tools/${COPY}`]: '' });

    const run = await installAgents(root, THREE_AGENTS);

    expectCommands(
      root,
      claudeHookEntry('-tools/node_modules/beautifact'),
      `node ./-tools/${COPY} hook`,
      `node ../-tools/${COPY} guard`,
      'for installDir "-tools"',
    );
    expect(
      run.lines.filter((line) => line.startsWith('W-hook')),
      'W-hook lines',
    ).toEqual([]);
  });
});

describe('Old hooks: your own quoted command', () => {
  it('008-S10-T5.16 «Old hook is updated»', async () => {
    // Test 008-S10-T5.16 «Old hook is updated»: Your own entry stays unchanged.
    const own = `node "tools/${COPY}" hook`;
    const hooks = json({ version: 1, hooks: { postToolUse: [cursorToolEntry(own)], afterFileEdit: [{ command: own }] } });
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [COPY]: '', [CURSOR_HOOKS]: hooks });

    await installAgents(root, 'cursor');

    const lists: [string, unknown, unknown, unknown][] = [
      ['postToolUse', at(readJson(root, CURSOR_HOOKS), 'hooks', 'postToolUse'), cursorToolEntry(own), cursorToolEntry(ROOT_HOOK)],
      ['afterFileEdit', at(readJson(root, CURSOR_HOOKS), 'hooks', 'afterFileEdit'), { command: own }, { command: ROOT_HOOK }],
    ];
    for (const [name, list, mine, added] of lists) {
      expect(countOf(list, mine), `${name}: your own entry`).toBe(1);
      expect(countOf(list, added), `${name}: the new entry`).toBe(1);
      expect(list, name).toHaveLength(2);
    }
  });
});
