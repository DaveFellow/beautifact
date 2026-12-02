// Traces every file system call that names a path through `node:fs`: reads, opens, listings, stats, existence checks, and real-path lookups. Test support only.
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { afterEach, vi } from 'vitest';

export interface CallTrace {
  /** The path argument of every traced call, as given. */
  paths: string[];
  /** Stops tracing. */
  stop: () => void;
}

const SYNC_AND_CALLBACK = [
  'readFileSync',
  'readFile',
  'openSync',
  'open',
  'createReadStream',
  'readdirSync',
  'readdir',
  'opendirSync',
  'opendir',
  'statSync',
  'stat',
  'lstatSync',
  'lstat',
  'existsSync',
  'exists',
  'accessSync',
  'access',
  'realpathSync',
  'realpath',
  'readlinkSync',
  'readlink',
] as const;

const PROMISES = ['readFile', 'open', 'readdir', 'opendir', 'stat', 'lstat', 'access', 'realpath', 'readlink'] as const;

function pathOf(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (value instanceof URL) return value.pathname;
  if (Buffer.isBuffer(value)) return value.toString('utf8');
  return undefined;
}

/** Records the path of every file system call through `node:fs` and `node:fs/promises`. */
export function traceFsCalls(): CallTrace {
  const paths: string[] = [];
  const entryPoints: [object, string][] = [
    ...SYNC_AND_CALLBACK.map((name): [object, string] => [fs, name]),
    ...PROMISES.map((name): [object, string] => [fs.promises, name]),
  ];
  for (const [target, name] of entryPoints) {
    const owner = target as Record<string, ((...args: unknown[]) => unknown) & { native?: unknown }>;
    const original = owner[name] as ((...args: unknown[]) => unknown) & { native?: unknown };
    const spy = vi.spyOn(owner, name).mockImplementation((...args: unknown[]) => {
      const path = pathOf(args[0]);
      if (path !== undefined) paths.push(path);
      return original.apply(target, args);
    });
    // `realpath` and `realpathSync` carry a `native` variant; keep it reachable and traced.
    if (typeof original.native === 'function') {
      const native = original.native as (...args: unknown[]) => unknown;
      Object.assign(spy, {
        native: (...args: unknown[]): unknown => {
          const path = pathOf(args[0]);
          if (path !== undefined) paths.push(path);
          return native.apply(target, args);
        },
      });
    }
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

afterEach(() => {
  vi.restoreAllMocks();
  syncBuiltinESMExports();
});
