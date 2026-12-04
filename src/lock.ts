// One lock per project, so commands that write ids, pages, history, and the log never overwrite each other's work.
import { constants } from 'node:fs';
import { lstat, open, unlink, utimes, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { linkedPart } from './files.js';

const LOCK_PATH = 'beautyfact/.lock';
/** A lock this old, or whose process is gone, was left by a command that died. */
const STALE_MS = 30_000;
/** How often the holder shows that it is still alive. */
const HEARTBEAT_MS = 5_000;
/** The longest pause between two tries; the pause is random, so waiters do not move in step. */
const RETRY_MS = 20;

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

// Reads a lock file. Anything but a regular file gives undefined; a pipe or a link put there meanwhile cannot block.
async function readLock(path: string): Promise<{ text: string; mtimeMs: number } | undefined> {
  try {
    const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
    try {
      const info = await handle.stat();
      return info.isFile() ? { text: await handle.readFile('utf8'), mtimeMs: info.mtimeMs } : undefined;
    } finally {
      await handle.close();
    }
  } catch {
    return undefined;
  }
}

async function isStale(path: string): Promise<boolean> {
  const lock = await readLock(path);
  return lock !== undefined && (Date.now() - lock.mtimeMs > STALE_MS || isGone(Number(lock.text)));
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
async function breakStale(path: string): Promise<void> {
  const breaker = `${path}.break`;
  if (!(await claim(breaker))) {
    if (await isStale(breaker)) await unlink(breaker).catch(() => undefined);
    return;
  }
  try {
    if (await isStale(path)) await unlink(path).catch(() => undefined);
  } finally {
    await unlink(breaker).catch(() => undefined);
  }
}

// A waiter never gives up, so a command that has to wait still runs. It stops only for a lock that is not a regular
// file, and returns that path.
async function acquire(root: string): Promise<string | undefined> {
  const path = join(root, LOCK_PATH);
  for (;;) {
    const irregular = await irregularLock(root);
    if (irregular !== undefined) return irregular;
    if (await claim(path)) return undefined;
    if (await isStale(path)) await breakStale(path);
    await new Promise((resolve) => setTimeout(resolve, 1 + Math.random() * RETRY_MS));
  }
}

/**
 * Runs `run` while this process alone holds the project's lock. A lock or breaker that is not a regular file takes no
 * lock, and `run` gets the warning line to print. A tool folder that is a symlink, or that cannot hold a file, takes
 * no lock either: the writes under it are skipped or fail, and report that themselves.
 */
export async function withLock<T>(root: string, run: (warning?: string) => Promise<T>): Promise<T> {
  if ((await linkedPart(root, dirname(LOCK_PATH))) !== undefined) return run();
  const path = join(root, LOCK_PATH);
  let irregular: string | undefined;
  try {
    irregular = await acquire(root);
  } catch (error) {
    if (['EACCES', 'EPERM', 'EROFS'].includes(codeOf(error) ?? '')) return run();
    throw error;
  }
  if (irregular !== undefined) return run(`W-lock ${JSON.stringify(irregular)} is not a regular file, so the command runs without a lock`);
  const heartbeat = setInterval(() => {
    const now = new Date();
    utimes(path, now, now).catch(() => undefined);
  }, HEARTBEAT_MS);
  try {
    return await run();
  } finally {
    clearInterval(heartbeat);
    // Only a lock that still holds this process id is this command's to delete.
    if ((await readLock(path))?.text === String(process.pid)) await unlink(path).catch(() => undefined);
  }
}
