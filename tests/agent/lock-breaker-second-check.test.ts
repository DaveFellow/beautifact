import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { HOOK_CONFIG, pause } from '../support/hook.js';

const LOCK = 'beautyfact/.lock';
const PAGE = pagePathFor('docs/login.md');
const LIMIT_MS = 5_000;
const STILL_WAITING = `still running after ${LIMIT_MS} ms`;
const NOT_PAUSED = `not paused within ${LIMIT_MS} ms`;

describe('Lock breaker checks again before it removes the lock', () => {
  it('001-S04-T8.1 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S04-T8.1 «Two rebuilds at once keep both history versions»: before the removal, `beautyfact/.lock` still holds the live process id, the page is not written, and the build is still waiting. Within `5 s` after the removal, the build exits with code 0 (its result is ok) and `beautyfact/docs/docs/login.html` is written. At the pause, `beautyfact/.lock.break` is held and `beautyfact/.lock` still holds the exited child's process id. This fails on every run if the second stale check is removed.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const exited = String(spawnSync(process.execPath, ['-e', '']).pid);
    writeFileSync(project.path(LOCK), exited);
    const hourAgo = new Date(Date.now() - 3_600_000);
    utimesSync(project.path(LOCK), hourAgo, hourAgo);

    let paused = (): void => undefined;
    let breakerHeld: boolean | undefined;
    let lockAtPause = 'not read';
    const reached = new Promise<string>((resolve) => {
      paused = () => {
        breakerHeld = lstatSync(project.path('beautyfact/.lock.break'), { throwIfNoEntry: false })?.isFile();
        const lockStat = lstatSync(project.path(LOCK), { throwIfNoEntry: false });
        lockAtPause = lockStat === undefined ? 'missing' : lockStat.isFile() ? readFileSync(project.path(LOCK), 'utf8') : 'not a regular file';
        resolve('paused');
      };
    });
    let resume = (): void => undefined;
    const resumed = new Promise<void>((resolve) => {
      resume = resolve;
    });
    let calls = 0;
    const onLockBreak = (): Promise<void> => {
      calls += 1;
      if (calls > 1) return Promise.resolve();
      paused();
      return resumed;
    };

    let settled = false;
    const running = build({ root: project.root, files: ['docs/login.md'], onLockBreak }).then((result) => {
      settled = true;
      return result.ok ? 0 : 1;
    });

    const pauseState = await Promise.race([reached, pause(LIMIT_MS).then(() => NOT_PAUSED)]);
    const live = String(process.ppid);
    writeFileSync(project.path(LOCK), live);
    const now = new Date();
    utimesSync(project.path(LOCK), now, now);
    resume();
    await pause(1_000);
    try {
      expect(pauseState, 'the waiter paused after taking beautyfact/.lock.break').toBe('paused');
      expect(breakerHeld, 'the waiter holds beautyfact/.lock.break while paused').toBe(true);
      expect(lockAtPause, `${LOCK} at the pause still holds the exited child's process id`).toBe(exited);
      expect(existsSync(project.path(LOCK)) ? readFileSync(project.path(LOCK), 'utf8') : 'missing', `${LOCK} before the removal`).toBe(live);
      expect(existsSync(project.path(PAGE)), 'page written before the removal').toBe(false);
      expect(settled, 'build settled before the removal').toBe(false);
    } finally {
      rmSync(project.path(LOCK), { force: true });
    }
    const code = await Promise.race([running, pause(LIMIT_MS).then(() => STILL_WAITING)]);

    expect(code, 'exit code').toBe(0);
    expect(existsSync(project.path(PAGE)), `${PAGE} is written`).toBe(true);
  }, 30_000);
});
