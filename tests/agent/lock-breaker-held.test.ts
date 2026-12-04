import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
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

describe('Stale lock while another process holds its breaker', () => {
  it('001-S03-T5.17 «Two rebuilds at once keep both ids»', async () => {
    // Test 001-S03-T5.17 «Two rebuilds at once keep both ids»: before the removal, the build is still waiting, the page is not written, and both `beautyfact/.lock` and `beautyfact/.lock.break` still exist with unchanged content. Within `5 s` after the removal, the build exits with code 0 and `beautyfact/docs/docs/login.html` is written.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const lockContent = endedPid();
    const breakerContent = String(process.ppid);
    const hourAgo = new Date(Date.now() - 3_600_000);
    const now = new Date();
    writeFileSync(project.path(LOCK), lockContent);
    utimesSync(project.path(LOCK), hourAgo, hourAgo);
    writeFileSync(project.path(BREAKER), breakerContent);
    utimesSync(project.path(BREAKER), now, now);

    let settled = false;
    const build = runSplit(project, ['build', 'docs/login.md']).then((run) => {
      settled = true;
      return run.code;
    });

    await pause(1_000);
    try {
      expect(settled, 'build settled before the breaker was removed').toBe(false);
      expect(existsSync(project.path(PAGE)), 'page written before the breaker was removed').toBe(false);
      expect(existsSync(project.path(LOCK)), `${LOCK} before the removal`).toBe(true);
      expect(existsSync(project.path(BREAKER)), `${BREAKER} before the removal`).toBe(true);
      expect(readFileSync(project.path(LOCK), 'utf8'), `${LOCK} content before the removal`).toBe(lockContent);
      expect(readFileSync(project.path(BREAKER), 'utf8'), `${BREAKER} content before the removal`).toBe(breakerContent);
    } finally {
      rmSync(project.path(BREAKER), { force: true });
    }
    const code = await Promise.race([build, pause(LIMIT_MS).then(() => STILL_WAITING)]);

    expect(code, 'exit code').toBe(0);
    expect(existsSync(project.path(PAGE)), `${PAGE} is written`).toBe(true);
  }, 20_000);
});
