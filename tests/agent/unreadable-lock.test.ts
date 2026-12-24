import { spawn } from 'node:child_process';
import fs, { existsSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { describe, expect, it, onTestFinished } from 'vitest';
import { opensForWriting, pathKey, wrapFs } from '../support/fs-swap.js';
import { HOOK_CONFIG, pause } from '../support/hook.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project } from '../support/project.js';
import { isWarningLine, runSplit, type SplitRun } from '../support/split-run.js';
import { denyRead } from '../support/unreadable.js';

const LOCK = 'beautifact/.lock';
const PAGE = pagePathFor('docs/login.md');
const LIMIT_MS = 5_000;

/** The run, or nothing when it is still going after `LIMIT_MS`. */
function within(run: Promise<SplitRun>): Promise<SplitRun | undefined> {
  return Promise.race([run, pause(LIMIT_MS).then(() => undefined)]);
}

/** Runs `bf <argv…>` beside an unreadable lock, and asserts the exit code, the one warning, and that the lock stays. */
async function runBeside(project: Project, argv: string[]): Promise<void> {
  const [command = ''] = argv;
  const run = await within(runSplit(project, argv));

  expect(run, `${command}: finishes within ${LIMIT_MS} ms`).toBeDefined();
  expect(run?.code, `${command}: exit code`).toBe(0);
  const named = (run?.lines ?? []).filter((line) => line.includes('.lock'));
  expect(named, `${command}: output lines that name .lock`).toHaveLength(1);
  expect(isWarningLine(named[0] ?? ''), `${command}: the .lock line is a warning: ${named[0] ?? ''}`).toBe(true);
  expect(existsSync(project.path(LOCK)), `${command}: the lock is still there`).toBe(true);
}

describe('Unreadable lock', () => {
  // Skipped as root, which can read any file.
  it.skipIf(process.getuid?.() === 0)('008-S08-T6.2 «Lock with no read permission»', async () => {
    // Test 008-S08-T6.2 «Lock with no read permission»: each finishes within 5 s with exit 0 and does its work; exactly one warning line names `.lock`; the lock is still there
    const built = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    writeFileSync(built.path(LOCK), String(process.pid));
    const hourAgo = new Date(Date.now() - 3_600_000);
    utimesSync(built.path(LOCK), hourAgo, hourAgo);
    denyRead(built.path(LOCK));

    await runBeside(built, ['build', 'docs/login.md']);
    expect(built.bytes(PAGE), `${PAGE} is written`).toBeDefined();

    const identified = makeProject({ 'docs/login.md': '## Login\n<!-- bf:sec -->\n\nSign in.\n' }, HOOK_CONFIG);
    writeFileSync(identified.path(LOCK), String(process.pid));
    denyRead(identified.path(LOCK));

    await runBeside(identified, ['identify', 'docs/login.md']);
    expect(identified.text('docs/login.md'), 'the hint has an id').toMatch(/<!-- bf:sec [a-z0-9]+ -->/);
  }, 30_000);

  it('008-S08-T6.3 «Lock that is briefly denied»', async () => {
    // Test 008-S08-T6.3 «Lock that is briefly denied»: exit 0 within 5 s; the page is written, and `.lock` exists at the moment it is; no output line names `.lock`; the lock is gone at the end
    const holder = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
    onTestFinished(() => {
      holder.kill();
    });
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    writeFileSync(project.path(LOCK), String(holder.pid));
    const lock = pathKey(project.path(LOCK));
    const page = pathKey(project.path(PAGE)) ?? '';

    let denying = true;
    let denied = 0;
    /** For each write of the page: whether the lock was there. */
    const lockAtWrite: boolean[] = [];
    const deny = (path: unknown): Error | undefined => {
      if (!denying || pathKey(path) !== lock) return undefined;
      // The 200 ms start at the first denied call.
      if (denied === 0) {
        setTimeout(() => {
          denying = false;
          unlinkSync(project.path(LOCK));
        }, 200);
      }
      denied += 1;
      return Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' });
    };
    const note = (path: unknown): void => {
      if (pathKey(path)?.startsWith(page) === true) lockAtWrite.push(existsSync(project.path(LOCK)));
    };

    for (const name of ['readFileSync', 'openSync', 'createReadStream', 'writeFileSync']) {
      wrapFs(fs, name, (original, args) => {
        if (name === 'writeFileSync') note(args[0]);
        else {
          const error = deny(args[0]);
          if (error !== undefined) throw error;
          if (name === 'openSync' && opensForWriting(args[1])) note(args[0]);
        }
        return original(...args);
      });
    }
    for (const name of ['readFile', 'open']) {
      wrapFs(fs.promises, name, (original, args) => {
        const error = deny(args[0]);
        if (error !== undefined) return Promise.reject(error);
        if (name === 'open' && opensForWriting(args[1])) note(args[0]);
        return original(...args);
      });
    }
    wrapFs(fs.promises, 'writeFile', (original, args) => {
      note(args[0]);
      return original(...args);
    });
    wrapFs(fs.promises, 'rename', (original, args) => {
      note(args[1]);
      return original(...args);
    });

    const run = await within(runSplit(project, ['build', 'docs/login.md']));

    expect(denied, 'calls on the lock that were denied').toBeGreaterThan(0);
    expect(run, `finishes within ${LIMIT_MS} ms`).toBeDefined();
    expect(run?.code, 'exit code').toBe(0);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    expect(lockAtWrite.length, 'writes of the page seen').toBeGreaterThan(0);
    expect(lockAtWrite, 'the lock exists at each write of the page').not.toContain(false);
    expect((run?.lines ?? []).filter((line) => line.includes('.lock')), 'output lines that name .lock').toEqual([]);
    expect(existsSync(project.path(LOCK)), 'the lock is gone at the end').toBe(false);
  }, 30_000);
});
