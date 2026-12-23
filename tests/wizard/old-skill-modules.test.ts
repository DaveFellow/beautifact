import { linkSync, rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONFIG, deletedLines, exists, installAgents, linesAbout } from '../support/agents.js';
import { FRESH_INSTALL, makeRoot, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';
import {
  addDiagramTheme,
  addNoteTheme,
  addRiskTheme,
  CLAUDE_FOLDER,
  CURSOR_FOLDER,
  DEFAULT_FOLDERS,
  mainSkill,
  mapLines,
  modulePath,
  SHARED_FOLDER,
  templatePath,
  variationNames,
  written,
} from '../support/skill-modules.js';
import type { SplitRun } from '../support/split-run.js';

async function install(root: Project): Promise<SplitRun> {
  const run = await runBfIn(root, FRESH_INSTALL);
  expect(run.code, 'exit code').toBe(0);
  return run;
}

const deletedFrom = (folders: readonly string[], file: string): string[] =>
  folders.map((folder) => `deleted: ${modulePath(folder, file)}`).sort();

const removeRisk = (root: Project): void => {
  rmSync(root.path('beautifact/themes/default/risk'), { recursive: true });
};

describe('Old modules', () => {
  it('006-S02-T3.1 «An old module is removed»', async () => {
    // Test 006-S02-T3.1 «An old module is removed»: `types/risk.md` is gone from both skills. The only `deleted:` lines are one `deleted: <skill>/types/risk.md` for each. No map line names `risk`.
    const { root } = makeRoot();
    addRiskTheme(root);
    await install(root);
    for (const folder of DEFAULT_FOLDERS) written(root, modulePath(folder, 'risk.md'));
    removeRisk(root);

    const run = await install(root);

    for (const folder of DEFAULT_FOLDERS) {
      expect(exists(root, modulePath(folder, 'risk.md')), modulePath(folder, 'risk.md')).toBe(false);
      expect(mapLines(written(root, mainSkill(folder)), 'risk'), `risk lines in ${folder}`).toEqual([]);
    }
    expect(deletedLines(run), 'deleted: lines').toEqual(deletedFrom(DEFAULT_FOLDERS, 'risk.md'));
  });

  it('006-S02-T3.2 «An old module is removed»', async () => {
    // Test 006-S02-T3.2 «An old module is removed»: After one of 199 variations is removed, the next run deletes and names only `types/note-2.md`. After all of them are removed, the next run deletes and names only `types/note.md`, and the `note` map line stays with no `types/`.
    const { root } = makeRoot();
    addNoteTheme(root, 199);
    await install(root);
    for (const folder of DEFAULT_FOLDERS) written(root, modulePath(folder, 'note-2.md'));

    root.remove(templatePath('note', 'v199'));
    const second = await install(root);

    expect(deletedLines(second), 'second run: deleted: lines').toEqual(deletedFrom(DEFAULT_FOLDERS, 'note-2.md'));
    for (const folder of DEFAULT_FOLDERS) {
      expect(exists(root, modulePath(folder, 'note-2.md')), `note-2.md in ${folder}`).toBe(false);
      expect(exists(root, modulePath(folder, 'note.md')), `note.md in ${folder}`).toBe(true);
    }

    for (const name of variationNames(198)) root.remove(templatePath('note', name));
    const third = await install(root);

    expect(deletedLines(third), 'third run: deleted: lines').toEqual(deletedFrom(DEFAULT_FOLDERS, 'note.md'));
    for (const folder of DEFAULT_FOLDERS) {
      expect(exists(root, modulePath(folder, 'note.md')), `note.md in ${folder}`).toBe(false);
      const map = mapLines(written(root, mainSkill(folder)), 'note');
      expect(map, `note lines in ${folder}`).toHaveLength(1);
      expect(map[0], `note line in ${folder}`).not.toContain('types/');
    }
  }, 60_000);

  it('006-S02-T3.3 «An old module is removed»', async () => {
    // Test 006-S02-T3.3 «An old module is removed»: With both modules rewritten with CRLF line ends, `types/risk.md` is deleted and named. `types/diagram.md` is back to its first bytes, with no `W-init` line.
    const { root } = makeRoot();
    addRiskTheme(root);
    addDiagramTheme(root);
    await install(root);
    const first = DEFAULT_FOLDERS.map((folder) => root.bytes(modulePath(folder, 'diagram.md')));
    for (const folder of DEFAULT_FOLDERS) {
      for (const file of ['risk.md', 'diagram.md']) {
        const path = modulePath(folder, file);
        root.write(path, written(root, path).replace(/\r?\n/g, '\r\n'));
        expect(written(root, path), `${path} has CRLF line ends`).toContain('\r\n');
      }
    }
    removeRisk(root);

    const run = await install(root);

    expect(deletedLines(run), 'deleted: lines').toEqual(deletedFrom(DEFAULT_FOLDERS, 'risk.md'));
    for (const [at, folder] of DEFAULT_FOLDERS.entries()) {
      expect(exists(root, modulePath(folder, 'risk.md')), `risk.md in ${folder}`).toBe(false);
      expect(root.bytes(modulePath(folder, 'diagram.md')), `diagram.md in ${folder}`).toEqual(first[at]);
    }
    expect(run.lines.filter((line) => line.startsWith('W-init')), 'W-init lines').toEqual([]);
  });

  it('006-S02-T3.4 «A dropped agent loses its skills»', async () => {
    // Test 006-S02-T3.4 «A dropped agent loses its skills»: The Cursor `types/diagram.md` is deleted with one `deleted:` line. Your `types/notes.md` keeps its bytes and is not named. The Claude module stays.
    const { root } = makeRoot();
    addDiagramTheme(root);
    await installAgents(root, 'claude,cursor');
    const dropped = modulePath(CURSOR_FOLDER, 'diagram.md');
    const kept = modulePath(CLAUDE_FOLDER, 'diagram.md');
    written(root, dropped);
    const claude = written(root, kept);
    const notes = modulePath(CURSOR_FOLDER, 'notes.md');
    root.write(notes, 'My notes.\n');

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    expect(run.code, 'exit code').toBe(0);
    expect(exists(root, dropped), dropped).toBe(false);
    expect(linesAbout(run, 'deleted:', dropped), 'deleted: lines').toEqual([`deleted: ${dropped}`]);
    expect(root.text(notes), notes).toBe('My notes.\n');
    expect(run.lines.filter((line) => line.includes('notes.md')), 'lines naming notes.md').toEqual([]);
    expect(root.text(kept), kept).toBe(claude);
  });

  it('006-S02-T3.5 «A shared folder is kept»', async () => {
    // Test 006-S02-T3.5 «A shared folder is kept»: `.agents/skills/beautifact/types/diagram.md` keeps its bytes, and there is no `deleted:` line.
    const { root } = makeRoot();
    addDiagramTheme(root);
    await installAgents(root, 'codex,copilot');
    const module = modulePath(SHARED_FOLDER, 'diagram.md');
    const first = written(root, module);

    const run = await runBfIn(root, ['init', '--agents', 'codex']);

    expect(run.code, 'exit code').toBe(0);
    expect(root.text(module), module).toBe(first);
    expect(deletedLines(run), 'deleted: lines').toEqual([]);
  });

  it('006-S02-T3.6 «A dropped agent loses its skills»', async () => {
    // Test 006-S02-T3.6 «A dropped agent loses its skills»: With `beautifact/config.json` hard-linked outside the root, the choice cannot be saved, so the Cursor `types/diagram.md` keeps its bytes, and there is no `deleted:` line.
    const { parent, root } = makeRoot();
    addDiagramTheme(root);
    await installAgents(root, 'claude,cursor');
    const module = modulePath(CURSOR_FOLDER, 'diagram.md');
    const first = written(root, module);
    linkSync(root.path(CONFIG), parent.path('config-under-another-name.json'));

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    expect(run.code, 'exit code').toBe(0);
    expect(root.text(module), module).toBe(first);
    expect(deletedLines(run), 'deleted: lines').toEqual([]);
  });
});
