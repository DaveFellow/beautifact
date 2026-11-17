// `beautyfact/ids.json`: every id the project has used, and the replacements of duplicate ids.
import { randomInt } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { jsonDepth, LINK_WORDS, linkedPart, MAX_BYTES, MAX_JSON_DEPTH, symlinkLine, writeGuarded } from './files.js';
import type { IndexEntry } from './render.js';

export interface Registry {
  ids: Map<string, IndexEntry>;
  /** `<file>#<id>#<n>` → the id that replaces the n-th duplicate of `<id>` on that file's page. */
  replacements: Map<string, string>;
  /** Set when the file is a symlink or unusable: the registry counts as empty, the file is left alone, and this line says why. */
  warning?: string;
}

const REGISTRY_PATH = 'beautyfact/ids.json';
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const ALPHANUMERIC = `${LETTERS}0123456789`;

interface Stored {
  ids?: Record<string, IndexEntry>;
  replacements?: Record<string, string>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function isUsable(stored: unknown): stored is Stored {
  if (!isRecord(stored)) return false;
  const { ids, replacements } = stored;
  const idsOk =
    ids === undefined ||
    (isRecord(ids) &&
      Object.values(ids).every(
        (entry) => isRecord(entry) && typeof entry.title === 'string' && typeof entry.file === 'string' && (entry.status === 'active' || entry.status === 'removed'),
      ));
  const replacementsOk = replacements === undefined || (isRecord(replacements) && Object.values(replacements).every((id) => typeof id === 'string'));
  return idsOk && replacementsOk;
}

/** Reads the registry. A symlink, a file over 5 MB, or text that is not a registry counts as empty, with a warning. */
export async function loadRegistry(root: string): Promise<Registry> {
  const empty = (warning?: string): Registry => ({ ids: new Map(), replacements: new Map(), ...(warning === undefined ? {} : { warning }) });
  if ((await linkedPart(root, REGISTRY_PATH)) !== undefined) return empty(symlinkLine(REGISTRY_PATH, LINK_WORDS));
  const path = join(root, REGISTRY_PATH);
  const info = await stat(path).catch(() => undefined);
  if (info === undefined) return empty();
  const unusable = (): Registry => empty(`W-registry ${JSON.stringify(REGISTRY_PATH)} is not a usable registry, so it counts as empty and is left unchanged`);
  if (!info.isFile() || info.size > MAX_BYTES) return unusable();
  let stored: unknown;
  try {
    const text = await readFile(path, 'utf8');
    if (jsonDepth(text) > MAX_JSON_DEPTH) return unusable();
    stored = JSON.parse(text);
  } catch {
    return unusable();
  }
  if (!isUsable(stored)) return unusable();
  // Only the known fields are kept; anything else in the file is dropped.
  const ids = Object.entries(stored.ids ?? {}).map(([id, entry]): [string, IndexEntry] => [id, { title: entry.title, file: entry.file, status: entry.status }]);
  return { ids: new Map(ids), replacements: new Map(Object.entries(stored.replacements ?? {})) };
}

/** Writes the registry. Returns the warning line when a symlink blocks the write. */
export async function saveRegistry(root: string, registry: Registry): Promise<string | undefined> {
  if (registry.warning !== undefined) return undefined;
  const stored = { ids: Object.fromEntries(registry.ids), replacements: Object.fromEntries(registry.replacements) };
  return writeGuarded(root, REGISTRY_PATH, `${JSON.stringify(stored, null, 2)}\n`);
}

export function cloneRegistry(registry: Registry): Registry {
  return {
    ids: new Map([...registry.ids].map(([id, entry]) => [id, { ...entry }])),
    replacements: new Map(registry.replacements),
  };
}

/** A random id: a letter, then three letters or digits. */
export function randomId(): string {
  let id = LETTERS[randomInt(LETTERS.length)] as string;
  for (let i = 0; i < 3; i += 1) id += ALPHANUMERIC[randomInt(ALPHANUMERIC.length)] as string;
  return id;
}
