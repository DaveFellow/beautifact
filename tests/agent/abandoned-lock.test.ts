import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, utimesSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';
import { HOOK_CONFIG, pause } from '../support/hook.js';

const LOCK = 'beautyfact/.lock';
const PAGE = pagePathFor('docs/login.md');
/** A build that is still waiting after this long counts as hung. */
const LIMIT_MS = 5_000;
const STILL_WAITING = `still running after ${LIMIT_MS} ms`;

/** Runs `bf build docs/login.md` in this process. Resolves to its exit code, or to `STILL_WAITING` after `LIMIT_MS`. */
async function buildWithin(project: Parameters<typeof runSplit>[0]): Promise<number | string> {
  const build = runSplit(project, ['build', 'docs/login.md']).then((run) => run.code);
  return Promise.race([build, pause(LIMIT_MS).then(() => STILL_WAITING)]);
}

describe('Lock left by a command that died', () => {
  it('001-S03-T5.11 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S03-T5.11 «Two rebuilds at once keep both history versions»: within `5 s`, the build exits with code 0, `beautyfact/docs/docs/login.html` is written, and `beautyfact/.lock` is gone.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const ended = spawnSync(process.execPath, ['-e', '']);
    writeFileSync(project.path(LOCK), String(ended.pid));
    const now = new Date();
    utimesSync(project.path(LOCK), now, now);

    const code = await buildWithin(project);

    expect(code, 'exit code').toBe(0);
    expect(existsSync(project.path(PAGE)), `${PAGE} is written`).toBe(true);
    expect(existsSync(project.path(LOCK)), 'beautyfact/.lock after the build').toBe(false);
  }, 20_000);

  it('001-S03-T5.12 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S03-T5.12 «Two rebuilds at once keep both history versions»: within `5 s`, the build exits with code 0 and `beautyfact/docs/docs/login.html` is written.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    writeFileSync(project.path(LOCK), String(process.ppid));
    const hourAgo = new Date(Date.now() - 3_600_000);
    utimesSync(project.path(LOCK), hourAgo, hourAgo);

    const code = await buildWithin(project);

    expect(code, 'exit code').toBe(0);
    expect(existsSync(project.path(PAGE)), `${PAGE} is written`).toBe(true);
  }, 20_000);

  // Skipped on Windows: chmod there cannot stop new files in a folder, so the folder cannot be made read-only.
  it.skipIf(process.platform === 'win32')('001-S03-T5.13 «Two rebuilds at once keep both history versions»', async () => {
    // Test 001-S03-T5.13 «Two rebuilds at once keep both history versions»: within `5 s`, the build returns with exit code 0 and does not hang. `beautyfact/.lock` does not exist.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    chmodSync(project.path('beautyfact'), 0o555);
    let code: number | string;
    try {
      // Root ignores mode 0555. This probe makes the test fail loudly if the folder can still be written.
      expect(
        () => writeFileSync(project.path('beautyfact/probe.txt'), 'probe'),
        'writing into beautyfact/ with mode 0555',
      ).toThrow();
      code = await buildWithin(project);
    } finally {
      chmodSync(project.path('beautyfact'), 0o755);
    }

    expect(code, 'exit code').toBe(0);
    expect(existsSync(project.path(LOCK)), 'beautyfact/.lock').toBe(false);
  }, 20_000);
});
