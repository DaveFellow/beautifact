import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { main } from '../../src/cli.js';
import { allQuestions, rootTree, savedAgents } from '../support/agents.js';
import { makeRoot, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';

const FLAGS = ['--framework', '--mode', '--agents', '--yes'];
const ANSWERS = ['y\n', 'auto\n', 'codex\n', 'gemini\n'];
const CHOSEN = ['codex', 'gemini'];

/** A pipe that stays open until the test ends. */
function openPipe(): PassThrough {
  const input = new PassThrough();
  onTestFinished(() => {
    input.destroy();
  });
  return input;
}

interface Running {
  /** The exit code, or undefined while init still runs. */
  code: () => number | undefined;
  lines: string[];
  err: string[];
}

/** Starts `bf <argv…>` with `input` as its piped input. */
function start(root: Project, input: PassThrough, argv: string[] = ['init']): Running {
  const lines: string[] = [];
  const err: string[] = [];
  let code: number | undefined;
  void main(argv, {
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
  return { code: () => code, lines, err };
}

/** Lets real file work go on while the faked clock stands still, for `ms` of real time or until `done`. */
async function settle(ms = 200, done: () => boolean = () => false): Promise<void> {
  const end = process.hrtime.bigint() + BigInt(ms) * 1_000_000n;
  while (!done() && process.hrtime.bigint() < end) {
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
  }
}

/** The exit code, once init ends; undefined when it still runs after 5 s of real time. */
async function finished(run: Running): Promise<number | undefined> {
  await settle(5_000, () => run.code() !== undefined);
  return run.code();
}

/** Exactly one error line, which names every flag that answers a question. */
function expectOneErrorNamingTheFlags(run: Running, label: string): void {
  expect(run.err, `${label}: error lines`).toHaveLength(1);
  for (const flag of FLAGS) expect(run.err[0], `${label}: the error line names ${flag}`).toContain(flag);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Limits on piped answers', () => {
  it('008-S08-T5.3 «Silent pipe»', async () => {
    // Test 008-S08-T5.3 «Silent pipe»: still running at 29,000 ms; at 30,000 ms exit 1, nothing written, and exactly one error line that names the four flags
    const { root } = makeRoot();
    const before = rootTree(root);
    const input = openPipe();
    const run = start(root, input);
    input.write('y\n');
    await settle();

    await vi.advanceTimersByTimeAsync(29_000);
    await settle();
    expect(run.code(), 'still running 29,000 ms after the last input').toBeUndefined();
    await vi.advanceTimersByTimeAsync(1_000);

    expect(await finished(run), 'exit code at 30,000 ms').toBe(1);
    expect(rootTree(root), 'nothing is written').toEqual(before);
    expectOneErrorNamingTheFlags(run, 'silent pipe');
  }, 30_000);

  it('008-S08-T5.4 «Slow answers»', async () => {
    // Test 008-S08-T5.4 «Slow answers»: exit 0 both times; config `agents` is `["codex","gemini"]`
    for (const chunks of [ANSWERS, ['y\n', 'auto\n', 'co', 'dex\n', 'gemini\n']]) {
      const label = JSON.stringify(chunks);
      const { root } = makeRoot();
      const input = openPipe();
      const run = start(root, input);

      for (const [index, chunk] of chunks.entries()) {
        if (index > 0) await vi.advanceTimersByTimeAsync(20_000);
        input.write(chunk);
        await settle();
      }

      expect(await finished(run), `${label}: exit code`).toBe(0);
      expect(savedAgents(root), `${label}: saved agents`).toEqual(CHOSEN);
    }
  }, 30_000);

  it('008-S08-T5.5 «Endless input»', async () => {
    // Test 008-S08-T5.5 «Endless input»: each exits 1 with nothing written and exactly one error line that names the four flags
    // Each write is well under the limit, so only a reader that adds the chunks up refuses the input.
    for (const [label, chunk, writes] of [
      ['70,000 y', 'y'.repeat(10_000), 7],
      ['40,000 é', 'é'.repeat(5_000), 8],
    ] as const) {
      const { root } = makeRoot();
      const before = rootTree(root);
      const input = openPipe();
      const run = start(root, input);
      await settle();

      for (let sent = 0; sent < writes; sent += 1) {
        input.write(chunk);
        await settle(20);
      }

      expect(await finished(run), `${label}: exit code`).toBe(1);
      expect(rootTree(root), `${label}: nothing is written`).toEqual(before);
      expectOneErrorNamingTheFlags(run, label);
    }
  }, 30_000);

  it('008-S08-T5.6 «Endless input»', async () => {
    // Test 008-S08-T5.6 «Endless input»: 65,536 bytes installs `["codex","gemini"]` with exit 0; 65,537 bytes writes nothing and exits 1
    const answers = 'y\nauto\ncodex\ngemini';
    const sized = (bytes: number): string => `${answers}${' '.repeat(bytes - answers.length - 1)}\n`;
    const atLimit = makeRoot().root;
    const past = makeRoot().root;
    const before = rootTree(past);

    const input = openPipe();
    const run = start(atLimit, input);
    input.write(sized(65_536));
    expect(await finished(run), '65,536 bytes: exit code').toBe(0);
    expect(savedAgents(atLimit), '65,536 bytes: saved agents').toEqual(CHOSEN);

    const larger = openPipe();
    const refused = start(past, larger);
    larger.write(sized(65_537));
    expect(await finished(refused), '65,537 bytes: exit code').toBe(1);
    expect(rootTree(past), '65,537 bytes: nothing is written').toEqual(before);
    expectOneErrorNamingTheFlags(refused, '65,537 bytes');
  }, 30_000);

  it('008-S08-T5.7 «Pipe that stays open»', async () => {
    // Test 008-S08-T5.7 «Pipe that stays open»: exit 0; config `agents` is `["codex","gemini"]`; no error line
    const { root } = makeRoot();
    const input = openPipe();
    const run = start(root, input);

    input.write(`y\r\nauto\r\ncodex\r\ngemini\r\n${'x'.repeat(70_000)}`);

    expect(await finished(run), 'exit code').toBe(0);
    expect(savedAgents(root), 'saved agents').toEqual(CHOSEN);
    expect(run.err, 'error stream').toEqual([]);
    expect(run.lines.filter((line) => line.startsWith('E-')), 'error lines').toEqual([]);
  }, 30_000);

  it('008-S08-T5.8 «Flags skip the pipe»', async () => {
    // Test 008-S08-T5.8 «Flags skip the pipe»: each exits 0 with the clock not moved, prints no question, and leaves `x` unread in the pipe
    const saved = makeRoot().root;
    const first = await runBfIn(saved, ['init', '--framework', 'none', '--mode', 'auto', '--agents', 'codex', '--yes']);
    expect(first.code, 'first install: exit code').toBe(0);
    const cases: [string, Project, string[]][] = [
      ['--yes', makeRoot().root, ['init', '--yes']],
      ['all flags', makeRoot().root, ['init', '--framework', 'none', '--mode', 'auto', '--agents', 'codex']],
      ['saved agents', saved, ['init']],
    ];

    for (const [label, root, argv] of cases) {
      const input = openPipe();
      input.write('x');

      const run = start(root, input, argv);

      expect(await finished(run), `${label}: exit code`).toBe(0);
      expect(allQuestions(run.lines), `${label}: questions`).toEqual([]);
      expect(String(input.read()), `${label}: left unread in the pipe`).toBe('x');
    }
  }, 30_000);

  it('008-S08-T5.9 «Slow answers»', async () => {
    // Test 008-S08-T5.9 «Slow answers»: exit 0 with those answers; no error line
    const { root } = makeRoot();
    const input = Object.assign(openPipe(), { isTTY: true });
    const run = start(root, input);

    for (const answer of ANSWERS) {
      await settle();
      await vi.advanceTimersByTimeAsync(600_000);
      input.write(answer);
    }

    expect(await finished(run), 'exit code').toBe(0);
    expect(savedAgents(root), 'saved agents').toEqual(CHOSEN);
    expect(run.err, 'error stream').toEqual([]);
    expect(run.lines.filter((line) => line.startsWith('E-')), 'error lines').toEqual([]);
  }, 30_000);
});
