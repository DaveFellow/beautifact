import { mkdirSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONFIG, deletedLines, exists, freshWith, linesAbout, skillsIn } from '../support/agents.js';
import { replaceFile, replaceFolder, swapBeforeDelete, swapBeforeWrite } from '../support/fs-swap.js';
import {
  CLAUDE_SKILL,
  CURSOR_SKILL,
  FRESH_INSTALL,
  type InstallLayout,
  isPlainFile,
  LISTED_FILES,
  listTree,
  makeRoot,
  OPENSPEC_PROJECT,
  runBfIn,
} from '../support/install.js';
import { Project, SHARED_CONFIG } from '../support/project.js';
import { marker } from '../support/skill-modules.js';
import type { SplitRun } from '../support/split-run.js';

const SETTINGS = '.claude/settings.json';
const DROP_CURSOR = ['init', '--agents', 'claude'];

const initWarnings = (run: SplitRun): string[] => run.lines.filter((line) => line.startsWith('W-init'));

/** The listed files except `skipped`. */
const otherFiles = (...skipped: string[]): string[] => LISTED_FILES.filter((file) => !skipped.includes(file));

/** The same project, reached through a junction that sits beside it. */
function throughLink({ root, parent }: InstallLayout): Project {
  symlinkSync(root.root, parent.path('link'), 'junction');
  return new Project(parent.path('link'), SHARED_CONFIG);
}

async function install(root: Project, argv: string[] = FRESH_INSTALL): Promise<void> {
  const run = await runBfIn(root, argv);
  expect(run.code, `${argv.join(' ')}: exit code`).toBe(0);
}

describe('Target swapped before a write', () => {
  it('008-S08-T1.1 «Target swapped after the check»', async () => {
    // Test 008-S08-T1.1 «Target swapped after the check»: `outside.json` keeps its bytes; exactly one `W-init` line names `.claude/settings.json`; the other listed files are written; exit 0
    const { root, parent } = makeRoot({ ...OPENSPEC_PROJECT, [SETTINGS]: '{}' }, { 'outside.json': '{"mine":1}' });
    const swap = swapBeforeWrite(SETTINGS, () => replaceFile(root.path(SETTINGS), parent.path('outside.json')));

    const run = await runBfIn(root, FRESH_INSTALL);
    swap.stop();

    expect(swap.ran(), 'the swap ran').toBe(true);
    expect(parent.text('outside.json'), '<root>/../outside.json').toBe('{"mine":1}');
    expect(linesAbout(run, 'W-init', SETTINGS), `W-init lines naming ${SETTINGS}`).toHaveLength(1);
    for (const file of otherFiles(SETTINGS)) expect(isPlainFile(root, file), `${file} is written`).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });

  it('008-S08-T1.2 «Target swapped after the check»', async () => {
    // Test 008-S08-T1.2 «Target swapped after the check»: the outside `settings.json` keeps its bytes; exactly one `W-init` line names `.claude/settings.json`; no outside file has any content from init; exit 0
    const { root, parent } = makeRoot({ ...OPENSPEC_PROJECT, [SETTINGS]: '{}' }, { 'shared/settings.json': '{}' });
    const swap = swapBeforeWrite(SETTINGS, () => replaceFolder(root.path('.claude'), parent.path('shared'), parent.path('moved')));

    const run = await runBfIn(root, FRESH_INSTALL);
    swap.stop();

    expect(swap.ran(), 'the swap ran').toBe(true);
    expect(parent.text('shared/settings.json'), 'outside settings.json').toBe('{}');
    expect(linesAbout(run, 'W-init', SETTINGS), `W-init lines naming ${SETTINGS}`).toHaveLength(1);
    const filled = [...listTree(parent.path('shared')).files].filter(([path, bytes]) => path !== 'settings.json' && bytes !== '');
    expect(filled, 'outside files with content from init').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('008-S08-T1.3 «Target swapped after the check»', async () => {
    // Test 008-S08-T1.3 «Target swapped after the check»: every file in the outside folder, if any, is empty; exactly one `W-init` line names `.claude/skills/beautifact/SKILL.md`; no `wrote:` line names it; exit 0
    const { root, parent } = makeRoot();
    const outside = parent.path('outside');
    mkdirSync(outside);
    const swap = swapBeforeWrite(CLAUDE_SKILL, () =>
      replaceFolder(root.path('.claude/skills/beautifact'), outside, parent.path('moved')),
    );

    const run = await runBfIn(root, FRESH_INSTALL);
    swap.stop();

    expect(swap.ran(), 'the swap ran').toBe(true);
    const filled = [...listTree(outside).files].filter(([, bytes]) => bytes !== '').map(([path]) => path);
    expect(filled, 'outside files that are not empty').toEqual([]);
    expect(linesAbout(run, 'W-init', CLAUDE_SKILL), `W-init lines naming ${CLAUDE_SKILL}`).toHaveLength(1);
    expect(linesAbout(run, 'wrote:', CLAUDE_SKILL), `wrote: lines naming ${CLAUDE_SKILL}`).toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('008-S08-T1.4 «Target swapped after the check»', async () => {
    // Test 008-S08-T1.4 «Target swapped after the check»: each outside file keeps its bytes; exactly one `W-init` line names the target; in the config run there is no `deleted:` line
    const cases: { path: string; files: Record<string, string>; prepare?: (root: Project) => Promise<void>; argv: string[] }[] = [
      { path: 'CLAUDE.md', files: { 'CLAUDE.md': '# Notes\n' }, argv: FRESH_INSTALL },
      { path: '.cursorignore', files: { '.cursorignore': 'dist/\n' }, argv: FRESH_INSTALL },
      {
        path: CLAUDE_SKILL,
        files: {},
        prepare: async (root) => {
          await install(root);
          root.write(CLAUDE_SKILL, `${root.text(CLAUDE_SKILL) ?? ''}Old text.\n`);
        },
        argv: FRESH_INSTALL,
      },
      { path: CONFIG, files: {}, prepare: (root) => install(root, freshWith('claude,cursor')), argv: DROP_CURSOR },
    ];

    for (const { path, files, prepare, argv } of cases) {
      const { root, parent } = makeRoot({ ...OPENSPEC_PROJECT, ...files }, { 'outside.txt': '{"mine":1}\n' });
      await prepare?.(root);
      const swap = swapBeforeWrite(path, () => replaceFile(root.path(path), parent.path('outside.txt')));

      const run = await runBfIn(root, argv);
      swap.stop();

      expect(swap.ran(), `${path}: the swap ran`).toBe(true);
      expect(parent.text('outside.txt'), `${path}: the outside file`).toBe('{"mine":1}\n');
      expect(linesAbout(run, 'W-init', path), `${path}: W-init lines naming it`).toHaveLength(1);
      if (path === CONFIG) expect(deletedLines(run), `${path}: deleted: lines`).toEqual([]);
    }
  });

  it('008-S08-T1.5 «Target swapped after the check»', async () => {
    // Test 008-S08-T1.5 «Target swapped after the check»: all listed files are written; no `W-init` line; exit 0
    const layout = makeRoot();
    const linked = throughLink(layout);

    const run = await runBfIn(linked, FRESH_INSTALL);

    for (const file of LISTED_FILES) expect(isPlainFile(layout.root, file), `${file} is written`).toBe(true);
    expect(initWarnings(run), 'W-init lines').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });
});

describe('Folder swapped before a delete', () => {
  it('008-S08-T2.1 «Folder swapped before a delete»', async () => {
    // Test 008-S08-T2.1 «Folder swapped before a delete»: the outside `SKILL.md` keeps its bytes; exactly one `W-init` line and no `deleted:` line names `.cursor/skills/beautifact/SKILL.md`; exit 0
    const { root, parent } = makeRoot();
    await install(root, freshWith('claude,cursor'));
    const copy = root.text(CURSOR_SKILL) ?? '';
    parent.write('copy/SKILL.md', copy);
    const swap = swapBeforeDelete(CURSOR_SKILL, () =>
      replaceFolder(root.path('.cursor/skills/beautifact'), parent.path('copy'), parent.path('moved')),
    );

    const run = await runBfIn(root, DROP_CURSOR);
    swap.stop();

    expect(swap.ran(), 'the swap ran').toBe(true);
    expect(parent.text('copy/SKILL.md'), 'outside SKILL.md').toBe(copy);
    expect(linesAbout(run, 'W-init', CURSOR_SKILL), `W-init lines naming ${CURSOR_SKILL}`).toHaveLength(1);
    expect(linesAbout(run, 'deleted:', CURSOR_SKILL), `deleted: lines naming ${CURSOR_SKILL}`).toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('008-S08-T2.2 «Folder swapped before a delete»', async () => {
    // Test 008-S08-T2.2 «Folder swapped before a delete»: the outside `old.md` keeps its bytes; exactly one `W-init` line and no `deleted:` line names `types/old.md`; exit 0
    const types = '.claude/skills/beautifact/types';
    const module = `${marker('old.md')}\n# old variations\n`;
    const { root, parent } = makeRoot();
    await install(root);
    root.write(`${types}/old.md`, module);
    parent.write('copy/old.md', module);
    const swap = swapBeforeDelete(`${types}/old.md`, () => replaceFolder(root.path(types), parent.path('copy'), parent.path('moved')));

    const run = await runBfIn(root, FRESH_INSTALL);
    swap.stop();

    expect(swap.ran(), 'the swap ran').toBe(true);
    expect(parent.text('copy/old.md'), 'outside old.md').toBe(module);
    expect(linesAbout(run, 'W-init', 'types/old.md'), 'W-init lines naming types/old.md').toHaveLength(1);
    expect(linesAbout(run, 'deleted:', 'types/old.md'), 'deleted: lines naming types/old.md').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('008-S08-T2.3 «Folder swapped before a delete»', async () => {
    // Test 008-S08-T2.3 «Folder swapped before a delete»: both `.cursor/skills/` skills are deleted, with one `deleted:` line each; no `W-init` line
    const layout = makeRoot();
    await install(layout.root, freshWith('claude,cursor'));
    const linked = throughLink(layout);

    const run = await runBfIn(linked, DROP_CURSOR);

    for (const skill of skillsIn('.cursor/skills')) {
      expect(exists(layout.root, skill), `${skill} is deleted`).toBe(false);
      expect(linesAbout(run, 'deleted:', skill), `deleted: lines naming ${skill}`).toHaveLength(1);
    }
    expect(initWarnings(run), 'W-init lines').toEqual([]);
  });
});

describe('Tool folder is a junction', () => {
  it.skipIf(process.platform !== 'win32')('008-S08-T3.1 «Tool folder is a junction»', async () => {
    // Test 008-S08-T3.1 «Tool folder is a junction»: the outside folder holds only that `settings.json`, unchanged; exactly one `W-init` line for each listed target under `.claude`; the other listed files are written; exit 0
    const { root, parent } = makeRoot(OPENSPEC_PROJECT, { 'shared/settings.json': '{}' });
    symlinkSync(parent.path('shared'), root.path('.claude'), 'junction');
    const under = LISTED_FILES.filter((file) => file.startsWith('.claude/'));

    const run = await runBfIn(root, FRESH_INSTALL);

    const outside = listTree(parent.path('shared'));
    expect([...outside.files.keys()], 'outside files').toEqual(['settings.json']);
    expect([...outside.folders], 'outside folders').toEqual([]);
    expect(parent.text('shared/settings.json'), 'outside settings.json').toBe('{}');
    for (const file of under) expect(linesAbout(run, 'W-init', file), `W-init lines naming ${file}`).toHaveLength(1);
    for (const file of otherFiles(...under)) expect(isPlainFile(root, file), `${file} is written`).toBe(true);
    expect(run.code, 'exit code').toBe(0);
  });
});
