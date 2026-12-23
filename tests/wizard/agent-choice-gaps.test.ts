import { linkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  allQuestions,
  CONFIG,
  deletedLines,
  installAgents,
  linesAbout,
  rootTree,
  skillsIn,
} from '../support/agents.js';
import { at, CURSOR_SKILL, CURSOR_THEMES_SKILL, DENY_RULES, HOOK_COMMAND, makeRoot, readJson, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';

const CURSOR_SKILLS = skillsIn('.cursor/skills');

const keptLines = (run: SplitRun): string[] => run.lines.filter((line) => line.startsWith('kept:')).sort();

const keptLine = (path: string, agent: string): string => `kept: ${path} still holds what init added for ${agent}`;

/** Runs `bf init --agents <agents>` and asserts the whole set of `kept:` lines, and that each named file keeps its bytes. */
async function expectKept(root: Project, agents: string, kept: [path: string, agent: string][], label: string): Promise<void> {
  const before = kept.map(([path]) => root.bytes(path));
  for (const [index, [path]] of kept.entries()) expect(before[index], `${label}: ${path} is there before the run`).toBeDefined();

  const run = await runBfIn(root, ['init', '--agents', agents]);

  expect(keptLines(run), `${label}: kept: lines`).toEqual(kept.map(([path, agent]) => keptLine(path, agent)).sort());
  for (const [index, [path]] of kept.entries()) expect(root.bytes(path), `${label}: ${path} bytes`).toEqual(before[index]);
  expect(run.code, `${label}: exit code`).toBe(0);
}

describe('Agent choice, pinned after mutation testing', () => {
  it('006-S01-T3.6 «The choice is remembered»', async () => {
    // Test 006-S01-T3.6 «The choice is remembered»: Exactly one `E-config` line naming `agents`, no question, no file created, changed, or deleted, exit 0.
    for (const value of ['["claude", "foo"]', '["claude", 5]']) {
      const { root } = makeRoot();
      root.write(CONFIG, `{\n  "framework": "openspec",\n  "mode": "auto",\n  "watch": [],\n  "agents": ${value}\n}\n`);
      root.write(CURSOR_SKILL, '# Cursor skill\n');
      const before = rootTree(root);

      const run = await runBfIn(root, ['init'], '');

      const errors = run.lines.filter((line) => line.startsWith('E-config'));
      expect(errors, `agents ${value}: E-config lines`).toHaveLength(1);
      expect(errors[0], `agents ${value}: E-config line`).toContain('agents');
      expect(allQuestions(run.lines), `agents ${value}: question lines`).toEqual([]);
      expect(rootTree(root).files, `agents ${value}: files`).toEqual(before.files);
      expect(run.code, `agents ${value}: exit code`).toBe(0);
    }
  }, 30_000);

  it('006-S01-T3.7 «The choice is remembered»', async () => {
    // Test 006-S01-T3.7 «The choice is remembered»: The config bytes never change, and every run exits 0. Runs (a) to (d) each print exactly one `kept:` line, `kept: beautifact/config.json already holds its own choices, so <which> nothing`. `<which>` is (a) `the flags change`, (b) `--framework changes`, (c) `--mode changes`, (d) `--framework and --mode change`. Runs (e) and (f) print no `kept:` line.
    const ignoredLine = (which: string): string => `kept: beautifact/config.json already holds its own choices, so ${which} nothing`;
    const check = async (root: Project, label: string, argv: string[], expected: string[]): Promise<void> => {
      const config = root.bytes(CONFIG);
      expect(config, `${label}: the config is there before the run`).toBeDefined();

      const run = await runBfIn(root, argv);

      expect(keptLines(run), `${label}: kept: lines`).toEqual(expected);
      expect(root.bytes(CONFIG), `${label}: config bytes`).toEqual(config);
      expect(run.code, `${label}: exit code`).toBe(0);
    };

    const { root } = makeRoot();
    await installAgents(root, 'claude');
    await check(root, '(a)', ['init', '--framework', 'speckit'], [ignoredLine('the flags change')]);
    await check(root, '(b)', ['init', '--framework', 'speckit', '--agents', 'claude'], [ignoredLine('--framework changes')]);
    await check(root, '(c)', ['init', '--mode', 'manual', '--agents', 'claude'], [ignoredLine('--mode changes')]);
    await check(
      root,
      '(d)',
      ['init', '--framework', 'none', '--mode', 'manual', '--agents', 'claude'],
      [ignoredLine('--framework and --mode change')],
    );
    await check(root, '(e)', ['init', '--framework', 'openspec', '--mode', 'auto'], []);

    const second = makeRoot().root;
    const install = await runBfIn(second, ['init', '--framework', 'none', '--mode', 'auto', '--agents', 'claude', '--yes']);
    expect(install.code, 'second project: install exit code').toBe(0);
    await check(second, '(f)', ['init', '--framework', 'none'], []);
  }, 30_000);

  it('006-S01-T4.9 «A dropped agent loses its skills»', async () => {
    // Test 006-S01-T4.9 «A dropped agent loses its skills»: The config keeps its bytes under both names, and one `W-init` line names it. Both `.cursor/skills/` skills keep their bytes. There is no `deleted:` line and no `kept:` line. Exit 0.
    const { root, parent } = makeRoot();
    await installAgents(root, 'claude,cursor');
    linkSync(root.path(CONFIG), parent.path('outside.json'));
    const config = root.bytes(CONFIG);
    const skills = CURSOR_SKILLS.map((skill) => root.bytes(skill));
    for (const [index, skill] of CURSOR_SKILLS.entries()) expect(skills[index]?.length, `${skill} is written`).toBeGreaterThan(0);

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    expect(root.bytes(CONFIG), 'config bytes').toEqual(config);
    expect(parent.bytes('outside.json'), '<root>/../outside.json bytes').toEqual(config);
    expect(linesAbout(run, 'W-init', CONFIG), `W-init lines naming ${CONFIG}`).toHaveLength(1);
    for (const [index, skill] of CURSOR_SKILLS.entries()) expect(root.bytes(skill), `${skill} bytes`).toEqual(skills[index]);
    expect(deletedLines(run), 'deleted: lines').toEqual([]);
    expect(keptLines(run), 'kept: lines').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.10 «A dropped agent loses its skills»', async () => {
    // Test 006-S01-T4.10 «A dropped agent loses its skills»: That file keeps its bytes. Exactly one `W-init` line names it and contains `larger than 5 MB`. The only `deleted:` line names `.cursor/skills/beautifact-themes/SKILL.md`. Exit 0.
    const { root } = makeRoot();
    await installAgents(root, 'claude,cursor');
    const big = Buffer.alloc(5_000_001, 'a');
    root.write(CURSOR_SKILL, big);

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    // A boolean, so that a failure does not print 5 MB.
    expect(root.bytes(CURSOR_SKILL)?.equals(big), `${CURSOR_SKILL} keeps its bytes`).toBe(true);
    const warnings = linesAbout(run, 'W-init', CURSOR_SKILL);
    expect(warnings, `W-init lines naming ${CURSOR_SKILL}`).toHaveLength(1);
    expect(warnings[0], 'the W-init line').toContain('larger than 5 MB');
    expect(deletedLines(run), 'deleted: lines').toEqual([`deleted: ${CURSOR_THEMES_SKILL}`]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.11 «A dropped agent loses its skills»', async () => {
    // Test 006-S01-T4.11 «A dropped agent loses its skills»: A, first run: `CLAUDE.md` for claude, `.claude/settings.json` for claude, `GEMINI.md` for gemini, `.geminiignore` for gemini, `.cursor/hooks.json` for cursor, and nothing else. A, second run: only `AGENTS.md` for codex. B: only `CLAUDE.md` for claude. Every named file keeps its bytes.
    const a = makeRoot().root;
    await installAgents(a, 'claude,cursor,gemini');
    // Claude's settings keep the deny rules and lose the whole `hooks` key.
    const settings = readJson(a, '.claude/settings.json') as Record<string, unknown>;
    delete settings['hooks'];
    a.write('.claude/settings.json', `${JSON.stringify(settings, null, 2)}\n`);
    expect(at(readJson(a, '.claude/settings.json'), 'permissions', 'deny'), 'deny rules stay').toEqual(DENY_RULES);
    expect(a.text('.claude/settings.json'), 'the hook is gone').not.toContain(HOOK_COMMAND);
    a.remove('.cursorignore');

    await expectKept(
      a,
      'codex',
      [
        ['CLAUDE.md', 'claude'],
        ['.claude/settings.json', 'claude'],
        ['GEMINI.md', 'gemini'],
        ['.geminiignore', 'gemini'],
        ['.cursor/hooks.json', 'cursor'],
      ],
      'A, first run',
    );
    await expectKept(a, 'gemini', [['AGENTS.md', 'codex']], 'A, second run');

    const b = makeRoot().root;
    await installAgents(b, 'claude,cursor');
    b.write('.claude/settings.json', '{}\n');

    await expectKept(b, 'cursor', [['CLAUDE.md', 'claude']], 'B');
  }, 30_000);

  it('006-S01-T5.4 «Unknown agent name»', async () => {
    // Test 006-S01-T5.4 «Unknown agent name»: No file is created, the output holds the usage line once, exit 1.
    const cases = [
      ['init', '--agent', 'codex', '--yes'],
      ['init', '--framework', 'codex', '--yes'],
      ['init', '--mode', 'codex', '--yes'],
    ];
    for (const argv of cases) {
      const label = argv.join(' ');
      const { root } = makeRoot();
      const before = rootTree(root);

      const run = await runBfIn(root, argv);

      expect(rootTree(root), `${label}: files and folders`).toEqual(before);
      expect(run.lines.filter((line) => line.startsWith('usage: bf init')), `${label}: usage lines`).toHaveLength(1);
      expect(run.code, `${label}: exit code`).toBe(1);
    }
  });
});
