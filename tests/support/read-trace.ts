// Traces every file read through `node:fs`, with the real path of each. Test support only.
import fs, { realpathSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute, resolve, sep } from 'node:path';
import { afterEach, vi } from 'vitest';

/** The real path of `path`, or the path itself when it cannot be resolved. */
export function realOrSelf(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

export interface ReadTrace {
  /** Every path read or opened: the absolute path as given, then its real path. */
  paths: string[];
  /** Stops tracing. */
  stop: () => void;
}

/** Records every file read or open through `node:fs` and `node:fs/promises`. Relative paths resolve from `root`. */
export function traceReads(root: string): ReadTrace {
  const paths: string[] = [];
  const entryPoints: [object, string][] = [
    [fs, 'readFileSync'],
    [fs, 'readFile'],
    [fs, 'openSync'],
    [fs, 'open'],
    [fs, 'createReadStream'],
    [fs.promises, 'readFile'],
    [fs.promises, 'open'],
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

/** True when `path` is `folder` or lies under it. Both are absolute. */
export function isInside(path: string, folder: string): boolean {
  return path === folder || path.startsWith(`${folder}${sep}`);
}

afterEach(() => {
  vi.restoreAllMocks();
  syncBuiltinESMExports();
});
