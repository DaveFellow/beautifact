// Projects nested in a parent folder, symlinks that point out of the root, and CLI runs. Test support only.
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { expect, onTestFinished } from 'vitest';
import { main } from '../../src/cli.js';
import type { Config } from '../../src/index.js';
import { Project, seedDefaultTheme, SHARED_CONFIG } from './project.js';

export interface Layout {
  /** The folder that holds `<root>`: everything outside the root that a test can see. */
  parent: Project;
  /** The project at `<parent>/root`. */
  project: Project;
}

/** A project at `<parent>/root`, with a copy of the shipped default theme, inside a fresh parent folder. Both are removed when the test ends. */
export function makeNestedProject(
  files: Record<string, string> = {},
  outside: Record<string, string> = {},
  config: Config = SHARED_CONFIG,
): Layout {
  const folder = mkdtempSync(join(tmpdir(), 'bf-parent-'));
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  const parent = new Project(folder, config);
  for (const [path, content] of Object.entries(outside)) parent.write(path, content);
  const project = new Project(join(folder, 'root'), config);
  project.writeConfig(config);
  seedDefaultTheme(project);
  for (const [path, content] of Object.entries(files)) project.write(path, content);
  return { parent, project };
}

/** Makes `path` in the project a symlink that points to `target`. */
export function link(project: Project, path: string, target: string): void {
  mkdirSync(dirname(project.path(path)), { recursive: true });
  symlinkSync(target, project.path(path));
}

export function isSymlink(project: Project, path: string): boolean {
  return lstatSync(project.path(path), { throwIfNoEntry: false })?.isSymbolicLink() ?? false;
}

/** The target a symlink points to, or `undefined` when `path` is not a symlink. */
export function linkTarget(project: Project, path: string): string | undefined {
  return isSymlink(project, path) ? readlinkSync(project.path(path)) : undefined;
}

/** True when anything, a dangling symlink included, sits at `path`. */
export function entryExists(project: Project, path: string): boolean {
  return lstatSync(project.path(path), { throwIfNoEntry: false }) !== undefined;
}

export interface CliRun {
  code: number;
  lines: string[];
}

/** Runs `bf <argv…>` from the project root and collects every printed line. */
export async function runCli(project: Project, argv: string[]): Promise<CliRun> {
  const lines: string[] = [];
  const collect = (line: string): void => {
    lines.push(line);
  };
  const code = await main(argv, { cwd: project.root, out: collect, err: collect });
  return { code, lines };
}

/** Asserts `run` printed exactly one line more than `fresh`, and that only that extra line names `name`. */
export function expectOneExtraLineNaming(run: CliRun, fresh: CliRun, name: string): void {
  expect(run.lines, 'printed lines').toHaveLength(fresh.lines.length + 1);
  expect(run.lines.filter((line) => line.includes(name)), `lines naming ${name}`).toHaveLength(1);
  expect(fresh.lines.filter((line) => line.includes(name)), `fresh copy lines naming ${name}`).toEqual([]);
}

/** The lines of `run` left after removing one copy of each line of `fresh`. */
export function extraLines(run: CliRun, fresh: CliRun): string[] {
  const left = [...run.lines];
  for (const line of fresh.lines) {
    const at = left.indexOf(line);
    if (at >= 0) left.splice(at, 1);
  }
  return left;
}

/**
 * Every file and symlink under `dir` of the project, as relative path → content.
 * A file is `file:<base64 bytes>`, a symlink is `link:<target>`. Symlinks are never followed.
 */
export function tree(project: Project, dir = ''): Map<string, string> {
  const entries = new Map<string, string>();
  const start = project.path(dir);
  if (!entryExists(project, dir)) return entries;
  const walk = (full: string): void => {
    const stat = lstatSync(full);
    const path = relative(project.root, full).split(sep).join('/');
    if (stat.isSymbolicLink()) entries.set(path, `link:${readlinkSync(full)}`);
    else if (stat.isDirectory()) for (const name of readdirSync(full)) walk(join(full, name));
    else entries.set(path, `file:${readFileSync(full).toString('base64')}`);
  };
  walk(start);
  return entries;
}

/** Paths created or changed between two `tree` snapshots, sorted. */
export function changedPaths(before: Map<string, string>, after: Map<string, string>): string[] {
  return [...after].filter(([path, content]) => before.get(path) !== content).map(([path]) => path).sort();
}

/** True when `path` is `folder` or lies under it. */
export function isUnder(path: string, folder: string): boolean {
  return path === folder || path.startsWith(`${folder}/`);
}

/** The printed text split at each line feed, as a terminal shows it. */
export function terminalLines(lines: string[]): string[] {
  return lines.join('\n').split('\n');
}

/** The build log split at each line feed, or `[]` when there is no build log. */
export function logLines(project: Project): string[] {
  const text = project.text('beautifact/build.log');
  return text === undefined ? [] : text.split('\n');
}

/** True when `text` holds a character from U+0000 to U+001F other than tab, U+007F, or one from U+0080 to U+009F. */
export function hasControl(text: string): boolean {
  return [...text].some((char) => {
    const code = char.codePointAt(0) ?? 0;
    return (code <= 0x1f && code !== 0x09) || (code >= 0x7f && code <= 0x9f);
  });
}
