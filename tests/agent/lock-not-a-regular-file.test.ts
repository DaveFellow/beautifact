import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, utimesSync, writeFileSync, type Stats } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project } from '../support/project.js';
import { HOOK_CONFIG } from '../support/hook.js';
import { isWarningLine } from '../support/split-run.js';
import { buildBfCommand, type BuiltCommand } from '../e2e/support/bf-command.js';

const LOCK = 'beautifact/.lock';
const BREAKER = 'beautifact/.lock.break';
const PAGE = pagePathFor('docs/login.md');
/** A build that waits on the lock is killed after this long, so it cannot hang the suite. */
const RUN_LIMIT_MS = 10_000;

interface LimitedRun {
  status: number | null;
  lines: string[];
}

/** Runs the built `bf build docs/login.md` as its own process, killed after `RUN_LIMIT_MS`. */
function runBuild(command: BuiltCommand, project: Project): LimitedRun {
  const run = spawnSync(process.execPath, [command.bin, 'build', 'docs/login.md'], {
    cwd: project.root,
    encoding: 'utf8',
    timeout: RUN_LIMIT_MS,
    killSignal: 'SIGKILL',
  });
  const lines = `${run.stdout}\n${run.stderr}`.split('\n').filter((line) => line.trim() !== '');
  return { status: run.status, lines };
}

/** Makes a named pipe at `path` with the system `mkfifo` tool. */
function makePipe(path: string): void {
  const made = spawnSync('mkfifo', [path], { encoding: 'utf8' });
  expect(made.status, `mkfifo ${path}: ${made.stderr}`).toBe(0);
}

/** A `beautifact/.lock` left by a dead command: the id of a process that has ended, and a modified time one hour ago. */
function writeStaleLock(project: Project): void {
  const ended = spawnSync(process.execPath, ['-e', '']);
  writeFileSync(project.path(LOCK), String(ended.pid));
  const old = new Date(Date.now() - 3_600_000);
  utimesSync(project.path(LOCK), old, old);
}

function kindOf(path: string): Stats | undefined {
  try {
    return lstatSync(path);
  } catch {
    return undefined;
  }
}

/** The build ran without waiting: exit code 0, the page is written, and exactly one output line names `.lock`, a warning. */
function expectBuiltWithOneWarning(project: Project, run: LimitedRun): void {
  expect(run.status, `exit code (null: still waiting after ${RUN_LIMIT_MS} ms, killed)`).toBe(0);
  expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
  const named = run.lines.filter((line) => line.includes('.lock'));
  expect(named, 'output lines that name .lock').toHaveLength(1);
  expect(isWarningLine(named[0] ?? ''), `the .lock line is a warning: ${named[0] ?? ''}`).toBe(true);
}

describe('Lock that is not a regular file', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('001-S03-T5.6 «Two rebuilds at once keep both history versions»', () => {
    // Test 001-S03-T5.6 «Two rebuilds at once keep both history versions»: within 10 s the build exits with code 0, `beautifact/docs/docs/login.html` is written, exactly one output line names `.lock` and it is a warning, and `beautifact/.lock` is still a folder
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    mkdirSync(project.path(LOCK));

    const run = runBuild(command, project);

    expectBuiltWithOneWarning(project, run);
    expect(kindOf(project.path(LOCK))?.isDirectory(), 'beautifact/.lock is still a folder').toBe(true);
  }, 60_000);

  // Skipped on Windows: it has no mkfifo, so it cannot make a named pipe at a file path.
  it.skipIf(process.platform === 'win32')('001-S03-T5.7 «Two rebuilds at once keep both history versions»', () => {
    // Test 001-S03-T5.7 «Two rebuilds at once keep both history versions»: within 10 s the build exits with code 0, `beautifact/docs/docs/login.html` is written, exactly one output line names `.lock` and it is a warning, and `beautifact/.lock` is still a pipe
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    makePipe(project.path(LOCK));

    const run = runBuild(command, project);

    expectBuiltWithOneWarning(project, run);
    expect(kindOf(project.path(LOCK))?.isFIFO(), 'beautifact/.lock is still a pipe').toBe(true);
  }, 60_000);

  it('001-S03-T5.8 «Two rebuilds at once keep both history versions»', () => {
    // Test 001-S03-T5.8 «Two rebuilds at once keep both history versions»: within 10 s the build exits with code 0, `beautifact/docs/docs/login.html` is written, exactly one output line names `.lock` and it is a warning, and `beautifact/.lock.break` is still a folder
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    writeStaleLock(project);
    mkdirSync(project.path(BREAKER));

    const run = runBuild(command, project);

    expectBuiltWithOneWarning(project, run);
    expect(kindOf(project.path(BREAKER))?.isDirectory(), 'beautifact/.lock.break is still a folder').toBe(true);
  }, 60_000);

  // Skipped on Windows: it has no mkfifo, so it cannot make a named pipe at a file path.
  it.skipIf(process.platform === 'win32')('001-S03-T5.9 «Two rebuilds at once keep both history versions»', () => {
    // Test 001-S03-T5.9 «Two rebuilds at once keep both history versions»: within 10 s the build exits with code 0, `beautifact/docs/docs/login.html` is written, exactly one output line names `.lock` and it is a warning, and `beautifact/.lock.break` is still a pipe
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    writeStaleLock(project);
    makePipe(project.path(BREAKER));

    const run = runBuild(command, project);

    expectBuiltWithOneWarning(project, run);
    expect(kindOf(project.path(BREAKER))?.isFIFO(), 'beautifact/.lock.break is still a pipe').toBe(true);
  }, 60_000);
});
