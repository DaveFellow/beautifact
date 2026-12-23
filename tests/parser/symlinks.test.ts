import { lstatSync, mkdirSync, mkdtempSync, readlinkSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { main } from '../../src/cli.js';
import { attr, classes, textOf } from '../support/html.js';
import { LOGIN_SOURCE, pagePathFor, Project, seedDefaultTheme, SHARED_CONFIG } from '../support/project.js';

const LOGIN_PAGE = pagePathFor('docs/login.md');

const SESSION_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

/** The T1.7 source: a hinted «Login» section and an untyped «Notes» block, so the build has a line to log. */
const UNTYPED_NOTES_SOURCE = `## Login
<!-- bf:sec m4q1 -->

## Notes

Open items
`;

interface Layout {
  /** The folder that holds `<root>`: everything outside the root that a test can see. */
  parent: Project;
  /** The project at `<parent>/root`. */
  project: Project;
}

/** A project at `<parent>/root`, inside a fresh parent folder. Both are removed when the test ends. */
function makeNestedProject(files: Record<string, string> = {}, outside: Record<string, string> = {}): Layout {
  const folder = mkdtempSync(join(tmpdir(), 'bf-parent-'));
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  const parent = new Project(folder, SHARED_CONFIG);
  for (const [path, content] of Object.entries(outside)) parent.write(path, content);
  const project = new Project(join(folder, 'root'), SHARED_CONFIG);
  project.writeConfig(SHARED_CONFIG);
  seedDefaultTheme(project);
  for (const [path, content] of Object.entries(files)) project.write(path, content);
  return { parent, project };
}

/** Makes `path` in the project a symlink that points to `target`. */
function link(project: Project, path: string, target: string): void {
  mkdirSync(dirname(project.path(path)), { recursive: true });
  symlinkSync(target, project.path(path));
}

function isSymlink(project: Project, path: string): boolean {
  return lstatSync(project.path(path), { throwIfNoEntry: false })?.isSymbolicLink() ?? false;
}

interface CliRun {
  code: number;
  lines: string[];
}

/** Runs `bf <argv…>` from the project root and collects every printed line. */
async function runCli(project: Project, argv: string[]): Promise<CliRun> {
  const lines: string[] = [];
  const collect = (line: string): void => {
    lines.push(line);
  };
  const code = await main(argv, { cwd: project.root, out: collect, err: collect });
  return { code, lines };
}

/** Asserts `run` printed exactly one line more than `fresh`, and that only that extra line names `name`. */
function expectOneExtraLineNaming(run: CliRun, fresh: CliRun, name: string): void {
  expect(run.lines, 'printed lines').toHaveLength(fresh.lines.length + 1);
  expect(run.lines.filter((line) => line.includes(name)), `lines naming ${name}`).toHaveLength(1);
  expect(fresh.lines.filter((line) => line.includes(name)), `fresh copy lines naming ${name}`).toEqual([]);
}

describe('Symlinks', () => {
  it('T19.1 a watched symlink to a file outside the root is skipped with one warning line', async () => {
    // Test T19.1 «Symlink outside the root is skipped»: the output has exactly one line more than the fresh copy's output, and that line names `docs/outside.md`; `beautifact/docs/docs/login.html` is written, and `beautifact/docs/docs/outside.html` is not; no file under `beautifact/` contains `x8r5`; the command exits with code 0, and the bytes of `outside.md` are unchanged
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE });
    link(project, 'docs/outside.md', parent.path('outside.md'));
    const fresh = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE }).project;
    const before = parent.bytes('outside.md');

    const run = await runCli(project, ['build', '--all']);
    const freshRun = await runCli(fresh, ['build', '--all']);

    expectOneExtraLineNaming(run, freshRun, 'docs/outside.md');
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(project.bytes(pagePathFor('docs/outside.md')), `${pagePathFor('docs/outside.md')} is not written`).toBeUndefined();
    const holdingId = [...project.snapshot('beautifact')].filter(([, bytes]) => bytes.includes('x8r5')).map(([path]) => path);
    expect(holdingId, 'files under beautifact/ that contain x8r5').toEqual([]);
    expect(run.code).toBe(0);
    expect(parent.bytes('outside.md')).toEqual(before);
  });

  it('T19.3 a source that is a symlink inside the root builds as its target, under its own path', async () => {
    // Test T19.3 «Symlink inside the root is built»: `beautifact/docs/docs/login.html` is written, and the command exits with code 0; its source-path meta tag holds `docs/login.md`; its blocks, with their ids `m4q1`, `k7m2`, and `t2n8`, and their text equal those of the fresh copy's `beautifact/docs/notes/login.html`; the bytes of `notes/login.md` are unchanged, and `docs/login.md` is still a symlink
    const { project } = makeNestedProject({ 'notes/login.md': LOGIN_SOURCE });
    link(project, 'docs/login.md', '../notes/login.md');
    const fresh = makeNestedProject({ 'notes/login.md': LOGIN_SOURCE }).project;
    const before = project.bytes('notes/login.md');

    const run = await runCli(project, ['build', 'docs/login.md']);
    await runCli(fresh, ['build', 'notes/login.md']);

    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(run.code).toBe(0);
    const page = project.page('docs/login.md');
    const target = fresh.page('notes/login.md');
    // The source-path meta tag is the `meta` whose content is the built source path on the fresh copy's page.
    const sourceMeta = target.elements().find((element) => element.tag === 'meta' && attr(element, 'content') === 'notes/login.md');
    expect(sourceMeta, 'source-path meta tag on the fresh copy page').toBeDefined();
    const metaName = attr(sourceMeta ?? target.doc, 'name');
    const stored = page.elements().find((element) => element.tag === 'meta' && attr(element, 'name') === metaName);
    expect(stored && attr(stored, 'content')).toBe('docs/login.md');
    const shape = (from: typeof page, id: string): { tag: string; classes: string[]; text: string } => {
      const block = from.get(id);
      return { tag: block.tag, classes: classes(block), text: textOf(block) };
    };
    for (const id of ['m4q1', 'k7m2', 't2n8']) expect(shape(page, id), `block ${id}`).toEqual(shape(target, id));
    expect(project.bytes('notes/login.md')).toEqual(before);
    expect(isSymlink(project, 'docs/login.md'), 'docs/login.md is still a symlink').toBe(true);
  });

  it('T19.4 a build log that is a symlink is not written through, with one warning line', async () => {
    // Test T19.4 «Write through a symlink is skipped»: `victim.log` still holds `keep`, byte for byte; `beautifact/build.log` is still a symlink to `victim.log`; `beautifact/docs/docs/login.html` is written, and the command exits with code 0; the output has exactly one line more than the fresh copy's output, and that line names `beautifact/build.log`
    const { parent, project } = makeNestedProject({ 'docs/login.md': UNTYPED_NOTES_SOURCE }, { 'victim.log': 'keep' });
    const victim = parent.path('victim.log');
    link(project, 'beautifact/build.log', victim);
    const fresh = makeNestedProject({ 'docs/login.md': UNTYPED_NOTES_SOURCE, 'beautifact/build.log': 'keep' }).project;

    const run = await runCli(project, ['build', 'docs/login.md']);
    const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

    expect(parent.bytes('victim.log')).toEqual(Buffer.from('keep'));
    expect(isSymlink(project, 'beautifact/build.log'), 'beautifact/build.log is still a symlink').toBe(true);
    expect(readlinkSync(project.path('beautifact/build.log'))).toBe(victim);
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(run.code).toBe(0);
    expectOneExtraLineNaming(run, freshRun, 'beautifact/build.log');
  });

  it('T19.5 a page that is a symlink is not written through, and the other pages are written', async () => {
    // Test T19.5 «Write through a symlink is skipped»: `victim.html` still holds `keep`, and `beautifact/docs/docs/login.html` is still a symlink to it; `beautifact/docs/docs/plan.html` is written; the output has exactly one line more than the fresh copy's output, and that line names `beautifact/docs/docs/login.html`; the command exits with code 0
    const sources = { 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': SESSION_SOURCE };
    const { parent, project } = makeNestedProject(sources, { 'victim.html': 'keep' });
    const victim = parent.path('victim.html');
    link(project, LOGIN_PAGE, victim);
    const fresh = makeNestedProject(sources).project;

    const run = await runCli(project, ['build', '--all']);
    const freshRun = await runCli(fresh, ['build', '--all']);

    expect(parent.bytes('victim.html')).toEqual(Buffer.from('keep'));
    expect(isSymlink(project, LOGIN_PAGE), `${LOGIN_PAGE} is still a symlink`).toBe(true);
    expect(readlinkSync(project.path(LOGIN_PAGE))).toBe(victim);
    expect(project.bytes(pagePathFor('docs/plan.md')), `${pagePathFor('docs/plan.md')} is written`).toBeDefined();
    expectOneExtraLineNaming(run, freshRun, LOGIN_PAGE);
    expect(run.code).toBe(0);
  });
});
