// Swaps a path for a link in the middle of a command, around a chosen `node:fs` call on the target. Test support only.
import fs, { existsSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, resolve, sep } from 'node:path';
import { afterEach, vi } from 'vitest';

type Call = (...args: unknown[]) => unknown;

/** The path argument of a call, absolute, with `/`, and in one letter case on Windows. Undefined for a handle. */
export function pathKey(value: unknown): string | undefined {
  if (typeof value !== 'string' && !Buffer.isBuffer(value)) return undefined;
  const path = resolve(value.toString()).split(sep).join('/');
  return process.platform === 'win32' ? path.toLowerCase() : path;
}

/** True when `flags` of an `open` call allow a write. No flags means read-only. */
export function opensForWriting(flags: unknown): boolean {
  if (typeof flags === 'number') return (flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR)) !== 0;
  return typeof flags === 'string' && /[wa+]/.test(flags);
}

/** Replaces one `node:fs` or `node:fs/promises` function until the test ends. */
export function wrapFs(owner: object, name: string, wrap: (original: Call, args: unknown[]) => unknown): void {
  const target = owner as Record<string, Call>;
  const original = target[name] as Call;
  vi.spyOn(target, name).mockImplementation((...args: unknown[]) => wrap((...now) => original.apply(owner, now), args));
  syncBuiltinESMExports();
}

export interface Swap {
  /** True once the swap has run to its end. */
  ran: () => boolean;
  /** Restores the file system calls. */
  stop: () => void;
}

function restore(): void {
  vi.restoreAllMocks();
  syncBuiltinESMExports();
}

afterEach(restore);

/** Runs `swap` once. */
function once(swap: () => void): { run: () => void; handle: Swap } {
  let started = false;
  let done = false;
  return {
    run: () => {
      if (started) return;
      started = true;
      swap();
      done = true;
    },
    handle: { ran: () => done, stop: restore },
  };
}

/** `path`, given from the root of `makeRoot`, names the same file as the argument of a call. */
const matches = (path: string): ((value: unknown) => boolean) => {
  const end = `/root/${process.platform === 'win32' ? path.toLowerCase() : path}`;
  return (value) => pathKey(value)?.endsWith(end) === true;
};

/** Runs `swap` inside the first call that opens or writes `path` for writing, before that call goes through. */
export function swapBeforeWrite(path: string, swap: () => void): Swap {
  const named = matches(path);
  const { run, handle } = once(swap);
  const writers = ['writeFile', 'appendFile', 'truncate', 'writeFileSync', 'appendFileSync', 'truncateSync', 'createWriteStream'];
  const before =
    (writes: (args: unknown[]) => boolean) =>
    (original: Call, args: unknown[]): unknown => {
      if (named(args[0]) && writes(args)) run();
      return original(...args);
    };
  for (const name of writers) wrapFs(fs, name, before(() => true));
  for (const name of ['writeFile', 'appendFile', 'truncate']) wrapFs(fs.promises, name, before(() => true));
  for (const name of ['open', 'openSync']) wrapFs(fs, name, before((args) => opensForWriting(args[1])));
  wrapFs(fs.promises, 'open', before((args) => opensForWriting(args[1])));
  return handle;
}

/**
 * Runs `swap` right after the walk down to `path` has looked at it: the first `lstat`, `stat`, or `open` of `path` that
 * directly follows a look at its folder. Every check of the file itself is then over, and only a later check of the
 * folder can see the swap.
 */
export function swapBeforeDelete(path: string, swap: () => void): Swap {
  const named = matches(path);
  const namedFolder = matches(dirname(path));
  const { run, handle } = once(swap);
  let folderSeen = false;
  const look = (value: unknown): (() => void) => {
    const hit = folderSeen && named(value);
    folderSeen = namedFolder(value);
    return hit ? run : () => undefined;
  };
  for (const name of ['lstatSync', 'statSync', 'openSync']) {
    wrapFs(fs, name, (original, args) => {
      const after = look(args[0]);
      const result = original(...args);
      after();
      return result;
    });
  }
  for (const name of ['lstat', 'stat', 'open']) {
    wrapFs(fs.promises, name, async (original, args) => {
      const after = look(args[0]);
      const result = await original(...args);
      after();
      return result;
    });
  }
  return handle;
}

/** Moves `folder` to `away`, and links `folder` to `target` as a junction, which other systems treat as a normal link. */
export function replaceFolder(folder: string, target: string, away: string): void {
  if (existsSync(folder)) renameSync(folder, away);
  symlinkSync(target, folder, 'junction');
}

/** Replaces the file at `path` with a symlink to `target`. */
export function replaceFile(path: string, target: string): void {
  rmSync(path, { force: true });
  symlinkSync(target, path, 'file');
}
