import { describe, expect, it } from 'vitest';
import { installAgents } from '../support/agents.js';
import { legendText, linesOf, listTree, makeRoot } from '../support/install.js';
import type { Project } from '../support/project.js';
import { shippedTemplates, useShippedTheme, type ShippedTheme } from '../support/shipped-theme-project.js';
import {
  CLAUDE_FOLDER,
  CURSOR_FOLDER,
  mainSkill,
  mapLines,
  modulePath,
  namedModules,
  writeTemplate,
  written,
} from '../support/skill-modules.js';
import type { SplitRun } from '../support/split-run.js';

const FOLDERS = [CLAUDE_FOLDER, CURSOR_FOLDER] as const;

/** `count` characters that differ along the text, with no space. */
const numbered = (count: number): string =>
  Array.from({ length: Math.ceil(count / 4) }, (_, at) => `${String(at + 1).padStart(3, '0')}.`)
    .join('')
    .slice(0, count);

const warningsNaming = (run: SplitRun, path: string): string[] =>
  run.lines.filter((line) => line.startsWith('W-') && line.includes(path));

/** The lines of a `types/req.md` that list `variation`. */
const moduleLines = (root: Project, folder: string, variation: string): string[] =>
  linesOf(written(root, modulePath(folder, 'req.md'))).filter((line) => line.startsWith(`- ${variation}:`));

describe('Theme descriptions', () => {
  it('008-S10-T3.1 «Long description is cut»', async () => {
    // Test 008-S10-T3.1 «Long description is cut»: Each `types/req.md` has the line `- card: ` plus exactly the first 300 characters; one `W-` line in the whole run names `req/card.html`.
    const description = numbered(400);
    const { root } = makeRoot();
    writeTemplate(root, 'req', 'card', description);

    const run = await installAgents(root, 'claude,cursor');

    for (const folder of FOLDERS) {
      expect(moduleLines(root, folder, 'card'), `card line in ${folder}`).toEqual([`- card: ${description.slice(0, 300)}`]);
    }
    expect(warningsNaming(run, 'req/card.html'), 'W- lines naming req/card.html').toHaveLength(1);
  });

  it('008-S10-T3.2 «Long description is cut»', async () => {
    // Test 008-S10-T3.2 «Long description is cut»: The map line and the legend hold the first 300 characters and not all 301; init prints one `W-` line that names `req/default.html`.
    const description = numbered(301);
    const line = `- req: ${description.slice(0, 300)}`;
    const { root } = makeRoot();
    writeTemplate(root, 'req', 'default', description);

    const run = await installAgents(root, 'claude,cursor');
    const legend = await legendText(root);

    for (const folder of FOLDERS) {
      expect(mapLines(written(root, mainSkill(folder)), 'req'), `req line in ${folder}`).toEqual([line]);
    }
    expect(linesOf(legend).filter((one) => one.startsWith('- req:')), 'req line of the legend').toEqual([line]);
    expect(warningsNaming(run, 'req/default.html'), 'W- lines naming req/default.html').toHaveLength(1);
  });

  it('008-S10-T3.3 «Long description is cut»', async () => {
    // Test 008-S10-T3.3 «Long description is cut»: 300 visible characters with 10 U+1BCA0 among them are whole with no warning; 299 letters, `😀`, and 50 letters end with the whole `😀`, with one warning.
    const visible = numbered(300);
    const withHidden = visible.replace(/.{30}/g, (chunk) => `${String.fromCodePoint(0x1bca0)}${chunk}`);
    const letters = 'abcdefghijklmnopqrstuvwxyz'.repeat(12).slice(0, 299);
    const { root } = makeRoot();
    writeTemplate(root, 'req', 'card', withHidden);
    writeTemplate(root, 'req', 'wide', `${letters}😀${'z'.repeat(50)}`);

    const run = await installAgents(root, 'claude,cursor');

    for (const folder of FOLDERS) {
      expect(moduleLines(root, folder, 'card'), `card line in ${folder}`).toEqual([`- card: ${visible}`]);
      expect(moduleLines(root, folder, 'wide'), `wide line in ${folder}`).toEqual([`- wide: ${letters}😀`]);
    }
    expect(warningsNaming(run, 'req/card.html'), 'W- lines naming req/card.html').toEqual([]);
    expect(warningsNaming(run, 'req/wide.html'), 'W- lines naming req/wide.html').toHaveLength(1);
  });

  it('008-S10-T3.4 «Shipped descriptions are whole»', async () => {
    // Test 008-S10-T3.4 «Shipped descriptions are whole»: With the `default` theme and with the `webawesome` theme, every description in the theme's templates is whole in its map line or module line, and no `W-` line names a template.
    const themes: readonly ShippedTheme[] = ['default', 'webawesome'];
    for (const theme of themes) {
      const templates = shippedTemplates(theme);
      const { root } = makeRoot();
      if (theme !== 'default') useShippedTheme(root, theme);

      const run = await installAgents(root, 'claude');

      expect(templates.length, `templates of ${theme}`).toBeGreaterThan(0);
      const skill = written(root, mainSkill(CLAUDE_FOLDER));
      for (const { type, variation, description } of templates) {
        const label = `${theme} ${type}/${variation}`;
        expect(description, `${label} has a description`).not.toBe('');
        const map = mapLines(skill, type);
        expect(map, `map lines of ${type} in ${theme}`).toHaveLength(1);
        if (variation === 'default') {
          const whole = `- ${type}: ${description}`;
          expect(map[0]?.slice(0, whole.length), `map line of ${label}`).toBe(whole);
        } else {
          const lines = namedModules(map[0]).flatMap((file) =>
            linesOf(written(root, modulePath(CLAUDE_FOLDER, file.slice('types/'.length)))),
          );
          expect(lines, `module line of ${label}`).toContain(`- ${variation}: ${description}`);
        }
        expect(warningsNaming(run, `${type}/${variation}.html`), `W- lines naming ${label}`).toEqual([]);
      }
    }
  }, 30_000);

  it('008-S10-T3.5 «More hidden characters are removed»', async () => {
    // Test 008-S10-T3.5 «More hidden characters are removed»: No `SKILL.md`, no `types/req.md`, and no `bf legend` line holds U+1BCA0, U+1BCA2, U+FFF0, or U+FFF7; the `card` line keeps every visible word.
    const hidden = [0x1bca0, 0x1bca2, 0xfff0, 0xfff7].map((code) => String.fromCodePoint(code));
    const words = ['Compact', 'tile', 'shows', 'one', 'short', 'summary'];
    const { root } = makeRoot();
    writeTemplate(root, 'req', 'card', words.map((word, at) => `${word}${hidden[at] ?? ''}`).join(' '));

    await installAgents(root, 'claude,cursor');
    const legend = await legendText(root);

    const texts: [string, string][] = [['bf legend', legend]];
    for (const folder of FOLDERS) {
      const skills = [...listTree(root.path(folder)).files.keys()].filter((path) => path.endsWith('SKILL.md'));
      expect(skills.length, `SKILL.md files in ${folder}`).toBeGreaterThan(0);
      for (const path of skills) texts.push([`${folder}/${path}`, written(root, `${folder}/${path}`)]);
      texts.push([modulePath(folder, 'req.md'), written(root, modulePath(folder, 'req.md'))]);
    }
    for (const [label, text] of texts) {
      expect(
        hidden.filter((char) => text.includes(char)).map((char) => char.codePointAt(0)),
        `hidden characters in ${label}`,
      ).toEqual([]);
    }
    const cardLines = [
      ...FOLDERS.map((folder) => moduleLines(root, folder, 'card')),
      linesOf(legend)
        .map((line) => line.trim())
        .filter((line) => line.startsWith('- card:')),
    ];
    for (const lines of cardLines) {
      expect(lines, 'card lines').toHaveLength(1);
      for (const word of words) expect(lines[0], 'the card line').toContain(word);
    }
  });
});
