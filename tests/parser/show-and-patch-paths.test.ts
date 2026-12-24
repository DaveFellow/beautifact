import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { textOf } from '../support/html.js';
import { at, readJson, runBfIn } from '../support/install.js';
import { entryExists, isSymlink, link, linkTarget, makeNestedProject, tree } from '../support/outside-root.js';
import type { Project } from '../support/project.js';
import {
  AFTER,
  BEFORE,
  BLOCK,
  buildSources,
  ended,
  IDS,
  LOGIN,
  NEW_BLOCK,
  PAGE,
  patched,
  refused,
  shown,
  SOURCE,
} from '../support/show-and-patch.js';
import { namesWord, type SplitRun } from '../support/split-run.js';

const PATCHED = `${BEFORE}${NEW_BLOCK}${AFTER}`;

/** A built project with `LOGIN` as `docs/login.md`, inside a parent folder that also holds `outside`. */
async function builtLogin(outside: Record<string, string> = {}, source = LOGIN): Promise<{ parent: Project; project: Project }> {
  const layout = makeNestedProject({ [SOURCE]: source }, outside);
  await buildSources(layout.project);
  return layout;
}

/** Replaces whatever sits at `path` with a symlink to `target`. */
function swapForLink(project: Project, path: string, target: string): void {
  rmSync(project.path(path), { recursive: true, force: true });
  link(project, path, target);
}

function pageText(project: Project): string {
  return textOf(project.page(SOURCE).doc);
}

const warnings = (run: SplitRun): string[] => run.lines.filter((line) => line.startsWith('W-'));

/** Asserts the run failed with exit 1 and one `E-` line, on the error stream, that names `id`. */
function expectOneError(run: SplitRun, id: string): void {
  expect(run.code, 'exit code').toBe(1);
  const errors = run.lines.filter((line) => line.startsWith('E-'));
  expect(errors, 'E- lines').toHaveLength(1);
  expect(run.err, 'error stream').toContain(errors[0]);
  expect(namesWord(errors[0] ?? '', id), `names ${id}: ${errors[0] ?? ''}`).toBe(true);
}

describe('Show and patch keep paths in the project', () => {
  it('008-S09-T3.1 «Symlink outside the root is skipped»: show and patch refuse the source', async () => {
    // Test 008-S09-T3.1 «Symlink outside the root is skipped»: both are refused; the target keeps its bytes, and no text of it is printed
    const { parent, project } = await builtLogin({ 'outside.md': LOGIN });
    swapForLink(project, SOURCE, parent.path('outside.md'));

    for (const [argv, input] of [[['show', 'k7m2'], undefined], [['patch', 'k7m2'], NEW_BLOCK]] as const) {
      const run = await refused(project, [...argv], input);

      expect(run.lines.join('\n')).not.toMatch(/The first rule|The old rule|The last rule/);
      expect(parent.text('outside.md')).toBe(LOGIN);
    }
  });

  it('008-S09-T3.2 «Symlink inside the root is built»: show and patch work through the link', async () => {
    // Test 008-S09-T3.2 «Symlink inside the root is built»: show prints the block; after the patch, the page shows the new text; exit 0 for both
    const { project } = makeNestedProject({ 'notes/login.md': LOGIN });
    link(project, SOURCE, join('..', 'notes', 'login.md'));
    await buildSources(project);

    expect(await shown(project, 'k7m2')).toBe(BLOCK.replace(/\n$/, ''));
    await patched(project, 'k7m2', NEW_BLOCK);

    expect(pageText(project)).toContain('The new rule.');
    expect(pageText(project)).not.toContain('The old rule.');
  });

  it('008-S09-T3.3 «Identify writes through an inside symlink»: a linked file and a linked folder', async () => {
    // Test 008-S09-T3.3 «Identify writes through an inside symlink»: exit 0; `notes/login.md` holds the new block, and the link is still a symlink with the same target
    const layouts = [
      { path: SOURCE, target: join('..', 'notes', 'login.md') },
      { path: 'docs', target: 'notes' },
    ];

    for (const { path, target } of layouts) {
      const { project } = makeNestedProject({ 'notes/login.md': LOGIN });
      link(project, path, target);
      await buildSources(project);
      const before = linkTarget(project, path);

      await patched(project, 'k7m2', NEW_BLOCK);

      expect(project.text('notes/login.md'), `through the link ${path}`).toBe(PATCHED);
      expect(isSymlink(project, path), `${path} is still a symlink`).toBe(true);
      expect(linkTarget(project, path)).toBe(before);
    }
  });

  it('008-S09-T3.4 «Write through a symlink is skipped»: a linked build log', async () => {
    // Test 008-S09-T3.4 «Write through a symlink is skipped»: exit 0; the target keeps its bytes; the source and the page hold the new text; one warning line names the log
    // The untyped «Notes» heading gives the build a line to log.
    const notes = ended(['', '## Notes', '', 'Open items']);
    const { parent, project } = await builtLogin({ 'victim.log': 'keep' }, `${LOGIN}${notes}`);
    swapForLink(project, 'beautifact/build.log', parent.path('victim.log'));

    const run = await patched(project, 'k7m2', NEW_BLOCK);

    expect(parent.text('victim.log')).toBe('keep');
    expect(project.text(SOURCE)).toBe(`${PATCHED}${notes}`);
    expect(pageText(project)).toContain('The new rule.');
    expect(warnings(run).filter((line) => line.includes('beautifact/build.log'))).toHaveLength(1);
  });

  it('008-S09-T3.5 «Symlinked tool folder is not followed»: a linked history folder', async () => {
    // Test 008-S09-T3.5 «Symlinked tool folder is not followed»: exit 0; that folder stays empty; the source and the page hold the new text; one warning line
    const { parent, project } = await builtLogin();
    mkdirSync(parent.path('elsewhere'));
    swapForLink(project, 'beautifact/history', parent.path('elsewhere'));

    const run = await patched(project, 'k7m2', NEW_BLOCK);

    expect(readdirSync(parent.path('elsewhere'))).toEqual([]);
    expect(project.text(SOURCE)).toBe(PATCHED);
    expect(pageText(project)).toContain('The new rule.');
    expect(warnings(run)).toHaveLength(1);
    expect(warnings(run)[0]).toContain('beautifact/history');
  });

  it('008-S09-T3.6 «Symlinked page still records ids»: a linked page', async () => {
    // Test 008-S09-T3.6 «Symlinked page still records ids»: exit 0; the target keeps its bytes; the source holds the new text; `beautifact/ids.json` lists `n1a2`; one warning line
    const source = ended(['### Log in', '<!-- bf:req k7m2 -->', 'The old rule.']);
    const text = ended(['### Log in', '<!-- bf:req k7m2 -->', 'The new rule.', '', '#### Fifth failure', '<!-- bf:ac n1a2 -->', 'The account locks.']);
    const { parent, project } = await builtLogin({ 'victim.html': 'keep' }, source);
    swapForLink(project, PAGE, parent.path('victim.html'));

    const run = await patched(project, 'k7m2', text);

    expect(parent.text('victim.html')).toBe('keep');
    expect(project.text(SOURCE)).toBe(text);
    expect(at(readJson(project, IDS), 'ids', 'n1a2', 'status')).toBe('active');
    expect(warnings(run)).toHaveLength(1);
    expect(warnings(run)[0]).toContain(PAGE);
  });

  it('008-S09-T3.7 «Symlinked id registry is not read»: show and patch treat it as empty', async () => {
    // Test 008-S09-T3.7 «Symlinked id registry is not read»: exit 1 for both, with one `E-` line that names `k7m2`; no output line holds `Secret title`; the source and the registry file keep their bytes
    const registry = JSON.stringify({ ids: { k7m2: { title: 'Secret title', file: SOURCE, status: 'active' } }, replacements: {} });
    const { parent, project } = await builtLogin({ 'registry.json': registry });
    swapForLink(project, IDS, parent.path('registry.json'));

    for (const [argv, input] of [[['show', 'k7m2'], undefined], [['patch', 'k7m2'], NEW_BLOCK]] as const) {
      const run = await runBfIn(project, [...argv], input);

      expectOneError(run, 'k7m2');
      expect(run.lines.join('\n')).not.toContain('Secret title');
      expect(project.text(SOURCE)).toBe(LOGIN);
      expect(parent.text('registry.json')).toBe(registry);
    }
  });

  it('008-S09-T3.8 «Dangling symlink in the tool directory is not followed»: a dangling id registry', async () => {
    // Test 008-S09-T3.8 «Dangling symlink in the tool directory is not followed»: exit 1, with one `E-` line that names `k7m2`; nothing is created at that path; the source keeps its bytes
    const { parent, project } = await builtLogin();
    swapForLink(project, IDS, parent.path('nothing.json'));

    const run = await runBfIn(project, ['patch', 'k7m2'], NEW_BLOCK);

    expectOneError(run, 'k7m2');
    expect(entryExists(parent, 'nothing.json'), 'nothing is created at the target').toBe(false);
    expect(project.text(SOURCE)).toBe(LOGIN);
  });

  it('008-S09-T3.9 «Path outside the root is refused»: the argument is an id, never a path', async () => {
    // Test 008-S09-T3.9 «Path outside the root is refused»: both are refused, because the argument is an id and never a path; no text of the file is printed
    const outside = ended(['<!-- bf:req o0t1 -->', 'A rule outside the root.']);
    const { parent, project } = await builtLogin({ 'outside.md': outside });
    const before = tree(parent);

    for (const [argv, input] of [[['show', '../outside.md'], undefined], [['patch', '../outside.md'], NEW_BLOCK]] as const) {
      const run = await refused(project, [...argv], input);

      expect(run.lines.join('\n')).not.toContain('A rule outside the root.');
      expect(tree(parent)).toEqual(before);
    }
  });
});
