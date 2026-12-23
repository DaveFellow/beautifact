import { describe, expect, it } from 'vitest';
import {
  agentQuestion,
  AGENTS_SKILL,
  allQuestions,
  alwaysOnLines,
  CONFIG,
  deletedLines,
  exists,
  freshWith,
  installAgents,
  OTHERS_QUESTION,
  rootTree,
  savedAgents,
} from '../support/agents.js';
import { CLAUDE_SKILL, CURSOR_SKILL, CURSOR_THEMES_SKILL, makeRoot, onlyInserted, readJson, runBfIn } from '../support/install.js';

describe('The saved agent choice', () => {
  it('006-S01-T3.1 «The choice is remembered»', async () => {
    // Test 006-S01-T3.1 «The choice is remembered»: No question is printed. Both skills are back to their first bytes, `AGENTS.md` holds `LINE` once, the config bytes are unchanged, and there is no `.cursor/`.
    const { root } = makeRoot();
    await installAgents(root, 'claude,codex');
    const skills = [CLAUDE_SKILL, AGENTS_SKILL];
    const first = skills.map((skill) => root.bytes(skill));
    for (const [at, skill] of skills.entries()) expect(first[at]?.length, `${skill} is written`).toBeGreaterThan(0);
    const config = root.bytes(CONFIG);
    for (const skill of skills) root.write(skill, '');
    root.write('AGENTS.md', '');

    const run = await runBfIn(root, ['init'], '');

    expect(allQuestions(run.lines), 'question lines').toEqual([]);
    for (const [at, skill] of skills.entries()) expect(root.bytes(skill), `${skill} bytes`).toEqual(first[at]);
    expect(alwaysOnLines(root, 'AGENTS.md'), 'always-on lines in AGENTS.md').toBe(1);
    expect(root.bytes(CONFIG), 'config bytes').toEqual(config);
    expect(exists(root, '.cursor'), '.cursor exists').toBe(false);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T3.2 «The choice is remembered»', async () => {
    // Test 006-S01-T3.2 «The choice is remembered»: Config `agents` stays `["codex"]`, and no `.claude/` or `.cursor/` appears.
    const { root } = makeRoot();
    const install = await runBfIn(root, freshWith('codex'));

    const run = await runBfIn(root, ['init', '--yes']);

    expect(install.code, 'install exit code').toBe(0);
    expect(run.code, 'exit code').toBe(0);
    expect(savedAgents(root), 'config agents').toEqual(['codex']);
    for (const path of ['.claude', '.cursor']) expect(exists(root, path), `${path} exists`).toBe(false);
  });

  it('006-S01-T3.3 «The choice is remembered»', async () => {
    // Test 006-S01-T3.3 «The choice is remembered»: Only the two agent questions are asked. The old config bytes stay in order (`onlyInserted`), it parses, and `agents` is `["codex"]`.
    // No choice was saved, so nobody is dropped: both Cursor skills keep their bytes, and there is no `deleted:` or `kept:` line.
    const { root } = makeRoot();
    root.write(
      CONFIG,
      '{\n\t"framework": "openspec",\n\t"mode": "manual",\n\t"watch": [\n\t\t"openspec/changes/*/proposal.md"\n\t],\n\t"myNote": "keep me"\n}',
    );
    const old = root.bytes(CONFIG) ?? Buffer.alloc(0);
    const cursorSkills = [CURSOR_SKILL, CURSOR_THEMES_SKILL];
    for (const skill of cursorSkills) root.write(skill, `# Older ${skill}\n`);

    const run = await runBfIn(root, ['init'], 'codex\n\n');

    // The `.cursor/` folder makes `cursor` the suggested agent.
    expect(allQuestions(run.lines), 'question lines').toEqual([agentQuestion('cursor'), OTHERS_QUESTION]);
    expect(onlyInserted(old, root.bytes(CONFIG)), 'the old config bytes stay in order').toBe(true);
    expect(readJson(root, CONFIG), 'config parses, with the agents').toMatchObject({ agents: ['codex'], myNote: 'keep me' });
    expect(savedAgents(root), 'config agents').toEqual(['codex']);
    for (const skill of cursorSkills) expect(root.text(skill), `${skill} text`).toBe(`# Older ${skill}\n`);
    expect(deletedLines(run), 'deleted: lines').toEqual([]);
    expect(run.lines.filter((line) => line.startsWith('kept:')), 'kept: lines').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T3.4 «The choice is remembered»', async () => {
    // Test 006-S01-T3.4 «The choice is remembered»: `agents` is `["claude", "codex"]`. The text before the `agents` key and after its `]` is byte-identical.
    const { root } = makeRoot();
    const before = '{\n    "mode": "auto",\n\t"watch": ["openspec/changes/*/proposal.md"],\n  ';
    const after = ' ,\n\t\t"myNote":   "keep me",\n "framework":"openspec"}\n';
    root.write(CONFIG, `${before}"agents": ["claude"]${after}`);

    const run = await runBfIn(root, ['init', '--agents', 'claude,codex']);

    expect(run.code, 'exit code').toBe(0);
    expect(savedAgents(root), 'config agents').toEqual(['claude', 'codex']);
    const text = root.text(CONFIG) ?? '';
    expect(text.slice(0, before.length), 'text before the agents key').toBe(before);
    expect(text.slice(-after.length), 'text after the agents value').toBe(after);
  });

  it('006-S01-T3.5 «The choice is remembered»', async () => {
    // Test 006-S01-T3.5 «The choice is remembered»: Exactly one `E-config` line naming `agents`, no question, no file created, changed, or deleted, exit 0.
    for (const value of ['"claude"', '[]', '["foo"]', '[5]']) {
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
});
