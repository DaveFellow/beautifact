import { describe, expect, it } from 'vitest';
import { expectOneExtraLineNaming, link, runCli } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';

const LOGIN_PAGE = pagePathFor('docs/login.md');

const PLAN_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

/** 6,000,000 bytes of lines `a`. */
const OVERSIZED_SOURCE = 'a\n'.repeat(3_000_000);

describe('Bad sources still build', () => {
  it('T33.1 an acceptance block with an empty list item builds, and so do the other files', async () => {
    // Test T33.1 «Empty list item in an acceptance block builds»: `beautifact/docs/docs/empty.html`, `beautifact/docs/docs/login.html`, and `beautifact/docs/docs/plan.html` are all written; the command exits with code 0
    const project = makeProject({ 'docs/empty.md': '<!-- bf:ac -->\n-\n', 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': PLAN_SOURCE });

    const run = await runCli(project, ['build', '--all']);

    for (const source of ['docs/empty.md', 'docs/login.md', 'docs/plan.md']) {
      expect(project.bytes(pagePathFor(source)), `${pagePathFor(source)} is written`).toBeDefined();
    }
    expect(run.code).toBe(0);
  });

  it('T33.2 a list item continued after 1,000,000 blank lines builds', async () => {
    // Test T33.2 «Huge counts still build»: `beautifact/docs/docs/huge.html` is written, and the command exits with code 0
    const project = makeProject({ 'docs/huge.md': `- a\n${'\n'.repeat(1_000_000)}  b\n` });

    const run = await runCli(project, ['build', 'docs/huge.md']);

    expect(project.bytes(pagePathFor('docs/huge.md')), 'huge page is written').toBeDefined();
    expect(run.code).toBe(0);
  }, 60_000);

  it('T33.3 a source of 500,000 empty headings builds', async () => {
    // Test T33.3 «Huge counts still build»: `beautifact/docs/docs/huge.html` is written, and the command exits with code 0
    const project = makeProject({ 'docs/huge.md': '#\n'.repeat(500_000) });

    const run = await runCli(project, ['build', 'docs/huge.md']);

    expect(project.bytes(pagePathFor('docs/huge.md')), 'huge page is written').toBeDefined();
    expect(run.code).toBe(0);
  }, 60_000);

  it('T33.4 a watched symlink to a folder does not stop the build of a named file', async () => {
    // Test T33.4 «Source that is not a regular file is skipped»: `beautifact/docs/docs/login.html` is written, and the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    link(project, 'docs/loop.md', '.');

    const run = await runCli(project, ['build', 'docs/login.md']);

    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(run.code).toBe(0);
  });

  it('T33.5 build --all skips a watched source that is a folder, with one warning line', async () => {
    // Test T33.5 «Source that is not a regular file is skipped»: the output has exactly one line more than the fresh copy's, and that line names `docs/loop.md`; `beautifact/docs/docs/login.html` is written, and `beautifact/docs/docs/loop.html` is not; the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    link(project, 'docs/loop.md', '.');
    const fresh = makeProject({ 'docs/login.md': LOGIN_SOURCE });

    const run = await runCli(project, ['build', '--all']);
    const freshRun = await runCli(fresh, ['build', '--all']);

    expectOneExtraLineNaming(run, freshRun, 'docs/loop.md');
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(project.bytes(pagePathFor('docs/loop.md')), 'loop page is written').toBeUndefined();
    expect(run.code).toBe(0);
  });

  it('T33.6 build --all skips a watched source larger than 5 MB, with one warning line', async () => {
    // Test T33.6 «Oversized source is skipped»: the output has exactly one line more than the fresh copy's, and that line names `docs/big.md`; `beautifact/docs/docs/login.html` is written, and `beautifact/docs/docs/big.html` is not; the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE, 'docs/big.md': OVERSIZED_SOURCE });
    const fresh = makeProject({ 'docs/login.md': LOGIN_SOURCE });

    const run = await runCli(project, ['build', '--all']);
    const freshRun = await runCli(fresh, ['build', '--all']);

    expectOneExtraLineNaming(run, freshRun, 'docs/big.md');
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(project.bytes(pagePathFor('docs/big.md')), 'big page is written').toBeUndefined();
    expect(run.code).toBe(0);
  }, 60_000);

  it('T33.7 a named source larger than 5 MB is skipped with one line', async () => {
    // Test T33.7 «Oversized source is skipped»: the output is exactly one line, and it names `docs/big.md`; `beautifact/docs/docs/big.html` is not written, and the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE, 'docs/big.md': OVERSIZED_SOURCE });

    const run = await runCli(project, ['build', 'docs/big.md']);

    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain('docs/big.md');
    expect(project.bytes(pagePathFor('docs/big.md')), 'big page is written').toBeUndefined();
    expect(run.code).toBe(0);
  }, 60_000);
});
