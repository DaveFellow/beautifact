import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeProject } from '../support/project.js';
import { runSplit } from '../support/split-run.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const USAGE_DIFF = 'diff <file> [--from <version>]';
const TARGET = '//host/path';

describe('The built bf command streams', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('T42.3 the built command prints the usage line alone on stderr and build lines on stdout, each ended by a newline', async () => {
    // Test T42.3 «Unknown verb prints the usage line»: `bf nope` has an empty stdout. Its stderr is exactly the usage line followed by one `\n`, and its status is 1. The build's stdout has the line naming `//host/path` as its own `\n`-ended line, its stderr is empty, and its status is 0.
    const project = makeProject({ 'docs/login.md': `[x](${TARGET})\n` });
    const inProcess = await runSplit(makeProject(), ['nope']);
    const usage = inProcess.err.find((line) => line.includes(USAGE_DIFF));
    expect(usage, 'the usage line').toBeDefined();

    const nope = runBf(command, project.root, ['nope']);

    expect(nope.stdout, 'stdout of bf nope').toBe('');
    expect(nope.stderr, 'stderr of bf nope').toBe(`${usage ?? ''}\n`);
    expect(nope.status, 'status of bf nope').toBe(1);

    const built = runBf(command, project.root, ['build', 'docs/login.md']);

    expect(built.stdout.endsWith('\n'), 'stdout of the build ends with a newline').toBe(true);
    const lines = built.stdout.slice(0, -1).split('\n');
    const naming = lines.filter((line) => line.includes(TARGET));
    expect(naming, `lines naming ${TARGET}`).toHaveLength(1);
    expect(built.stdout, `the line naming ${TARGET} is its own newline-ended line`).toMatch(
      new RegExp(`(^|\\n)${(naming[0] ?? '\u0000').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\n`),
    );
    expect(built.stderr, 'stderr of the build').toBe('');
    expect(built.status, 'status of the build').toBe(0);
  });
});
