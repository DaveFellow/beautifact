// Traces every folder listing and file read through `node:fs`, with the real path of each. Test support only.
import fs, { realpathSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute, resolve, sep } from 'node:path';
import { afterEach, vi } from 'vitest';

function realOrSelf(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

export interface AccessTrace {
  /** Every path listed, read, or opened: the absolute path as given, then its real path. */
  paths: string[];
  /** Stops tracing. */
  stop: () => void;
}

/** Records every folder listing, file read, and file open through `node:fs` and `node:fs/promises`. */
export function traceListingsAndReads(root: string): AccessTrace {
  const paths: string[] = [];
  const entryPoints: [object, string][] = [
    [fs, 'readFileSync'],
    [fs, 'readFile'],
    [fs, 'openSync'],
    [fs, 'open'],
    [fs, 'createReadStream'],
    [fs, 'readdirSync'],
    [fs, 'readdir'],
    [fs, 'opendirSync'],
    [fs, 'opendir'],
    [fs.promises, 'readFile'],
    [fs.promises, 'open'],
    [fs.promises, 'readdir'],
    [fs.promises, 'opendir'],
  ];
  for (const [target, name] of entryPoints) {
    const owner = target as Record<string, (...args: unknown[]) => unknown>;
    const original = owner[name] as (...args: unknown[]) => unknown;
    vi.spyOn(owner, name).mockImplementation((...args: unknown[]) => {
      const [path] = args;
      if (typeof path === 'string' || path instanceof URL) {
        const raw = path instanceof URL ? path.pathname : path;
        const full = isAbsolute(raw) ? raw : resolve(root, raw);
        paths.push(full, realOrSelf(full));
      }
      return original.apply(target, args);
    });
  }
  syncBuiltinESMExports();
  return {
    paths,
    stop: () => {
      vi.restoreAllMocks();
      syncBuiltinESMExports();
    },
  };
}

/** The traced paths that are `folder` or lie under it, by the path as given or by its real path. */
export function accessesInside(trace: AccessTrace, folder: string): string[] {
  const real = realOrSelf(folder);
  return trace.paths.filter((path) =>
    [folder, real].some((base) => path === base || path.startsWith(`${base}${sep}`)),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  syncBuiltinESMExports();
});
