import { existsSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../src/cli.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { HOOK_CONFIG } from '../support/hook.js';

const LOCK = 'beautifact/.lock';

/** A real pause: only the clocks (`Date`, `performance.now`, `process.hrtime`) are faked in this file, so `setTimeout` keeps real time. */
const realPause = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

describe('Lock wait', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('001-S03-T5.5 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S03-T5.5 «Two rebuilds at once keep both history versions»: before the removal, the build is still waiting and the page is not written; after the lock is removed it exits with code 0, prints no `E-lock` line, and `beautifact/docs/docs/login.html` is written
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const start = Date.now();
    // A live holder: this test process, with a lock file touched one hour ahead, so it is neither gone nor too old.
    writeFileSync(project.path(LOCK), String(process.pid));
    const ahead = new Date(start + 3_600_000);
    utimesSync(project.path(LOCK), ahead, ahead);
    vi.useFakeTimers({ toFake: ['Date', 'performance', 'hrtime'], now: start });

    const out: string[] = [];
    const err: string[] = [];
    const result = main(['build', 'docs/login.md'], { cwd: project.root, out: (line) => out.push(line), err: (line) => err.push(line) }).catch(
      (error: unknown) => (error instanceof Error ? error.message : String(error)),
    );

    let settled = false;
    void result.then(() => {
      settled = true;
    });

    await realPause(300);
    vi.advanceTimersByTime(120_000);
    await realPause(500);
    try {
      expect(settled, 'build settled before the lock was removed').toBe(false);
      expect(existsSync(project.path(pagePathFor('docs/login.md'))), 'page written before the lock was removed').toBe(false);
    } finally {
      rmSync(project.path(LOCK), { force: true });
    }
    const code = await Promise.race([result, realPause(5_000).then(() => 'still waiting 5 s after the lock was removed')]);

    expect(code, 'exit code').toBe(0);
    expect([...out, ...err].filter((line) => line.includes('E-lock')), 'E-lock lines').toEqual([]);
    expect(existsSync(project.path(pagePathFor('docs/login.md'))), 'page is written').toBe(true);
  }, 20_000);
});
