import { describe, expect, it } from 'vitest';
import {
  AGENTS_SKILL,
  alwaysOnLines,
  BUILD_LINE,
  CODEX_FILES,
  exists,
  freshWith,
  linesAbout,
  newFiles,
  rootTree,
  savedAgents,
  SHARED_SKILLS,
  skillsIn,
  TOOL_FILES,
} from '../support/agents.js';
import { CLAUDE_SKILL, CURSOR_SKILL, isPlainFile, LISTED_FILES, linesOf, makeRoot, runBfIn } from '../support/install.js';

const sorted = (paths: readonly string[]): string[] => [...paths].sort();

/** Runs the fresh install for `agents` in a fresh project, asserts exit code 0, and returns the run and the files it created. */
async function freshInstall(agents: string) {
  const { root } = makeRoot();
  const before = rootTree(root);
  const run = await runBfIn(root, freshWith(agents));
  expect(run.code, `--agents ${agents}: exit code`).toBe(0);
  return { root, run, created: newFiles(before, rootTree(root)) };
}

describe('Files of the chosen agents', () => {
  it('006-S01-T1.1 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T1.1 «Only the chosen agent is installed»: New files are exactly 11: the tool files, both skills under `.agents/skills/`, and `AGENTS.md` holding `LINE` once. Config `agents` is `["codex"]`.
    const { root, created } = await freshInstall('codex');

    expect(created, 'new files').toEqual(sorted(CODEX_FILES));
    expect(created, 'new files').toHaveLength(11);
    expect(alwaysOnLines(root, 'AGENTS.md'), 'always-on lines in AGENTS.md').toBe(1);
    expect(savedAgents(root), 'config agents').toEqual(['codex']);
  });

  it('006-S01-T1.2 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T1.2 «Only the chosen agent is installed»: Claude: tool files, `.claude/` skills, `CLAUDE.md`, `.claude/settings.json`, nothing else. Cursor: tool files, `.cursor/` skills, `AGENTS.md`, `.cursor/hooks.json`, `.cursorignore`, nothing else.
    const claude = await freshInstall('claude');
    const cursor = await freshInstall('cursor');

    expect(claude.created, 'claude: new files').toEqual(sorted([...TOOL_FILES, ...skillsIn('.claude/skills'), 'CLAUDE.md', '.claude/settings.json']));
    expect(cursor.created, 'cursor: new files').toEqual(
      sorted([...TOOL_FILES, ...skillsIn('.cursor/skills'), 'AGENTS.md', '.cursor/hooks.json', '.cursorignore']),
    );
  }, 30_000);

  it('006-S01-T1.3 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T1.3 «Only the chosen agent is installed»: Both skills under `.agents/skills/`. `GEMINI.md` holds `LINE` once. No `AGENTS.md`, `CLAUDE.md`, `.claude/`, or `.cursor/`.
    const { root } = await freshInstall('gemini');

    for (const skill of SHARED_SKILLS) expect(isPlainFile(root, skill), `${skill} is written`).toBe(true);
    expect(alwaysOnLines(root, 'GEMINI.md'), 'always-on lines in GEMINI.md').toBe(1);
    for (const path of ['AGENTS.md', 'CLAUDE.md', '.claude', '.cursor']) expect(exists(root, path), `${path} exists`).toBe(false);
  });

  it('006-S01-T1.4 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T1.4 «Only the chosen agent is installed»: Each has both skills under `.agents/skills/` and `LINE` once in `AGENTS.md`, with no `GEMINI.md`, `CLAUDE.md`, `.claude/`, or `.cursor/`.
    for (const agent of ['copilot', 'opencode', 'antigravity']) {
      const { root } = await freshInstall(agent);

      for (const skill of SHARED_SKILLS) expect(isPlainFile(root, skill), `${agent}: ${skill} is written`).toBe(true);
      expect(alwaysOnLines(root, 'AGENTS.md'), `${agent}: always-on lines in AGENTS.md`).toBe(1);
      for (const path of ['GEMINI.md', 'CLAUDE.md', '.claude', '.cursor']) expect(exists(root, path), `${agent}: ${path} exists`).toBe(false);
    }
  }, 30_000);

  it('006-S01-T1.5 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T1.5 «Only the chosen agent is installed»: All three skill folders hold both skills. `LINE` appears once in each of `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`. Exactly one `wrote:` line names `.agents/skills/beautifact/SKILL.md`, and one names `AGENTS.md`.
    const { root, run } = await freshInstall('claude,cursor,codex,gemini,copilot,opencode,antigravity');

    for (const folder of ['.claude/skills', '.cursor/skills', '.agents/skills']) {
      for (const skill of skillsIn(folder)) expect(isPlainFile(root, skill), `${skill} is written`).toBe(true);
    }
    for (const path of ['CLAUDE.md', 'AGENTS.md', 'GEMINI.md']) expect(alwaysOnLines(root, path), `always-on lines in ${path}`).toBe(1);
    expect(linesAbout(run, 'wrote:', AGENTS_SKILL), `wrote: lines naming ${AGENTS_SKILL}`).toHaveLength(1);
    expect(linesAbout(run, 'wrote:', 'AGENTS.md'), 'wrote: lines naming AGENTS.md').toHaveLength(1);
  });

  it('006-S01-T1.6 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T1.6 «Only the chosen agent is installed»: The `.agents/` skill holds the line `After you write a watched file, run bf build <file>.`; the `.claude/` and `.cursor/` skills do not.
    const { root } = await freshInstall('claude,cursor,codex');

    for (const skill of [AGENTS_SKILL, CLAUDE_SKILL, CURSOR_SKILL]) expect(isPlainFile(root, skill), `${skill} is written`).toBe(true);
    expect(linesOf(root.text(AGENTS_SKILL)), AGENTS_SKILL).toContain(BUILD_LINE);
    for (const skill of [CLAUDE_SKILL, CURSOR_SKILL]) expect(linesOf(root.text(skill)), skill).not.toContain(BUILD_LINE);
  });

  it('006-S01-T1.7 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T1.7 «Only the chosen agent is installed»: Exactly the 17 `LISTED_FILES` are new, and config `agents` is `["claude", "cursor"]`.
    const { root } = makeRoot();
    const before = rootTree(root);

    const run = await runBfIn(root, ['init', '--yes']);

    expect(run.code, 'exit code').toBe(0);
    expect(newFiles(before, rootTree(root)), 'new files').toEqual(sorted(LISTED_FILES));
    expect(savedAgents(root), 'config agents').toEqual(['claude', 'cursor']);
  });
});
