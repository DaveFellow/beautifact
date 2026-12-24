import { relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { claudeCall, expectNoAgentOutput, HOOK_CONFIG, runHook, SOURCE_P } from '../support/hook.js';
import { makeProject, pagePathFor, type Project } from '../support/project.js';

const SOURCE = 'docs/login.md';
const PAGE = pagePathFor(SOURCE);

/** Two sibling projects, A and B, each with its own config and the watched file. */
const siblings = (): { a: Project; b: Project } => ({
  a: makeProject({ [SOURCE]: SOURCE_P }, HOOK_CONFIG),
  b: makeProject({ [SOURCE]: SOURCE_P }, HOOK_CONFIG),
});

describe('Project copy in hooks', () => {
  it('008-S10-T4.8 «Hook run from a subfolder»', async () => {
    // Test 008-S10-T4.8 «Hook run from a subfolder»: With `CLAUDE_PROJECT_DIR` = the absolute path of A, the page is written in A, B gets no page, no output, exit 0.
    const { a, b } = siblings();

    const run = await runHook(b, claudeCall(a.path(SOURCE)), a.root);

    expect(a.bytes(PAGE), `${PAGE} in A`).toBeDefined();
    expect(b.bytes(PAGE), `${PAGE} in B`).toBeUndefined();
    expectNoAgentOutput(run);
  });

  it('008-S10-T4.9 «Hook run from a subfolder»', async () => {
    // Test 008-S10-T4.9 «Hook run from a subfolder»: With `CLAUDE_PROJECT_DIR` = `''`, and with the relative path from B to A, each run writes the page in B, starting with no page there, and A gets no page; exit 0.
    for (const label of ['empty', 'relative']) {
      const { a, b } = siblings();
      const projectDir = label === 'empty' ? '' : relative(b.root, a.root);
      expect(b.bytes(PAGE), `${PAGE} in B before the ${label} run`).toBeUndefined();

      const run = await runHook(b, claudeCall(b.path(SOURCE)), projectDir);

      expect(b.bytes(PAGE), `${PAGE} in B, ${label} value`).toBeDefined();
      expect(a.bytes(PAGE), `${PAGE} in A, ${label} value`).toBeUndefined();
      expect(run.code, `exit code, ${label} value`).toBe(0);
    }
  });
});
