import { linkSync, renameSync, rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { deletedLines, exists, linesAbout } from '../support/agents.js';
import { FRESH_INSTALL, isPlainFile, linesOf, listTree, makeRoot, runBfIn } from '../support/install.js';
import { isSymlink, link } from '../support/outside-root.js';
import type { Project } from '../support/project.js';
import {
  addDiagramTheme,
  addRiskTheme,
  CLAUDE_FOLDER,
  CURSOR_FOLDER,
  DEFAULT_FOLDERS,
  mainSkill,
  marker,
  modulePath,
  typesFolder,
  writeTemplate,
  written,
} from '../support/skill-modules.js';
import type { SplitRun } from '../support/split-run.js';

const NEW_FLOW = 'Arrows between boxes, for one path with no branch.';

async function install(root: Project): Promise<SplitRun> {
  const run = await runBfIn(root, FRESH_INSTALL);
  expect(run.code, 'exit code').toBe(0);
  return run;
}

/** A project installed with the risk and diagram themes, with both modules in both skills. */
async function installedWithBoth() {
  const layout = makeRoot();
  addRiskTheme(layout.root);
  addDiagramTheme(layout.root);
  await install(layout.root);
  for (const folder of DEFAULT_FOLDERS) {
    for (const file of ['risk.md', 'diagram.md']) written(layout.root, modulePath(folder, file));
  }
  return layout;
}

/** Deletes `risk` from the theme and changes the `flow` description. */
function changeTheme(root: Project): void {
  rmSync(root.path('beautifact/themes/default/risk'), { recursive: true });
  writeTemplate(root, 'diagram', 'flow', NEW_FLOW);
}

function expectCursorUpdated(root: Project): void {
  expect(linesOf(written(root, modulePath(CURSOR_FOLDER, 'diagram.md'))), 'Cursor diagram.md').toContain(`- flow: ${NEW_FLOW}`);
  expect(exists(root, modulePath(CURSOR_FOLDER, 'risk.md')), 'Cursor risk.md exists').toBe(false);
}

describe('Your own files', () => {
  it('006-S02-T4.1 «Your own file is kept»', async () => {
    // Test 006-S02-T4.1 «Your own file is kept»: `types/notes.md` with plain text and `types/sub/risk.md` with a copy of a generated module keep their bytes, and no output line names either.
    const { root } = makeRoot();
    addDiagramTheme(root);
    await install(root);
    const own = DEFAULT_FOLDERS.flatMap((folder) => {
      const copy = written(root, modulePath(folder, 'diagram.md'));
      return [
        [modulePath(folder, 'notes.md'), 'My notes.\n'],
        [modulePath(folder, 'sub/risk.md'), copy],
      ] as const;
    });
    for (const [path, text] of own) root.write(path, text);

    const run = await install(root);

    for (const [path, text] of own) expect(root.text(path), path).toBe(text);
    expect(
      run.lines.filter((line) => line.includes('notes.md') || line.includes('sub/risk.md')),
      'lines naming your files',
    ).toEqual([]);
  });

  it('006-S02-T4.2 «Your own file is kept»', async () => {
    // Test 006-S02-T4.2 «Your own file is kept»: A copy of the generated `types/diagram.md` named `types/my-notes.md`, and `types/old.md` with the marker of `old.md` on its second line, keep their bytes with no `deleted:` line.
    const { root } = makeRoot();
    addDiagramTheme(root);
    await install(root);
    const own = DEFAULT_FOLDERS.flatMap(
      (folder) =>
        [
          [modulePath(folder, 'my-notes.md'), written(root, modulePath(folder, 'diagram.md'))],
          [modulePath(folder, 'old.md'), `My heading\n${marker('old.md')}\n- mine: My line.\n`],
        ] as const,
    );
    for (const [path, text] of own) root.write(path, text);

    const run = await install(root);

    for (const [path, text] of own) expect(root.text(path), path).toBe(text);
    expect(deletedLines(run), 'deleted: lines').toEqual([]);
  });

  it('006-S02-T4.3 «Your own file is kept»', async () => {
    // Test 006-S02-T4.3 «Your own file is kept»: Your own text at the Claude `types/diagram.md`, there before the first install, keeps its bytes, and exactly one `W-init` line names it. Both skills and the Cursor module are written, exit 0.
    const { root } = makeRoot();
    addDiagramTheme(root);
    const mine = modulePath(CLAUDE_FOLDER, 'diagram.md');
    root.write(mine, 'My own diagram notes.\n');

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(root.text(mine), mine).toBe('My own diagram notes.\n');
    expect(linesAbout(run, 'W-init', mine), 'W-init lines').toHaveLength(1);
    for (const folder of DEFAULT_FOLDERS) expect(isPlainFile(root, mainSkill(folder)), mainSkill(folder)).toBe(true);
    expect(linesOf(written(root, modulePath(CURSOR_FOLDER, 'diagram.md')))[0], 'Cursor module').toBe(marker('diagram.md'));
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S02-T4.4 «Init refuses a symlinked target»', async () => {
    // Test 006-S02-T4.4 «Init refuses a symlinked target»: With the Claude `types/` moved outside the root and linked back, every outside file keeps its bytes, the symlink stays, and no `deleted:` line names a Claude module. One `W-init` line names the Claude `types/diagram.md`. The Cursor modules are updated, exit 0.
    const { parent, root } = await installedWithBoth();
    const outside = parent.path('outside-types');
    renameSync(root.path(typesFolder(CLAUDE_FOLDER)), outside);
    link(root, typesFolder(CLAUDE_FOLDER), outside);
    const before = listTree(outside).files;
    changeTheme(root);

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(listTree(outside).files, 'outside files').toEqual(before);
    expect(isSymlink(root, typesFolder(CLAUDE_FOLDER)), 'the symlink').toBe(true);
    expect(linesAbout(run, 'deleted:', typesFolder(CLAUDE_FOLDER)), 'deleted: lines for Claude modules').toEqual([]);
    expect(linesAbout(run, 'W-init', modulePath(CLAUDE_FOLDER, 'diagram.md')), 'W-init lines').toHaveLength(1);
    expectCursorUpdated(root);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S02-T4.5 «Init leaves a hard-linked target unchanged»', async () => {
    // Test 006-S02-T4.5 «Init leaves a hard-linked target unchanged»: All linked names of both Claude modules keep their bytes. One `W-init` line names each Claude module, and no `deleted:` line does. The Cursor modules are updated, exit 0.
    const { parent, root } = await installedWithBoth();
    const linked = ['risk.md', 'diagram.md'].map((file) => {
      const path = modulePath(CLAUDE_FOLDER, file);
      const outside = `outside-${file}`;
      linkSync(root.path(path), parent.path(outside));
      return { path, outside, text: written(root, path) };
    });
    changeTheme(root);

    const run = await runBfIn(root, FRESH_INSTALL);

    for (const { path, outside, text } of linked) {
      expect(root.text(path), path).toBe(text);
      expect(parent.text(outside), outside).toBe(text);
      expect(linesAbout(run, 'W-init', path), `W-init lines for ${path}`).toHaveLength(1);
      expect(linesAbout(run, 'deleted:', path), `deleted: lines for ${path}`).toEqual([]);
    }
    expectCursorUpdated(root);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S02-T4.6 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 006-S02-T4.6 «Init leaves a target it cannot add to unchanged»: A folder at the Claude `types/diagram.md` and a regular file at the Cursor `types` stay unchanged. One `W-init` line names each `types/diagram.md`. Both `SKILL.md` files are written, exit 0.
    const { root } = makeRoot();
    addDiagramTheme(root);
    const inside = `${modulePath(CLAUDE_FOLDER, 'diagram.md')}/mine.txt`;
    root.write(inside, 'Mine.\n');
    root.write(typesFolder(CURSOR_FOLDER), 'My file.\n');

    const run = await runBfIn(root, FRESH_INSTALL);

    expect(root.text(inside), inside).toBe('Mine.\n');
    expect(isPlainFile(root, typesFolder(CURSOR_FOLDER)), 'the Cursor types file').toBe(true);
    expect(root.text(typesFolder(CURSOR_FOLDER)), 'the Cursor types file').toBe('My file.\n');
    for (const folder of DEFAULT_FOLDERS) {
      expect(linesAbout(run, 'W-init', modulePath(folder, 'diagram.md')), `W-init lines for ${folder}`).toHaveLength(1);
      expect(isPlainFile(root, mainSkill(folder)), mainSkill(folder)).toBe(true);
    }
    expect(run.code, 'exit code').toBe(0);
  });
});
