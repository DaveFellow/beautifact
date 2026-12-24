import { spawn, spawnSync } from 'node:child_process';
import fs, { existsSync, linkSync, rmSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { main } from '../../src/cli.js';
import { CONFIG, linesAbout, savedAgents } from '../support/agents.js';
import { pathKey, swapBeforeWrite, wrapFs } from '../support/fs-swap.js';
import { HOOK_CONFIG, pause } from '../support/hook.js';
import {
  at,
  FRESH_INSTALL,
  isPlainFile,
  LISTED_FILES,
  makeRoot,
  OPENSPEC_PROJECT,
  readJson,
  runBfIn,
} from '../support/install.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project } from '../support/project.js';
import { isWarningLine, runSplit, type SplitRun } from '../support/split-run.js';
import { denyRead } from '../support/unreadable.js';

const SETTINGS = '.claude/settings.json';
const LOCK = 'beautifact/.lock';
const BREAKER = 'beautifact/.lock.break';
const PAGE = pagePathFor('docs/login.md');
const LIMIT_MS = 5_000;

/** The run, or nothing when it is still going after `LIMIT_MS`. */
function within(run: Promise<SplitRun>): Promise<SplitRun | undefined> {
  return Promise.race([run, pause(LIMIT_MS).then(() => undefined)]);
}

/** The id of a process that stays alive until the test ends. */
function livePid(): number {
  const holder = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  onTestFinished(() => {
    holder.kill();
  });
  return holder.pid ?? 0;
}

/** Calls `onAccess` before every `node:fs` open or read of `path`; an error it returns is how that call fails. */
function onReadsOf(path: string, onAccess: () => Error | undefined): void {
  const named = pathKey(path);
  for (const name of ['readFileSync', 'readFile', 'openSync', 'open', 'createReadStream']) {
    wrapFs(fs, name, (original, args) => {
      const error = pathKey(args[0]) === named ? onAccess() : undefined;
      if (error !== undefined) throw error;
      return original(...args);
    });
  }
  for (const name of ['readFile', 'open']) {
    wrapFs(fs.promises, name, (original, args) => {
      const error = pathKey(args[0]) === named ? onAccess() : undefined;
      return error === undefined ? original(...args) : Promise.reject(error);
    });
  }
}

/** Lets real file work go on while the faked clock stands still, until `done` or 5 s of real time. */
async function settle(done: () => boolean): Promise<void> {
  const end = process.hrtime.bigint() + 5_000_000_000n;
  while (!done() && process.hrtime.bigint() < end) {
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
  }
}

const loginProject = (): Project => makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);

describe('Target swapped before a write', () => {
  it('008-S08-T1.6 «Target swapped after the check»', async () => {
    // Test 008-S08-T1.6 «Target swapped after the check»: the swap ran; `outside.json` keeps its bytes; exactly one `W-init` line and no `wrote:` line names `.claude/settings.json`; the other listed files are written; exit 0
    const { root, parent } = makeRoot({ ...OPENSPEC_PROJECT, [SETTINGS]: '{}' }, { 'outside.json': '{"mine":1}' });
    const swap = swapBeforeWrite(SETTINGS, () => {
      rmSync(root.path(SETTINGS));
      linkSync(parent.path('outside.json'), root.path(SETTINGS));
    });

    const run = await runBfIn(root, FRESH_INSTALL);
    swap.stop();

    expect(swap.ran(), 'the swap ran').toBe(true);
    expect(parent.text('outside.json'), '<root>/../outside.json').toBe('{"mine":1}');
    expect(linesAbout(run, 'W-init', SETTINGS), `W-init lines naming ${SETTINGS}`).toHaveLength(1);
    expect(linesAbout(run, 'wrote:', SETTINGS), `wrote: lines naming ${SETTINGS}`).toEqual([]);
    for (const file of LISTED_FILES.filter((listed) => listed !== SETTINGS)) {
      expect(isPlainFile(root, file), `${file} is written`).toBe(true);
    }
    expect(run.code, 'exit code').toBe(0);
  });
});

describe('Limits on piped answers', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('008-S08-T5.10 «Pipe that stays open»', async () => {
    // Test 008-S08-T5.10 «Pipe that stays open»: exit 0; config has `framework` `openspec`, `mode` `auto`, and `agents` `["claude"]`; no error line
    const { root } = makeRoot();
    const input = new PassThrough();
    onTestFinished(() => {
      input.destroy();
    });
    const lines: string[] = [];
    const err: string[] = [];
    let code: number | undefined;
    void main(['init'], {
      cwd: root.root,
      input,
      out: (line) => {
        lines.push(line);
      },
      err: (line) => {
        err.push(line);
        lines.push(line);
      },
    }).then((result) => {
      code = result;
    });

    input.write('\n\n\n\n');
    await settle(() => code !== undefined);

    expect(code, 'exit code').toBe(0);
    const config = readJson(root, CONFIG);
    expect(at(config, 'framework'), 'saved framework').toBe('openspec');
    expect(at(config, 'mode'), 'saved mode').toBe('auto');
    expect(savedAgents(root), 'saved agents').toEqual(['claude']);
    expect(err, 'error stream').toEqual([]);
    expect(lines.filter((line) => line.startsWith('E-')), 'error lines').toEqual([]);
  }, 30_000);
});

describe('Lock that is briefly denied', () => {
  it('008-S08-T6.4 «Lock that is briefly denied»', async () => {
    // Test 008-S08-T6.4 «Lock that is briefly denied»: the deletion ran; exit 0 within 5 s; the page is written; no output line names `.lock`; the lock is gone at the end
    const pid = livePid();
    const project = loginProject();
    writeFileSync(project.path(LOCK), String(pid));
    let deleted = false;
    // Only the first call deletes; every call goes through, so that one fails with the real `ENOENT`.
    onReadsOf(project.path(LOCK), () => {
      if (!deleted) {
        unlinkSync(project.path(LOCK));
        deleted = true;
      }
      return undefined;
    });

    const run = await within(runSplit(project, ['build', 'docs/login.md']));

    expect(deleted, 'the deletion ran').toBe(true);
    expect(run, `finishes within ${LIMIT_MS} ms`).toBeDefined();
    expect(run?.code, 'exit code').toBe(0);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    expect((run?.lines ?? []).filter((line) => line.includes('.lock')), 'output lines that name .lock').toEqual([]);
    expect(existsSync(project.path(LOCK)), 'the lock is gone at the end').toBe(false);
  }, 30_000);
});

describe('Unreadable lock', () => {
  it('008-S08-T6.5 «Lock with no read permission»', async () => {
    // Test 008-S08-T6.5 «Lock with no read permission»: exit 0 within 5 s; the page is written; exactly one output line names `.lock`, and it is a warning; the lock is still there
    const pid = livePid();
    const project = loginProject();
    writeFileSync(project.path(LOCK), String(pid));
    let denied = 0;
    onReadsOf(project.path(LOCK), () => {
      denied += 1;
      return Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' });
    });

    const run = await within(runSplit(project, ['build', 'docs/login.md']));

    expect(denied, 'calls on the lock that were denied').toBeGreaterThan(0);
    expect(run, `finishes within ${LIMIT_MS} ms`).toBeDefined();
    expect(run?.code, 'exit code').toBe(0);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    const named = (run?.lines ?? []).filter((line) => line.includes('.lock'));
    expect(named, 'output lines that name .lock').toHaveLength(1);
    expect(isWarningLine(named[0] ?? ''), `the .lock line is a warning: ${named[0] ?? ''}`).toBe(true);
    expect(existsSync(project.path(LOCK)), 'the lock is still there').toBe(true);
  }, 30_000);

  // Skipped as root, which can read any file.
  it.skipIf(process.getuid?.() === 0)('008-S08-T6.6 «Lock with no read permission»', async () => {
    // Test 008-S08-T6.6 «Lock with no read permission»: exit 0 within 5 s; the page is written; exactly one warning line names `beautifact/.lock.break`; both files are still there
    const project = loginProject();
    const ended = spawnSync(process.execPath, ['-e', '']);
    writeFileSync(project.path(LOCK), String(ended.pid));
    const hourAgo = new Date(Date.now() - 3_600_000);
    utimesSync(project.path(LOCK), hourAgo, hourAgo);
    writeFileSync(project.path(BREAKER), String(ended.pid));
    denyRead(project.path(BREAKER));

    const run = await within(runSplit(project, ['build', 'docs/login.md']));

    expect(run, `finishes within ${LIMIT_MS} ms`).toBeDefined();
    expect(run?.code, 'exit code').toBe(0);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    const named = (run?.lines ?? []).filter((line) => line.includes(BREAKER));
    expect(named, `output lines that name ${BREAKER}`).toHaveLength(1);
    expect(isWarningLine(named[0] ?? ''), `the ${BREAKER} line is a warning: ${named[0] ?? ''}`).toBe(true);
    expect(existsSync(project.path(LOCK)), 'the lock is still there').toBe(true);
    expect(existsSync(project.path(BREAKER)), 'the breaker is still there').toBe(true);
  }, 30_000);
});
