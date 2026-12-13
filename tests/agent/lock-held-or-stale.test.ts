import { spawn, spawnSync } from 'node:child_process';
import { existsSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';
import { HOOK_CONFIG, pause } from '../support/hook.js';

const LOCK = 'beautyfact/.lock';
const BREAKER = 'beautyfact/.lock.break';
const PAGE = pagePathFor('docs/login.md');
const LIMIT_MS = 5_000;
const STILL_WAITING = `still running after ${LIMIT_MS} ms`;

/** The id of a child process that has already exited. */
function endedPid(): string {
  return String(spawnSync(process.execPath, ['-e', '']).pid);
}

describe('Lock that is held, or left behind with its breaker', () => {
  it('001-S03-T5.14 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S03-T5.14 «Two rebuilds at once keep both history versions»: before the removal, the build is still waiting and the page is not written. Within `5 s` after the removal, the build exits with code 0 and `beautyfact/docs/docs/login.html` is written.
    // Process id 1 is always running on Linux. Windows has no such id, so there the lock holds the id of a child kept running for this test.
    const holder =
      process.platform === 'win32'
        ? spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
        : undefined;
    const heldPid = holder === undefined ? '1' : String(holder.pid);
    try {
      expect(heldPid, 'id of the running process held in the lock').toMatch(/^\d+$/);
      for (const [label, content] of [
        ['empty lock', ''],
        [`lock holding ${heldPid}`, heldPid],
      ] as const) {
        const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
        writeFileSync(project.path(LOCK), content);
        const now = new Date();
        utimesSync(project.path(LOCK), now, now);

        let settled = false;
        const build = runSplit(project, ['build', 'docs/login.md']).then((run) => {
          settled = true;
          return run.code;
        });

        await pause(1_000);
        try {
          expect(settled, `build settled before the lock was removed (${label})`).toBe(false);
          expect(existsSync(project.path(PAGE)), `page written before the lock was removed (${label})`).toBe(false);
        } finally {
          rmSync(project.path(LOCK), { force: true });
        }
        const code = await Promise.race([build, pause(LIMIT_MS).then(() => STILL_WAITING)]);

        expect(code, `exit code (${label})`).toBe(0);
        expect(existsSync(project.path(PAGE)), `${PAGE} is written (${label})`).toBe(true);
      }
    } finally {
      holder?.kill();
    }
  }, 30_000);

  it('001-S03-T5.16 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S03-T5.16 «Two rebuilds at once keep both history versions»: within `5 s`, the build exits with code 0 and `beautyfact/docs/docs/login.html` is written. Neither `beautyfact/.lock` nor `beautyfact/.lock.break` is left behind.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const hourAgo = new Date(Date.now() - 3_600_000);
    for (const path of [LOCK, BREAKER]) {
      writeFileSync(project.path(path), endedPid());
      utimesSync(project.path(path), hourAgo, hourAgo);
    }

    const build = runSplit(project, ['build', 'docs/login.md']).then((run) => run.code);
    const code = await Promise.race([build, pause(LIMIT_MS).then(() => STILL_WAITING)]);

    expect(code, 'exit code').toBe(0);
    expect(existsSync(project.path(PAGE)), `${PAGE} is written`).toBe(true);
    expect(existsSync(project.path(LOCK)), `${LOCK} after the build`).toBe(false);
    expect(existsSync(project.path(BREAKER)), `${BREAKER} after the build`).toBe(false);
  }, 20_000);
});
