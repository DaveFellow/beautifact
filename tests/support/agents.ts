// Agent choice: the questions, the skill paths, the installs, and readers for what init did. Test support only.
import { lstatSync } from 'node:fs';
import { expect } from 'vitest';
import { at, FRESH_INSTALL, LINE, linesOf, listTree, readJson, runBfIn, THEME_FILES, type Tree } from './install.js';
import type { Project } from './project.js';
import type { SplitRun } from './split-run.js';

export const CONFIG = 'beautifact/config.json';

export const AGENTS_SKILL = '.agents/skills/beautifact/SKILL.md';
export const AGENTS_THEMES_SKILL = '.agents/skills/beautifact-themes/SKILL.md';

/** Both skills under `.agents/skills/`. */
export const SHARED_SKILLS = [AGENTS_SKILL, AGENTS_THEMES_SKILL] as const;

/** Both skills of a skills folder, such as `.claude/skills`. */
export const skillsIn = (folder: string): string[] => [`${folder}/beautifact/SKILL.md`, `${folder}/beautifact-themes/SKILL.md`];

/** The files init writes for every agent choice. */
export const TOOL_FILES: readonly string[] = [CONFIG, 'beautifact/package.json', ...THEME_FILES];

/** The files a fresh `--agents codex` install creates. */
export const CODEX_FILES: readonly string[] = [...TOOL_FILES, ...SHARED_SKILLS, 'AGENTS.md'];

/** The line that tells an agent with no automatic rebuild to build what it wrote. */
export const BUILD_LINE = 'After you write a watched file, run bf build <file>.';

/** The first agent question, with the suggested agent in brackets. */
export const agentQuestion = (suggested: string): string =>
  `Which agent do you use? claude, cursor, codex, gemini, copilot, opencode, or antigravity [${suggested}] `;

export const OTHERS_QUESTION = 'Which others do you want? Names separated by commas [none] ';

export const NO_ANSWER_LINE = 'init stopped: no usable answer, so nothing is written';

/** The printed lines that ask either agent question. */
export const agentQuestions = (lines: readonly string[]): string[] =>
  lines.filter((line) => line.includes('Which agent do you use?') || line.includes('Which others do you want?'));

/** The printed lines that ask any init question. */
export const allQuestions = (lines: readonly string[]): string[] =>
  lines.filter((line) => /\[Y\/n\]|\[auto\]|Which agent do you use\?|Which others do you want\?/.test(line));

/** The fresh install with `--agents <agents>`, after `bf`. */
export const freshWith = (agents: string): string[] => [...FRESH_INSTALL, '--agents', agents];

/** The `agents` value of the saved config, or `undefined`. */
export const savedAgents = (root: Project): unknown => at(readJson(root, CONFIG), 'agents');

/** Runs the fresh install for `agents`, and asserts that it worked and saved that choice. */
export async function installAgents(root: Project, agents: string): Promise<SplitRun> {
  const run = await runBfIn(root, freshWith(agents));
  expect(run.code, `install --agents ${agents}: exit code`).toBe(0);
  expect(savedAgents(root), `install --agents ${agents}: saved agents`).toEqual(agents.split(','));
  return run;
}

/** True when anything sits at `path`: a file, a folder, or a symlink. */
export const exists = (root: Project, path: string): boolean => lstatSync(root.path(path), { throwIfNoEntry: false }) !== undefined;

/** How many lines of the file at `path` are the always-on line. */
export const alwaysOnLines = (root: Project, path: string): number => linesOf(root.text(path)).filter((line) => line === LINE).length;

/** The files in `after` that `before` does not hold, sorted. */
export const newFiles = (before: Tree, after: Tree): string[] => [...after.files.keys()].filter((path) => !before.files.has(path)).sort();

/** Every file under the root, as init could have left it. */
export const rootTree = (root: Project): Tree => listTree(root.root);

/** The printed lines that start with `prefix` and name `path`. */
export const linesAbout = (run: SplitRun, prefix: string, path: string): string[] =>
  run.lines.filter((line) => line.startsWith(prefix) && line.includes(path));

/** The printed lines that start with `deleted:`, sorted. */
export const deletedLines = (run: SplitRun): string[] => run.lines.filter((line) => line.startsWith('deleted:')).sort();
