import { describe, expect, it } from 'vitest';
import { exists, installAgents, newFiles, rootTree } from '../support/agents.js';
import { FRESH_INSTALL, linesOf, LISTED_FILES, makeRoot, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';
import {
  addDiagramTheme,
  addNoteTheme,
  CLAUDE_FOLDER,
  CURSOR_FOLDER,
  DEFAULT_FOLDERS,
  FLOW_DESCRIPTION,
  LAYERS_DESCRIPTION,
  lineCount,
  mainSkill,
  mapLines,
  marker,
  modulePath,
  namedModules,
  namesIn,
  noteLine,
  SHARED_FOLDER,
  typesFolder,
  variationLines,
  variationNames,
  writeTemplate,
  written,
} from '../support/skill-modules.js';
import type { SplitRun } from '../support/split-run.js';

async function install(root: Project): Promise<SplitRun> {
  const run = await runBfIn(root, FRESH_INSTALL);
  expect(run.code, 'exit code').toBe(0);
  return run;
}

async function withNotes(count: number): Promise<Project> {
  const { root } = makeRoot();
  addNoteTheme(root, count);
  await install(root);
  return root;
}

describe('The modules', () => {
  it('006-S02-T2.1 «One module per type with variations»', async () => {
    // Test 006-S02-T2.1 «One module per type with variations»: In all three skill folders, `types/` holds only `diagram.md`: the marker first, then one `- flow: <description>` and one `- layers: <description>` line. Each new file has one `wrote:` line.
    const { root } = makeRoot();
    addDiagramTheme(root);
    const before = rootTree(root);

    const run = await installAgents(root, 'claude,cursor,codex');

    for (const folder of [CLAUDE_FOLDER, CURSOR_FOLDER, SHARED_FOLDER]) {
      expect(namesIn(root, typesFolder(folder)), `files in ${typesFolder(folder)}`).toEqual(['diagram.md']);
      const text = written(root, modulePath(folder, 'diagram.md'));
      expect(linesOf(text)[0], `first line in ${folder}`).toBe(marker('diagram.md'));
      expect(variationLines(text), `variation lines in ${folder}`).toEqual([
        `- flow: ${FLOW_DESCRIPTION}`,
        `- layers: ${LAYERS_DESCRIPTION}`,
      ]);
    }
    for (const path of newFiles(before, rootTree(root))) {
      expect(run.lines.filter((line) => line === `wrote: ${path}`), `wrote: lines for ${path}`).toHaveLength(1);
    }
  });

  it('006-S02-T2.2 «One module per type with variations»', async () => {
    // Test 006-S02-T2.2 «One module per type with variations»: With the default theme, the new files are exactly the 17 listed files, and no `types/` folder exists.
    const { root } = makeRoot();
    const before = rootTree(root);

    await install(root);

    expect(LISTED_FILES).toHaveLength(17);
    expect(newFiles(before, rootTree(root))).toEqual([...LISTED_FILES].sort());
    for (const folder of DEFAULT_FOLDERS) expect(exists(root, typesFolder(folder)), typesFolder(folder)).toBe(false);
  });

  it('006-S02-T2.3 «One module per type with variations»', async () => {
    // Test 006-S02-T2.3 «One module per type with variations»: After a second run, `types/diagram.md` has the new `flow` description and `tree`, without the appended line. It equals a fresh install of the same theme byte for byte.
    const newFlow = 'Arrows between boxes, for one path with no branch.';
    const appended = 'A line added by hand.';
    const change = (root: Project): void => {
      writeTemplate(root, 'diagram', 'flow', newFlow);
      writeTemplate(root, 'diagram', 'tree', 'A tree, for folders.');
    };
    const { root } = makeRoot();
    addDiagramTheme(root);
    await install(root);
    for (const folder of DEFAULT_FOLDERS) {
      const path = modulePath(folder, 'diagram.md');
      root.write(path, `${written(root, path)}${appended}\n`);
    }
    change(root);

    await install(root);
    const fresh = makeRoot().root;
    addDiagramTheme(fresh);
    change(fresh);
    await install(fresh);

    for (const folder of DEFAULT_FOLDERS) {
      const path = modulePath(folder, 'diagram.md');
      const text = written(root, path);
      expect(linesOf(text), `lines of ${path}`).toContain(`- flow: ${newFlow}`);
      expect(linesOf(text), `lines of ${path}`).toContain('- tree: A tree, for folders.');
      expect(text, path).not.toContain(appended);
      expect(root.bytes(path), `${path} equals a fresh install`).toEqual(fresh.bytes(path));
    }
  });

  it('006-S02-T2.4 «A long list continues in a second file»', async () => {
    // Test 006-S02-T2.4 «A long list continues in a second file»: 198 variations give only `types/note.md`, with exactly 200 lines. 199 give `types/note.md` with 200 lines and `types/note-2.md`, which starts with its own marker and holds the last variation.
    const full = await withNotes(198);
    const over = await withNotes(199);

    for (const folder of DEFAULT_FOLDERS) {
      expect(namesIn(full, typesFolder(folder)), `198: files in ${folder}`).toEqual(['note.md']);
      expect(lineCount(written(full, modulePath(folder, 'note.md'))), `198: lines of note.md in ${folder}`).toBe(200);

      expect(namesIn(over, typesFolder(folder)), `199: files in ${folder}`).toEqual(['note-2.md', 'note.md']);
      expect(lineCount(written(over, modulePath(folder, 'note.md'))), `199: lines of note.md in ${folder}`).toBe(200);
      const second = written(over, modulePath(folder, 'note-2.md'));
      expect(linesOf(second)[0], `first line of note-2.md in ${folder}`).toBe(marker('note-2.md'));
      expect(variationLines(second), `variations of note-2.md in ${folder}`).toEqual([noteLine('v199')]);
    }
  }, 60_000);

  it('006-S02-T2.5 «A long list continues in a second file»', async () => {
    // Test 006-S02-T2.5 «A long list continues in a second file»: With 450 variations, `types/note.md`, `note-2.md`, and `note-3.md` each have at most 200 lines and hold every variation once in total. The single `note` map line names all three.
    const root = await withNotes(450);

    const files = ['note.md', 'note-2.md', 'note-3.md'];
    for (const folder of DEFAULT_FOLDERS) {
      expect(namesIn(root, typesFolder(folder)), `files in ${folder}`).toEqual([...files].sort());
      const listed = files.flatMap((file) => {
        const text = written(root, modulePath(folder, file));
        expect(lineCount(text), `lines of ${file} in ${folder}`).toBeLessThanOrEqual(200);
        expect(linesOf(text)[0], `first line of ${file} in ${folder}`).toBe(marker(file));
        return variationLines(text);
      });
      expect([...listed].sort(), `variations in ${folder}`).toEqual(variationNames(450).map(noteLine));
      const map = mapLines(written(root, mainSkill(folder)), 'note');
      expect(map, `note lines in ${folder}`).toHaveLength(1);
      expect(namedModules(map[0]), `modules named in ${folder}`).toEqual(files.map((file) => `types/${file}`));
    }
  }, 60_000);

  it('006-S02-T2.6 «A long list continues in a second file»', async () => {
    // Test 006-S02-T2.6 «A long list continues in a second file»: With 199 `note` variations and a type `note-2`, `types/note-2.md` holds only the variation of `note-2`. The rest of `note` is in `types/note-3.md`. Each map line names its own files only.
    const { root } = makeRoot();
    addNoteTheme(root, 199);
    writeTemplate(root, 'note-2', 'default', 'A second kind of note.');
    writeTemplate(root, 'note-2', 'wide', 'A wide second note.');

    await install(root);

    for (const folder of DEFAULT_FOLDERS) {
      expect(namesIn(root, typesFolder(folder)), `files in ${folder}`).toEqual(['note-2.md', 'note-3.md', 'note.md']);
      expect(variationLines(written(root, modulePath(folder, 'note-2.md'))), `note-2.md in ${folder}`).toEqual([
        '- wide: A wide second note.',
      ]);
      const rest = written(root, modulePath(folder, 'note-3.md'));
      expect(linesOf(rest)[0], `first line of note-3.md in ${folder}`).toBe(marker('note-3.md'));
      expect(variationLines(rest), `note-3.md in ${folder}`).toEqual([noteLine('v199')]);
      expect(
        [...variationLines(written(root, modulePath(folder, 'note.md'))), ...variationLines(rest)],
        `note variations in ${folder}`,
      ).toEqual(variationNames(199).map(noteLine));
      const skill = written(root, mainSkill(folder));
      const note = mapLines(skill, 'note');
      const second = mapLines(skill, 'note-2');
      expect([note.length, second.length], `map lines in ${folder}`).toEqual([1, 1]);
      expect(namedModules(note[0]), `note modules in ${folder}`).toEqual(['types/note.md', 'types/note-3.md']);
      expect(namedModules(second[0]), `note-2 modules in ${folder}`).toEqual(['types/note-2.md']);
    }
  }, 60_000);
});
