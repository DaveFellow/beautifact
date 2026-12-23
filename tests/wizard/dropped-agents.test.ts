import { linkSync, lstatSync, renameSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CONFIG,
  deletedLines,
  exists,
  installAgents,
  linesAbout,
  savedAgents,
  SHARED_SKILLS,
  skillsIn,
} from '../support/agents.js';
import { CURSOR_SKILL, CURSOR_THEMES_SKILL, isPlainFile, makeRoot, runBfIn } from '../support/install.js';
import type { Project } from '../support/project.js';

const CURSOR_SKILLS = skillsIn('.cursor/skills');
const CLAUDE_FILES = ['CLAUDE.md', '.claude/settings.json', ...skillsIn('.claude/skills')];
/** What a Cursor install adds to the settings and instruction files. */
const CURSOR_SETTINGS = ['.cursor/hooks.json', '.cursorignore', 'AGENTS.md'];

const deleted = (paths: readonly string[]): string[] => paths.map((path) => `deleted: ${path}`).sort();

/** Asserts every path is a regular file. */
function expectWritten(root: Project, paths: readonly string[]): void {
  for (const path of paths) expect(isPlainFile(root, path), `${path} is a file`).toBe(true);
}

/** Installs for `first` in a fresh project, then runs `bf init --agents <then>`. */
async function installThenChoose(first: string, then: string) {
  const { root } = makeRoot();
  await installAgents(root, first);
  const run = await runBfIn(root, ['init', '--agents', then]);
  return { root, run };
}

describe('Dropped agents', () => {
  it('006-S01-T4.1 «A dropped agent loses its skills»', async () => {
    // Test 006-S01-T4.1 «A dropped agent loses its skills»: Both `.cursor/skills/` skills are gone, with one `deleted: <path>` line each. `.cursor/hooks.json`, `.cursorignore`, and `AGENTS.md` keep their bytes. The Claude files remain. Config `agents` is `["claude"]`.
    const { root } = makeRoot();
    await installAgents(root, 'claude,cursor');
    expectWritten(root, [...CURSOR_SKILLS, ...CURSOR_SETTINGS, ...CLAUDE_FILES]);
    const settings = CURSOR_SETTINGS.map((path) => root.bytes(path));

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    for (const skill of CURSOR_SKILLS) expect(exists(root, skill), `${skill} exists`).toBe(false);
    expect(deletedLines(run), 'deleted: lines').toEqual(deleted(CURSOR_SKILLS));
    for (const [at, path] of CURSOR_SETTINGS.entries()) expect(root.bytes(path), `${path} bytes`).toEqual(settings[at]);
    expectWritten(root, CLAUDE_FILES);
    expect(savedAgents(root), 'config agents').toEqual(['claude']);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.2 «A dropped agent loses its skills»', async () => {
    // Test 006-S01-T4.2 «A dropped agent loses its skills»: Exactly one `kept:` line names each of `.cursor/hooks.json`, `.cursorignore`, and `AGENTS.md`. No `kept:` line names `CLAUDE.md` or `.claude/settings.json`.
    // Each of those lines reads `kept: <path> still holds what init added for cursor`.
    const { run } = await installThenChoose('claude,cursor', 'claude');

    for (const path of CURSOR_SETTINGS) {
      expect(linesAbout(run, 'kept:', path), `kept: lines naming ${path}`).toEqual([`kept: ${path} still holds what init added for cursor`]);
    }
    for (const path of ['CLAUDE.md', '.claude/settings.json']) expect(linesAbout(run, 'kept:', path), `kept: lines naming ${path}`).toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.3 «A dropped agent loses its skills»', async () => {
    // Test 006-S01-T4.3 «A dropped agent loses its skills»: Both added files keep their bytes, and no `deleted:` line names them.
    const { root } = makeRoot();
    await installAgents(root, 'claude,cursor');
    const added = ['.cursor/skills/beautifact/notes.md', '.cursor/skills/mine/SKILL.md'];
    for (const path of added) root.write(path, `my own file at ${path}\n`);

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    for (const path of added) {
      expect(root.text(path), `${path} text`).toBe(`my own file at ${path}\n`);
      expect(linesAbout(run, 'deleted:', path), `deleted: lines naming ${path}`).toEqual([]);
    }
    expect(exists(root, CURSOR_SKILL), `${CURSOR_SKILL} exists`).toBe(false);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.4 «A dropped agent loses its skills»', async () => {
    // Test 006-S01-T4.4 «A dropped agent loses its skills»: The outside files keep their bytes, the symlink stays, one `W-init` line names each skill, no `deleted:` line, exit 0.
    const { root, parent } = makeRoot();
    await installAgents(root, 'claude,cursor');
    const outside = parent.path('outside-skills');
    renameSync(root.path('.cursor/skills'), outside);
    symlinkSync(outside, root.path('.cursor/skills'), 'dir');
    const files = ['outside-skills/beautifact/SKILL.md', 'outside-skills/beautifact-themes/SKILL.md'];
    const bytes = files.map((path) => parent.bytes(path));
    for (const [at, path] of files.entries()) expect(bytes[at]?.length, `${path} holds a skill`).toBeGreaterThan(0);

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    for (const [at, path] of files.entries()) expect(parent.bytes(path), `${path} bytes`).toEqual(bytes[at]);
    expect(lstatSync(root.path('.cursor/skills')).isSymbolicLink(), '.cursor/skills is a symlink').toBe(true);
    for (const skill of CURSOR_SKILLS) expect(linesAbout(run, 'W-init', skill), `W-init lines naming ${skill}`).toHaveLength(1);
    expect(deletedLines(run), 'deleted: lines').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.5 «A dropped agent loses its skills»', async () => {
    // Test 006-S01-T4.5 «A dropped agent loses its skills»: Both names still exist with their bytes, one `W-init` line names the skill, the other Cursor skill is deleted, exit 0.
    const { root, parent } = makeRoot();
    await installAgents(root, 'claude,cursor');
    linkSync(root.path(CURSOR_SKILL), parent.path('outside.md'));
    const bytes = root.bytes(CURSOR_SKILL);

    const run = await runBfIn(root, ['init', '--agents', 'claude']);

    expect(root.bytes(CURSOR_SKILL), `${CURSOR_SKILL} bytes`).toEqual(bytes);
    expect(parent.bytes('outside.md'), '<root>/../outside.md bytes').toEqual(bytes);
    expect(linesAbout(run, 'W-init', CURSOR_SKILL), `W-init lines naming ${CURSOR_SKILL}`).toHaveLength(1);
    expect(exists(root, CURSOR_THEMES_SKILL), `${CURSOR_THEMES_SKILL} exists`).toBe(false);
    expect(deletedLines(run), 'deleted: lines').toEqual(deleted([CURSOR_THEMES_SKILL]));
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.6 «A shared folder is kept»', async () => {
    // Test 006-S01-T4.6 «A shared folder is kept»: Both `.agents/skills/` skills exist, `AGENTS.md` keeps its bytes, and there is no `deleted:` or `kept:` line.
    const { root } = makeRoot();
    await installAgents(root, 'codex,copilot');
    const agents = root.bytes('AGENTS.md');

    const run = await runBfIn(root, ['init', '--agents', 'codex']);

    expectWritten(root, SHARED_SKILLS);
    expect(root.bytes('AGENTS.md'), 'AGENTS.md bytes').toEqual(agents);
    expect(run.lines.filter((line) => line.startsWith('deleted:') || line.startsWith('kept:')), 'deleted: and kept: lines').toEqual([]);
    expect(savedAgents(root), `${CONFIG} agents`).toEqual(['codex']);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.7 «A shared folder is kept»', async () => {
    // Test 006-S01-T4.7 «A shared folder is kept»: Both `.agents/skills/` skills exist. One `kept:` line names `AGENTS.md`, and none names `GEMINI.md`.
    const { root, run } = await installThenChoose('codex,gemini', 'gemini');

    expectWritten(root, SHARED_SKILLS);
    expect(linesAbout(run, 'kept:', 'AGENTS.md'), 'kept: lines naming AGENTS.md').toHaveLength(1);
    expect(linesAbout(run, 'kept:', 'GEMINI.md'), 'kept: lines naming GEMINI.md').toEqual([]);
    expect(run.code, 'exit code').toBe(0);
  });

  it('006-S01-T4.8 «A shared folder is kept»', async () => {
    // Test 006-S01-T4.8 «A shared folder is kept»: Both `.agents/skills/` skills are deleted, with exactly one `deleted:` line each, because no chosen agent uses them.
    const { root, run } = await installThenChoose('claude,codex,copilot', 'claude');

    for (const skill of SHARED_SKILLS) expect(exists(root, skill), `${skill} exists`).toBe(false);
    expect(deletedLines(run), 'deleted: lines').toEqual(deleted(SHARED_SKILLS));
    expect(run.code, 'exit code').toBe(0);
  });
});
