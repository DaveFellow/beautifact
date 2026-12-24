import { describe, expect, it } from 'vitest';
import { installAgents, skillsIn } from '../support/agents.js';
import { makeRoot, OPENSPEC_PROJECT } from '../support/install.js';
import { OPENSPEC_WATCH, type Project } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';

/** A config with no saved `agents`, as an earlier version wrote it. */
const CONFIG_WITHOUT_AGENTS = { framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH };

const withConfig = (config: object): Record<string, string> => ({
  ...OPENSPEC_PROJECT,
  'beautifact/config.json': `${JSON.stringify(config, null, 2)}\n`,
});

/** The two skill files of each folder, with text that init did not write today. */
const oldSkills = (...folders: string[]): Record<string, string> =>
  Object.fromEntries(folders.flatMap(skillsIn).map((path) => [path, `# Old skill at ${path}\n`]));

const BOTH = oldSkills('.claude/skills', '.cursor/skills');

/** The folder names a line can name, such as `.claude/skills/beautifact/`. */
const skillFolders = (folder: string): string[] => [`${folder}/beautifact/`, `${folder}/beautifact-themes/`];

const leftoverLines = (run: SplitRun): string[] => run.lines.filter((line) => line.startsWith('leftover:'));

/** Asserts every one of `files` still holds its text. */
function expectKept(root: Project, files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) expect(root.text(path), path).toBe(text);
}

describe('Leftover skills', () => {
  it('008-S10-T6.1 «Old skills are named»', async () => {
    // Test 008-S10-T6.1 «Old skills are named»: With `--agents codex`, one `leftover:` line names `.claude/skills/beautifact/` and `.cursor/skills/beautifact/` and says you can delete them, and every file in both keeps its bytes; with `--agents claude`, the line names only the `.cursor/` folders.
    const files = { ...withConfig(CONFIG_WITHOUT_AGENTS), ...BOTH };
    const codex = makeRoot(files).root;

    const first = await installAgents(codex, 'codex');

    const lines = leftoverLines(first);
    expect(lines, 'leftover: lines with codex').toHaveLength(1);
    for (const folder of [...skillFolders('.claude/skills'), ...skillFolders('.cursor/skills')]) {
      expect(lines[0], 'the leftover: line with codex').toContain(folder);
    }
    expect(lines[0], 'the leftover: line with codex').toMatch(/you can delete/i);
    expectKept(codex, BOTH);

    const claude = makeRoot(files).root;

    const second = await installAgents(claude, 'claude');

    const named = leftoverLines(second);
    expect(named, 'leftover: lines with claude').toHaveLength(1);
    for (const folder of skillFolders('.cursor/skills')) expect(named[0], 'the leftover: line with claude').toContain(folder);
    expect(named[0], 'the leftover: line with claude').not.toContain('.claude/');
    expect(named[0], 'the leftover: line with claude').not.toContain('.agents/');
    expectKept(claude, oldSkills('.cursor/skills'));
  });

  it('008-S10-T6.2 «Nothing left over»', async () => {
    // Test 008-S10-T6.2 «Nothing left over»: No `leftover:` line with a config with no `agents` and neither folder, nor with both folders and `agents` saved as `["codex"]`; exit 0 in both.
    const bare = makeRoot(withConfig(CONFIG_WITHOUT_AGENTS)).root;
    const saved = makeRoot({ ...withConfig({ ...CONFIG_WITHOUT_AGENTS, agents: ['codex'] }), ...BOTH }).root;

    const first = await installAgents(bare, 'codex');
    const second = await installAgents(saved, 'codex');

    expect(leftoverLines(first), 'leftover: lines with no old folder').toEqual([]);
    expect(leftoverLines(second), 'leftover: lines with saved agents').toEqual([]);
    expectKept(saved, BOTH);
  });
});
