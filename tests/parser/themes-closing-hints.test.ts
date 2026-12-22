import { describe, expect, it } from 'vitest';
import { identify } from '../../src/index.js';
import { ancestors, attr, contains, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import { idSource } from '../support/project.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectClean,
  expectTyped,
  makeThemeProject,
  manualConfig,
  names,
  oneReport,
  only,
  pageHtml,
  withId,
} from './themes-fixture.js';

const REQ =
  '<bf-req><h3>{{title}}</h3><span class="slot-priority">{{slot.priority}}</span><div class="body">{{body}}</div></bf-req>\n';
const NOTE = '<aside>{{body}}</aside>\n';
const NOTE_TITLE = '<aside>{{title}} {{body}}</aside>\n';

function classed(root: HtmlElement, className: string): HtmlElement[] {
  return descendants(root).filter((element) => (attr(element, 'class') ?? '').split(/\s+/).includes(className));
}

function named(root: HtmlElement, className: string): HtmlElement {
  return only(classed(root, className), `.${className}`);
}

function paragraphs(root: string | HtmlElement, text: string): HtmlElement[] {
  return byTag(root, 'p').filter((paragraph) => textOf(paragraph) === text);
}

function oneParagraph(root: string | HtmlElement, text: string): HtmlElement {
  return only(paragraphs(root, text), `p «${text}»`);
}

function warnings(report: readonly string[]): string[] {
  return report.filter((line) => line.startsWith('W-'));
}

function parentSource(body: string): string {
  return `### Card\n<!-- bf:req k5my -->\n${body}`;
}

function themeFiles(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'beautifact/themes/default/req/default.html': REQ,
    'beautifact/themes/default/note/default.html': NOTE,
    ...extra,
  };
}

function slotOf(page: HtmlElement): HtmlElement {
  return named(withId(page, 'k5my'), 'slot-priority');
}

function bodyOf(page: HtmlElement): HtmlElement {
  return named(withId(page, 'k5my'), 'body');
}

function notes(root: string | HtmlElement): HtmlElement[] {
  return byTag(root, 'aside').filter((element) => attr(element, 'data-type') === 'note');
}

function oneNote(root: string | HtmlElement): HtmlElement {
  return only(notes(root), 'aside note');
}

function paragraphTexts(root: HtmlElement): string[] {
  return byTag(root, 'p').map((paragraph) => textOf(paragraph));
}

function expectNoClosingHint(html: string): void {
  expect(/(?<!<)\/bf/.test(html), 'closing hint on the page').toBe(false);
}

function oneWarningNaming(report: readonly string[], token: string): void {
  oneReport(report, 'W-', [token]);
  expect(warnings(report), `W- lines naming ${token}`).toHaveLength(1);
  expect(warnings(report).filter((line) => names(line, token))).toHaveLength(1);
}

describe('Closing hints', () => {
  it('004-S05-T1.1 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.1 «Bare close covers two paragraphs»: The slot holds `One` then `Two`. `{{body}}` holds only `After`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#priority -->\nOne\n\nTwo\n\n<!-- /bf -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const body = bodyOf(page);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(paragraphTexts(slot)).toEqual(['One', 'Two']);
    expect(contains(slot, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(slot, oneParagraph(page, 'Two'))).toBe(true);
    expect(paragraphTexts(body)).toEqual(['After']);
    expect(contains(body, oneParagraph(page, 'After'))).toBe(true);
    expect(paragraphs(page, 'One')).toHaveLength(1);
    expect(paragraphs(page, 'Two')).toHaveLength(1);
    expect(paragraphs(page, 'After')).toHaveLength(1);
    expectNoClosingHint(html);
  });

  it('004-S05-T1.2 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.2 «Bare close covers two paragraphs»: One `aside` with `id="n1a2"` holds the paragraph, the list, and the fence in source order. `After` is outside it.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: [
        '<!-- bf:note n1a2 -->',
        'Held paragraph.',
        '',
        '- Held item',
        '',
        '```',
        'held fence',
        '```',
        '',
        '<!-- /bf n1a2 -->',
        'After',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const note = withId(page, 'n1a2');
    const paragraph = oneParagraph(page, 'Held paragraph.');
    const list = only(byTag(note, 'ul'), 'note list');
    const fence = only(byTag(note, 'pre'), 'note fence');
    const after = oneParagraph(page, 'After');
    const order = descendants(note);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(note.tag).toBe('aside');
    expect(attr(note, 'id')).toBe('n1a2');
    expectTyped(note, 'note', 'default');
    expect(contains(note, paragraph)).toBe(true);
    expect(textOf(only(byTag(list, 'li'), 'held item'))).toBe('Held item');
    expect(textOf(fence)).toBe('held fence');
    expect(order.indexOf(paragraph)).toBeLessThan(order.indexOf(list));
    expect(order.indexOf(list)).toBeLessThan(order.indexOf(fence));
    expect(contains(note, after)).toBe(false);
    expect(paragraphs(page, 'After')).toHaveLength(1);
    expectNoClosingHint(html);
  });

  it('004-S05-T1.3 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.3 «Bare close covers two paragraphs»: The closing hint still ends the range: the slot holds the text and the escaped raw HTML, `After` is in `{{body}}`, and `/bf` is not on the page.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#priority -->\nOne\nTwo\n<div>raw</div>\n<!-- /bf -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const body = bodyOf(page);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(textOf(slot)).toContain('One');
    expect(textOf(slot)).toContain('Two');
    expect(textOf(slot)).toContain('<div>raw</div>');
    expect(byTag(slot, 'div')).toEqual([]);
    expect(textOf(body)).toContain('After');
    expect(textOf(body)).not.toContain('One');
    expect(textOf(body)).not.toContain('Two');
    expect(textOf(body)).not.toContain('<div>raw</div>');
    expect(paragraphs(page, 'After')).toHaveLength(1);
    expectNoClosingHint(html);
  });

  it('004-S05-T1.4 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.4 «Bare close covers two paragraphs»: Block `k5my` holds its heading title and `In`. `Out` renders once, after the block and outside it.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: '### Export\n<!-- bf:req k5my -->\nIn\n\n<!-- /bf k5my -->\nOut\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const block = withId(page, 'k5my');
    const inside = oneParagraph(page, 'In');
    const outside = oneParagraph(page, 'Out');
    const order = descendants(page);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(textOf(only(childTag(block, 'h3'), 'k5my title'))).toBe('Export');
    expect(contains(block, inside)).toBe(true);
    expect(contains(block, outside)).toBe(false);
    expect(paragraphs(page, 'Out')).toHaveLength(1);
    expect(order.indexOf(outside)).toBeGreaterThan(order.indexOf(block));
    expectNoClosingHint(html);
  });

  it('004-S05-T1.5 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.5 «Bare close covers two paragraphs»: Block `k5my` holds `One`, the heading `B`, and `Two`. `After` is outside it. Do not assert whether `B` is reported as missing a hint.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: '### A\n<!-- bf:req k5my -->\nOne\n\n### B\nTwo\n\n<!-- /bf k5my -->\nAfter\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const block = withId(page, 'k5my');
    const headingB = only(
      byTag(page, 'h3').filter((element) => textOf(element) === 'B'),
      'heading B',
    );

    expect(result.ok).toBe(true);
    expect(warnings(result.report)).toEqual([]);
    expect(contains(block, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(block, headingB)).toBe(true);
    expect(contains(block, oneParagraph(page, 'Two'))).toBe(true);
    expect(contains(block, oneParagraph(page, 'After'))).toBe(false);
    expect(paragraphs(page, 'After')).toHaveLength(1);
    expectNoClosingHint(html);
  });

  it('004-S05-T1.6 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.6 «Bare close covers two paragraphs»: `aside` `n1a2` is written with no text. `After` is in the body of `k5my`, outside the `aside`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:note n1a2 -->\n<!-- /bf n1a2 -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const note = withId(page, 'n1a2');
    const after = oneParagraph(page, 'After');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(note.tag).toBe('aside');
    expect(textOf(note)).toBe('');
    expect(contains(note, after)).toBe(false);
    expect(contains(bodyOf(page), after)).toBe(true);
    expect(contains(bodyOf(page), note)).toBe(true);
    expectNoClosingHint(html);
  });

  it('004-S05-T1.7 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.7 «Bare close covers two paragraphs»: Inside that `li`, `aside` `n1a2` holds `One` and `Two`. `Three` is in the same `li`, outside the `aside`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource(
        [
          '- Item',
          '  <!-- bf:note n1a2 -->',
          '  One',
          '  ',
          '  Two',
          '  ',
          '  <!-- /bf n1a2 -->',
          '  ',
          '  Three',
          '',
        ].join('\n'),
      ),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const item = only(byTag(page, 'li'), 'list item');
    const note = withId(page, 'n1a2');
    const one = oneParagraph(page, 'One');
    const two = oneParagraph(page, 'Two');
    const three = oneParagraph(page, 'Three');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(contains(item, note)).toBe(true);
    expect(contains(note, one)).toBe(true);
    expect(contains(note, two)).toBe(true);
    expect(paragraphTexts(note)).toEqual(['One', 'Two']);
    expect(contains(note, three)).toBe(false);
    expect(contains(item, three)).toBe(true);
    expectNoClosingHint(html);
  });

  it('004-S05-T1.8 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.8 «Bare close covers two paragraphs»: The slot holds `One`, the fence, and the inline paragraph, both showing `<!-- /bf -->` as escaped text. Only `After` is in `{{body}}`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource(
        [
          '<!-- bf:#priority -->',
          'One',
          '',
          '```',
          '<!-- /bf -->',
          '```',
          '',
          'Text <!-- /bf --> inline',
          '',
          '<!-- /bf -->',
          'After',
          '',
        ].join('\n'),
      ),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const body = bodyOf(page);
    const fence = only(byTag(slot, 'pre'), 'slot fence');
    const inline = oneParagraph(page, 'Text <!-- /bf --> inline');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(contains(slot, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(slot, fence)).toBe(true);
    expect(textOf(fence)).toBe('<!-- /bf -->');
    expect(contains(slot, inline)).toBe(true);
    expect(textOf(inline)).toBe('Text <!-- /bf --> inline');
    expect(paragraphTexts(body)).toEqual(['After']);
    expect(contains(body, oneParagraph(page, 'After'))).toBe(true);
    expect(html.includes('&lt;!-- /bf --&gt;'), 'escaped close stays text').toBe(true);
    expect(html.includes('<!-- /bf -->'), 'unescaped closing comment on page').toBe(false);
  });

  it('004-S05-T1.9 «Bare close covers two paragraphs»', async () => {
    // Test 004-S05-T1.9 «Bare close covers two paragraphs»: Only the first opening hint changes, and it gains one id. Both closing hint lines and every other line are byte-identical.
    const source = [
      '<!-- bf:note -->',
      'One',
      '',
      'Two',
      '<!-- /bf -->',
      '<!-- bf:note n1a2 -->',
      'Three',
      '<!-- /bf n1a2 -->',
      '',
    ].join('\n');
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: source,
    });

    await identify({ root: project.root, files: [SPEC], newId: idSource(['p9w3']) });

    const before = source.split('\n');
    const after = (project.text(SPEC) ?? '').split('\n');
    expect(after).toHaveLength(before.length);
    expect(after[0]).toBe('<!-- bf:note p9w3 -->');
    expect(after[4]).toBe('<!-- /bf -->');
    expect(after[5]).toBe('<!-- bf:note n1a2 -->');
    expect(after[7]).toBe('<!-- /bf n1a2 -->');
    for (const index of before.keys()) {
      if (index === 0) continue;
      expect(after[index], `line ${String(index)}`).toBe(before[index]);
    }
  });

  it('004-S05-T2.1 «Close by id holds a nested block»', async () => {
    // Test 004-S05-T2.1 «Close by id holds a nested block»: The slot holds `One`, then an `aside` with `data-type="note"` that holds only `Two`. `{{body}}` holds only `After`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#priority p1 -->\nOne\n\n<!-- bf:note -->\nTwo\n\n<!-- /bf p1 -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const body = bodyOf(page);
    const note = oneNote(page);
    const order = descendants(slot);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(contains(slot, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(slot, note)).toBe(true);
    expect(attr(note, 'data-type')).toBe('note');
    expectTyped(note, 'note', 'default');
    expect(paragraphTexts(note)).toEqual(['Two']);
    expect(order.indexOf(oneParagraph(page, 'One'))).toBeLessThan(order.indexOf(note));
    expect(paragraphTexts(body)).toEqual(['After']);
    expectNoClosingHint(html);
  });

  it('004-S05-T2.2 «Close by id holds a nested block»', async () => {
    // Test 004-S05-T2.2 «Close by id holds a nested block»: The `aside` holds only `Two`, because the note has no closing hint. The slot holds `One`, the `aside`, and `Three`, in that order.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#priority p1 -->\nOne\n\n<!-- bf:note -->\nTwo\n\nThree\n\n<!-- /bf p1 -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const note = oneNote(page);
    const order = descendants(slot);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(paragraphTexts(note)).toEqual(['Two']);
    expect(contains(note, oneParagraph(page, 'Three'))).toBe(false);
    expect(contains(slot, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(slot, note)).toBe(true);
    expect(contains(slot, oneParagraph(page, 'Three'))).toBe(true);
    expect(order.indexOf(oneParagraph(page, 'One'))).toBeLessThan(order.indexOf(note));
    expect(order.indexOf(note)).toBeLessThan(order.indexOf(oneParagraph(page, 'Three')));
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expectNoClosingHint(html);
  });

  it('004-S05-T2.3 «Bare close after a nested hint»', async () => {
    // Test 004-S05-T2.3 «Bare close after a nested hint»: The slot holds one `aside`, which holds `One`. `After` is in `{{body}}`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#priority -->\n<!-- bf:note -->\nOne\n\n<!-- /bf -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const note = oneNote(page);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(notes(slot)).toHaveLength(1);
    expect(contains(slot, note)).toBe(true);
    expect(paragraphTexts(note)).toEqual(['One']);
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expectNoClosingHint(html);
  });

  it('004-S05-T2.4 «Bare close after a nested hint»', async () => {
    // Test 004-S05-T2.4 «Bare close after a nested hint»: The `aside` holds `One` and `Two`, and the whole `aside` is in the slot. `After` is in `{{body}}`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#priority -->\n<!-- bf:note -->\nOne\n\nTwo\n\n<!-- /bf -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const note = oneNote(page);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(contains(slot, note)).toBe(true);
    expect(paragraphTexts(note)).toEqual(['One', 'Two']);
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expectNoClosingHint(html);
  });

  it('004-S05-T2.5 «Bare closes nest»', async () => {
    // Test 004-S05-T2.5 «Bare closes nest»: The slot holds `One`, an `aside` holding only `Two`, then `Three`. `{{body}}` holds only `After`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#priority -->\nOne\n\n<!-- bf:note -->\nTwo\n\n<!-- /bf -->\nThree\n\n<!-- /bf -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const note = oneNote(page);
    const order = descendants(slot);

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(contains(slot, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(slot, note)).toBe(true);
    expect(paragraphTexts(note)).toEqual(['Two']);
    expect(contains(slot, oneParagraph(page, 'Three'))).toBe(true);
    expect(order.indexOf(oneParagraph(page, 'One'))).toBeLessThan(order.indexOf(note));
    expect(order.indexOf(note)).toBeLessThan(order.indexOf(oneParagraph(page, 'Three')));
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expectNoClosingHint(html);
  });

  it('004-S05-T2.6 «Bare closes nest»', async () => {
    // Test 004-S05-T2.6 «Bare closes nest»: The page is written. `Deep` appears once, inside 1,000 nested `aside` elements. `After` is inside none.
    const opens = Array.from({ length: 1000 }, () => '<!-- bf:note -->').join('\n');
    const closes = Array.from({ length: 1000 }, () => '<!-- /bf -->').join('\n');
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: `${opens}\nDeep\n\n${closes}\n\nAfter\n`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const deep = oneParagraph(page, 'Deep');
    const after = oneParagraph(page, 'After');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(paragraphs(page, 'Deep')).toHaveLength(1);
    expect(ancestors(deep).filter((element) => element.tag === 'aside')).toHaveLength(1000);
    expect(notes(page)).toHaveLength(1000);
    expect(ancestors(after).filter((element) => element.tag === 'aside')).toHaveLength(0);
    expect(paragraphs(page, 'After')).toHaveLength(1);
    expectNoClosingHint(html);
  }, 60_000);

  it('004-S05-T2.7 «Close by id ends the hints inside it»', async () => {
    // Test 004-S05-T2.7 «Close by id ends the hints inside it»: The slot holds `aside` `n1`, which holds only `One`. `After` is in `{{body}}`. Exactly one `W-` line, and it names `/bf n1`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource(
        '<!-- bf:#priority p1 -->\n<!-- bf:note n1 -->\nOne\n\n<!-- /bf p1 -->\n<!-- /bf n1 -->\nAfter\n',
      ),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const note = withId(page, 'n1');

    expect(result.ok).toBe(true);
    oneWarningNaming(result.report, '/bf n1');
    expect(contains(slot, note)).toBe(true);
    expect(note.tag).toBe('aside');
    expect(paragraphTexts(note)).toEqual(['One']);
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expectNoClosingHint(html);
  });

  it('004-S05-T2.8 «Close by id ends the hints inside it»', async () => {
    // Test 004-S05-T2.8 «Close by id ends the hints inside it»: The note section stops at `/bf p1`: the slot holds `aside` `n1` with `Sub` and `One`, and `After` is in the body of `k5my`, not in the note.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles({ 'beautifact/themes/default/note/default.html': NOTE_TITLE }),
      [SPEC]: parentSource('<!-- bf:#priority p1 -->\n#### Sub\n<!-- bf:note n1 -->\nOne\n\n<!-- /bf p1 -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);
    const note = withId(page, 'n1');
    const after = oneParagraph(page, 'After');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(contains(slot, note)).toBe(true);
    expect(note.tag).toBe('aside');
    expect(textOf(note)).toContain('Sub');
    expect(contains(note, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(note, after)).toBe(false);
    expect(contains(bodyOf(page), after)).toBe(true);
    expectNoClosingHint(html);
  });

  it('004-S05-T3.1 «Close with an unknown id»', async () => {
    // Test 004-S05-T3.1 «Close with an unknown id»: Exactly one `W-` line, and it names `/bf zz99`. The slot still holds `One` and `Two`, and `{{body}}` holds `After`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#priority p1 -->\nOne\n\n<!-- /bf zz99 -->\nTwo\n\n<!-- /bf p1 -->\nAfter\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const slot = slotOf(page);

    expect(result.ok).toBe(true);
    oneWarningNaming(result.report, '/bf zz99');
    expect(contains(slot, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(slot, oneParagraph(page, 'Two'))).toBe(true);
    expect(paragraphTexts(slot)).toEqual(['One', 'Two']);
    expect(paragraphTexts(bodyOf(page))).toEqual(['After']);
    expectNoClosingHint(html);
  });

  it('004-S05-T3.2 «Close with an unknown id»', async () => {
    // Test 004-S05-T3.2 «Close with an unknown id»: Exactly one `W-` line, and it names `/bf`. The page shows `One` and `Two` once each, in order.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: 'One\n\n<!-- /bf -->\nTwo\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const texts = byTag(page, 'p').map((paragraph) => textOf(paragraph));

    expect(result.ok).toBe(true);
    oneWarningNaming(result.report, '/bf');
    expect(texts.filter((text) => text === 'One' || text === 'Two')).toEqual(['One', 'Two']);
    expect(paragraphs(page, 'One')).toHaveLength(1);
    expect(paragraphs(page, 'Two')).toHaveLength(1);
    expectNoClosingHint(html);
  });

  it('004-S05-T3.3 «Close with an unknown id»', async () => {
    // Test 004-S05-T3.3 «Close with an unknown id»: `aside` `n1a2` holds only `One`. Exactly one `W-` line, and it names `/bf n1a2`. `Two` and `Three` render outside the `aside`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: '<!-- bf:note n1a2 -->\nOne\n\n<!-- /bf n1a2 -->\nTwo\n\n<!-- /bf n1a2 -->\nThree\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const note = withId(page, 'n1a2');

    expect(result.ok).toBe(true);
    oneWarningNaming(result.report, '/bf n1a2');
    expect(paragraphTexts(note)).toEqual(['One']);
    expect(contains(note, oneParagraph(page, 'Two'))).toBe(false);
    expect(contains(note, oneParagraph(page, 'Three'))).toBe(false);
    expect(paragraphs(page, 'Two')).toHaveLength(1);
    expect(paragraphs(page, 'Three')).toHaveLength(1);
    expectNoClosingHint(html);
  });

  it('004-S05-T3.4 «Close with an unknown id»', async () => {
    // Test 004-S05-T3.4 «Close with an unknown id»: Exactly one `W-` line, and it names `/bf n1a2 extra`. That line closes nothing: the `aside` holds `One` and `Two`, and not `Three`.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: '<!-- bf:note n1a2 -->\nOne\n\n<!-- /bf n1a2 extra -->\nTwo\n\n<!-- /bf n1a2 -->\nThree\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const note = withId(page, 'n1a2');

    expect(result.ok).toBe(true);
    oneWarningNaming(result.report, '/bf n1a2 extra');
    expect(paragraphTexts(note)).toEqual(['One', 'Two']);
    expect(contains(note, oneParagraph(page, 'Three'))).toBe(false);
    expect(paragraphs(page, 'Three')).toHaveLength(1);
    expect(html.includes('/bf n1a2 extra'), 'closing hint on the page').toBe(false);
  });

  it('004-S05-T3.5 «Close with an unknown id»', async () => {
    // Test 004-S05-T3.5 «Close with an unknown id»: `aside` `n1a2` stays inside the `li` and holds only `One`. Exactly one `W-` line, and it names `/bf n1a2`. `After` renders after the list.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: ['- Item', '  <!-- bf:note n1a2 -->', '  One', '', '<!-- /bf n1a2 -->', 'After', ''].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const item = only(byTag(page, 'li'), 'list item');
    const list = only(byTag(page, 'ul'), 'list');
    const note = withId(page, 'n1a2');
    const after = oneParagraph(page, 'After');
    const order = descendants(page);

    expect(result.ok).toBe(true);
    oneWarningNaming(result.report, '/bf n1a2');
    expect(contains(item, note)).toBe(true);
    expect(paragraphTexts(note)).toEqual(['One']);
    expect(contains(list, after)).toBe(false);
    expect(order.indexOf(after)).toBeGreaterThan(order.indexOf(list));
    expectNoClosingHint(html);
  });
});
