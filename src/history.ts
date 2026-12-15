// `beautifact/history/<source path>/vNNNN.md` and `.html`: what each build saw and wrote.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { linkedPart, MAX_BYTES, symlinkLine, writeGuarded } from './files.js';

const historyDir = (root: string, file: string): string => join(root, 'beautifact/history', file);

/** The saved version names of a source, oldest first. */
export async function listVersions(root: string, file: string): Promise<string[]> {
  if ((await linkedPart(root, `beautifact/history/${file}`)) !== undefined) return [];
  const names = await readdir(historyDir(root, file)).catch(() => [] as string[]);
  return names
    .filter((name) => /^v\d+\.md$/.test(name))
    .map((name) => name.slice(0, -3))
    .sort();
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

/** Saves the source and its page (rendered for its own path, so asset paths fit its folder) as the next version, unless the latest version already holds this source. Returns one warning line when the history folder is itself a symlink, or one per file a symlink blocks. */
export async function saveVersion(root: string, file: string, source: Buffer, renderPage: (pagePath: string) => string): Promise<string[]> {
  const versions = await listVersions(root, file);
  const latest = versions.at(-1);
  if (latest !== undefined) {
    const saved = await readVersion(root, file, latest);
    if (saved === undefined) return [symlinkLine(versionPath(file, latest), 'is not a readable regular file, or sits under a symlink, so it is not read')];
    if (saved.equals(source)) return [];
  }
  const next = `v${String(versions.length + 1).padStart(4, '0')}`;
  const folder = `beautifact/history/${file}`;
  const linked = await linkedPart(root, `${folder}/${next}.md`);
  if (linked !== undefined && (linked === 'beautifact/history' || linked.startsWith('beautifact/history/'))) {
    return [symlinkLine(linked, 'is a symlink, so the history is not written')];
  }
  const skipped = [await writeGuarded(root, `${folder}/${next}.md`, source), await writeGuarded(root, `${folder}/${next}.html`, renderPage(`${folder}/${next}.html`))];
  return skipped.filter((line) => line !== undefined);
}
