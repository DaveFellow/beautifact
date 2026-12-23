import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { allQuestions, exists, freshWith, SHARED_SKILLS, skillsIn } from '../support/agents.js';
import { isPlainFile, linesOf, makeRoot } from '../support/install.js';
import { buildBfCommand, type BuiltCommand, type CommandRun } from './support/bf-command.js';
import { runBfWithInput } from './support/bf-processes.js';

/** Every printed line of a run, the standard output first. */
const printed = (run: CommandRun): string[] => linesOf(`${run.stdout}${run.stderr}`).filter((line) => line !== '');

describe('Agent choice, built', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('006-S01-T7.1 «Only the chosen agent is installed»', () => {
    // Test 006-S01-T7.1 «Only the chosen agent is installed»: Exit 0, both `.agents/skills/` skills and `AGENTS.md` exist, no `.claude/` or `.cursor/`, and no question in the output.
    const { root } = makeRoot();

    const run = runBfWithInput(command, root.root, freshWith('codex'), '');

    expect(run.status, 'exit code').toBe(0);
    for (const path of [...SHARED_SKILLS, 'AGENTS.md']) expect(isPlainFile(root, path), `${path} exists`).toBe(true);
    for (const path of ['.claude', '.cursor']) expect(exists(root, path), `${path} exists`).toBe(false);
    expect(allQuestions(printed(run)), 'question lines').toEqual([]);
  }, 60_000);

  it('006-S01-T7.2 «A dropped agent loses its skills»', () => {
    // Test 006-S01-T7.2 «A dropped agent loses its skills»: Exit 0, stdout holds a `deleted:` line for each `.cursor/skills/` skill, both are gone, and `.cursor/hooks.json` keeps its bytes.
    const { root } = makeRoot();
    const cursorSkills = skillsIn('.cursor/skills');
    const install = runBfWithInput(command, root.root, freshWith('claude,cursor'), '');
    expect(install.status, 'install exit code').toBe(0);
    for (const skill of cursorSkills) expect(isPlainFile(root, skill), `${skill} is installed`).toBe(true);
    const hooks = root.bytes('.cursor/hooks.json');
    expect(hooks, '.cursor/hooks.json is installed').toBeDefined();

    const run = runBfWithInput(command, root.root, ['init', '--agents', 'claude'], '');

    expect(run.status, 'exit code').toBe(0);
    for (const skill of cursorSkills) {
      expect(linesOf(run.stdout), 'stdout lines').toContain(`deleted: ${skill}`);
      expect(exists(root, skill), `${skill} exists`).toBe(false);
    }
    expect(root.bytes('.cursor/hooks.json'), '.cursor/hooks.json bytes').toEqual(hooks);
  }, 60_000);

  it('006-S01-T7.3 «Unknown agent name»', () => {
    // Test 006-S01-T7.3 «Unknown agent name»: Exit 1, one output line naming `foo`, and no `beautifact/` folder.
    const { root } = makeRoot();

    const run = runBfWithInput(command, root.root, ['init', '--agents', 'foo', '--yes'], '');

    expect(run.status, 'exit code').toBe(1);
    expect(printed(run), 'output lines').toHaveLength(1);
    expect(printed(run)[0], 'the output line').toContain('foo');
    expect(exists(root, 'beautifact'), 'beautifact/ exists').toBe(false);
  }, 60_000);
});
