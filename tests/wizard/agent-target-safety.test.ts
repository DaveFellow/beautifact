import { linkSync, lstatSync, mkdirSync, readdirSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AGENTS_SKILL,
  alwaysOnLines,
  CODEX_FILES,
  CONFIG,
  deletedLines,
  freshWith,
  installAgents,
  linesAbout,
  newFiles,
  rootTree,
  SHARED_SKILLS,
  skillsIn,
  TOOL_FILES,
} from '../support/agents.js';
import { isPlainFile, LINE, makeRoot, OPENSPEC_PROJECT, readJson, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';

/** Asserts every path is a regular file. */
function expectWritten(root: Project, paths: readonly string[]): void {
  for (const path of paths) expect(isPlainFile(root, path), `${path} is written`).toBe(true);
}

/** One `W-init` line names `GEMINI.md`, the tool files and both shared skills are written, and the exit code is 0. */
function expectGeminiSkipped(root: Project, run: SplitRun, label: string): void {
  expect(linesAbout(run, 'W-init', 'GEMINI.md'), `${label}: W-init lines naming GEMINI.md`).toHaveLength(1);
  expectWritten(root, [...SHARED_SKILLS, ...TOOL_FILES]);
  expect(run.code, `${label}: exit code`).toBe(0);
}

describe('Safety of the agent targets', () => {
  it('006-S01-T6.1 «Init keeps what a settings file already holds»', async () => {
    // Test 006-S01-T6.1 «Init keeps what a settings file already holds»: Each file starts with its old bytes, followed by `LINE` once, with a CRLF end in `GEMINI.md`.
    const agents = '# Agents\nKeep me.';
    const gemini = '# Gemini\r\nKeep me too.\r\n';
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, 'AGENTS.md': agents, 'GEMINI.md': gemini });

    const run = await runBfIn(root, freshWith('codex,gemini'));

    expect(run.code, 'exit code').toBe(0);
    expect(root.text('AGENTS.md'), 'AGENTS.md').toBe(`${agents}\n${LINE}\n`);
    expect(root.text('GEMINI.md'), 'GEMINI.md').toBe(`${gemini}${LINE}\r\n`);
    for (const path of ['AGENTS.md', 'GEMINI.md']) expect(alwaysOnLines(root, path), `always-on lines in ${path}`).toBe(1);
  });

  it('006-S01-T6.2 «Init writes only its listed files»', async () => {
    // Test 006-S01-T6.2 «Init writes only its listed files»: Those files and all of `openspec/` keep their bytes, and the created files are exactly the 11 of T1.1.
    // No agent is dropped, so the hand-written Cursor and Claude skills stay and there is no `deleted:` line.
    const own = {
      'README.md': '# Readme\n',
      '.claude/settings.json': '{"model":"x"}',
      '.claude/skills/beautifact-themes/SKILL.md': '# My Claude themes skill\n',
      '.cursor/hooks.json': '{"version":1}',
      '.cursor/skills/beautifact/SKILL.md': '# My Cursor skill\n',
      '.agents/skills/mine/SKILL.md': '# Mine\n',
    };
    const { root } = makeRoot({ ...OPENSPEC_PROJECT, ...own });
    const before = rootTree(root);

    const run = await runBfIn(root, freshWith('codex'));

    expect(run.code, 'exit code').toBe(0);
    const after = rootTree(root);
    expect(newFiles(before, after), 'new files').toEqual([...CODEX_FILES].sort());
    for (const path of [...Object.keys(own), ...Object.keys(OPENSPEC_PROJECT)]) {
      expect(after.files.get(path), `${path} bytes`).toBe(before.files.get(path));
    }
    expect(deletedLines(run), 'deleted: lines').toEqual([]);
  });

  it('006-S01-T6.3 «Init refuses a symlinked target»', async () => {
    // Test 006-S01-T6.3 «Init refuses a symlinked target»: The outside folder stays empty, one `W-init` line names each of the two skills, and the other 9 files are written.
    const { root, parent } = makeRoot();
    const outside = parent.path('outside-agents');
    mkdirSync(outside);
    symlinkSync(outside, root.path('.agents'), 'dir');

    const run = await runBfIn(root, freshWith('codex'));

    expect(readdirSync(outside), '<root>/../outside-agents/ entries').toEqual([]);
    for (const skill of SHARED_SKILLS) expect(linesAbout(run, 'W-init', skill), `W-init lines naming ${skill}`).toHaveLength(1);
    expectWritten(root, [...TOOL_FILES, 'AGENTS.md']);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T6.4 «Init leaves a target it cannot add to unchanged»', async () => {
    // Test 006-S01-T6.4 «Init leaves a target it cannot add to unchanged»: `GEMINI.md` is unchanged, one `W-init` line names it, both `.agents/skills/` skills and the tool files are written, exit 0.
    const folder = makeRoot().root;
    mkdirSync(folder.path('GEMINI.md'));

    const folderRun = await runBfIn(folder, freshWith('gemini'));

    expect(lstatSync(folder.path('GEMINI.md')).isDirectory(), 'GEMINI.md is still a folder').toBe(true);
    expect(readdirSync(folder.path('GEMINI.md')), 'GEMINI.md folder entries').toEqual([]);
    expectGeminiSkipped(folder, folderRun, 'folder');

    const utf16 = makeRoot().root;
    const bytes = Buffer.from('\uFEFF# Gemini\r\n', 'utf16le');
    utf16.write('GEMINI.md', bytes);

    const utf16Run = await runBfIn(utf16, freshWith('gemini'));

    expect(utf16.bytes('GEMINI.md'), 'UTF-16 GEMINI.md bytes').toEqual(bytes);
    expectGeminiSkipped(utf16, utf16Run, 'UTF-16');
  });

  it('006-S01-T6.5 «Init leaves a hard-linked target unchanged»', async () => {
    // Test 006-S01-T6.5 «Init leaves a hard-linked target unchanged»: The outside file keeps its bytes, one `W-init` line names `GEMINI.md`, the other files are written, exit 0.
    const outsideText = '# Outside notes\nShared by another project.\n';
    const { root, parent } = makeRoot();
    parent.write('outside.md', outsideText);
    linkSync(parent.path('outside.md'), root.path('GEMINI.md'));

    const run = await runBfIn(root, freshWith('gemini'));

    expect(parent.text('outside.md'), '<root>/../outside.md').toBe(outsideText);
    expectGeminiSkipped(root, run, 'hard link');
  });

  it('006-S01-T6.6 «Unusable config stops init»', async () => {
    // Test 006-S01-T6.6 «Unusable config stops init»: The config is unchanged, no other file is created, exactly one `E-config` line, exit 0.
    const broken = makeRoot().root;
    broken.write(CONFIG, '{');
    const folder = makeRoot().root;
    mkdirSync(folder.path(CONFIG), { recursive: true });
    const cases: [string, Project][] = [
      ['broken JSON', broken],
      ['folder', folder],
    ];

    for (const [label, root] of cases) {
      const before = rootTree(root);

      const run = await runBfIn(root, ['init', '--agents', 'codex']);

      expect(rootTree(root), `${label}: files and folders`).toEqual(before);
      expect(run.lines.filter((line) => line.startsWith('E-config')), `${label}: E-config lines`).toHaveLength(1);
      expect(run.code, `${label}: exit code`).toBe(0);
    }
  });

  it('006-S01-T6.7 «Init writes only its listed files»', async () => {
    // Test 006-S01-T6.7 «Init writes only its listed files»: No skill file holds `zz9`, and the config bytes are unchanged.
    const { root } = makeRoot();
    await installAgents(root, 'claude,codex');
    const saved = readJson(root, CONFIG) as Record<string, unknown>;
    root.write(CONFIG, `${JSON.stringify({ ...saved, types: { req: { tag: 'script-zz9' } } }, null, 2)}\n`);
    const config = root.bytes(CONFIG);
    const skills = [...skillsIn('.claude/skills'), ...skillsIn('.agents/skills')];
    expectWritten(root, [AGENTS_SKILL, ...skills]);
    for (const skill of skills) root.write(skill, '');

    const run = await runBfIn(root, ['init']);

    expect(run.code, 'exit code').toBe(0);
    for (const skill of skills) {
      expect(root.text(skill)?.length, `${skill} is written again`).toBeGreaterThan(0);
      expect(root.text(skill), skill).not.toContain('zz9');
    }
    expect(root.bytes(CONFIG), 'config bytes').toEqual(config);
  });
});
