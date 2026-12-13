import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { describe, expect, it, onTestFinished } from 'vitest';
import { build } from '../../src/index.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { HOOK_CONFIG, pause } from '../support/hook.js';

const LOCK = 'beautyfact/.lock';
const PAGE = pagePathFor('docs/login.md');
const LIMIT_MS = 5_000;
const STILL_WAITING = `still running after ${LIMIT_MS} ms`;
const NOT_PAUSED = `not paused within ${LIMIT_MS} ms`;

/** A pause point that holds its first call until `resume`, and lets every later call through. */
function pausePoint(): { hook: () => Promise<void>; reached: Promise<string>; resume: () => void } {
  let reach = (): void => undefined;
  const reached = new Promise<string>((resolve) => {
    reach = () => {
      resolve('paused');
    };
  });
  let resume = (): void => undefined;
  const resumed = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let calls = 0;
  const hook = (): Promise<void> => {
    calls += 1;
    if (calls > 1) return Promise.resolve();
    reach();
    return resumed;
  };
  return { hook, reached, resume };
}

function writeFreshLock(path: string, pid: string): void {
  writeFileSync(path, pid);
  const now = new Date();
  utimesSync(path, now, now);
}

describe('Lock holder changes during the stale check under the breaker', () => {
  it('001-S04-T15.3 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S04-T15.3 «Two rebuilds at once keep both history versions»: 1 s after the second resume, `beautyfact/.lock` still holds `process.ppid`, `beautyfact/docs/docs/login.html` is not written, and the build has not settled. Within 5 s after the test removes the lock, the build exits with code 0 and the page is written. This fails every run if the stale check skips its re-read.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const exited = spawn(process.execPath, ['-e', '']);
    await new Promise((resolve) => exited.once('exit', resolve));
    writeFileSync(project.path(LOCK), String(exited.pid));
    const hourAgo = new Date(Date.now() - 3_600_000);
    utimesSync(project.path(LOCK), hourAgo, hourAgo);

    const live = spawn(process.execPath, ['-e', 'setInterval(() => undefined, 1000)']);
    const liveExit = new Promise((resolve) => live.once('exit', resolve));
    onTestFinished(() => {
      live.kill();
    });
    await new Promise((resolve) => live.once('spawn', resolve));

    const lockBreak = pausePoint();
    const staleCheck = pausePoint();
    let settled = false;
    const running = build({
      root: project.root,
      files: ['docs/login.md'],
      onLockBreak: lockBreak.hook,
      onStaleCheck: staleCheck.hook,
    }).then((result) => {
      settled = true;
      return result.ok ? 0 : 1;
    });

    const firstPause = await Promise.race([lockBreak.reached, pause(LIMIT_MS).then(() => NOT_PAUSED)]);
    writeFreshLock(project.path(LOCK), String(live.pid));
    lockBreak.resume();

    const secondPause = await Promise.race([staleCheck.reached, pause(LIMIT_MS).then(() => NOT_PAUSED)]);
    live.kill();
    await liveExit;
    const parent = String(process.ppid);
    writeFreshLock(project.path(LOCK), parent);
    staleCheck.resume();
    await pause(1_000);
    const lockBefore = existsSync(project.path(LOCK)) ? readFileSync(project.path(LOCK), 'utf8') : 'missing';
    const pageBefore = existsSync(project.path(PAGE));
    const settledBefore = settled;
    rmSync(project.path(LOCK), { force: true });
    const code = await Promise.race([running, pause(LIMIT_MS).then(() => STILL_WAITING)]);

    expect(firstPause, 'the waiter paused at onLockBreak').toBe('paused');
    expect(secondPause, 'the stale check under the breaker paused after reading the lock').toBe('paused');
    expect(lockBefore, `${LOCK} 1 s after the second resume`).toBe(parent);
    expect(pageBefore, 'page written before the removal').toBe(false);
    expect(settledBefore, 'build settled before the removal').toBe(false);
    expect(code, 'exit code').toBe(0);
    expect(existsSync(project.path(PAGE)), `${PAGE} is written`).toBe(true);
  }, 30_000);
});
