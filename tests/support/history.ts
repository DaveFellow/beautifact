// Seeded history folders, the `history` config key, and readers for what a build keeps. Test support only.
import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from '../../src/index.js';
import { SHARED_CONFIG, type Project } from './project.js';

export const historyFolder = (source = 'docs/login.md'): string => `beautifact/history/${source}`;

/** Writes the shared config with a `history` key. */
export function writeHistoryConfig(project: Project, history: unknown): void {
  project.write('beautifact/config.json', `${JSON.stringify({ ...SHARED_CONFIG, history }, null, 2)}\n`);
}

export const versionName = (n: number): string => `v${String(n).padStart(4, '0')}`;

/** The whole numbers from `first` to `last`. */
export const range = (first: number, last: number): number[] => Array.from({ length: last - first + 1 }, (_, i) => first + i);

/** The sorted file names of the version pairs. */
export function pairs(...versions: number[]): string[] {
  return versions.flatMap((n) => [`${versionName(n)}.html`, `${versionName(n)}.md`]).sort();
}

/** Every name in the history folder of a source, sorted. */
export function historyNames(project: Project, source = 'docs/login.md'): string[] {
  return readdirSync(project.path(historyFolder(source))).sort();
}

/** Every file in the history folder of a source: name → bytes. */
export function historyFiles(project: Project, source = 'docs/login.md'): Map<string, Buffer> {
  const folder = project.path(historyFolder(source));
  return new Map(historyNames(project, source).map((name) => [name, readFileSync(join(folder, name))]));
}

/**
 * Builds the source once, renames the saved pair to the highest number, and writes every lower pair by hand, each with
 * its own text. The highest version then equals the source, as after a real build.
 */
export async function seedVersions(project: Project, versions: number[], source = 'docs/login.md'): Promise<void> {
  await build({ root: project.root, files: [source] });
  const sorted = [...versions].sort((a, b) => a - b);
  const highest = sorted.pop() ?? 1;
  const folder = project.path(historyFolder(source));
  for (const extension of ['md', 'html']) {
    renameSync(join(folder, `v0001.${extension}`), join(folder, `${versionName(highest)}.${extension}`));
  }
  for (const n of sorted) {
    writeFileSync(join(folder, `${versionName(n)}.md`), `# Older version ${n}\n`);
    writeFileSync(join(folder, `${versionName(n)}.html`), `<p>older page ${n}</p>\n`);
  }
}
