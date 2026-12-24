import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { expectLimitLine, historyFiles, limitLines, PAGE_LIMIT } from '../support/page-size.js';
import { PAGE, SPEC, buildSpec, makeThemeProject, manualConfig, pageHtml, type ThemeProject } from './themes-fixture.js';

const NOTE = 'beautifact/themes/default/note/default.html';
const HISTORY_PAGE = 'beautifact/history/docs/spec.md/v0001.html';
/** Static text on each level, so the whole output of 22 doubled levels is far past the limit. */
const PAD = 'x'.repeat(200);
const LEVELS = 22;

/** Ranges in the slot of their parent, one level each. */
function nestedInSlots(levels: number): string {
  let open = '';
  for (let n = 1; n <= levels; n += 1) open += `<!-- bf:note${n === 1 ? '' : ' #more'} -->\nP${String(n)}\n\n`;
  return `${open}${'<!-- /bf -->\n'.repeat(levels)}`;
}

/** A hinted list whose item holds the next hinted list. */
function nestedInLists(levels: number): string {
  let source = '';
  for (let n = 1; n <= levels; n += 1) {
    const indent = '  '.repeat(n - 1);
    source += `${indent}<!-- bf:note -->\n${indent}- Item ${String(n)}\n\n`;
  }
  return source;
}

/** A body of `é` lines: 4,984,800 bytes, under the 5 MB source limit, and half as many characters. */
const WIDE_SOURCE = `<!-- bf:note -->\n${`${'é'.repeat(100)}\n`.repeat(24_800)}`;

/** The docs page and the history page differ in `{{root}}`, so one of them is a few bytes larger. */
function wideProject(padding: number): ThemeProject {
  return makeThemeProject(manualConfig('default'), {
    [NOTE]: `<div>${'{{body}}'.repeat(10)}</div>\n`,
    'beautifact/themes/default/theme.html': `<!doctype html><html><head><title>{{page.title}}</title><!--${'p'.repeat(padding)}--></head><body data-root="{{root}}">{{page.content}}</body></html>\n`,
    [SPEC]: WIDE_SOURCE,
  });
}

/** The size of the larger of the docs page and the history page. */
function largerPage(project: ThemeProject): number {
  return Math.max(statSync(project.path(PAGE)).size, statSync(project.path(HISTORY_PAGE)).size);
}

/** The comment length that makes the larger page exactly the limit. */
async function exactPadding(): Promise<number> {
  const project = wideProject(0);
  await buildSpec(project);
  const size = largerPage(project);
  expect(size, 'unpadded page').toBeGreaterThan(49_000_000);
  expect(size, 'unpadded page').toBeLessThan(PAGE_LIMIT);
  return PAGE_LIMIT - size;
}

describe('Page size limit', () => {
  it('008-S03-T1.2 «Theme that multiplies content»', async () => {
    // Test 008-S03-T1.2 «Theme that multiplies content»: each is refused.
    const cases = [
      {
        name: 'slots',
        template: `<div data-pad="${PAD}">{{slot.more}}{{slot.more}}{{body}}</div>\n`,
        source: nestedInSlots(LEVELS),
      },
      {
        name: 'list items',
        template: `<div data-pad="${PAD}">{{#each items}}{{item.body}}{{item.body}}{{/each}}</div>\n`,
        source: nestedInLists(LEVELS),
      },
    ];
    for (const { name, template, source } of cases) {
      const project = makeThemeProject(manualConfig('default'), { [NOTE]: template, [SPEC]: source });

      const result = await buildSpec(project);

      expectLimitLine(result.report, SPEC);
      expect(project.bytes(PAGE) === undefined, `${name}: no page is written`).toBe(true);
      expect(historyFiles(project.root, SPEC), `${name}: no history file`).toEqual([]);
    }
  }, 120_000);

  it('008-S03-T1.3 «Theme that multiplies content»', async () => {
    // Test 008-S03-T1.3 «Theme that multiplies content»: the page and `v0001` are written, the larger one has exactly 50,000,000 bytes, and there is no limit line.
    const project = wideProject(await exactPadding());

    const result = await buildSpec(project);

    expect(limitLines(result.report)).toEqual([]);
    expect(historyFiles(project.root, SPEC)).toEqual(['v0001.html', 'v0001.md']);
    expect(largerPage(project)).toBe(PAGE_LIMIT);
  }, 120_000);

  it('008-S03-T1.4 «Theme that multiplies content»', async () => {
    // Test 008-S03-T1.4 «Theme that multiplies content»: refused, so the limit counts bytes and not characters, and the shell counts too.
    const project = wideProject((await exactPadding()) + 1);

    const result = await buildSpec(project);

    expectLimitLine(result.report, SPEC);
    expect(project.bytes(PAGE) === undefined, 'no page is written').toBe(true);
    expect(historyFiles(project.root, SPEC), 'no history file').toEqual([]);
  }, 120_000);

  it('008-S03-T1.6 «Large normal page is written»', async () => {
    // Test 008-S03-T1.6 «Large normal page is written»: both pages are written with no limit line, so text is counted once per place it is written, not per level or in a skipped branch.
    const text = `${`${'word '.repeat(19)}end\n`.repeat(10_000)}LASTWORD\n`;
    let open = '';
    for (let n = 1; n <= 200; n += 1) open += `<!-- bf:note -->\nP${String(n)}\n\n`;
    const cases = [
      {
        name: '200 nested ranges',
        template: '<div>{{body}}</div>\n',
        source: `${open}${text}\n${'<!-- /bf -->\n'.repeat(200)}`,
      },
      {
        name: 'skipped branch',
        template: `<div>{{#if $all}}${'{{body}}'.repeat(60)}{{/if}}{{body}}</div>\n`,
        source: `<!-- bf:note -->\n${text}`,
      },
    ];
    for (const { name, template, source } of cases) {
      const project = makeThemeProject(manualConfig('default'), { [NOTE]: template, [SPEC]: source });

      const result = await buildSpec(project);

      expect(limitLines(result.report), name).toEqual([]);
      expect(pageHtml(project).split('LASTWORD').length - 1, `${name}: the text is on the page once`).toBe(1);
    }
  }, 120_000);

  it('008-S03-T1.7 «Theme that multiplies content»', async () => {
    // Test 008-S03-T1.7 «Theme that multiplies content»: the page is written with the new source content, there is no limit line, and the history holds `v0001` and `v0002`.
    const project = makeThemeProject(manualConfig('default'), {
      [NOTE]: `<div>${'{{body}}'.repeat(20)}</div>\n`,
      [SPEC]: '<!-- bf:note -->\nOld text.\n',
    });
    await buildSpec(project);
    const first = project.bytes(PAGE);
    expect(first !== undefined, 'first page is written').toBe(true);

    const next = `<!-- bf:note -->\nNEWTEXT\n${`${'x'.repeat(99)}\n`.repeat(30_000)}`;
    project.write(SPEC, next);
    const refused = await buildSpec(project);

    expectLimitLine(refused.report, SPEC);
    expect(project.bytes(PAGE)?.equals(first as Buffer), 'the earlier page stays').toBe(true);
    expect(historyFiles(project.root, SPEC)).toEqual(['v0001.html', 'v0001.md']);

    project.write(NOTE, '<div>{{body}}</div>\n');
    const fixed = await buildSpec(project);

    expect(limitLines(fixed.report)).toEqual([]);
    expect(pageHtml(project).split('NEWTEXT').length - 1, 'the new content is on the page once').toBe(1);
    expect(historyFiles(project.root, SPEC)).toEqual(['v0001.html', 'v0001.md', 'v0002.html', 'v0002.md']);
    expect(project.text('beautifact/history/docs/spec.md/v0002.md') === next, 'v0002 holds the new source').toBe(true);
  }, 120_000);
});
