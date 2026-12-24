import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HOOK_CONFIG } from '../support/hook.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { isWarningLine } from '../support/split-run.js';
import { denyRead } from '../support/unreadable.js';
import { buildBfCommand, type BuiltCommand } from './support/bf-command.js';

const LOCK = 'beautifact/.lock';
const PAGE = pagePathFor('docs/login.md');
const LIMIT_MS = 10_000;

describe('Lock with no read permission, built', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  // Skipped as root, which can read any file.
  it.skipIf(process.getuid?.() === 0)('008-S08-T6.1 «Lock with no read permission»', () => {
    // Test 008-S08-T6.1 «Lock with no read permission»: exit 0 within 10 s; the page is written; exactly one output line names `.lock`, and it is a warning; the lock is still there
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    writeFileSync(project.path(LOCK), String(process.pid));
    denyRead(project.path(LOCK));

    const run = spawnSync(process.execPath, [command.bin, 'build', 'docs/login.md'], {
      cwd: project.root,
      encoding: 'utf8',
      timeout: LIMIT_MS,
      killSignal: 'SIGKILL',
    });

    expect(run.status, `exit code (null: still running after ${LIMIT_MS} ms, killed)`).toBe(0);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    const named = `${run.stdout}\n${run.stderr}`.split('\n').filter((line) => line.includes('.lock'));
    expect(named, 'output lines that name .lock').toHaveLength(1);
    expect(isWarningLine(named[0] ?? ''), `the .lock line is a warning: ${named[0] ?? ''}`).toBe(true);
    expect(existsSync(project.path(LOCK)), 'the lock is still there').toBe(true);
  }, 30_000);
});
