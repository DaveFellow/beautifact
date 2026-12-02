import { describe, expect, it } from 'vitest';
import { makeNestedProject } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject } from '../support/project.js';
import { isErrorLine, namesWord, runSplit, type SplitRun } from '../support/split-run.js';

const USAGE_DIFF = 'diff <file> [--from <version>]';

/** The usage line: the line on the error stream that holds `diff <file>`. */
function usageLine(run: SplitRun): string | undefined {
  return run.err.find((line) => line.includes('diff <file>'));
}

describe('Command line', () => {
  it('T37.11 an unknown verb and no verb print the usage line to the error stream and exit 1', async () => {
    // Test T37.11 «Unknown verb prints the usage line»: for each run: the error stream holds the usage line, the one that holds `diff <file> [--from <version>]`; the standard output is empty; the command exits with code 1
    const project = makeProject();

    for (const argv of [['nope'], []]) {
      const label = `bf ${argv.join(' ')}`.trim();

      const run = await runSplit(project, argv);

      expect(run.err.filter((line) => line.includes(USAGE_DIFF)), `usage lines on the error stream (${label})`).toHaveLength(1);
      expect(run.out, `standard output (${label})`).toEqual([]);
      expect(run.code, `exit code (${label})`).toBe(1);
    }
  });

  it('T37.12 diff with the version as a second file argument is a usage mistake and compares nothing', async () => {
    // Test T37.12 «Diff takes its version only through the flag»: the error stream holds the usage line; the standard output is empty, so no line names `k7m2`; the command exits with code 1
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    await runSplit(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));
    await runSplit(project, ['build', 'docs/login.md']);

    const run = await runSplit(project, ['diff', 'docs/login.md', 'v0001']);

    expect(run.err.filter((line) => line.includes(USAGE_DIFF)), 'usage lines on the error stream').toHaveLength(1);
    expect(run.out, 'standard output').toEqual([]);
    expect(run.lines.filter((line) => line.includes('k7m2')), 'lines naming k7m2').toEqual([]);
    expect(run.code).toBe(1);
  });

  it('T37.13 every usage mistake prints the same usage line, with the from flag', async () => {
    // Test T37.13 «Usage line names the from flag»: the three lines are identical, and each holds `diff <file> [--from <version>]`.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    await runSplit(project, ['build', 'docs/login.md']);

    const runs = [
      await runSplit(project, ['nope']),
      await runSplit(project, []),
      await runSplit(project, ['diff', 'docs/login.md', 'v0001']),
    ];

    const lines = runs.map(usageLine);
    for (const line of lines) expect(line, 'usage line').toContain(USAGE_DIFF);
    expect(new Set(lines).size, 'distinct usage lines').toBe(1);
  });

  it('T37.14 the usage line names every slice 2 verb and flag', async () => {
    // Test T37.14 «Usage line names the from flag»: it names every slice 2 verb and flag: `build`, `identify`, `watch add`, `status`, `legend`, `index`, `diff`, `export`, `--all`, `--from`, and `--feature`.
    const project = makeProject();

    const run = await runSplit(project, ['nope']);

    const line = usageLine(run) ?? '';
    const names = ['build', 'identify', 'watch add', 'status', 'legend', 'index', 'diff', 'export', '--all', '--from', '--feature'];
    expect(names.filter((name) => !namesWord(line, name)), `names missing from «${line}»`).toEqual([]);
  });

  it('T37.15 a build warning goes to the standard output and the error stream stays empty', async () => {
    // Test T37.15 «Warnings go to the standard output»: the warning line that names `//host/path` is on the standard output; the error stream is empty, and the command exits with code 0
    const source = LOGIN_SOURCE.replace(
      'WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n',
      'WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n\nSee [x](//host/path).\n',
    );
    expect(source, 'the paragraph sits inside block k7m2').toContain('See [x](//host/path).');
    const project = makeProject({ 'docs/login.md': source });

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(run.out.filter((line) => line.includes('//host/path')), 'standard output lines naming //host/path').toHaveLength(1);
    expect(run.err, 'error stream').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T37.16 a build of a source above the root prints one error on the error stream', async () => {
    // Test T37.16 «Path outside the root is refused»: the error stream is exactly one line, an error. The standard output is empty. Exit code 1.
    const { project } = makeNestedProject({}, { 'outside.md': LOGIN_SOURCE });

    const run = await runSplit(project, ['build', '../outside.md']);

    expect(run.err, 'error stream').toHaveLength(1);
    expect(isErrorLine(run.err[0] ?? ''), `«${run.err[0] ?? ''}» is an error line`).toBe(true);
    expect(run.out, 'standard output').toEqual([]);
    expect(run.code).toBe(1);
  });
});
