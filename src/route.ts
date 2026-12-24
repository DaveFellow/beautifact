// The clean address that `bf serve` gives each page when the config has a `route`. Nothing on disk moves.
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { linkedPart } from './files.js';

const TOOL_DIR = 'beautifact';
/** The folder of the tool directory that holds the pages. */
const PAGES = 'docs';
const PAGE_END = '.html';
/** The number of the first renamed address, as in `config.json-2`. */
const FIRST_NUMBER = 2;

/** True when a regular file is at `path`. */
export async function isFile(path: string): Promise<boolean> {
  return (await stat(path).catch(() => undefined))?.isFile() === true;
}

/** Adds each page under `folder` of `beautifact/docs/` to `found`, by its path there without `.html`. A link is not followed. */
async function walkPages(root: string, folder: string, found: string[]): Promise<void> {
  const entries = await readdir(join(root, TOOL_DIR, PAGES, folder), { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const path = `${folder}${entry.name}`;
    if (entry.isDirectory()) await walkPages(root, `${path}/`, found);
    else if (entry.isFile() && path.endsWith(PAGE_END)) found.push(path.slice(0, -PAGE_END.length));
  }
}

/** True when a file of the tool directory is served at `address`, so a page cannot be. A link is never served. */
async function isTaken(root: string, address: string): Promise<boolean> {
  const path = `${TOOL_DIR}/${address}`;
  return (await linkedPart(root, path)) === undefined && (await isFile(join(root, path)));
}

/** What every address starts with: nothing for the route `/`, or the route's name and a slash. */
const prefixOf = (route: string): string => (route === '/' ? '' : `${route.slice(1)}/`);

/** The address of each page, without its leading slash, by the page's name. */
async function addresses(root: string, route: string): Promise<Map<string, string>> {
  const found: string[] = [];
  if ((await linkedPart(root, `${TOOL_DIR}/${PAGES}`)) === undefined) await walkPages(root, '', found);
  const pages = new Set(found.sort());
  const prefix = prefixOf(route);
  const given = new Map<string, string>();
  const renamed: string[] = [];
  for (const page of pages) {
    // A page named `x.html` would sit where a link to the page `x` beside it leads.
    const linked = page.endsWith(PAGE_END) && pages.has(page.slice(0, -PAGE_END.length));
    if (linked || (await isTaken(root, `${prefix}${page}`))) renamed.push(page);
    else given.set(page, `${prefix}${page}`);
  }
  // Renamed only now, so that a page whose own address is free keeps it.
  const used = new Set(given.values());
  for (const page of renamed) {
    let number = FIRST_NUMBER;
    let address = `${prefix}${page}-${number}`;
    while (used.has(address) || (await isTaken(root, address))) {
      number += 1;
      address = `${prefix}${page}-${number}`;
    }
    used.add(address);
    given.set(page, address);
  }
  return given;
}

/**
 * The page that a request path names when no file has that path, as a path under the tool directory. `clean` is false
 * when the path is not the page's clean address but its file name beside that address, as a relative link writes it.
 */
export async function pageAt(root: string, route: string, path: string): Promise<{ file: string; clean: boolean } | undefined> {
  const given = await addresses(root, route);
  const fileOf = (page: string): string => `${PAGES}/${page}${PAGE_END}`;
  for (const [page, address] of given) if (address === path) return { file: fileOf(page), clean: true };
  const prefix = prefixOf(route);
  if (!path.startsWith(prefix) || !path.endsWith(PAGE_END)) return undefined;
  const page = path.slice(prefix.length, -PAGE_END.length);
  return given.has(page) ? { file: fileOf(page), clean: false } : undefined;
}

/**
 * The clean address of `file`, a path under the tool directory, as a URL path, or undefined when it is not a page. Each
 * part is encoded, so the address starts with one slash and never leads to another host.
 */
export async function addressOf(root: string, route: string, file: string): Promise<string | undefined> {
  if (!file.startsWith(`${PAGES}/`) || !file.endsWith(PAGE_END)) return undefined;
  const address = (await addresses(root, route)).get(file.slice(PAGES.length + 1, -PAGE_END.length));
  return address === undefined ? undefined : `/${address.split('/').map(encodeURIComponent).join('/')}`;
}
