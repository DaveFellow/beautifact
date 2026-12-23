import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { installAgents } from '../support/agents.js';
import { CLAUDE_SKILL, FRESH_INSTALL, linesOf, makeRoot, runBfIn } from '../support/install.js';
import { SHIPPED_THEME, type Project } from '../support/project.js';
import {
  addDiagramTheme,
  CLAUDE_FOLDER,
  CODE_DESCRIPTION,
  CURSOR_FOLDER,
  DEFAULT_FOLDERS,
  FLOW_DESCRIPTION,
  LAYERS_DESCRIPTION,
  mainSkill,
  mapLines,
  modulePath,
  outsideMap,
  SHARED_FOLDER,
  SHIPPED_TYPES,
  templatePath,
  writeTemplate,
  written,
} from '../support/skill-modules.js';
import { tokenCount } from '../support/tokens.js';

/** U+E0041, U+FE0F, U+2060, U+E0100, U+202E, and U+0007. */
const HIDDEN = [0xe0041, 0xfe0f, 0x2060, 0xe0100, 0x202e, 0x07].map((code) => String.fromCodePoint(code));

async function install(root: Project): Promise<void> {
  const run = await runBfIn(root, FRESH_INSTALL);
  expect(run.code, 'exit code').toBe(0);
}

const shippedDiagramDescription = (): string =>
  /description:[ \t]*([^\r\n]+)/.exec(readFileSync(join(SHIPPED_THEME, 'diagram', 'default.html'), 'utf8'))?.[1]?.trim() ??
  'no diagram description';

describe('The map', () => {
  it('006-S02-T1.1 «Skill carries the hint rules and the map»', async () => {
    // Test 006-S02-T1.1 «Skill carries the hint rules and the map»: Each of the three skills holds one line starting `- diagram: `, with the default description and `types/diagram.md`, and holds neither variation description. The hint-every-block and id-only-when-cited rule stays.
    const { root } = makeRoot();
    addDiagramTheme(root);

    await installAgents(root, 'claude,cursor,codex');

    for (const folder of [CLAUDE_FOLDER, CURSOR_FOLDER, SHARED_FOLDER]) {
      const skill = written(root, mainSkill(folder));
      const lines = linesOf(skill).filter((line) => line.startsWith('- diagram: '));
      expect(lines, `diagram lines in ${folder}`).toHaveLength(1);
      expect(lines[0], `diagram line in ${folder}`).toContain(shippedDiagramDescription());
      expect(lines[0], `diagram line in ${folder}`).toContain('types/diagram.md');
      expect(skill, `${folder} holds the flow description`).not.toContain(FLOW_DESCRIPTION);
      expect(skill, `${folder} holds the layers description`).not.toContain(LAYERS_DESCRIPTION);
      expect(skill, `${folder} hint rule`).toMatch(/hint on every block/i);
      expect(skill, `${folder} id rule`).toMatch(/id only on a block you cite/i);
    }
  });

  it('006-S02-T1.2 «Skill carries the hint rules and the map»', async () => {
    // Test 006-S02-T1.2 «Skill carries the hint rules and the map»: The `code` line has its description and no `types/`. The one `note` line names `types/note.md`. The skill never holds `undefined`.
    const { root } = makeRoot();
    addDiagramTheme(root);
    writeTemplate(root, 'note', 'default');
    writeTemplate(root, 'note', 'short', 'A short note.');

    await install(root);

    for (const folder of DEFAULT_FOLDERS) {
      const skill = written(root, mainSkill(folder));
      const code = mapLines(skill, 'code');
      expect(code, `code lines in ${folder}`).toHaveLength(1);
      expect(code[0], `code line in ${folder}`).toContain(CODE_DESCRIPTION);
      expect(code[0], `code line in ${folder}`).not.toContain('types/');
      const note = mapLines(skill, 'note');
      expect(note, `note lines in ${folder}`).toHaveLength(1);
      expect(note[0], `note line in ${folder}`).toContain('types/note.md');
      expect(skill, `${folder} skill`).not.toContain('undefined');
    }
  });

  it('006-S02-T1.3 «Skill carries the hint rules and the map»', async () => {
    // Test 006-S02-T1.3 «Skill carries the hint rules and the map»: It holds the three module sentences `After you plan the document, open the modules it needs in one go.`, `Open the module of every type you plan to use more than once.`, and `If you cannot open a module, warn the user in the chat.`, the last one after the `## Problems` heading. No line holds both `Mermaid` and `legend`.
    const { root } = makeRoot();

    await install(root);

    const skill = written(root, CLAUDE_SKILL);
    const cannotOpen = 'If you cannot open a module, warn the user in the chat.';
    for (const sentence of [
      'After you plan the document, open the modules it needs in one go.',
      'Open the module of every type you plan to use more than once.',
      cannotOpen,
    ]) {
      expect(skill, 'module sentence').toContain(sentence);
    }
    const lines = linesOf(skill);
    const problems = lines.indexOf('## Problems');
    expect(problems, '## Problems heading').toBeGreaterThanOrEqual(0);
    expect(
      lines.findIndex((line) => line.includes(cannotOpen)),
      'the line of the warning sentence',
    ).toBeGreaterThan(problems);
    expect(
      lines.filter((line) => line.includes('Mermaid') && line.includes('legend')),
      'lines that name both Mermaid and legend',
    ).toEqual([]);
  });

  it('006-S02-T1.4 «Hidden characters stay out of the skill»', async () => {
    // Test 006-S02-T1.4 «Hidden characters stay out of the skill»: Neither the skills nor `types/diagram.md` hold any of U+E0041, U+FE0F, U+2060, U+E0100, U+202E, and U+0007. The map line and the `flow` module line keep the visible words. Theme files keep their bytes.
    const hide = (words: string[]): string => words.map((word, at) => `${word}${HIDDEN[at] ?? ''}`).join(' ');
    const defaultWords = ['Steady', 'picture', 'holds', 'every', 'locked', 'account', 'path'];
    const flowWords = ['Compact', 'arrows', 'show', 'one', 'short', 'ordered', 'walk'];
    const { root } = makeRoot();
    writeTemplate(root, 'diagram', 'default', hide(defaultWords));
    writeTemplate(root, 'diagram', 'flow', hide(flowWords));
    const themeFiles = ['default', 'flow'].map((name) => templatePath('diagram', name));
    const before = themeFiles.map((path) => root.bytes(path));

    await install(root);

    for (const folder of DEFAULT_FOLDERS) {
      const skill = written(root, mainSkill(folder));
      const module = written(root, modulePath(folder, 'diagram.md'));
      for (const [label, text] of [
        [mainSkill(folder), skill],
        [modulePath(folder, 'diagram.md'), module],
      ] as const) {
        expect(
          HIDDEN.filter((char) => text.includes(char)).map((char) => char.codePointAt(0)),
          `hidden characters in ${label}`,
        ).toEqual([]);
      }
      const map = mapLines(skill, 'diagram');
      expect(map, `diagram lines in ${folder}`).toHaveLength(1);
      for (const word of defaultWords) expect(map[0], `map line in ${folder}`).toContain(word);
      const flow = linesOf(module).filter((line) => line.startsWith('- flow: '));
      expect(flow, `flow lines in ${folder}`).toHaveLength(1);
      for (const word of flowWords) expect(flow[0], `flow line in ${folder}`).toContain(word);
    }
    for (const [at, path] of themeFiles.entries()) expect(root.bytes(path), `${path} bytes`).toEqual(before[at]);
  });

  it('006-S02-T1.5 «Skill token cap»', async () => {
    // Test 006-S02-T1.5 «Skill token cap»: Outside the map, every skill counts at most 1000 tokens, and each agent's count is equal for the default theme and for 60 added types. All 60 types have one whole map line.
    const added = Array.from({ length: 60 }, (_, at) => {
      const name = `kind${String(at + 1).padStart(2, '0')}`;
      const description = `${`The ${name} block shows one item and reads better than the other kinds`} ${'z'.repeat(80)}`.slice(0, 79);
      return { name, description: `${description}.` };
    });
    const plain = makeRoot().root;
    const big = makeRoot().root;
    for (const { name, description } of added) {
      writeTemplate(big, name, 'default', description);
      writeTemplate(big, name, 'first', `The first look of ${name}.`);
      writeTemplate(big, name, 'second', `The second look of ${name}.`);
    }

    await installAgents(plain, 'claude,codex');
    await installAgents(big, 'claude,codex');

    expect(added.every(({ description }) => description.length === 80)).toBe(true);
    const types = [...SHIPPED_TYPES, ...added.map(({ name }) => name)];
    for (const folder of [CLAUDE_FOLDER, SHARED_FOLDER]) {
      const skill = written(big, mainSkill(folder));
      const plainCount = tokenCount(outsideMap(written(plain, mainSkill(folder)), types));
      const bigCount = tokenCount(outsideMap(skill, types));
      expect(plainCount, `${folder}, default theme`).toBeLessThanOrEqual(1000);
      expect(bigCount, `${folder}, 60 added types`).toBeLessThanOrEqual(1000);
      expect(bigCount, `${folder}: count with 60 added types`).toBe(plainCount);
      const missing = added.filter(({ name, description }) => {
        const lines = mapLines(skill, name);
        return lines.length !== 1 || !lines[0]?.includes(description) || !lines[0].includes(`types/${name}.md`);
      });
      expect(missing.map(({ name }) => name), `types without one whole map line in ${folder}`).toEqual([]);
    }
  }, 60_000);
});
