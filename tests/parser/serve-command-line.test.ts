import { describe, expect, it } from 'vitest';
import { tree } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject } from '../support/project.js';
import { runServe, trapListen } from '../support/serve.js';
import { runSplit } from '../support/split-run.js';

describe('The command line with bf serve', { timeout: 20_000 }, () => {
  it('004-S08-T8.1 «Unknown verb prints the usage line»', async () => {
    // Test 004-S08-T8.1 «Unknown verb prints the usage line»: Each prints exactly one stderr line, which holds `serve [--port <n>]`, prints nothing on stdout, and returns 1. The tree is unchanged and no server listens.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    const before = tree(project);
    const listen = trapListen();

    for (const argv of [['nope'], [], ['server']]) {
      const run = await runServe(project, argv);
      const label = `bf ${argv.join(' ')}`;

      expect(run.err, label).toHaveLength(1);
      expect(run.err[0], label).toContain('serve [--port <n>]');
      expect(run.out, label).toEqual([]);
      expect(run.code, label).toBe(1);
    }
    expect(tree(project)).toEqual(before);
    expect(listen.servers).toHaveLength(0);
  });

  it('004-S08-T8.2 «Diff takes its version only through the flag»', async () => {
    // Test 004-S08-T8.2 «Diff takes its version only through the flag»: stderr is exactly the line that `bf nope` prints, and it holds `serve [--port <n>]`. stdout is empty, and the code is 1.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    await runSplit(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));
    await runSplit(project, ['build', 'docs/login.md']);
    const unknown = await runSplit(project, ['nope']);

    const run = await runSplit(project, ['diff', 'docs/login.md', 'v0001']);

    expect(run.err).toEqual(unknown.err);
    expect(run.err).toHaveLength(1);
    expect(run.err[0]).toContain('serve [--port <n>]');
    expect(run.out).toEqual([]);
    expect(run.code).toBe(1);
  });

  it('004-S08-T8.3 «Usage line names the from flag»', async () => {
    // Test 004-S08-T8.3 «Usage line names the from flag»: The one stderr line holds `diff <file> [--from <version>]` and `serve [--port <n>]`. It still names `build`, `identify`, `watch add`, `status`, `legend`, `index`, `export`, `--all`, and `--feature`.
    const project = makeProject();
    trapListen();

    const run = await runServe(project, ['serve', 'docs']);

    expect(run.err).toHaveLength(1);
    const line = run.err[0] ?? '';
    const named = [
      'diff <file> [--from <version>]',
      'serve [--port <n>]',
      'build',
      'identify',
      'watch add',
      'status',
      'legend',
      'index',
      'export',
      '--all',
      '--feature',
    ];
    for (const part of named) expect(line).toContain(part);
  });

  it('004-S08-T8.4 «Warnings go to the standard output»', async () => {
    // Test 004-S08-T8.4 «Warnings go to the standard output»: stdout has one line that names `//host/path` and one that says `dangling`. stderr is empty, and the code is 0.
    const project = makeProject({
      'docs/login.md': '## Login\n<!-- bf:sec m4q1 -->\nSee [x](//host/path).\n\n<!-- bf:ac -->\n',
    });

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(run.out.filter((line) => line.includes('//host/path')), 'lines naming the link').toHaveLength(1);
    expect(run.out.filter((line) => line.includes('dangling')), 'lines saying dangling').toHaveLength(1);
    expect(run.err).toEqual([]);
    expect(run.code).toBe(0);
  });
});
