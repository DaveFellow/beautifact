import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { linesOf, runBfIn } from '../support/install.js';
import { makeProject, Project, SHARED_CONFIG, SHIPPED_THEME } from '../support/project.js';
import { namesWord } from '../support/split-run.js';
import { makeThemeProject, manualConfig } from './themes-fixture.js';

const SHIPPED_TYPES = ['req', 'ac', 'sec', 'steps', 'diagram'] as const;

function template(description?: string): string {
  const meta = description === undefined ? '' : `<!--\ndescription: ${description}\n-->\n`;
  return `${meta}<article>{{body}}</article>\n`;
}

async function legendLines(project: Project): Promise<string[]> {
  const run = await runBfIn(project, ['legend']);
  expect(run.code, 'exit code').toBe(0);
  return linesOf(run.out.join('\n'));
}

function indexesNaming(lines: string[], word: string, from = 0): number[] {
  return lines.flatMap((line, at) => (at >= from && namesWord(line, word) ? [at] : []));
}

function onlyIndex(indexes: number[], label: string): number {
  expect(indexes, label).toHaveLength(1);
  return indexes[0] ?? -1;
}

function shippedDescription(type: string): string {
  const source = readFileSync(join(SHIPPED_THEME, type, 'default.html'), 'utf8');
  const description = /description:[ \t]*([^\r\n]+)/.exec(source)?.[1]?.trim() ?? '';
  expect(description, `shipped description of ${type}`).not.toBe('');
  return description;
}

/** The index of the one line that names the type with its description. */
function typeLine(lines: string[], type: string, description: string): number {
  return onlyIndex(
    lines.flatMap((line, at) => (namesWord(line, type) && line.includes(description) ? [at] : [])),
    `type line of ${type} with «${description}»`,
  );
}

describe('Legend', () => {
  it('004-S07-T4.1 «Legend lists types and variations»', async () => {
    // Test 004-S07-T4.1 «Legend lists types and variations»: One line names `req` with `A requirement.`, and the very next line names `steps` with `Steps as tabs.` No other line names either description.
    const theme = makeThemeProject(manualConfig(), {
      'beautifact/themes/default/req/default.html': template('A requirement.'),
      'beautifact/themes/default/req/steps.html': template('Steps as tabs.'),
    });

    const lines = await legendLines(new Project(theme.root, SHARED_CONFIG));

    const type = typeLine(lines, 'req', 'A requirement.');
    const variation = typeLine(lines, 'steps', 'Steps as tabs.');
    expect(variation).toBe(type + 1);
    expect(lines.filter((line) => line.includes('A requirement.') || line.includes('Steps as tabs.'))).toHaveLength(2);
  });

  it('004-S07-T4.2 «Legend lists types and variations»', async () => {
    // Test 004-S07-T4.2 «Legend lists types and variations»: `req`, `ac`, `sec`, `steps`, and `diagram` each have one type line with the shipped description. `card` and `tile` have one line each, under `req`. No line names `ghost`, `must`, or `default` as a variation.
    const project = makeProject({
      'beautifact/themes/default/req/card.html': template(),
      'beautifact/themes/default/req/tile.html': template(),
    });
    project.write(
      'beautifact/config.json',
      `${JSON.stringify({ ...SHARED_CONFIG, types: { ghost: { tag: 'article', mods: ['must'] } } }, null, 2)}\n`,
    );

    const lines = await legendLines(project);

    const typeLines = SHIPPED_TYPES.map((type) => typeLine(lines, type, shippedDescription(type)));
    const req = typeLines[0] ?? -1;
    const next = Math.min(lines.length, ...typeLines.filter((at) => at > req));
    const first = Math.min(...typeLines);
    for (const variation of ['card', 'tile']) {
      const at = onlyIndex(indexesNaming(lines, variation, first), `line of ${variation}`);
      expect(at > req && at < next, `${variation} sits under req`).toBe(true);
    }
    for (const word of ['ghost', 'must', 'default']) {
      expect(indexesNaming(lines, word, first), `lines naming ${word}`).toEqual([]);
    }
  });

  it('004-S07-T4.3 «Legend lists types and variations»', async () => {
    // Test 004-S07-T4.3 «Legend lists types and variations»: `req`, `card`, and `note` are listed by name only, with no `undefined` and no trailing separator. `callout` is listed under `note` with `A callout.`
    const theme = makeThemeProject(manualConfig(), {
      'beautifact/themes/default/req/default.html': template(),
      'beautifact/themes/default/req/card.html': template(),
      'beautifact/themes/default/note/callout.html': template('A callout.'),
    });

    const lines = await legendLines(new Project(theme.root, SHARED_CONFIG));

    const nameOnly = (name: string): number =>
      onlyIndex(
        lines.flatMap((line, at) => (new RegExp(`^\\s*(?:[-*]\\s+)?${name}$`).test(line) ? [at] : [])),
        `line holding only ${name} in:\n${lines.join('\n')}`,
      );
    const req = nameOnly('req');
    const card = nameOnly('card');
    const note = nameOnly('note');
    const callout = typeLine(lines, 'callout', 'A callout.');
    expect(card).toBe(req + 1);
    expect(callout).toBe(note + 1);
    expect(lines.join('\n')).not.toContain('undefined');
  });

  it('004-S07-T4.4 «Legend lists types and variations»', async () => {
    // Test 004-S07-T4.4 «Legend lists types and variations»: The legend names `risk` with `A risk.` and does not name `req`.
    const project = makeProject(
      {
        'beautifact/themes/docs/theme.html': '<!doctype html><html><body>{{page.content}}</body></html>\n',
        'beautifact/themes/docs/risk/default.html': template('A risk.'),
      },
      { ...SHARED_CONFIG, theme: 'docs' },
    );

    const lines = await legendLines(project);

    typeLine(lines, 'risk', 'A risk.');
    expect(indexesNaming(lines, 'req'), 'lines naming req').toEqual([]);
  });

  it('004-S07-T4.5 «Legend tells the hint rule»', async () => {
    // Test 004-S07-T4.5 «Legend tells the hint rule»: Both outputs match `/hint on every block/i` and `/id only on a block you cite/i`, and both exit 0.
    const shipped = makeProject();
    const bare = makeProject();
    rmSync(bare.path('beautifact/themes'), { recursive: true, force: true });

    for (const project of [shipped, bare]) {
      const text = (await legendLines(project)).join('\n');

      expect(text).toMatch(/hint on every block/i);
      expect(text).toMatch(/id only on a block you cite/i);
    }
  });
});
