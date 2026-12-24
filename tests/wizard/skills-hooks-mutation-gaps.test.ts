import { mkdirSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { installAgents, skillsIn } from '../support/agents.js';
import {
  at,
  CLAUDE_HOOK_ENTRY,
  DENY_RULES,
  expectOnlyCommandReplaced,
  isPlainFile,
  makeRoot,
  OPENSPEC_PROJECT,
  readJson,
} from '../support/install.js';
import { OPENSPEC_WATCH } from '../support/project.js';
import { CLAUDE_FOLDER, CURSOR_FOLDER, mainSkill, SHARED_FOLDER, written } from '../support/skill-modules.js';
import type { SplitRun } from '../support/split-run.js';

const CLAUDE_SETTINGS = '.claude/settings.json';
const AGY_HOOKS = '.agents/hooks.json';
/** «A copy» of beautifact in a folder. */
const COPY = 'node_modules/beautifact/dist/bin.js';

const OLD_HOOK = 'npx --no-install bf hook';
const OLD_GUARD = 'npx --no-install bf guard';
const ROOT_GUARD = 'node ../node_modules/beautifact/dist/bin.js guard';
const MISSING_COPY_LINE =
  'W-hook beautifact is not in a node_modules folder of this project, so the hooks cannot run; install it in the project';

const claudeEntry = (command: string) => ({ matcher: 'Write|Edit|MultiEdit', hooks: [{ type: 'command', command }] });
const guardEntry = (command: string) => ({ matcher: 'read_file', hooks: [{ type: 'command', command, timeout: 10 }] });
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const claudeHooks = (...entries: unknown[]): string => json({ hooks: { PostToolUse: entries } });
const agyHooks = (...entries: unknown[]): string => json({ beautifact: { PreToolUse: entries } });

const linesStarting = (run: SplitRun, prefix: string): string[] => run.lines.filter((line) => line.startsWith(prefix));

describe('Main skill', () => {
  it('008-S10-T1.5 «Skill carries the hint rules and the map»', async () => {
    // Test 008-S10-T1.5 «Skill carries the hint rules and the map»: Each main skill holds `Shape the Markdown as that description asks`.
    const { root } = makeRoot();

    await installAgents(root, 'claude,cursor,codex');

    for (const folder of [CLAUDE_FOLDER, CURSOR_FOLDER, SHARED_FOLDER]) {
      expect(written(root, mainSkill(folder)), folder).toContain('Shape the Markdown as that description asks');
    }
  });
});

describe('Project copy in hooks', () => {
  it('008-S10-T4.5 «Global command is not used»', async () => {
    // Test 008-S10-T4.5 «Global command is not used»: With no copy, `--agents claude,codex`, `--agents cursor`, and `--agents antigravity` each print exactly one `W-hook` line, `W-hook beautifact is not in a node_modules folder of this project, so the hooks cannot run; install it in the project`, and exit 0.
    for (const agents of ['claude,codex', 'cursor', 'antigravity']) {
      const run = await installAgents(makeRoot().root, agents);

      expect(linesStarting(run, 'W-hook'), `W-hook lines for ${agents}`).toEqual([MISSING_COPY_LINE]);
      expect(run.code, `exit code for ${agents}`).toBe(0);
    }
  });
});

describe('Old hooks', () => {
  it('008-S10-T5.5 «Old hook is updated»', async () => {
    // Test 008-S10-T5.5 «Old hook is updated»: Your own `echo start && npx --no-install bf hook`, `echo start && npx --no-install bf guard`, and `npx --no-install bf guard && echo done` entries are unchanged, and the new hook and the new guard are each there once.
    const ownHook = claudeEntry(`echo start && ${OLD_HOOK}`);
    const ownBefore = guardEntry(`echo start && ${OLD_GUARD}`);
    const ownAfter = guardEntry(`${OLD_GUARD} && echo done`);
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      [COPY]: '',
      [CLAUDE_SETTINGS]: claudeHooks(ownHook),
      [AGY_HOOKS]: agyHooks(ownBefore, ownAfter),
    });

    await installAgents(root, 'claude,antigravity');

    const claude = at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse');
    expect(claude, 'PostToolUse').toHaveLength(2);
    expect(claude, 'PostToolUse').toEqual(expect.arrayContaining([ownHook, CLAUDE_HOOK_ENTRY]));
    const agy = at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse');
    expect(agy, 'PreToolUse').toHaveLength(3);
    expect(agy, 'PreToolUse').toEqual(expect.arrayContaining([ownBefore, ownAfter, guardEntry(ROOT_GUARD)]));
  });

  it('008-S10-T5.6 «Old hook is updated»', async () => {
    // Test 008-S10-T5.6 «Old hook is updated»: With the new entry, then a `node ../../node_modules/beautifact/dist/bin.js` entry, then `echo mine`, each list equals exactly the new entry then the `echo mine` entry, and no `W-init` line names either file.
    const movedHook = claudeEntry('node ../../node_modules/beautifact/dist/bin.js hook');
    const movedGuard = guardEntry('node ../../node_modules/beautifact/dist/bin.js guard');
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      [COPY]: '',
      [CLAUDE_SETTINGS]: claudeHooks(CLAUDE_HOOK_ENTRY, movedHook, claudeEntry('echo mine')),
      [AGY_HOOKS]: agyHooks(guardEntry(ROOT_GUARD), movedGuard, guardEntry('echo mine')),
    });

    const run = await installAgents(root, 'claude,antigravity');

    expect(at(readJson(root, CLAUDE_SETTINGS), 'hooks', 'PostToolUse'), 'PostToolUse').toEqual([
      CLAUDE_HOOK_ENTRY,
      claudeEntry('echo mine'),
    ]);
    expect(at(readJson(root, AGY_HOOKS), 'beautifact', 'PreToolUse'), 'PreToolUse').toEqual([
      guardEntry(ROOT_GUARD),
      guardEntry('echo mine'),
    ]);
    expect(
      linesStarting(run, 'W-init').filter((line) => line.includes(CLAUDE_SETTINGS) || line.includes(AGY_HOOKS)),
      'W-init lines for the hook files',
    ).toEqual([]);
  });

  it('008-S10-T5.7 «Old hook is updated»', async () => {
    // Test 008-S10-T5.7 «Old hook is updated»: `PostToolUse` equals your own entry, then the Claude entry; the text of `.claude/settings.json` before and after the old command value is unchanged, byte for byte, BOM included.
    const own = claudeEntry('"C:\\Tools\\fmt.exe" --only "[src"');
    const settings = { permissions: { deny: [...DENY_RULES] }, hooks: { PostToolUse: [own, claudeEntry(OLD_HOOK)] } };
    const old = `\uFEFF${json(settings)}`;
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, [COPY]: '', [CLAUDE_SETTINGS]: old });

    await installAgents(root, 'claude');

    const text = (root.text(CLAUDE_SETTINGS) ?? '').replace(/^\uFEFF/, '');
    expect(at(JSON.parse(text) as unknown, 'hooks', 'PostToolUse'), 'PostToolUse').toEqual([own, CLAUDE_HOOK_ENTRY]);
    expectOnlyCommandReplaced(root, CLAUDE_SETTINGS, old, OLD_HOOK);
  });
});

describe('Leftover skills', () => {
  it('008-S10-T6.3 «Old skills are named»', async () => {
    // Test 008-S10-T6.3 «Old skills are named»: With `.cursor/skills` linked to `.claude/skills` and `--agents claude`, no `leftover:` line, both `.claude/skills/` skill files still exist, exit 0.
    const config = { framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH };
    const skills = skillsIn(CLAUDE_FOLDER);
    const { root } = makeRoot({
      ...OPENSPEC_PROJECT,
      'beautifact/config.json': json(config),
      ...Object.fromEntries(skills.map((path) => [path, `# Old skill at ${path}\n`])),
    });
    mkdirSync(root.path('.cursor'));
    symlinkSync(root.path(CLAUDE_FOLDER), root.path(CURSOR_FOLDER), 'junction');

    const run = await installAgents(root, 'claude');

    expect(linesStarting(run, 'leftover:'), 'leftover: lines').toEqual([]);
    for (const path of skills) expect(isPlainFile(root, path), path).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });
});
