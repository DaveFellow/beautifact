// `beautifact/history/<source path>/vNNNN.md` and `.html`: what each build saw and wrote.
import { readdir, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { linkedPart, MAX_BYTES, symlinkLine, writeGuarded } from './files.js';
import { errorMessage } from './text.js';

const historyDir = (root: string, file: string): string => join(root, 'beautifact/history', file);

/** A version name as beautifact writes it: `v` and four digits, or a longer number with no leading zero. */
export const VERSION_NAME = /^v(?:\d{4}|[1-9]\d{4,14})$/;

const numberOf = (version: string): number => Number(version.slice(1));
const versionName = (n: number): string => `v${String(n).padStart(4, '0')}`;

/** The file names in a source's history folder. A folder that is, or sits under, a symlink is not listed. */
async function historyNames(root: string, file: string): Promise<string[]> {
  if ((await linkedPart(root, `beautifact/history/${file}`)) !== undefined) return [];
  return readdir(historyDir(root, file)).catch(() => [] as string[]);
}

/** The versions that have a file with this extension, oldest first. Any other name is left out. */
function versionsIn(names: string[], extension: '.md' | '.html'): string[] {
  return names
    .filter((name) => name.endsWith(extension))
    .map((name) => name.slice(0, -extension.length))
    .filter((version) => VERSION_NAME.test(version))
    .sort((a, b) => numberOf(a) - numberOf(b));
}

/** The saved version names of a source, oldest first. */
export async function listVersions(root: string, file: string): Promise<string[]> {
  return versionsIn(await historyNames(root, file), '.md');
}

/** The path of a saved version's source, relative to the project root. */
export const versionPath = (file: string, version: string): string => `beautifact/history/${file}/${version}.md`;

/** The saved source of a version, or undefined when it is not a readable regular file or sits under a symlink. It is then not read. */
export async function readVersion(root: string, file: string, version: string): Promise<Buffer | undefined> {
  if ((await linkedPart(root, versionPath(file, version))) !== undefined) return undefined;
  const path = join(historyDir(root, file), `${version}.md`);
  try {
    const info = await stat(path);
    return info.isFile() && info.size <= MAX_BYTES ? await readFile(path) : undefined;
  } catch {
    return undefined;
  }
}

/** Deletes both files of a version, unless one is, or sits under, a symlink. Returns the warning line when a file stays. */
async function deleteVersion(root: string, folder: string, version: string): Promise<string | undefined> {
  // The `.md` goes last: it is what counts as a version, so a half-done delete is tried again at the next save.
  const paths = [`${folder}/${version}.html`, `${folder}/${version}.md`];
  for (const path of paths) {
    const linked = await linkedPart(root, path);
    if (linked !== undefined) return symlinkLine(linked, 'is a symlink, so its version is not deleted');
  }
  for (const path of paths) {
    try {
      await rm(join(root, path), { force: true });
    } catch (error) {
      return `W-history ${JSON.stringify(path)} cannot be deleted (${errorMessage(error)})`;
    }
  }
  return undefined;
}

/** Saves the source and its page (rendered for its own path, so asset paths fit its folder) as the next version, unless the latest version already holds this source. After a save, the oldest versions above `limit` are deleted. Returns one warning line when the history folder is itself a symlink, or one per file or version a symlink blocks. */
export async function saveVersion(root: string, file: string, source: Buffer, renderPage: (pagePath: string) => string, limit?: number): Promise<string[]> {
  const names = await historyNames(root, file);
  const versions = versionsIn(names, '.md');
  const latest = versions.at(-1);
  if (latest !== undefined) {
    const saved = await readVersion(root, file, latest);
    if (saved === undefined) return [symlinkLine(versionPath(file, latest), 'is not a readable regular file, or sits under a symlink, so it is not read')];
    if (saved.equals(source)) return [];
  }
  // A number is never used again, so a page left without its source counts too.
  const highest = Math.max(numberOf(latest ?? 'v0'), numberOf(versionsIn(names, '.html').at(-1) ?? 'v0'));
  const next = versionName(highest + 1);
  const folder = `beautifact/history/${file}`;
  const linked = await linkedPart(root, `${folder}/${next}.md`);
  if (linked !== undefined && (linked === 'beautifact/history' || linked.startsWith('beautifact/history/'))) {
    return [symlinkLine(linked, 'is a symlink, so the history is not written')];
  }
  const sourceSkipped = await writeGuarded(root, `${folder}/${next}.md`, source);
  const skipped = [sourceSkipped, await writeGuarded(root, `${folder}/${next}.html`, renderPage(`${folder}/${next}.html`))];
  // Deleting comes after the save, so a failed save loses no version.
  if (limit !== undefined && sourceSkipped === undefined) {
    const oldest = [...versions, next].slice(0, -limit);
    for (const version of oldest) skipped.push(await deleteVersion(root, folder, version));
  }
  return skipped.filter((line) => line !== undefined);
}
