// Changes the disk just before the code under test first reads or opens one file. Test support only.
import fs, { realpathSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onTestFinished } from 'vitest';

type Method = (...args: unknown[]) => unknown;
/** How a function says that it is done: by returning, by its callback, by its promise, or by the stream's events. */
type Form = 'sync' | 'callback' | 'promise' | 'stream';

const ENTRY_POINTS: [object, string, Form][] = [
  [fs, 'readFileSync', 'sync'],
  [fs, 'openSync', 'sync'],
  [fs, 'readFile', 'callback'],
  [fs, 'open', 'callback'],
  [fs, 'createReadStream', 'stream'],
  [fs, 'openAsBlob', 'promise'],
  [fs.promises, 'readFile', 'promise'],
  [fs.promises, 'open', 'promise'],
];

export interface SwapTrap {
  /** True once the swap ran. */
  ran: () => boolean;
  /** Puts the real functions back. It also happens when the test ends. */
  restore: () => void;
}

/** Calls `original`, and runs `undo` as soon as it has opened the file. */
function callThenUndo(form: Form, original: Method, target: object, args: unknown[], undo: () => void): unknown {
  if (form === 'sync') {
    try {
      return original.apply(target, args);
    } finally {
      undo();
    }
  }
  if (form === 'callback') {
    const done = args.at(-1) as Method;
    return original.apply(target, [
      ...args.slice(0, -1),
      (...results: unknown[]) => {
        undo();
        done(...results);
      },
    ]);
  }
  if (form === 'promise') return (original.apply(target, args) as Promise<unknown>).finally(undo);
  const stream = original.apply(target, args) as fs.ReadStream;
  stream.prependOnceListener('open', undo);
  stream.prependOnceListener('error', undo);
  return stream;
}

/**
 * Wraps every `node:fs` and `node:fs/promises` function that reads or opens a file. Just before the first such call for
 * `path` (relative to `root`), `swap` runs, and the call goes through. With `undo`, it runs as soon as that call has
 * opened the file.
 */
export function swapBeforeRead(root: string, path: string, swap: () => void, undo?: () => void): SwapTrap {
  const wanted = new Set([resolve(join(root, path)), resolve(join(realpathSync(root), path))]);
  let swapped = false;
  const originals: [Record<string, Method>, string, Method][] = [];
  for (const [target, name, form] of ENTRY_POINTS) {
    const owner = target as Record<string, Method>;
    const original = owner[name] as Method;
    originals.push([owner, name, original]);
    owner[name] = (...args: unknown[]): unknown => {
      const [first] = args;
      const given = first instanceof URL ? fileURLToPath(first) : first;
      if (swapped || typeof given !== 'string' || !wanted.has(resolve(given))) return original.apply(target, args);
      swapped = true;
      swap();
      if (undo === undefined) return original.apply(target, args);
      return callThenUndo(form, original, target, args, undo);
    };
  }
  syncBuiltinESMExports();
  const restore = (): void => {
    for (const [owner, name, original] of originals) owner[name] = original;
    syncBuiltinESMExports();
  };
  onTestFinished(restore);
  return { ran: () => swapped, restore };
}
