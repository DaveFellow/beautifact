import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBfCommand } from '../e2e/support/bf-command.js';
import { FRESH_INSTALL, isPlainFile, LISTED_FILES, linesNaming, makeRoot, OPENSPEC_PROJECT, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';

const SETTINGS = '.claude/settings.json';
/** One byte over the 5 MB cap. */
const OVER_CAP_BYTES = 5_000_000 + 1;
/** The built `bf init --yes` is killed after this long, so a hang fails the test instead of the suite. */
const LIMIT_MS = 5_000;

/** The listed files except `skipped`. */
const otherFiles = (skipped: string): string[] => LISTED_FILES.filter((file) => file !== skipped);

/** Exactly one printed line names `path`, the other 16 listed files are written, and the command exits with code 0. */
function expectOthersWritten(root: Project, run: SplitRun, path: string): void {
  expect(linesNaming(run, path), `lines naming ${path}`).toHaveLength(1);
  for (const file of otherFiles(path)) expect(isPlainFile(root, file), `${file} is written`).toBe(true);
  expect(run.code, 'exit code').toBe(0);
}

/** Runs the fresh install with `path` holding `bytes`, and checks `path` keeps those exact bytes. */
async function expectFileKept(path: string, bytes: Buffer): Promise<void> {
  const { root } = makeRoot();
  root.write(path, bytes);

  const run = await runBfIn(root, FRESH_INSTALL);

  expect(root.bytes(path)?.equals(bytes), `${path} keeps its bytes`).toBe(true);
  expectOthersWritten(root, run, path);
}

describe('Targets init cannot add to', () => {
  it('001-S04-T10.1 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 001-S04-T10.1 «Init leaves a target it cannot add to unchanged»: that file is unchanged; exactly one output line names it; the other 16 listed files are written, and the command exits with code 0
    const { root } = makeRoot();
    mkdirSync(root.path('CLAUDE.md'));

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(lstatSync(root.path('CLAUDE.md')).isDirectory(), 'CLAUDE.md is still a folder').toBe(true);
    expect(readdirSync(root.path('CLAUDE.md')), 'CLAUDE.md folder entries').toEqual([]);
    expectOthersWritten(root, run, 'CLAUDE.md');
  });

  it('001-S04-T10.2 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 001-S04-T10.2 «Init leaves a target it cannot add to unchanged»: that file is unchanged; exactly one output line names it; the other 16 listed files are written, and the command exits with code 0
    await expectFileKept('CLAUDE.md', Buffer.alloc(OVER_CAP_BYTES, 'a'));
  }, 30_000);

  it('001-S04-T10.3 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 001-S04-T10.3 «Init leaves a target it cannot add to unchanged»: that file is unchanged; exactly one output line names it; the other 16 listed files are written, and the command exits with code 0
    await expectFileKept(SETTINGS, Buffer.from('{', 'utf8'));
    await expectFileKept(SETTINGS, Buffer.concat([Buffer.from('{"note":"', 'utf8'), Buffer.from([0xff]), Buffer.from('"}', 'utf8')]));
  });

  it('001-S04-T10.4 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 001-S04-T10.4 «Init leaves a target it cannot add to unchanged»: that file is unchanged; exactly one output line names it; the other 16 listed files are written, and the command exits with code 0
    await expectFileKept(SETTINGS, Buffer.from('{"hooks":{"PostToolUse":{}}}', 'utf8'));
  });

  // Skipped on Windows: it has no mkfifo, so it cannot make a named pipe at a file path.
  it.skipIf(process.platform === 'win32')('001-S04-T10.5 «Init leaves a target it cannot add to unchanged»', () => {
    // Test 001-S04-T10.5 «Init leaves a target it cannot add to unchanged»: it exits within `5 s` with code 0
    const { root } = makeRoot(OPENSPEC_PROJECT);
    const made = spawnSync('mkfifo', [root.path('CLAUDE.md')], { encoding: 'utf8' });
    expect(made.status, `mkfifo CLAUDE.md: ${made.stderr}`).toBe(0);
    const command = buildBfCommand();
    try {
      const run = spawnSync(process.execPath, [command.bin, 'init', '--yes'], {
        cwd: root.root,
        encoding: 'utf8',
        input: '',
        timeout: LIMIT_MS,
        killSignal: 'SIGKILL',
      });
      const naming = `${run.stdout}\n${run.stderr}`.split('\n').filter((line) => line.includes('CLAUDE.md'));

      expect(run.status, `exit code within ${LIMIT_MS} ms`).toBe(0);
      expect(lstatSync(root.path('CLAUDE.md')).isFIFO(), 'CLAUDE.md is still a pipe').toBe(true);
      expect(naming, 'lines naming CLAUDE.md').toHaveLength(1);
    } finally {
      command.dispose();
    }
  }, 120_000);
});
