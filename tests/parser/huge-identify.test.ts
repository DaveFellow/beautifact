import { describe, expect, it } from 'vitest';
import { runCli } from '../support/outside-root.js';
import { makeProject } from '../support/project.js';

const COUNT = 200_000;

describe('Huge identify', () => {
  it('T36.10 identify gives an id to each of 200,000 hints', async () => {
    // Test T36.10 «Huge counts still build»: 200,000 `wrote:` lines, no line naming an error for `docs/a.md`, every hint in the file holds an id, exit code 0. (Put this test alone in its own file, `tests/parser/huge-identify.test.ts`, with an explicit timeout; mutation runs leave that file out.)
    const project = makeProject({ 'docs/a.md': '<!-- bf:sec -->\nx\n'.repeat(COUNT) });

    const run = await runCli(project, ['identify', 'docs/a.md']);

    const wrote = run.lines.filter((line) => line.startsWith('wrote: docs/a.md '));
    expect(wrote.length, 'wrote: lines').toBe(COUNT);
    expect(run.lines.length - wrote.length, 'other lines').toBe(0);
    const source = project.text('docs/a.md') ?? '';
    expect(source.match(/<!-- bf:sec -->/g)?.length ?? 0, 'hints with no id').toBe(0);
    expect(source.match(/<!-- bf:sec \S+ -->/g)?.length ?? 0, 'hints with an id').toBe(COUNT);
    expect(run.code).toBe(0);
  }, 300_000);
});
