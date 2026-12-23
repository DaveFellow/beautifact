import { describe, expect, it } from 'vitest';
import {
  agentQuestion,
  agentQuestions,
  CONFIG,
  exists,
  NO_ANSWER_LINE,
  OTHERS_QUESTION,
  rootTree,
  savedAgents,
} from '../support/agents.js';
import { makeRoot, MODE_QUESTION, OPENSPEC_PROJECT, OPENSPEC_QUESTION, readJson, runBfIn } from '../support/install.js';
import { OPENSPEC_WATCH } from '../support/project.js';

/** Enter on the framework, mode, agent, and others questions. */
const FOUR_ENTERS = '\n\n\n\n';

/** Answers every question with Enter in a project that also holds `markers`, and checks `agent` is suggested and saved. */
async function expectSuggested(agent: string, markers: Record<string, string>): Promise<void> {
  const { root } = makeRoot({ ...OPENSPEC_PROJECT, ...markers });
  const label = Object.keys(markers).join(' + ') || 'no marker';

  const run = await runBfIn(root, ['init'], FOUR_ENTERS);

  expect(run.lines, `${label}: printed lines`).toContain(agentQuestion(agent));
  expect(savedAgents(root), `${label}: config agents`).toEqual([agent]);
  expect(run.code, `${label}: exit code`).toBe(0);
}

describe('Agent questions', () => {
  it('006-S01-T2.1 «Framework folder is proposed»', async () => {
    // Test 006-S01-T2.1 «Framework folder is proposed»: Output holds the framework, mode, `AGENT_QUESTION`, and `OTHERS_QUESTION` in that order. Config has `framework` `openspec`, the OpenSpec watch list, and `agents` `["codex", "gemini", "copilot"]`. No `.claude/` or `.cursor/`.
    const { root } = makeRoot();

    const run = await runBfIn(root, ['init'], 'y\nauto\ncodex\ngemini, copilot\n');

    const output = run.lines.join('\n');
    const places = [OPENSPEC_QUESTION, MODE_QUESTION, agentQuestion('claude'), OTHERS_QUESTION].map((question) => output.indexOf(question));
    expect(places.filter((place) => place < 0), 'questions missing from the output').toEqual([]);
    expect(places, 'question order').toEqual([...places].sort((a, b) => a - b));
    expect(readJson(root, CONFIG), CONFIG).toMatchObject({ framework: 'openspec', watch: OPENSPEC_WATCH });
    expect(savedAgents(root), 'config agents').toEqual(['codex', 'gemini', 'copilot']);
    for (const path of ['.claude', '.cursor']) expect(exists(root, path), `${path} exists`).toBe(false);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T2.2 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T2.2 «Only the chosen agent is installed»: The agent question ends with that agent's name in brackets, such as `[codex] `, and config `agents` is that one name.
    await expectSuggested('claude', { '.claude/x': 'x\n' });
    await expectSuggested('cursor', { '.cursor/x': 'x\n' });
    await expectSuggested('codex', { '.codex/x': 'x\n' });
    await expectSuggested('gemini', { 'GEMINI.md': '# Gemini\n' });
    await expectSuggested('copilot', { '.github/copilot-instructions.md': '# Copilot\n' });
    await expectSuggested('opencode', { 'opencode.json': '{}\n' });
    await expectSuggested('antigravity', { '.agents/hooks.json': '{}\n' });
  }, 60_000);

  it('006-S01-T2.3 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T2.3 «Only the chosen agent is installed»: The first suggests and saves `claude`. The second suggests and saves `cursor`, the first match in D3's order.
    await expectSuggested('claude', {});
    await expectSuggested('cursor', { '.cursor/x': 'x\n', 'GEMINI.md': '# Gemini\n' });
  }, 30_000);

  it('006-S01-T2.4 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T2.4 «Only the chosen agent is installed»: Each prints `init stopped: no usable answer, so nothing is written` once, writes no file, and exits 0.
    const cases: [string, string][] = [
      ['unknown agent', 'y\nauto\nfoo\n'],
      ['unknown other agent', 'y\nauto\ncodex\nfoo\n'],
      ['input ends at the others question', 'y\nauto\ncodex\n'],
      ['input ends at the agent question', 'y\nauto\n'],
    ];
    for (const [label, input] of cases) {
      const { root } = makeRoot();
      const before = rootTree(root);

      const run = await runBfIn(root, ['init'], input);

      expect(run.lines.filter((line) => line === NO_ANSWER_LINE), `${label}: «${NO_ANSWER_LINE}» lines`).toHaveLength(1);
      expect(rootTree(root).files, `${label}: files`).toEqual(before.files);
      expect(run.code, `${label}: exit code`).toBe(0);
    }
  }, 30_000);

  it('006-S01-T2.5 «Only the chosen agent is installed»', async () => {
    // Test 006-S01-T2.5 «Only the chosen agent is installed»: The framework and mode questions are asked, neither agent question is, and config `agents` is `["codex"]`.
    const { root } = makeRoot();

    const run = await runBfIn(root, ['init', '--agents', 'codex'], '\n\n');

    expect(run.lines, 'printed lines').toContain(OPENSPEC_QUESTION);
    expect(run.lines, 'printed lines').toContain(MODE_QUESTION);
    expect(agentQuestions(run.lines), 'agent question lines').toEqual([]);
    expect(savedAgents(root), 'config agents').toEqual(['codex']);
    expect(run.code, 'exit code').toBe(0);
  });
});
