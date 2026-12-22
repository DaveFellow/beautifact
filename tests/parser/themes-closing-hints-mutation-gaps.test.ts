import { describe, expect, it } from 'vitest';
import { diff, index } from '../../src/index.js';
import { attr, contains, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  expectNoPrefix,
  makeThemeProject,
  manualConfig,
  names,
  oneReport,
  only,
  pageHtml,
  withId,
  type ThemeProject,
} from './themes-fixture.js';

const REQ =
  '<bf-req><h3>{{title}}</h3><span class="slot-priority">{{slot.priority}}</span><div class="body">{{body}}</div></bf-req>\n';
const NOTE = '<aside>{{body}}</aside>\n';

function classed(root: HtmlElement, className: string): HtmlElement[] {
  return descendants(root).filter((element) => (attr(element, 'class') ?? '').split(/\s+/).includes(className));
}

function slotOf(page: HtmlElement): HtmlElement {
  return only(classed(withId(page, 'k5my'), 'slot-priority'), '.slot-priority');
}

function bodyOf(page: HtmlElement): HtmlElement {
  return only(classed(withId(page, 'k5my'), 'body'), '.body');
}

function paragraphTexts(root: HtmlElement): string[] {
  return byTag(root, 'p').map((paragraph) => textOf(paragraph));
}

function oneParagraph(root: HtmlElement, text: string): HtmlElement {
  return only(
    byTag(root, 'p').filter((paragraph) => textOf(paragraph) === text),
    `p «${text}»`,
  );
}

function parentSource(body: string): string {
  return `### Card\n<!-- bf:req k5my -->\n${body}`;
}

function themedProject(source: string, note = NOTE): ThemeProject {
  return makeThemeProject(manualConfig('default'), {
    'beautifact/themes/default/req/default.html': REQ,
    'beautifact/themes/default/note/default.html': note,
    [SPEC]: source,
  });
}

// The lookbehind skips the `</bf-req>` end tag, which also holds `/bf`.
function expectNoClosingHint(html: string): void {
  expect(/(?<!<)\/bf/.test(html), 'closing hint on the page').toBe(false);
}

function indexLinesFor(lines: readonly string[], id: string): string[] {
  return lines.filter((line) => names(line, id));
}

describe('Closing hints, mutation gaps', () => {
  it('004-S05-T5.1 «Close with an unknown id»', async () => {
    // Test 004-S05-T5.1 «Close with an unknown id»: Build succeeds with no `W-` line. The slot holds exactly three `p` elements: `One`, `Mid` with `<!-- /bf yy88` as escaped text, and `Two`. None of the first five parts is on the page. `{{body}}` holds only `After`.
    const parts = [
      '<!-- /bf zz99',
      '<!-- end -->',
      '<!-- /bfx -->',
      '<!-- /bf a <!-- b -->',
      '<!-- /bf --> x -->',
      'Mid\n<!-- /bf yy88',
    ];
    const project = themedProject(
      parentSource(`<!-- bf:#priority -->\nOne\n\n${parts.join('\n\n')}\n\nTwo\n\n<!-- /bf -->\nAfter\n`),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    // Distinctive pieces of the five hidden parts, both as written and escaped.
    const hidden = ['zz99', '<!-- end', '&lt;!-- end', '/bfx', '/bf a', '<!-- b', '&lt;!-- b', ' x --'];

    expect(result.ok).toBe(true);
    expectNoPrefix(result.report, 'W-');
    expect(paragraphTexts(slot)).toEqual(['One', 'Mid <!-- /bf yy88', 'Two']);
    expect(textOf(slot)).toBe('One Mid <!-- /bf yy88 Two');
    expect(html).toContain('&lt;!-- /bf yy88');
    expect(hidden.filter((piece) => html.includes(piece))).toEqual([]);
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expect(textOf(bodyOf(page))).toBe('After');
  });

  it('004-S05-T5.2 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T5.2 «Bare close covers two paragraphs»: The slot holds `One` then `Two`. `{{body}}` holds only `After`. No `W-` line, and no closing hint on the page.
    const project = themedProject(parentSource('<!-- bf:#priority -->\nOne\n\nTwo\n\n<!-- /bf -->  \t\nAfter\n'));

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);

    expect(result.ok).toBe(true);
    expectNoPrefix(result.report, 'W-');
    expect(paragraphTexts(slotOf(page))).toEqual(['One', 'Two']);
    expect(textOf(slotOf(page))).toBe('One Two');
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expect(textOf(bodyOf(page))).toBe('After');
    expectNoClosingHint(html);
  });

  it('004-S05-T5.3 «Close with an unknown id»', async () => {
    // Test 004-S05-T5.3 «Close with an unknown id»: `aside` `n1a2` holds only `One`. `After` is in `{{body}}`, outside the `aside`. Exactly one `W-` line, and it names `/bf zz99`.
    const project = themedProject(parentSource('<!-- bf:note n1a2 -->\n<!-- /bf zz99 -->\nOne\n\nAfter\n'));

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const note = withId(page, 'n1a2');
    const after = oneParagraph(page, 'After');

    expect(result.ok).toBe(true);
    expect(note.tag).toBe('aside');
    expect(textOf(note)).toBe('One');
    expect(contains(note, after)).toBe(false);
    expect(contains(bodyOf(page), after)).toBe(true);
    expect(result.report.filter((line) => line.startsWith('W-'))).toHaveLength(1);
    oneReport(result.report, 'W-', ['/bf zz99']);
    expectNoClosingHint(html);
  });

  it('004-S05-T5.4 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T5.4 «Bare close covers two paragraphs»: `k5my` holds `One`, `aside` `n1a2`, and `Three`. The `aside` holds the heading `B` and `Two` only. `c3d4` and `Four` are outside `k5my`. No `W-` line.
    const project = themedProject(
      [
        '### A',
        '<!-- bf:req k5my -->',
        'One',
        '',
        '<!-- bf:note n1a2 -->',
        '### B',
        'Two',
        '',
        '<!-- /bf n1a2 -->',
        'Three',
        '',
        '### C',
        '<!-- bf:req c3d4 -->',
        'Four',
        '',
      ].join('\n'),
      // `B` is the first element of the note, so it is the note's title. The template has to write it.
      '<aside><h4>{{title}}</h4>{{body}}</aside>\n',
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const block = withId(page, 'k5my');
    const note = withId(page, 'n1a2');
    const other = withId(page, 'c3d4');
    const headingB = only(byTag(note, 'h4'), 'note title');

    expect(result.ok).toBe(true);
    expectNoPrefix(result.report, 'W-');
    expect(contains(block, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(block, note)).toBe(true);
    expect(contains(block, oneParagraph(page, 'Three'))).toBe(true);
    expect(note.tag).toBe('aside');
    expect(textOf(headingB)).toBe('B');
    expect(paragraphTexts(note)).toEqual(['Two']);
    expect(textOf(note)).toBe('B Two');
    expect(contains(block, other)).toBe(false);
    expect(contains(block, oneParagraph(page, 'Four'))).toBe(false);
    expectNoClosingHint(html);
  });

  it('004-S05-T5.5 «Hint above a heading is ignored»', async () => {
    // Test 004-S05-T5.5 «Hint above a heading is ignored»: `k5my` holds `One`, and `b2x4` holds `Two`. There is no `aside` on the page. The report has no `E-` line and no `W-` line.
    const project = themedProject(
      '### A\n<!-- bf:req k5my -->\nOne\n\n<!-- bf:note n1a2 -->\n### B\n<!-- bf:req b2x4 -->\nTwo\n',
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const first = withId(page, 'k5my');
    const second = withId(page, 'b2x4');

    expect(result.ok).toBe(true);
    expect(contains(first, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(second, oneParagraph(page, 'Two'))).toBe(true);
    expect(byTag(page, 'aside')).toEqual([]);
    expectNoPrefix(result.report, 'E-');
    expectNoPrefix(result.report, 'W-');
    expectNoClosingHint(html);
  });

  it('004-S05-T5.6 «Slot with no block around it»', async () => {
    // Test 004-S05-T5.6 «Slot with no block around it»: Exactly two `W-` lines, one naming `priority` and one naming `status`. `One`, `Two`, `Middle`, `Three`, and `After` each render once, in that order. Only `Three` is inside `aside` `n1a2`.
    const project = themedProject(
      [
        '<!-- bf:#priority -->',
        'One',
        '',
        'Two',
        '',
        '<!-- /bf -->',
        'Middle',
        '',
        '<!-- bf:#status -->',
        '<!-- bf:note n1a2 -->',
        'Three',
        '',
        '<!-- /bf n1a2 -->',
        'After',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const note = withId(page, 'n1a2');
    const expected = ['One', 'Two', 'Middle', 'Three', 'After'];

    expect(result.ok).toBe(true);
    expect(result.report.filter((line) => line.startsWith('W-'))).toHaveLength(2);
    oneReport(result.report, 'W-', ['priority']);
    oneReport(result.report, 'W-', ['status']);
    expect(paragraphTexts(page).filter((text) => expected.includes(text))).toEqual(expected);
    expect(note.tag).toBe('aside');
    expect(textOf(note)).toBe('Three');
    expectNoClosingHint(html);
  });

  it('004-S05-T5.7 «Close by id holds a nested block»', async () => {
    // Test 004-S05-T5.7 «Close by id holds a nested block»: The outer `aside` holds `One`, an inner `aside` holding only `Two`, then `Three`. `After` is outside both. No `W-` line.
    const project = themedProject(
      '<!-- bf:note d1 -->\nOne\n\n<!-- bf:note d1 -->\nTwo\n\n<!-- /bf d1 -->\nThree\n\n<!-- /bf d1 -->\nAfter\n',
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const asides = byTag(page, 'aside');

    expect(result.ok).toBe(true);
    expectNoPrefix(result.report, 'W-');
    expect(asides).toHaveLength(2);
    const [outer, inner] = asides as [HtmlElement, HtmlElement];
    const order = descendants(outer);
    const after = oneParagraph(page, 'After');
    expect(contains(outer, inner)).toBe(true);
    expect(paragraphTexts(outer)).toEqual(['One', 'Two', 'Three']);
    expect(paragraphTexts(inner)).toEqual(['Two']);
    expect(order.indexOf(oneParagraph(page, 'One'))).toBeLessThan(order.indexOf(inner));
    expect(order.indexOf(inner)).toBeLessThan(order.indexOf(oneParagraph(page, 'Three')));
    expect(contains(outer, after)).toBe(false);
    expect(contains(inner, after)).toBe(false);
    expectNoClosingHint(html);
  });

  it('004-S05-T5.8 «Dangling hint is reported»', async () => {
    // Test 004-S05-T5.8 «Dangling hint is reported»: Exactly two `E-dangling-hint` lines, one naming `n1` and one naming `n3`. The slot holds only `aside` `n2` with `One`. No element has the id `n1` or `n3`. `After` is in `{{body}}`.
    const project = themedProject(
      parentSource(
        '<!-- bf:#priority p1 -->\n<!-- bf:note n1 -->\n<!-- bf:note n2 -->\nOne\n\n<!-- bf:note n3 -->\n<!-- /bf p1 -->\nAfter\n',
      ),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const note = withId(page, 'n2');
    const slotElements = slot.children.filter((child): child is HtmlElement => child.kind === 'element');
    const ids = descendants(page).map((element) => attr(element, 'id'));

    expect(result.ok).toBe(true);
    expect(result.report.filter((line) => line.startsWith('E-dangling-hint'))).toHaveLength(2);
    oneReport(result.report, 'E-dangling-hint', ['n1']);
    oneReport(result.report, 'E-dangling-hint', ['n3']);
    expect(slotElements).toEqual([note]);
    expect(note.tag).toBe('aside');
    expect(textOf(note)).toBe('One');
    expect(textOf(slot)).toBe('One');
    expect(ids).not.toContain('n1');
    expect(ids).not.toContain('n3');
    expect(contains(bodyOf(page), oneParagraph(page, 'After'))).toBe(true);
    expectNoClosingHint(html);
  });

  it('004-S05-T5.9 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T5.9 «Bare close covers two paragraphs»: The slot holds exactly two `p` elements: the first has both `One` and `continues`, and the second is `Two`. `{{body}}` holds only `After`.
    const project = themedProject(
      parentSource('<!-- bf:#priority -->\nOne\ncontinues\n\nTwo\n\n<!-- /bf -->\nAfter\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);

    expect(result.ok).toBe(true);
    expectNoPrefix(result.report, 'W-');
    expect(paragraphTexts(slotOf(page))).toEqual(['One continues', 'Two']);
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expect(textOf(bodyOf(page))).toBe('After');
    expectNoClosingHint(html);
  });

  it('004-S05-T5.10 «One line per block»', async () => {
    // Test 004-S05-T5.10 «One line per block»: The index has exactly one line for `n1a2`, and it is `n1a2 Held text`.
    const project = themedProject('<!-- bf:note n1a2 -->\nHeld text\n\nSecond\n\n<!-- /bf n1a2 -->\n');
    await buildSpec(project);

    const output = await index({ root: project.root });

    expect(indexLinesFor(output.lines, 'n1a2')).toEqual(['n1a2 Held text']);
  });

  it('004-S05-T5.11 «Diff with no --from after an edit»', async () => {
    // Test 004-S05-T5.11 «Diff with no --from after an edit»: The diff classifies `k5my` as `changed`, and lists no other id.
    const source = parentSource('<!-- bf:#priority -->\nOne\n\nTwo\n\n<!-- /bf -->\nAfter\n');
    const project = themedProject(source);
    await buildSpec(project);
    project.write(SPEC, source.replace('Two', 'Changed'));

    const changes = await diff({ root: project.root, file: SPEC });

    expect(changes.blocks).toEqual({ k5my: 'changed' });
  });

  it('004-S05-T5.12 «One line per block»', async () => {
    // Test 004-S05-T5.12 «One line per block»: The index has exactly one line for `n1a2`, and it is `n1a2 note`, because an empty block falls back to its type name.
    const project = themedProject('<!-- bf:note n1a2 -->\n<!-- /bf n1a2 -->\nAfter\n');
    await buildSpec(project);

    const output = await index({ root: project.root });

    expect(indexLinesFor(output.lines, 'n1a2')).toEqual(['n1a2 note']);
  });
});
