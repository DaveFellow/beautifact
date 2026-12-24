// Makes the system deny the link check of one path and of everything under it. Test support only.
import fs, { realpathSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onTestFinished } from 'vitest';

type Method = ((...args: unknown[]) => unknown) & { native?: Method };
type Form = 'sync' | 'callback' | 'promise';

const ENTRY_POINTS: [object, string, Form][] = [
  [fs, 'lstatSync', 'sync'],
  [fs, 'lstat', 'callback'],
  [fs.promises, 'lstat', 'promise'],
  [fs, 'realpathSync', 'sync'],
  [fs, 'realpath', 'callback'],
  [fs.promises, 'realpath', 'promise'],
  [fs, 'readlinkSync', 'sync'],
  [fs, 'readlink', 'callback'],
  [fs.promises, 'readlink', 'promise'],
];

/**
 * Wraps `lstat`, `realpath`, `realpath.native`, and `readlink` in their sync, callback, and promise forms. Each fails
 * with `code` for `path` (relative to `root`) and everything under it. Reads, writes, and listings are left alone.
 * Returns the function that puts the real ones back, which also happens when the test ends.
 */
export function denyLinkChecks(root: string, path: string, code: 'EACCES' | 'EPERM' | 'EIO'): () => void {
  const denied = [resolve(join(root, path)), resolve(join(realpathSync(root), path))];
  const isDenied = (value: unknown): boolean => {
    const given = value instanceof URL ? fileURLToPath(value) : value;
    if (typeof given !== 'string') return false;
    const full = resolve(given);
    return denied.some((entry) => full === entry || full.startsWith(`${entry}${sep}`));
  };

  const wrap = (original: Method, target: object, name: string, form: Form): Method => {
    const wrapped: Method = (...args: unknown[]): unknown => {
      if (!isDenied(args[0])) return original.apply(target, args);
      const error = Object.assign(new Error(`${code}: denied by the test, ${name} '${String(args[0])}'`), {
        code,
        syscall: name.replace(/Sync$/, ''),
        path: String(args[0]),
      });
      if (form === 'sync') throw error;
      if (form === 'promise') return Promise.reject(error);
      process.nextTick(args.at(-1) as (failure: Error) => void, error);
      return undefined;
    };
    if (original.native !== undefined) wrapped.native = wrap(original.native, target, name, form);
    return wrapped;
  };

  const originals: [Record<string, Method>, string, Method][] = [];
  for (const [target, name, form] of ENTRY_POINTS) {
    const owner = target as Record<string, Method>;
    const original = owner[name] as Method;
    originals.push([owner, name, original]);
    owner[name] = wrap(original, target, name, form);
  }
  syncBuiltinESMExports();
  const restore = (): void => {
    for (const [owner, name, original] of originals) owner[name] = original;
    syncBuiltinESMExports();
  };
  onTestFinished(restore);
  return restore;
}
