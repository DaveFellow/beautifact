// One lock per project, so commands that write ids, pages, history, and the log never overwrite each other's work.
import { constants } from 'node:fs';
import { lstat, open, unlink, utimes, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { linkedPart } from './files.js';
import type { BuildOptions } from './types.js';

/** The test pause points of `BuildOptions`. */
type Pauses = Pick<BuildOptions, 'onLockBreak' | 'onStaleCheck'>;

const LOCK_PATH = 'beautifact/.lock';
/** A lock this old, or whose process is gone, was left by a command that died. */
const STALE_MS = 30_000;
/** How often the holder shows that it is still alive. */
const HEARTBEAT_MS = 5_000;
/** The longest pause between two tries; the pause is random, so waiters do not move in step. */
const RETRY_MS = 20;
/** How long a denied lock is tried again before the command takes it that the folder does not allow a lock. */
const DENIED_MS = 500;

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException).code;

/** Creates the file only if it does not exist. False when another process holds it. Other failures throw. */
async function claim(path: string): Promise<boolean> {
  try {
    await writeFile(path, String(process.pid), { flag: 'wx' });
    return true;
  } catch (error) {
    if (codeOf(error) === 'EEXIST') return false;
    throw error;
  }
}

function isGone(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return codeOf(error) === 'ESRCH';
  }
}

// Windows answers EBUSY for a file that another program holds open without sharing it.
const isDenial = (error: unknown): boolean => ['EACCES', 'EPERM', 'EBUSY'].includes(codeOf(error) ?? '');

// Reads a lock file. Anything but a regular file gives undefined; a pipe or a link put there meanwhile cannot block.
// A denied read throws, so a lock that cannot be read is told apart from one that is gone.
async function readLock(path: string): Promise<{ text: string; mtimeMs: number } | undefined> {
  try {
    const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
    try {
      const info = await handle.stat();
      return info.isFile() ? { text: await handle.readFile('utf8'), mtimeMs: info.mtimeMs } : undefined;
    } finally {
      await handle.close();
    }
  } catch (error) {
    if (isDenial(error)) throw error;
    return undefined;
  }
}

async function isStale(path: string, onStaleCheck?: () => Promise<void>): Promise<boolean> {
  const lock = await readLock(path);
  if (lock === undefined) return false;
  if (Date.now() - lock.mtimeMs > STALE_MS) return true;
  await onStaleCheck?.();
  // The holder may have released the lock and ended since it was read, and another command may hold it now. A process
  // that is gone releases nothing, so only a lock that still names it was left behind.
  return isGone(Number(lock.text)) && (await readLock(path))?.text === lock.text;
}

/** The first of the lock and its breaker that exists but is not a regular file, as a path from the root. */
async function irregularLock(root: string): Promise<string | undefined> {
  for (const path of [LOCK_PATH, `${LOCK_PATH}.break`]) {
    const info = await lstat(join(root, path)).catch(() => undefined);
    if (info !== undefined && !info.isFile()) return path;
  }
  return undefined;
}

// Only one waiter at a time removes a stale lock, so none removes the lock another has just taken.
async function breakStale(path: string, { onLockBreak, onStaleCheck }: Pauses): Promise<void> {
  const breaker = `${path}.break`;
  if (!(await claim(breaker))) {
    if (await isStale(breaker)) await unlink(breaker).catch(() => undefined);
    return;
  }
  try {
    await onLockBreak?.();
    // Checked again under the breaker: another waiter may have broken the lock and taken it since the first check.
    if (await isStale(path, onStaleCheck)) await unlink(path).catch(() => undefined);
  } finally {
    await unlink(breaker).catch(() => undefined);
  }
}

/** A lock or breaker that stops the command from taking the lock, and why. */
interface Blocked {
  path: string;
  why: string;
}

// A waiter never gives up, so a command that has to wait still runs. It stops only for a lock that is not a regular
// file, or that stays unreadable, and returns that.
async function acquire(root: string, pauses: Pauses): Promise<Blocked | undefined> {
  const path = join(root, LOCK_PATH);
  let deniedSince: number | undefined;
  for (;;) {
    const irregular = await irregularLock(root);
    if (irregular !== undefined) return { path: irregular, why: 'is not a regular file' };
    try {
      if (await claim(path)) return undefined;
      if (await isStale(path)) await breakStale(path, pauses);
      deniedSince = undefined;
    } catch (error) {
      // Windows can deny a lock file for a moment while another process deletes it. Only a denial that lasts is real.
      if (!isDenial(error)) throw error;
      deniedSince ??= Date.now();
      if (Date.now() - deniedSince > DENIED_MS) {
        // With no lock there, it is the folder that does not allow one.
        const denied = (error as NodeJS.ErrnoException).path === `${path}.break` ? `${LOCK_PATH}.break` : LOCK_PATH;
        if ((await lstat(join(root, denied)).catch(() => undefined)) === undefined) throw error;
        return { path: denied, why: 'cannot be read' };
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1 + Math.random() * RETRY_MS));
  }
}

/**
 * Runs `run` while this process alone holds the project's lock. A lock or breaker that is not a regular file, or cannot
 * be read, takes no lock, and `run` gets the warning line to print. A tool folder that is a symlink, or that cannot hold
 * a file, takes no lock either: the writes under it are skipped or fail, and report that themselves. `pauses` holds the
 * test pause points of `BuildOptions`.
 */
export async function withLock<T>(root: string, run: (warning?: string) => Promise<T>, pauses: Pauses = {}): Promise<T> {
  if ((await linkedPart(root, dirname(LOCK_PATH))) !== undefined) return run();
  const path = join(root, LOCK_PATH);
  let blocked: Blocked | undefined;
  try {
    blocked = await acquire(root, pauses);
  } catch (error) {
    if (['EACCES', 'EPERM', 'EROFS'].includes(codeOf(error) ?? '')) return run();
    throw error;
  }
  if (blocked !== undefined) return run(`W-lock ${JSON.stringify(blocked.path)} ${blocked.why}, so the command runs without a lock`);
  const heartbeat = setInterval(() => {
    const now = new Date();
    utimes(path, now, now).catch(() => undefined);
  }, HEARTBEAT_MS);
  try {
    return await run();
  } finally {
    clearInterval(heartbeat);
    // Only a lock that still holds this process id is this command's to delete.
    const held = await readLock(path).catch(() => undefined);
    if (held?.text === String(process.pid)) await unlink(path).catch(() => undefined);
  }
}
