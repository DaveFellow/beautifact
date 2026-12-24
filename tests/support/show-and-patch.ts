// Shared sources and checks for `bf show` and `bf patch`. Test support only.
import { expect } from 'vitest';
import { runBfIn } from './install.js';
import { tree } from './outside-root.js';
import { makeProject, pagePathFor, SHARED_CONFIG, type Project } from './project.js';
import { namesWord, type SplitRun } from './split-run.js';
import type { Config } from '../../src/index.js';

export const SOURCE = 'docs/login.md';
export const PAGE = pagePathFor(SOURCE);
export const IDS = 'beautifact/ids.json';

/** `lines`, each ended by `eol`. */
export function ended(lines: readonly string[], eol = '\n'): string {
  return lines.map((line) => `${line}${eol}`).join('');
}

/** What sits before the block `k7m2` in `LOGIN`: a typed sibling and one blank line. */
export const BEFORE = ended(['<!-- bf:req m4q1 -->', 'The first rule.', '']);
/** The block `k7m2` of `LOGIN`. */
export const BLOCK = ended(['<!-- bf:req k7m2 -->', 'The old rule.']);
/** What sits after the block `k7m2` in `LOGIN`: one blank line and a typed sibling. */
export const AFTER = ended(['', '<!-- bf:req n1a2 -->', 'The last rule.']);
/** The block `k7m2` with a typed sibling before and after it. */
export const LOGIN = `${BEFORE}${BLOCK}${AFTER}`;
/** A new version of the block `k7m2` of `LOGIN`. */
export const NEW_BLOCK = ended(['<!-- bf:req k7m2 -->', 'The new rule.']);

/** A project holding `files`, with every Markdown source in it built into its page. */
export async function builtProject(files: Record<string, string | Uint8Array> = { [SOURCE]: LOGIN }, config: Config = SHARED_CONFIG): Promise<Project> {
  const project = makeProject(files, config);
  await buildSources(project, Object.keys(files).filter((path) => path.endsWith('.md')));
  return project;
}

/** Runs `bf build` on the sources and asserts it ran. */
export async function buildSources(project: Project, sources: string[] = [SOURCE]): Promise<void> {
  const run = await runBfIn(project, ['build', ...sources]);
  expect(run.code, `bf build ${sources.join(' ')}`).toBe(0);
}

/** The output of a successful `bf show <id>`, without its one final line ending. */
export async function shown(project: Project, id: string): Promise<string> {
  const run = await runBfIn(project, ['show', id]);
  expect(run.code, `exit code of bf show ${id} (${run.err.join(' | ')})`).toBe(0);
  return run.out.join('\n').replace(/\r?\n$/, '');
}

/** Runs `bf patch <id>` with `text` on the standard input and asserts it succeeded. */
export async function patched(project: Project, id: string, text: string): Promise<SplitRun> {
  const run = await runBfIn(project, ['patch', id], text);
  expect(run.code, `exit code of bf patch ${id} (${run.err.join(' | ')})`).toBe(0);
  return run;
}

/**
 * Runs the command and asserts it is refused: exit 1, nothing on the standard output, exactly one `E-` line on the
 * error stream that names `id`, and every file of the project keeps its bytes. Returns the run.
 */
export async function refused(project: Project, argv: string[], input?: string, id = argv[1] ?? ''): Promise<SplitRun> {
  const before = tree(project);
  const run = await runBfIn(project, argv, input);
  const label = `bf ${argv.join(' ')} with ${JSON.stringify(input?.slice(0, 200))}`;
  expect(run.code, `exit code of ${label}`).toBe(1);
  expect(run.out, `standard output of ${label}`).toEqual([]);
  expect(run.err, `error stream of ${label}`).toHaveLength(1);
  const line = run.err[0] ?? '';
  expect(line, `error line of ${label}`).toMatch(/^E-/);
  expect(namesWord(line, id), `error line of ${label} names ${id}: ${line}`).toBe(true);
  expect(tree(project), `files after ${label}`).toEqual(before);
  return run;
}
