import { describe, expect, it } from 'vitest';
import { freshWith, linesAbout, newFiles, rootTree, SHARED_SKILLS, TOOL_FILES } from '../support/agents.js';
import { makeRoot, readJson, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';
import {
  ANTIGRAVITY_HOOKS,
  filledLines,
  GEMINI_IGNORE,
  GEMINI_LINES,
  GUARD_ENTRY,
  OPENCODE_CONFIG,
  OPENCODE_RULES,
} from '../support/read-blocks.js';
import type { SplitRun } from '../support/split-run.js';

/** Runs the fresh install for `agents` in a fresh project, and returns what it created. */
async function freshInstall(agents: string): Promise<{ root: Project; run: SplitRun; created: string[] }> {
  const { root } = makeRoot();
  const before = rootTree(root);
  const run = await runBfIn(root, freshWith(agents));
  expect(run.code, `install --agents ${agents}: exit code`).toBe(0);
  return { root, run, created: newFiles(before, rootTree(root)) };
}

/** The 12 files of a fresh install: the tool files, both shared skills, the instruction file, and the read block. */
const twelve = (instructions: string, block: string): string[] => [...TOOL_FILES, ...SHARED_SKILLS, instructions, block].sort();

const hintLines = (run: SplitRun): string[] => run.lines.filter((line) => line.startsWith('hint:'));

describe('What init adds to block reads', () => {
  it('006-S03-T2.1 «Gemini CLI gets ignore lines»', async () => {
    // Test 006-S03-T2.1 «Gemini CLI gets ignore lines»: New files are exactly 12: the tool files, both `.agents/skills/` skills, `GEMINI.md`, and `.geminiignore`. Its non-empty lines are exactly `GEMINI_LINES`, in order.
    const { root, created } = await freshInstall('gemini');

    expect(created, 'new files').toEqual(twelve('GEMINI.md', GEMINI_IGNORE));
    expect(created, 'new files').toHaveLength(12);
    expect(filledLines(root.text(GEMINI_IGNORE)), `${GEMINI_IGNORE} lines`).toEqual(GEMINI_LINES);
  });

  it('006-S03-T2.2 «Init writes only its listed files»', async () => {
    // Test 006-S03-T2.2 «Init writes only its listed files»: New files are exactly 12: the tool files, both `.agents/skills/` skills, `AGENTS.md`, and `opencode.json`, which parses to exactly `{"permissions": OPENCODE_RULES}`, deny first.
    const { root, created } = await freshInstall('opencode');

    expect(created, 'new files').toEqual(twelve('AGENTS.md', OPENCODE_CONFIG));
    expect(created, 'new files').toHaveLength(12);
    expect(readJson(root, OPENCODE_CONFIG), OPENCODE_CONFIG).toEqual({ permissions: OPENCODE_RULES });
  });

  it('006-S03-T2.3 «Init writes only its listed files»', async () => {
    // Test 006-S03-T2.3 «Init writes only its listed files»: New files are exactly 12: the tool files, both `.agents/skills/` skills, `AGENTS.md`, and `.agents/hooks.json`, which parses to exactly `{"beautifact": {"PreToolUse": [GUARD_ENTRY]}}`.
    const { root, created } = await freshInstall('antigravity');

    expect(created, 'new files').toEqual(twelve('AGENTS.md', ANTIGRAVITY_HOOKS));
    expect(created, 'new files').toHaveLength(12);
    expect(readJson(root, ANTIGRAVITY_HOOKS), ANTIGRAVITY_HOOKS).toEqual({ beautifact: { PreToolUse: [GUARD_ENTRY] } });
  });

  it('006-S03-T2.4 «Codex gets a hint»', async () => {
    // Test 006-S03-T2.4 «Codex gets a hint»: Each run prints exactly one line starting `hint: Codex`, which holds `beautifact/` and `permission profile`. No line starts `hint: GitHub Copilot`.
    const { root, run } = await freshInstall('codex');

    const again = await runBfIn(root, ['init']);

    expect(again.code, 'second run: exit code').toBe(0);
    for (const [label, printed] of [
      ['first run', run],
      ['second run', again],
    ] as const) {
      const codex = printed.lines.filter((line) => line.startsWith('hint: Codex'));
      expect(codex, `${label}: hint: Codex lines`).toHaveLength(1);
      expect(codex[0], `${label}: the hint`).toContain('beautifact/');
      expect(codex[0], `${label}: the hint`).toContain('permission profile');
      expect(
        printed.lines.filter((line) => line.startsWith('hint: GitHub Copilot')),
        `${label}: hint: GitHub Copilot lines`,
      ).toEqual([]);
    }
  });

  it('006-S03-T2.5 «Codex gets a hint»', async () => {
    // Test 006-S03-T2.5 «Codex gets a hint»: `copilot` prints one `hint:` line, starting `hint: GitHub Copilot` and holding `beautifact/` and `content exclusion`. `codex,copilot` prints exactly two `hint:` lines, one per agent.
    const copilot = await freshInstall('copilot');

    const lines = hintLines(copilot.run);
    expect(lines, 'copilot: hint: lines').toHaveLength(1);
    expect(lines[0]?.startsWith('hint: GitHub Copilot'), `copilot: the hint ${lines[0]}`).toBe(true);
    expect(lines[0], 'copilot: the hint').toContain('beautifact/');
    expect(lines[0], 'copilot: the hint').toContain('content exclusion');

    const both = await freshInstall('codex,copilot');

    const two = hintLines(both.run);
    expect(two, 'codex,copilot: hint: lines').toHaveLength(2);
    for (const start of ['hint: Codex', 'hint: GitHub Copilot']) {
      expect(two.filter((line) => line.startsWith(start)), `codex,copilot: ${start} lines`).toHaveLength(1);
    }
  });

  it('006-S03-T2.6 «Codex gets a hint»', async () => {
    // Test 006-S03-T2.6 «Codex gets a hint»: No line starts with `hint:`.
    const { run } = await freshInstall('claude,cursor,gemini,opencode,antigravity');

    // These agents get a block from init itself, which is why none of them needs a hint.
    for (const path of [GEMINI_IGNORE, OPENCODE_CONFIG, ANTIGRAVITY_HOOKS]) {
      expect(linesAbout(run, 'wrote:', path), `wrote: lines naming ${path}`).toHaveLength(1);
    }
    expect(hintLines(run), 'hint: lines').toEqual([]);
  });
});
