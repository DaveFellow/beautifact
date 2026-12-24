import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLAUDE_SKILL,
  CLAUDE_THEMES_SKILL,
  CURSOR_SKILL,
  CURSOR_THEMES_SKILL,
  FRESH_INSTALL,
  legendText,
  linesOf,
  makeRoot,
  runBfIn,
  SKILLS,
  THEMES_SKILLS,
} from '../support/install.js';
import { SHIPPED_THEME, type Project } from '../support/project.js';
import { mainSkill, mapLines, modulePath, outsideMap } from '../support/skill-modules.js';
import { namesWord } from '../support/split-run.js';
import { tokenCount } from '../support/tokens.js';

const SHIPPED_TYPES = ['req', 'ac', 'sec', 'steps', 'diagram'] as const;
const HINT_LINE = 'Hint, on its own line: <!-- bf:type/variation id ^depends ~mentions >builds #slot $name:value -->';
const CLOSING_LINE =
  'When a range holds other hints, write the id in its opening hint and the same id in its closing hint. The build cannot add it later.';
const WATCH_LINE = 'If you write an approval file that no watch pattern matches, run bf watch add <glob>.';
const DESCRIPTION_LINE = 'Write each description as what the variation is for and where it works better than the others.';

/** U+E0041, U+FE0F, U+2060, U+E0100, U+202E, and U+0007. */
const HIDDEN = [0xe0041, 0xfe0f, 0x2060, 0xe0100, 0x202e, 0x07].map((code) => String.fromCodePoint(code));

async function install(root: Project): Promise<void> {
  const run = await runBfIn(root, FRESH_INSTALL);
  expect(run.code, 'exit code').toBe(0);
}

async function installed(): Promise<Project> {
  const { root } = makeRoot();
  await install(root);
  return root;
}

function read(root: Project, path: string): string {
  const text = root.text(path);
  expect(text, `${path} is written`).toBeTypeOf('string');
  return text ?? '';
}

/** The Claude skill without its map lines. Asserts each shipped type and each of `added` has one map line. */
function withoutMap(root: Project, added: readonly string[] = []): string {
  const skill = read(root, CLAUDE_SKILL);
  const types = [...SHIPPED_TYPES, ...added];
  for (const type of types) expect(mapLines(skill, type), `map lines of ${type} in ${CLAUDE_SKILL}`).toHaveLength(1);
  return outsideMap(skill, types);
}

function shippedDescription(type: string): string {
  const source = readFileSync(join(SHIPPED_THEME, type, 'default.html'), 'utf8');
  return /description:[ \t]*([^\r\n]+)/.exec(source)?.[1]?.trim() ?? `no description for ${type}`;
}

function themesSkill(root: Project): { frontMatter: string; body: string } {
  const text = read(root, CLAUDE_THEMES_SKILL).replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  expect(match, 'front matter between two --- lines').not.toBeNull();
  return { frontMatter: match?.[1] ?? '', body: match?.[2] ?? '' };
}

describe('Main skill', () => {
  it('004-S07-T5.1 «Skill carries the hint rules and the legend»', async () => {
    // Test 004-S07-T5.1 «Skill carries the hint rules and the legend»: Both `beautifact` skills are byte-identical and each has one map line for `req`, `ac`, `sec`, `steps`, and `diagram`, with its description.
    const root = await installed();

    expect(root.bytes(CURSOR_SKILL)).toEqual(root.bytes(CLAUDE_SKILL));
    for (const path of SKILLS) {
      const skill = read(root, path);
      for (const type of SHIPPED_TYPES) {
        const lines = mapLines(skill, type);
        expect(lines, `map lines of ${type} in ${path}`).toHaveLength(1);
        expect(lines[0], `map line of ${type} in ${path}`).toContain(shippedDescription(type));
      }
    }
  });

  it('004-S07-T5.2 «Skill carries the hint rules and the legend»', async () => {
    // Test 004-S07-T5.2 «Skill carries the hint rules and the legend»: It holds the hint line `Hint, on its own line: <!-- bf:type/variation id ^depends ~mentions >builds #slot $name:value -->`. It holds neither `.mod` nor `|event`.
    const root = await installed();

    const rest = withoutMap(root);

    expect(rest).toContain(HINT_LINE);
    expect(rest).not.toContain('.mod');
    expect(rest).not.toContain('|event');
  });

  it('004-S07-T5.3 «Skill carries the hint rules and the legend»', async () => {
    // Test 004-S07-T5.3 «Skill carries the hint rules and the legend»: It holds `<!-- /bf -->`, `<!-- /bf id -->`, and the line `When a range holds other hints, write the id in its opening hint and the same id in its closing hint. The build cannot add it later.`
    const root = await installed();

    const rest = withoutMap(root);

    expect(rest).toContain('<!-- /bf -->');
    expect(rest).toContain('<!-- /bf id -->');
    expect(linesOf(rest)).toContain(CLOSING_LINE);
  });

  it('004-S07-T5.4 «Skill carries the hint rules and the legend»', async () => {
    // Test 004-S07-T5.4 «Skill carries the hint rules and the legend»: It holds `If you write an approval file that no watch pattern matches, run bf watch add <glob>.` It holds none of `.must`, `done when`, `When you remove a requirement`, `practice`.
    const root = await installed();

    const skill = read(root, CLAUDE_SKILL);

    expect(skill).toContain(WATCH_LINE);
    expect(skill).not.toContain('.must');
    expect(skill).not.toMatch(/done when/i);
    expect(skill).not.toContain('When you remove a requirement');
    expect(skill).not.toMatch(/practice/i);
  });

  it('004-S07-T5.5 «Hidden characters stay out of the skill»', async () => {
    // Test 004-S07-T5.5 «Hidden characters stay out of the skill»: Neither `beautifact` skill, neither `types/req.md`, nor the `bf legend` output holds any of those characters. The legend still names `req` and `card` with the visible words, both skills name `req`, and both modules name `card`. The theme files keep their bytes.
    const hide = (words: string[]): string => words.map((word, at) => `${word}${HIDDEN[at] ?? ''}`).join(' ');
    const reqWords = ['Steady', 'gate', 'holds', 'every', 'locked', 'account', 'rule'];
    const cardWords = ['Compact', 'tile', 'shows', 'one', 'short', 'summary', 'panel'];
    const files: Record<string, string> = {
      'beautifact/themes/default/req/default.html': `<!--\ndescription: ${hide(reqWords)}\n-->\n<article>{{body}}</article>\n`,
      'beautifact/themes/default/req/card.html': `<!--\ndescription: ${hide(cardWords)}\n-->\n<article>{{body}}</article>\n`,
    };
    const { root } = makeRoot();
    for (const [path, text] of Object.entries(files)) root.write(path, text);

    await install(root);
    const legend = await legendText(root);

    const req = ['req', reqWords] as const;
    const card = ['card', cardWords] as const;
    const texts: (readonly [string, string, readonly (readonly [string, readonly string[]])[]])[] = [
      ['legend', legend, [req, card]],
    ];
    for (const folder of ['.claude/skills', '.cursor/skills']) {
      texts.push([mainSkill(folder), read(root, mainSkill(folder)), [req]]);
      texts.push([modulePath(folder, 'req.md'), read(root, modulePath(folder, 'req.md')), [card]]);
    }
    for (const [label, text, named] of texts) {
      expect(
        HIDDEN.filter((char) => text.includes(char)).map((char) => char.codePointAt(0)),
        `hidden characters in ${label}`,
      ).toEqual([]);
      for (const [name, words] of named) {
        expect(
          linesOf(text).some((line) => namesWord(line, name) && words.every((word) => line.includes(word))),
          `${label} names ${name} with its words`,
        ).toBe(true);
      }
    }
    for (const [path, text] of Object.entries(files)) expect(root.text(path), path).toBe(text);
  });

  it('004-S07-T5.6 «Skill token cap»', async () => {
    // Test 004-S07-T5.6 «Skill token cap»: Each shipped type has one map line, and the count without the map lines is at most 1200.
    const root = await installed();

    const rest = withoutMap(root);

    expect(tokenCount(rest)).toBeLessThanOrEqual(1200);
  });

  it('004-S07-T5.7 «Skill token cap»', async () => {
    // Test 004-S07-T5.7 «Skill token cap»: The skill lists all 60 types with whole descriptions, and the count without the map lines equals the T5.6 count.
    const types = Array.from({ length: 60 }, (_, at) => {
      const name = `kind${String(at + 1).padStart(2, '0')}`;
      const description = `${`The ${name} block shows one item and reads better than the other kinds`} ${'z'.repeat(80)}`.slice(0, 79);
      return { name, description: `${description}.` };
    });
    const { root } = makeRoot();
    for (const { name, description } of types) {
      root.write(
        `beautifact/themes/default/${name}/default.html`,
        `<!--\ndescription: ${description}\n-->\n<article>{{body}}</article>\n`,
      );
    }
    await install(root);
    const plain = await installed();

    const skill = read(root, CLAUDE_SKILL);
    const missing = types.filter(
      ({ name, description }) => !linesOf(skill).some((line) => namesWord(line, name) && line.includes(description)),
    );

    expect(types.every(({ description }) => description.length === 80)).toBe(true);
    expect(missing.map(({ name }) => name), 'types the skill does not list whole').toEqual([]);
    expect(tokenCount(withoutMap(root, types.map(({ name }) => name)))).toBe(tokenCount(withoutMap(plain)));
  });
});

describe('Themes skill', () => {
  it('004-S07-T6.1 «Themes skill is written»', async () => {
    // Test 004-S07-T6.1 «Themes skill is written»: Both exist and are byte-identical. Each holds `{{body}}`, `{{rest}}`, `{{#each items}}`, `{{slot.name}}`, and `on:click`.
    const root = await installed();

    for (const path of THEMES_SKILLS) {
      const text = read(root, path);
      for (const part of ['{{body}}', '{{rest}}', '{{#each items}}', '{{slot.name}}', 'on:click']) {
        expect(text, `${path} holds ${part}`).toContain(part);
      }
    }
    expect(root.bytes(CURSOR_THEMES_SKILL)).toEqual(root.bytes(CLAUDE_THEMES_SKILL));
  });

  it('004-S07-T6.2 «Themes skill is written»', async () => {
    // Test 004-S07-T6.2 «Themes skill is written»: It starts with `---`, holds `name: beautifact-themes`, and its `description:` names `beautifact/themes/` and says to use it when creating or editing a theme file.
    const root = await installed();

    const { frontMatter } = themesSkill(root);

    expect(linesOf(frontMatter)).toContain('name: beautifact-themes');
    const description = /^description:([\s\S]*?)(?=^[a-z-]+:|(?![\s\S]))/m.exec(frontMatter)?.[1] ?? '';
    expect(description).toContain('beautifact/themes/');
    for (const word of [/when/i, /creat/i, /edit/i, /theme file/i]) expect(description).toMatch(word);
  });

  it('004-S07-T6.3 «Themes skill is written»', async () => {
    // Test 004-S07-T6.3 «Themes skill is written»: It names `beautifact/themes/<theme>/<type>/<variation>.html`, `default.html`, `description:`, `theme.html`, `{{page.content}}`, `{{title}}`, `{{#if`, `{{:else}}`, `{{$name}}`, and `beautifact.on`.
    const root = await installed();

    const { body } = themesSkill(root);

    for (const part of [
      'beautifact/themes/<theme>/<type>/<variation>.html',
      'default.html',
      'description:',
      'theme.html',
      '{{page.content}}',
      '{{title}}',
      '{{#if',
      '{{:else}}',
      '{{$name}}',
      'beautifact.on',
    ]) {
      expect(body, `body names ${part}`).toContain(part);
    }
  });

  it('004-S07-T6.4 «Themes skill is written»', async () => {
    // Test 004-S07-T6.4 «Themes skill is written»: It holds the line `Write each description as what the variation is for and where it works better than the others.`
    const root = await installed();

    const { body } = themesSkill(root);

    expect(linesOf(body)).toContain(DESCRIPTION_LINE);
  });

  it('004-S07-T6.5 «Themes skill token cap»', async () => {
    // Test 004-S07-T6.5 «Themes skill token cap»: Each count is more than 0 and at most 1500.
    const root = await installed();

    for (const path of THEMES_SKILLS) {
      const count = tokenCount(read(root, path));
      expect(count, path).toBeGreaterThan(0);
      expect(count, path).toBeLessThanOrEqual(1500);
    }
  });
});
