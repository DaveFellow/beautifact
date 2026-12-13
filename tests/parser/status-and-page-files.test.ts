import { realpathSync, renameSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build, status } from '../../src/index.js';
import { isInside, traceReads } from '../support/read-trace.js';
import { makeNestedProject, runCli, type CliRun } from '../support/outside-root.js';
import { LOGIN_SOURCE, pagePathFor, SHARED_CONFIG } from '../support/project.js';

const MANUAL = { ...SHARED_CONFIG, mode: 'manual' as const };
const LOGIN_PAGE = pagePathFor('docs/login.md');

const PLAN_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

const HAND_NOTE = '\nA note added by hand.\n';

/** Asserts the run printed two lines: one listing `stale` as stale, and one other line that names `other`. */
function expectStaleAndOneLineNaming(run: CliRun, stale: string, other: string): void {
  expect(run.lines, 'printed lines').toHaveLength(2);
  const staleLines = run.lines.filter((line) => line.includes(stale));
  expect(staleLines, `line listing ${stale} as stale`).toHaveLength(1);
  const others = run.lines.filter((line) => !staleLines.includes(line));
  expect(others, 'the other line').toHaveLength(1);
  expect(others[0]).toContain(other);
}

describe('Status and page files', () => {
  it('T26.1 status does not read a page that is a symlink, and names it in one line', async () => {
    // Test T26.1 «Symlinked page is not read by status»: no read of `victim.html` is attempted; the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`; the command exits with code 0
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': PLAN_SOURCE }, {}, MANUAL);
    await build({ root: project.root, files: ['docs/login.md', 'docs/plan.md'] });
    project.write('docs/plan.md', `${PLAN_SOURCE}${HAND_NOTE}`);
    const victim = parent.path('victim.html');
    renameSync(project.path(LOGIN_PAGE), victim);
    symlinkSync(victim, project.path(LOGIN_PAGE));
    const victimReal = realpathSync(victim);
    const trace = traceReads(project.root);

    const run = await runCli(project, ['status']);

    trace.stop();
    expect(trace.paths.filter((path) => path === victim || path === victimReal), 'reads of victim.html').toEqual([]);
    expectStaleAndOneLineNaming(run, 'docs/plan.md', LOGIN_PAGE);
    expect((await status({ root: project.root })).stale, 'stale pages').toEqual([
      { source: 'docs/plan.md', page: pagePathFor('docs/plan.md') },
    ]);
    expect(run.code).toBe(0);
  });

  it('T26.2 status does not read pages inside a page folder that is a symlink, and names it in one line', async () => {
    // Test T26.2 «Symlinked page is not read by status»: no read of a file in `victim-dir/` is attempted; the output lists the `notes/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs` or a path under it; the command exits with code 0
    const config = { ...MANUAL, watch: ['docs/*.md', 'notes/*.md'] };
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE, 'notes/plan.md': PLAN_SOURCE }, {}, config);
    await build({ root: project.root, files: ['docs/login.md', 'notes/plan.md'] });
    project.write('notes/plan.md', `${PLAN_SOURCE}${HAND_NOTE}`);
    const victim = parent.path('victim-dir');
    renameSync(project.path('beautifact/docs/docs'), victim);
    symlinkSync(victim, project.path('beautifact/docs/docs'));
    const victimReal = realpathSync(victim);
    const trace = traceReads(project.root);

    const run = await runCli(project, ['status']);

    trace.stop();
    const victimReads = trace.paths.filter((path) => isInside(path, victim) || isInside(path, victimReal));
    expect(victimReads, 'reads of files in victim-dir/').toEqual([]);
    expectStaleAndOneLineNaming(run, 'notes/plan.md', 'beautifact/docs/docs');
    expect((await status({ root: project.root })).stale, 'stale pages').toEqual([
      { source: 'notes/plan.md', page: pagePathFor('notes/plan.md') },
    ]);
    expect(run.code).toBe(0);
  });

  it('T26.3 status skips a page with no source hash without reading its source', async () => {
    // Test T26.3 «Page without a source hash is skipped»: no read of `docs/login.md` is attempted; the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`; it does not list the `docs/login.md` page as stale; the command exits with code 0
    const { project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': PLAN_SOURCE }, {}, MANUAL);
    await build({ root: project.root, files: ['docs/login.md', 'docs/plan.md'] });
    project.write('docs/login.md', `${LOGIN_SOURCE}${HAND_NOTE}`);
    project.write('docs/plan.md', `${PLAN_SOURCE}${HAND_NOTE}`);
    const html = project.text(LOGIN_PAGE) ?? '';
    const metas = html.match(/<meta\b[^>]*>/g) ?? [];
    const sourcePathMeta = metas.find((tag) => tag.includes('content="docs/login.md"'));
    expect(sourcePathMeta, 'source-path meta tag').toBeTypeOf('string');
    const hashMeta = metas.find((tag) => tag !== sourcePathMeta && /\bname="[^"]*hash[^"]*"/i.test(tag));
    expect(hashMeta, 'source-hash meta tag').toBeTypeOf('string');
    project.write(LOGIN_PAGE, html.replace(hashMeta ?? '', ''));
    expect(project.text(LOGIN_PAGE), 'source-path meta tag stays').toContain(sourcePathMeta ?? '(none)');
    const source = project.path('docs/login.md');
    const sourceReal = realpathSync(source);
    const trace = traceReads(project.root);

    const run = await runCli(project, ['status']);

    trace.stop();
    expect(trace.paths.filter((path) => path === source || path === sourceReal), 'reads of docs/login.md').toEqual([]);
    expectStaleAndOneLineNaming(run, 'docs/plan.md', LOGIN_PAGE);
    const stale = (await status({ root: project.root })).stale;
    expect(stale.map((page) => page.source), 'stale sources').not.toContain('docs/login.md');
    expect(stale, 'stale pages').toEqual([{ source: 'docs/plan.md', page: pagePathFor('docs/plan.md') }]);
    expect(run.code).toBe(0);
  });
});
