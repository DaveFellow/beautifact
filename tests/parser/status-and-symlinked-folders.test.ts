import { renameSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { accessesInside, traceListingsAndReads } from '../support/fs-trace.js';
import { makeNestedProject, runCli, tree, type Layout } from '../support/outside-root.js';
import { LOGIN_SOURCE, pagePathFor, SHARED_CONFIG } from '../support/project.js';

const MANUAL = { ...SHARED_CONFIG, mode: 'manual' as const };
const LOGIN_PAGE = pagePathFor('docs/login.md');

const PLAN_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

/** A manual project where `docs/login.md` and `docs/plan.md` were built, then `docs/plan.md` gained a line. */
async function builtWithStalePlan(): Promise<Layout> {
  const layout = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': PLAN_SOURCE }, {}, MANUAL);
  await build({ root: layout.project.root, files: ['docs/login.md', 'docs/plan.md'] });
  layout.project.write('docs/plan.md', `${PLAN_SOURCE}\nA note added by hand.\n`);
  return layout;
}

describe('Status and symlinked folders', () => {
  it('T31.1 status does not list or read a pages folder that is a symlink, and names it in one line', async () => {
    // Test T31.1 «Symlinked pages folder is not read by status»: no listing or read of `victim-pages/` or a file in it is attempted; the output is exactly one line, and it names `beautifact/docs` or a path under it; the command exits with code 0
    const { parent, project } = await builtWithStalePlan();
    const victim = parent.path('victim-pages');
    renameSync(project.path('beautifact/docs'), victim);
    symlinkSync(victim, project.path('beautifact/docs'));
    const trace = traceListingsAndReads(project.root);

    const run = await runCli(project, ['status']);

    trace.stop();
    expect(accessesInside(trace, victim), 'listings and reads of victim-pages/').toEqual([]);
    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain('beautifact/docs');
    expect(run.code).toBe(0);
  });

  it('T31.2 status does not list or read a tool folder that is a symlink, and writes nothing', async () => {
    // Test T31.2 «Symlinked pages folder is not read by status»: no listing or read of `victim-tool/` or a file in it is attempted; the output is exactly one line; no file in the project or in `victim-tool/` is created or changed, and the command exits with code 0
    const { parent, project } = await builtWithStalePlan();
    const victim = parent.path('victim-tool');
    renameSync(project.path('beautifact'), victim);
    symlinkSync(victim, project.path('beautifact'));
    const before = tree(project);
    const victimBefore = tree(parent, 'victim-tool');
    const trace = traceListingsAndReads(project.root);

    const run = await runCli(project, ['status']);

    trace.stop();
    expect(accessesInside(trace, victim), 'listings and reads of victim-tool/').toEqual([]);
    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(tree(project), 'files in the project').toEqual(before);
    expect(tree(parent, 'victim-tool'), 'files in victim-tool/').toEqual(victimBefore);
    expect(run.code).toBe(0);
  });

  it('T31.3 status goes on when a page names a folder as its source', async () => {
    // Test T31.3 «Status goes on after an unreadable page source»: the output lists the `docs/plan.md` page as stale; it has exactly one other line, which names `beautifact/docs/docs/login.html` or `docs`; the command exits with code 0
    const { project } = await builtWithStalePlan();
    const html = project.text(LOGIN_PAGE) ?? '';
    const tag = /<meta\b[^>]*\bcontent="docs\/login\.md"[^>]*>/.exec(html)?.[0];
    expect(tag, `source-path meta tag in ${LOGIN_PAGE}`).toBeTypeOf('string');
    project.write(LOGIN_PAGE, html.replace(tag ?? '', (tag ?? '').replace('content="docs/login.md"', 'content="docs"')));

    const run = await runCli(project, ['status']);

    const stale = run.lines.filter((line) => line.includes('docs/plan.md'));
    expect(stale, 'line listing docs/plan.md as stale').toHaveLength(1);
    const others = run.lines.filter((line) => !stale.includes(line));
    expect(others, 'the other line').toHaveLength(1);
    expect(others[0]).toMatch(/beautifact\/docs\/docs\/login\.html|\bdocs\b/);
    expect(run.code).toBe(0);
  });
});
