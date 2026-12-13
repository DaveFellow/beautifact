import { renameSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { textOf } from '../support/html.js';
import { accessesInside, traceListingsAndReads } from '../support/fs-trace.js';
import { expectOneExtraLineNaming, link, makeNestedProject, runCli, tree } from '../support/outside-root.js';
import { LOGIN_SOURCE, pagePathFor, SHARED_CONFIG } from '../support/project.js';

const IDS = 'beautifact/ids.json';
const CONFIG = 'beautifact/config.json';
const LOGIN_PAGE = pagePathFor('docs/login.md');

const PLAN_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

describe('Symlinked tool files are not read', () => {
  it('T30.1 index does not read an id registry that is a symlink', async () => {
    // Test T30.1 «Symlinked id registry is not read»: no output line holds `zz99` or `secret`; exactly one output line names `beautifact/ids.json`; the bytes of the outside `ids.json` are unchanged, and the command exits with code 0
    const registry = '{"ids":{"zz99":{"title":"secret","file":"x","status":"active"}}}';
    const { parent, project } = makeNestedProject({}, { 'ids.json': registry });
    link(project, IDS, parent.path('ids.json'));

    const run = await runCli(project, ['index']);

    expect(run.lines.filter((line) => line.includes('zz99') || line.includes('secret')), 'lines from the outside registry').toEqual([]);
    expect(run.lines.filter((line) => line.includes(IDS)), `lines naming ${IDS}`).toHaveLength(1);
    expect(parent.bytes('ids.json')).toEqual(Buffer.from(registry));
    expect(run.code).toBe(0);
  });

  it('T30.2 build ignores an id registry that is a symlink, so a retired id it lists stays usable', async () => {
    // Test T30.2 «Symlinked id registry is not read»: «Login lockout» keeps id `k7m2` on the page, and no `fixed:` line names `k7m2`; the output has exactly one line more than the fresh copy's, and that line names `beautifact/ids.json`; the bytes of the outside `ids.json` are unchanged, and the command exits with code 0
    const registry = '{"ids":{"k7m2":{"title":"Old lockout","file":"docs/old.md","status":"removed"}}}';
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'ids.json': registry });
    link(project, IDS, parent.path('ids.json'));
    const fresh = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }).project;

    const run = await runCli(project, ['build', 'docs/login.md']);
    const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

    expect(textOf(project.page().get('k7m2')), 'block k7m2').toContain('Login lockout');
    expect(run.lines.filter((line) => /fixed:/.test(line) && line.includes('k7m2')), 'fixed: lines naming k7m2').toEqual([]);
    expectOneExtraLineNaming(run, freshRun, IDS);
    expect(parent.bytes('ids.json')).toEqual(Buffer.from(registry));
    expect(run.code).toBe(0);
  });

  it('T30.3 build does not read a config that is a symlink, and writes nothing', async () => {
    // Test T30.3 «Symlinked config is not read»: the output is exactly one line, and it names `beautifact/config.json`; neither `beautifact/docs/notes/plan.html` nor `beautifact/docs/docs/login.html` is written, and no file under `beautifact/` is created or changed; the bytes of the outside `config.json` are unchanged, and the command exits with code 0
    const outsideConfig = `${JSON.stringify({ ...SHARED_CONFIG, watch: ['notes/*.md'] }, null, 2)}\n`;
    const { parent, project } = makeNestedProject(
      { 'docs/login.md': LOGIN_SOURCE, 'notes/plan.md': PLAN_SOURCE },
      { 'config.json': outsideConfig },
    );
    project.remove(CONFIG);
    link(project, CONFIG, parent.path('config.json'));
    const before = tree(project, 'beautifact');

    const run = await runCli(project, ['build', '--all']);

    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain(CONFIG);
    expect(project.bytes(pagePathFor('notes/plan.md')), 'notes/plan page is written').toBeUndefined();
    expect(project.bytes(LOGIN_PAGE), 'login page is written').toBeUndefined();
    expect(tree(project, 'beautifact'), 'files under beautifact/').toEqual(before);
    expect(parent.bytes('config.json')).toEqual(Buffer.from(outsideConfig));
    expect(run.code).toBe(0);
  });

  it('T30.4 build and diff do not list or read a history folder that is a symlink', async () => {
    // Test T30.4 «Symlinked history is not read»: for each of the two commands: no listing or read of `victim-history/` or a file in it is attempted; exactly one output line names `beautifact/history` or a path under it; the command exits with code 0
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE });
    await runCli(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));
    await runCli(project, ['build', 'docs/login.md']);
    const victim = parent.path('victim-history');
    renameSync(project.path('beautifact/history'), victim);
    symlinkSync(victim, project.path('beautifact/history'));
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '45 min'));

    for (const argv of [['build', 'docs/login.md'], ['diff', 'docs/login.md']]) {
      const label = `bf ${argv.join(' ')}`;
      const trace = traceListingsAndReads(project.root);

      const run = await runCli(project, argv);

      trace.stop();
      expect(accessesInside(trace, victim), `listings and reads of victim-history/ (${label})`).toEqual([]);
      expect(run.lines.filter((line) => line.includes('beautifact/history')), `lines naming beautifact/history (${label})`).toHaveLength(1);
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  });
});
