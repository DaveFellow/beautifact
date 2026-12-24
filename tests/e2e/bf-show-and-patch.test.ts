import { spawn, spawnSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { textOf } from '../support/html.js';
import { makeProject, type Project } from '../support/project.js';
import { ended, PAGE, SOURCE } from '../support/show-and-patch.js';
import { namesWord } from '../support/split-run.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

interface Run {
  status: number | null;
  stdout: Buffer;
  stderr: string;
}

const text = (value: string): Buffer => Buffer.from(value, 'utf8');

describe('The built bf show and bf patch', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  function build(project: Project): void {
    expect(runBf(command, project.root, ['build', SOURCE]).status, 'bf build').toBe(0);
  }

  /** Runs `bf <args…>` and keeps the standard output as bytes. */
  function run(project: Project, args: string[], input?: Buffer): Run {
    const result = spawnSync(process.execPath, [command.bin, ...args], {
      cwd: project.root,
      timeout: 30_000,
      ...(input === undefined ? {} : { input }),
    });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr.toString('utf8') };
  }

  /** Starts `bf patch <id>` and pipes `input` to it. */
  function startPatch(project: Project, id: string, input: string): Promise<{ status: number | null; stderr: string }> {
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [command.bin, 'patch', id], { cwd: project.root, timeout: 60_000 });
      let stderr = '';
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
      child.stdout.resume();
      // A command that exits without reading its input closes the pipe.
      child.stdin.on('error', () => undefined);
      child.on('error', reject);
      child.on('close', (status) => resolve({ status, stderr }));
      child.stdin.end(input);
    });
  }

  /**
   * Starts `bf patch <id>` with a standard input that reports itself as a terminal and that nobody writes to or
   * closes. A command that waits for text is killed after 20 seconds, and then `signal` is not null.
   */
  function patchAtTerminal(
    project: Project,
    id: string,
  ): Promise<{ status: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
      const terminal = 'data:text/javascript,process.stdin.isTTY=true';
      const child = spawn(process.execPath, ['--import', terminal, command.bin, 'patch', id], { cwd: project.root });
      const killer = setTimeout(() => child.kill('SIGKILL'), 20_000);
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
      child.stdin.on('error', () => undefined);
      child.on('error', reject);
      child.on('close', (status, signal) => {
        clearTimeout(killer);
        child.stdin.destroy();
        resolve({ status, signal, stdout, stderr });
      });
    });
  }

  it('008-S09-T1.1 «One block is printed»: the built command prints the bytes of the block', () => {
    // Test 008-S09-T1.1 «One block is printed»: exit 0, empty stderr; each stdout buffer equals that block's bytes in the source, with nothing added
    const first = text(ended(['<!-- bf:req m4q1 -->', 'The first rule.', ''], '\r\n'));
    const block = Buffer.concat([
      text('<!-- bf:req k7m2 -->\r\nThe café rule, an escape \u001b, and a bad byte '),
      Buffer.from([0xff]),
      text(' here.\r\nA second line.\r\n'),
    ]);
    const last = text('<!-- bf:req n1a2 -->\r\nThe last rule.');
    const project = makeProject({ [SOURCE]: Buffer.concat([first, block, text('\r\n'), last]) });
    build(project);

    for (const [id, bytes] of [['k7m2', block], ['n1a2', last]] as const) {
      const shown = run(project, ['show', id]);

      expect(shown.stderr, `stderr of bf show ${id}`).toBe('');
      expect(shown.status, `status of bf show ${id}`).toBe(0);
      expect(shown.stdout, `stdout of bf show ${id}`).toEqual(bytes);
    }
  }, 60_000);

  it('008-S09-T2.1 «One block is replaced»: the built command replaces the block and builds the page', () => {
    // Test 008-S09-T2.1 «One block is replaced»: exit 0, empty stderr; outside bytes are unchanged; the source holds the new block; the page shows the new text and not the old text
    const before = Buffer.concat([
      Buffer.from([0xef, 0xbb, 0xbf]),
      text('<!-- bf:req m4q1 -->\nThe first rule, with a bad byte '),
      Buffer.from([0xff]),
      text('.\n\n'),
    ]);
    const after = text(ended(['', '<!-- bf:req n1a2 -->', 'The last rule.']));
    const newBlock = text(ended(['<!-- bf:req k7m2 -->', 'The new rule.']));
    const project = makeProject({ [SOURCE]: Buffer.concat([before, text(ended(['<!-- bf:req k7m2 -->', 'The old rule.'])), after]) });
    build(project);

    const patched = run(project, ['patch', 'k7m2'], newBlock);

    expect(patched.stderr).toBe('');
    expect(patched.status).toBe(0);
    expect(project.bytes(SOURCE)).toEqual(Buffer.concat([before, newBlock, after]));
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    const page = textOf(project.page(SOURCE).doc);
    expect(page).toContain('The new rule.');
    expect(page).not.toContain('The old rule.');
  }, 60_000);

  it('008-S09-T2.5 «One block is replaced»: two patches of one source at the same time', async () => {
    // Test 008-S09-T2.5 «One block is replaced»: both exit 0 in every round; the source and the page hold both new texts
    const project = makeProject({
      [SOURCE]: ended(['<!-- bf:req k7m2 -->', 'The left rule.', '', '<!-- bf:req n1a2 -->', 'The right rule.']),
    });
    build(project);

    for (let round = 1; round <= 5; round += 1) {
      const left = `Left text of round ${round}.`;
      const right = `Right text of round ${round}.`;

      const runs = await Promise.all([
        startPatch(project, 'k7m2', ended(['<!-- bf:req k7m2 -->', left])),
        startPatch(project, 'n1a2', ended(['<!-- bf:req n1a2 -->', right])),
      ]);

      expect(runs, `round ${round}`).toEqual([
        { status: 0, stderr: '' },
        { status: 0, stderr: '' },
      ]);
      expect(project.text(SOURCE), `source in round ${round}`).toBe(
        ended(['<!-- bf:req k7m2 -->', left, '', '<!-- bf:req n1a2 -->', right]),
      );
      const page = textOf(project.page(SOURCE).doc);
      expect(page, `page in round ${round}`).toContain(left);
      expect(page, `page in round ${round}`).toContain(right);
    }
  }, 120_000);

  it('008-S09-T2.16 «Unknown or repeated id is refused»: the built command does not wait at a terminal', async () => {
    // Test 008-S09-T2.16 «Unknown or repeated id is refused»: exit 1 before the timeout, empty stdout, one `E-` line on stderr that names `k7m2` and says to pipe the text; the source keeps its bytes
    const project = makeProject({ [SOURCE]: ended(['<!-- bf:req k7m2 -->', 'The old rule.']) });
    build(project);
    const before = project.bytes(SOURCE);

    const run = await patchAtTerminal(project, 'k7m2');

    expect(run.signal, 'bf patch ended on its own, without waiting for typed text').toBeNull();
    expect(run.status).toBe(1);
    expect(run.stdout).toBe('');
    const lines = run.stderr.replace(/\r?\n$/, '').split(/\r?\n/);
    expect(lines).toHaveLength(1);
    const line = lines[0] ?? '';
    expect(line).toMatch(/^E-/);
    expect(namesWord(line, 'k7m2'), `error line names k7m2: ${line}`).toBe(true);
    expect(line).toMatch(/\bpipe\b/i);
    expect(project.bytes(SOURCE)).toEqual(before);
  }, 60_000);
});
