// Projects whose built pages have pinned bytes: a shipped theme and its sources, all with LF line ends. Test support only.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { REPO, tempFolder } from './package-repo.js';

/** The assets that `scripts/build-demo.mjs` gives the `webawesome` theme. */
const WEB_AWESOME = 'https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist-cdn/';

/** Copies every file under `from` to `to`, with LF line ends, because a Windows checkout has CRLF. */
function copyAsLf(from: string, to: string): void {
  for (const entry of readdirSync(from, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const source = join(entry.parentPath, entry.name);
    const target = join(to, relative(from, source));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(source, 'utf8').replaceAll('\r\n', '\n'));
  }
}

/**
 * A new project that holds the Markdown of the repository folder `sources` in `folder`, and the shipped `theme`, set up
 * as `scripts/build-demo.mjs` does. Removed when the test ends.
 */
export function pinnedProject(theme: 'default' | 'webawesome', sources: string, folder: string): string {
  const root = tempFolder('bf-pinned-');
  copyAsLf(join(REPO, sources), join(root, folder));
  copyAsLf(join(REPO, 'themes', theme), join(root, 'beautifact', 'themes', theme));
  const assets = theme === 'webawesome' ? [`${WEB_AWESOME}styles/webawesome.css`, `${WEB_AWESOME}webawesome.loader.js`] : [];
  const config = { mode: 'manual', watch: [`${folder}/*.md`], theme, ...(assets.length > 0 ? { assets } : {}) };
  writeFileSync(join(root, 'beautifact', 'config.json'), JSON.stringify(config));
  return root;
}

/** The SHA-256 of each named page under `beautifact/docs/<folder>/`, by name. */
export function pageHashes(root: string, folder: string, names: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    names.map((name) => {
      const bytes = readFileSync(join(root, 'beautifact', 'docs', folder, `${name}.html`));
      return [name, createHash('sha256').update(bytes).digest('hex')];
    }),
  );
}
