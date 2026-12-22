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
  expectRouted,
  expectTyped,
  makeThemeProject,
  manualConfig,
  names,
  oneIssue,
  oneReport,
  only,
  pageHtml,
  withId,
} from './themes-fixture.js';

const REQ =
  '<bf-req><h3>{{title}}</h3><span class="slot-priority">{{slot.priority}}</span><span class="slot-notes">{{slot.notes}}</span><div class="body">{{body}}</div></bf-req>\n';
const REQ_PRIORITY =
  '<bf-req><h3>{{title}}</h3><span class="slot-priority">{{slot.priority}}</span><div class="body">{{body}}</div></bf-req>\n';
const NOTE = '<aside class="{{$tone = plain}}">{{body}}</aside>\n';
const NOTE_PRIORITY =
  '<aside class="{{$tone = plain}}"><span class="slot-priority">{{slot.priority}}</span><div class="body">{{body}}</div></aside>\n';
const CARD =
  '<bf-card><span slot="footer">{{slot.priority}}</span><div class="body">{{body}}</div></bf-card>\n';

function at(items: readonly HtmlElement[], index: number, label: string): HtmlElement {
  const item = items[index];
  expect(item, `${label} ${String(index)}`).toBeDefined();
  return item as HtmlElement;
}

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

function missingOrUnknown(report: readonly string[]): string[] {
  return report.filter((line) => /missing/i.test(line) || /unknown/i.test(line));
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

describe('Slot hint', () => {
  it('004-S04-T1.1 «Slot-only hint»', async () => {
    // Test 004-S04-T1.1 «Slot-only hint»: The paragraph is only in the span, with no data-type element around it. No report line at all, so no missing or unknown type.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles({ 'beautifact/themes/default/req/default.html': REQ_PRIORITY }),
      [SPEC]: parentSource('<!-- bf:#priority -->\nPriority: must\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const block = withId(page, 'k5my');
    const slotted = oneParagraph(page, 'Priority: must');
    const span = named(block, 'slot-priority');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(missingOrUnknown(result.report), 'missing or unknown type').toEqual([]);
    expect(span.tag).toBe('span');
    expect(contains(span, slotted)).toBe(true);
    expect(paragraphs(page, 'Priority: must')).toHaveLength(1);
    expect(contains(named(block, 'body'), slotted)).toBe(false);
    expect(ancestors(slotted).filter((element) => element.attrs.has('data-type')).map((element) => attr(element, 'id'))).toEqual([
      'k5my',
    ]);
  });

  it('004-S04-T1.2 «Slot-only hint»', async () => {
    // Test 004-S04-T1.2 «Slot-only hint»: The heading, the paragraph, and the note (through its own template) are all in slot notes, not in {{body}}. No missing hint is reported for Notes.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource(
        ['Intro.', '', '#### Notes', '<!-- bf:#notes -->', 'A paragraph.', '', '<!-- bf:note -->', 'A note.', ''].join('\n'),
      ),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const block = withId(page, 'k5my');
    const slot = named(block, 'slot-notes');
    const body = named(block, 'body');
    const heading = only(
      byTag(page, 'h4').filter((element) => textOf(element) === 'Notes'),
      'Notes',
    );
    const note = only(byTag(page, 'aside'), 'aside');

    expect(result.ok).toBe(true);
    expect(result.report.filter((line) => line.includes('Notes') && /missing/i.test(line) && /hint/i.test(line))).toEqual([]);
    expect(contains(slot, heading)).toBe(true);
    expect(contains(slot, oneParagraph(page, 'A paragraph.'))).toBe(true);
    expect(contains(slot, note)).toBe(true);
    expectTyped(note, 'note', 'default');
    expect(textOf(only(childTag(note, 'p'), 'note p'))).toBe('A note.');
    expect(contains(body, heading)).toBe(false);
    expect(textOf(body)).toContain('Intro.');
    expect(textOf(body)).not.toContain('A paragraph.');
    expect(textOf(body)).not.toContain('A note.');
  });

  it('004-S04-T1.3 «Slot-only hint»', async () => {
    // Test 004-S04-T1.3 «Slot-only hint»: The paragraph is in the slot of n1a2, the nearest block. The slot priority of k5my itself is empty.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles({ 'beautifact/themes/default/note/default.html': NOTE_PRIORITY }),
      [SPEC]: parentSource(['#### Nested', '<!-- bf:note n1a2 -->', '<!-- bf:#priority -->', 'Inner priority.', ''].join('\n')),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const parent = withId(page, 'k5my');
    const nested = withId(page, 'n1a2');
    const paragraph = oneParagraph(page, 'Inner priority.');

    expect(result.ok).toBe(true);
    expect(nested.tag).toBe('aside');
    expect(contains(named(nested, 'slot-priority'), paragraph)).toBe(true);
    expect(textOf(only(childTag(parent, 'span').filter((element) => attr(element, 'class') === 'slot-priority'), 'k5my slot-priority'))).toBe(
      '',
    );
    expect(
      contains(
        only(childTag(parent, 'span').filter((element) => attr(element, 'class') === 'slot-priority'), 'k5my slot-priority'),
        paragraph,
      ),
    ).toBe(false);
    expect(paragraphs(page, 'Inner priority.')).toHaveLength(1);
  });

  it('004-S04-T1.4 «Slot-only hint»', async () => {
    // Test 004-S04-T1.4 «Slot-only hint»: One W- line each names #Bad, #1x, and #. All three notes keep their type and id, and render in {{body}}.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource(
        [
          '<!-- bf:note #Bad n1a2 -->',
          'Bad slot.',
          '',
          '<!-- bf:note #1x n2b3 -->',
          'Digit slot.',
          '',
          '<!-- bf:note # n3c4 -->',
          'Empty slot.',
          '',
        ].join('\n'),
      ),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const body = named(withId(page, 'k5my'), 'body');

    expect(result.ok).toBe(true);
    oneReport(result.report, 'W-', ['#Bad']);
    oneReport(result.report, 'W-', ['#1x']);
    expect(warnings(result.report).filter((line) => line.includes('#') && !line.includes('#Bad') && !line.includes('#1x'))).toHaveLength(
      1,
    );
    expect(warnings(result.report)).toHaveLength(3);
    for (const [id, text] of [
      ['n1a2', 'Bad slot.'],
      ['n2b3', 'Digit slot.'],
      ['n3c4', 'Empty slot.'],
    ] as const) {
      const note = withId(page, id);
      expect(note.tag).toBe('aside');
      expectTyped(note, 'note', 'default');
      expect(contains(body, note)).toBe(true);
      expect(textOf(only(childTag(note, 'p'), `${id} p`))).toBe(text);
    }
  });

  it('004-S04-T1.5 «Slot-only hint»', async () => {
    // Test 004-S04-T1.5 «Slot-only hint»: One W- line names #__proto__. Kept text renders once, in {{body}}, and no E- line is printed.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:#__proto__ -->\nKept text\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const body = named(withId(page, 'k5my'), 'body');
    const kept = oneParagraph(page, 'Kept text');

    expect(result.ok).toBe(true);
    oneReport(result.report, 'W-', ['#__proto__']);
    expect(warnings(result.report)).toHaveLength(1);
    expect(result.report.filter((line) => line.startsWith('E-'))).toEqual([]);
    expect(contains(body, kept)).toBe(true);
    expect(paragraphs(page, 'Kept text')).toHaveLength(1);
  });

  it('004-S04-T1.6 «Slot-only hint»', async () => {
    // Test 004-S04-T1.6 «Slot-only hint»: The slot-only hint line is byte-identical. The note hint keeps #priority and gains one id. Every other line is unchanged.
    const source = parentSource(['<!-- bf:#priority -->', 'Priority: must', '', '<!-- bf:note #priority -->', 'A note.', ''].join('\n'));
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: source,
    });

    await identify({ root: project.root, files: [SPEC], newId: idSource(['p9w3']) });

    const before = source.split('\n');
    const after = (project.text(SPEC) ?? '').split('\n');
    expect(after).toHaveLength(before.length);
    expect(after[2]).toBe('<!-- bf:#priority -->');
    const noteLine = after[5] ?? '';
    expect(noteLine).toContain('bf:note');
    expect(noteLine).toContain('#priority');
    expect(noteLine).not.toBe('<!-- bf:note #priority -->');
    const tokens = noteLine.replace(/^<!--\s*bf:/, '').replace(/\s*-->$/, '').split(/\s+/);
    expect(tokens.filter((token) => token !== 'note' && token !== '#priority')).toEqual(['p9w3']);
    for (const index of before.keys()) {
      if (index === 5) continue;
      expect(after[index], `line ${String(index)}`).toBe(before[index]);
    }
  });

  it('004-S04-T1.7 «Typed block in a slot»', async () => {
    // Test 004-S04-T1.7 «Typed block in a slot»: <aside> with id="n1a2", data-type="note", class="red", and no data-route is inside the slot priority of k5my, and not in {{body}}.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: parentSource('<!-- bf:note $tone:red #priority n1a2 -->\nSlotted note.\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const parent = withId(page, 'k5my');
    const note = withId(page, 'n1a2');

    expect(result.ok).toBe(true);
    expect(note.tag).toBe('aside');
    expect(attr(note, 'id')).toBe('n1a2');
    expectTyped(note, 'note', 'default');
    expect(attr(note, 'class')).toBe('red');
    expect(note.attrs.has('data-route')).toBe(false);
    expect(contains(named(parent, 'slot-priority'), note)).toBe(true);
    expect(contains(named(parent, 'body'), note)).toBe(false);
    expect(byTag(page, 'aside')).toHaveLength(1);
    expect(textOf(only(childTag(note, 'p'), 'note p'))).toBe('Slotted note.');
  });

  it('004-S04-T1.8 «Slot with no block around it»', async () => {
    // Test 004-S04-T1.8 «Slot with no block around it»: Exactly one W- line names priority, and no missing type is reported. The page shows Before, Priority: must, After once each, in that order.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: 'Before\n\n<!-- bf:#priority -->\nPriority: must\n\nAfter\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const texts = byTag(html, 'p').map((paragraph) => textOf(paragraph));

    expect(result.ok).toBe(true);
    oneReport(result.report, 'W-', ['priority']);
    expect(warnings(result.report)).toHaveLength(1);
    expect(missingOrUnknown(result.report), 'missing type').toEqual([]);
    expect(texts.filter((text) => text === 'Before' || text === 'Priority: must' || text === 'After')).toEqual([
      'Before',
      'Priority: must',
      'After',
    ]);
    expect(paragraphs(html, 'Before')).toHaveLength(1);
    expect(paragraphs(html, 'Priority: must')).toHaveLength(1);
    expect(paragraphs(html, 'After')).toHaveLength(1);
  });

  it('004-S04-T1.9 «Slot with no block around it»', async () => {
    // Test 004-S04-T1.9 «Slot with no block around it»: Exactly one W- line names priority. The note renders in place through its own template, with id="n1a2" and data-route="n1a2".
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles(),
      [SPEC]: '<!-- bf:note #priority n1a2 -->\nLoose note.\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const note = withId(html, 'n1a2');

    expect(result.ok).toBe(true);
    oneReport(result.report, 'W-', ['priority']);
    expect(warnings(result.report)).toHaveLength(1);
    expect(note.tag).toBe('aside');
    expectTyped(note, 'note', 'default');
    expect(attr(note, 'data-route')).toBe('n1a2');
    expectRouted(note);
    expect(textOf(only(childTag(note, 'p'), 'note p'))).toBe('Loose note.');
  });
});

describe('Template slots', () => {
  it('004-S04-T2.1 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.1 «Content moves to the slot»: <p>Priority: must</p> is inside the span with slot="footer" and appears once in the page. {{body}} holds only the plain paragraph. No warnings.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/card.html': CARD,
      [SPEC]: '### Card\n<!-- bf:req/card k5my -->\nPlain paragraph.\n\n<!-- bf:#priority -->\nPriority: must\n',
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const card = withId(page, 'k5my');
    const footer = only(
      byTag(card, 'span').filter((element) => attr(element, 'slot') === 'footer'),
      'span[slot=footer]',
    );
    const slotted = oneParagraph(page, 'Priority: must');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(card.tag).toBe('bf-card');
    expect(contains(footer, slotted)).toBe(true);
    expect(paragraphs(page, 'Priority: must')).toHaveLength(1);
    expect(textOf(named(card, 'body'))).toContain('Plain paragraph.');
    expect(textOf(named(card, 'body'))).not.toContain('Priority: must');
    expect(paragraphs(named(card, 'body'), 'Plain paragraph.')).toHaveLength(1);
  });

  it('004-S04-T2.2 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.2 «Content moves to the slot»: Block 1 writes the true branch only, and its {{#if body}} is false. Block 2 writes the else and negated branches, and an empty slot. No warnings.
    const template = [
      '<bf-req>',
      '{{#if slot.priority}}<span class="yes">{{slot.priority}}</span>{{:else}}<span class="no">empty</span>{{/if}}',
      '{{#if !slot.priority}}<span class="neg">neg</span>{{/if}}',
      '{{#if body}}<div class="has-body">{{body}}</div>{{/if}}',
      '<span class="slot-priority">{{slot.priority}}</span>',
      '</bf-req>\n',
    ].join('');
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': template,
      [SPEC]: [
        '### One',
        '<!-- bf:req k5my -->',
        '<!-- bf:#priority -->',
        'Only slot.',
        '',
        '### Two',
        '<!-- bf:req m2n3 -->',
        'Body only.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const first = withId(html, 'k5my');
    const second = withId(html, 'm2n3');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(classed(first, 'yes')).toHaveLength(1);
    expect(textOf(named(first, 'yes'))).toContain('Only slot.');
    expect(classed(first, 'no')).toEqual([]);
    expect(classed(first, 'neg')).toEqual([]);
    expect(classed(first, 'has-body')).toEqual([]);
    expect(classed(second, 'yes')).toEqual([]);
    expect(textOf(named(second, 'no'))).toBe('empty');
    expect(textOf(named(second, 'neg'))).toBe('neg');
    expect(textOf(named(second, 'has-body'))).toContain('Body only.');
    expect(textOf(named(second, 'slot-priority'))).toBe('');
  });

  it('004-S04-T2.3 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.3 «Content moves to the slot»: slotted is in the slot only. The loop runs once, for kept.
    const template =
      '<bf-req><span class="slot-extra">{{slot.extra}}</span><div class="loop">{{#each items}}<span class="item">{{item.body}}</span>{{/each}}</div><div class="body">{{body}}</div></bf-req>\n';
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': template,
      [SPEC]: parentSource('<!-- bf:#extra -->\n- slotted\n\nBetween.\n\n- kept\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const block = withId(html, 'k5my');
    const items = classed(block, 'item');

    expect(result.ok).toBe(true);
    expect(textOf(named(block, 'slot-extra'))).toContain('slotted');
    expect(textOf(named(block, 'body'))).not.toContain('slotted');
    expect(items).toHaveLength(1);
    expect(textOf(at(items, 0, 'item'))).toBe('kept');
    expect(textOf(named(block, 'loop'))).not.toContain('slotted');
  });

  it('004-S04-T2.4 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.4 «Content moves to the slot»: Between tags, bf is a code element and the script is escaped text. Decoded data-text is the plain text with no code tags. No live script or onclick attribute.
    const template =
      '<bf-req><div class="slot-priority">{{slot.priority}}</div><span data-text="{{slot.priority}}"></span><div class="body">{{body}}</div></bf-req>\n';
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': template,
      [SPEC]: parentSource('<!-- bf:#priority -->\nrun `bf` & "x" onclick="evil()" <script>alert(1)</script>\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const block = withId(html, 'k5my');
    const slot = named(block, 'slot-priority');
    const holder = only(byTag(block, 'span').filter((element) => element.attrs.has('data-text')), 'data-text');

    expect(result.ok).toBe(true);
    expect(textOf(only(childTag(only(childTag(slot, 'p'), 'slot p'), 'code'), 'code'))).toBe('bf');
    expect(byTag(slot, 'script')).toEqual([]);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(attr(holder, 'data-text')).toBe('run bf & "x" onclick="evil()" <script>alert(1)</script>');
    expect(attr(holder, 'data-text') ?? '').not.toContain('<code>');
    expect(html).not.toContain('<script>alert(1)</script>');
    for (const element of [block, ...descendants(block)]) {
      expect(element.attrs.has('onclick'), `${element.tag} onclick`).toBe(false);
    }
    expect(byTag(html, 'script').filter((element) => textOf(element).includes('alert(1)'))).toEqual([]);
  });

  it('004-S04-T2.5 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.5 «Content moves to the slot»: The first link has href="". The second has href="https://ok.example/spec".
    const template = '<bf-req><a href="{{slot.link}}">go</a><div class="body">{{body}}</div></bf-req>\n';
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': template,
      [SPEC]: [
        '### One',
        '<!-- bf:req k5my -->',
        '<!-- bf:#link -->',
        'javascript:alert(1)',
        '',
        '### Two',
        '<!-- bf:req m2n3 -->',
        '<!-- bf:#link -->',
        'https://ok.example/spec',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const first = only(childTag(withId(html, 'k5my'), 'a'), 'first link');
    const second = only(childTag(withId(html, 'm2n3'), 'a'), 'second link');

    expect(result.ok).toBe(true);
    expect(attr(first, 'href')).toBe('');
    expect(attr(second, 'href')).toBe('https://ok.example/spec');
    expect(html).not.toContain('javascript:');
  });

  it('004-S04-T2.6 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.6 «Content moves to the slot»: Block 1 writes no and an empty slot, with no function or native code text. Block 2 writes yes and Built in the slot. No warnings.
    const template =
      '<bf-req>{{#if slot.constructor}}<span class="flag">yes</span>{{:else}}<span class="flag">no</span>{{/if}}<span class="slot-constructor">{{slot.constructor}}</span><div class="body">{{body}}</div></bf-req>\n';
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': template,
      [SPEC]: [
        '### One',
        '<!-- bf:req k5my -->',
        'Nothing sent.',
        '',
        '### Two',
        '<!-- bf:req m2n3 -->',
        '<!-- bf:#constructor -->',
        'Built',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const first = withId(html, 'k5my');
    const second = withId(html, 'm2n3');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(textOf(named(first, 'flag'))).toBe('no');
    expect(textOf(named(first, 'slot-constructor'))).toBe('');
    expect(textOf(first).toLowerCase()).not.toContain('function');
    expect(textOf(first).toLowerCase()).not.toContain('native code');
    expect(html.toLowerCase()).not.toContain('native code');
    expect(textOf(named(second, 'flag'))).toBe('yes');
    expect(textOf(named(second, 'slot-constructor'))).toContain('Built');
  });

  it('004-S04-T2.7 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.7 «Content moves to the slot»: Exactly one E- line per file names it and line 2. All three blocks render through req/default.html.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html':
        '<bf-req><span class="slot-priority">{{slot.priority}}</span>{{body}}</bf-req>\n',
      'beautifact/themes/default/req/badname.html': '<bf-bad>\n{{slot.Bad}}\n</bf-bad>\n',
      'beautifact/themes/default/req/empty.html': '<bf-empty>\n{{slot.}}\n</bf-empty>\n',
      'beautifact/themes/default/req/unquoted.html': '<bf-unq>\n<i class={{slot.priority}}>x</i>\n</bf-unq>\n',
      [SPEC]: [
        '<!-- bf:req/badname k5my -->',
        'Bad name.',
        '',
        '<!-- bf:req/empty m2n3 -->',
        'Empty name.',
        '',
        '<!-- bf:req/unquoted n4c5 -->',
        'Unquoted.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    oneIssue(result.report, 'req/badname.html', 2);
    oneIssue(result.report, 'req/empty.html', 2);
    oneIssue(result.report, 'req/unquoted.html', 2);
    expect(result.report.filter((line) => line.startsWith('E-') && line.includes('req/badname.html'))).toHaveLength(1);
    expect(result.report.filter((line) => line.startsWith('E-') && line.includes('req/empty.html'))).toHaveLength(1);
    expect(result.report.filter((line) => line.startsWith('E-') && line.includes('req/unquoted.html'))).toHaveLength(1);
    expect(byTag(html, 'bf-bad')).toEqual([]);
    expect(byTag(html, 'bf-empty')).toEqual([]);
    expect(byTag(html, 'bf-unq')).toEqual([]);
    for (const [id, text] of [
      ['k5my', 'Bad name.'],
      ['m2n3', 'Empty name.'],
      ['n4c5', 'Unquoted.'],
    ] as const) {
      const block = withId(html, id);
      expect(block.tag).toBe('bf-req');
      expectTyped(block, 'req', 'default');
      expect(textOf(only(childTag(block, 'p'), `${id} p`))).toBe(text);
    }
  });

  it('004-S04-T2.8 «Two parts keep their order»', async () => {
    // Test 004-S04-T2.8 «Two parts keep their order»: The slot holds First, the note with Second, and Third, in that order. {{body}} holds only Middle.
    const project = makeThemeProject(manualConfig('default'), {
      ...themeFiles({ 'beautifact/themes/default/req/default.html': REQ_PRIORITY }),
      [SPEC]: parentSource(
        [
          '<!-- bf:#priority -->',
          'First',
          '',
          'Middle',
          '',
          '<!-- bf:note #priority -->',
          'Second',
          '',
          '<!-- bf:#priority -->',
          'Third',
          '',
        ].join('\n'),
      ),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const block = withId(html, 'k5my');
    const slot = named(block, 'slot-priority');
    const body = named(block, 'body');
    const note = only(byTag(slot, 'aside'), 'slotted note');

    expect(result.ok).toBe(true);
    expect(paragraphs(slot, 'First')).toHaveLength(1);
    expect(textOf(only(childTag(note, 'p'), 'note p'))).toBe('Second');
    expect(paragraphs(slot, 'Third')).toHaveLength(1);
    expect(textOf(slot)).toBe('First Second Third');
    expect(textOf(body)).toBe('Middle');
    expect(contains(body, note)).toBe(false);
  });

  it('004-S04-T2.9 «Template without that slot»', async () => {
    // Test 004-S04-T2.9 «Template without that slot»: {{body}} holds Before, One, Two, After in that order. Exactly one W- line names notes.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req><div class="body">{{body}}</div></bf-req>\n',
      [SPEC]: parentSource(
        ['Before', '', '<!-- bf:#notes -->', 'One', '', '<!-- bf:#notes -->', 'Two', '', 'After', ''].join('\n'),
      ),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const body = named(withId(html, 'k5my'), 'body');

    expect(result.ok).toBe(true);
    expect(byTag(body, 'p').map((paragraph) => textOf(paragraph))).toEqual(['Before', 'One', 'Two', 'After']);
    oneReport(result.report, 'W-', ['notes']);
    expect(warnings(result.report).filter((line) => names(line, 'notes'))).toHaveLength(1);
  });

  it('004-S04-T2.10 «Template without that slot»', async () => {
    // Test 004-S04-T2.10 «Template without that slot»: The paragraph stays in {{body}}, and exactly one W- line names constructor.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req><div class="body">{{body}}</div></bf-req>\n',
      [SPEC]: parentSource('<!-- bf:#constructor -->\nBuilt here.\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const body = named(withId(page, 'k5my'), 'body');

    expect(result.ok).toBe(true);
    expect(contains(body, oneParagraph(page, 'Built here.'))).toBe(true);
    expect(paragraphs(page, 'Built here.')).toHaveLength(1);
    oneReport(result.report, 'W-', ['constructor']);
    expect(warnings(result.report).filter((line) => names(line, 'constructor'))).toHaveLength(1);
  });

  it('004-S04-T2.11 «Template without that slot»', async () => {
    // Test 004-S04-T2.11 «Template without that slot»: The paragraph stays in {{body}}, and exactly one W- line names notes. Do not assert the hr.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html':
        '<bf-req>{{#if slot.notes}}<hr>{{/if}}<div class="body">{{body}}</div></bf-req>\n',
      [SPEC]: parentSource('<!-- bf:#notes -->\nStay in body.\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const body = named(withId(page, 'k5my'), 'body');

    expect(result.ok).toBe(true);
    expect(contains(body, oneParagraph(page, 'Stay in body.'))).toBe(true);
    expect(paragraphs(page, 'Stay in body.')).toHaveLength(1);
    oneReport(result.report, 'W-', ['notes']);
    expect(warnings(result.report).filter((line) => names(line, 'notes'))).toHaveLength(1);
  });

  it('004-S04-T2.12 «Template without that slot»', async () => {
    // Test 004-S04-T2.12 «Template without that slot»: The block is the plain div fallback and holds the paragraph once. One E- line names req/default.html. Do not assert whether a slot warning is printed.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req>\n{{slot.notes}}\n{{#if title}}\n{{body}}\n</bf-req>\n',
      [SPEC]: parentSource('<!-- bf:#notes -->\nFallback paragraph.\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const block = withId(html, 'k5my');

    expect(result.ok).toBe(true);
    expect(block.tag).toBe('div');
    expectTyped(block, 'req', 'default');
    expect(paragraphs(block, 'Fallback paragraph.')).toHaveLength(1);
    expect(paragraphs(html, 'Fallback paragraph.')).toHaveLength(1);
    oneIssue(result.report, 'req/default.html', 3);
    expect(result.report.filter((line) => line.startsWith('E-') && line.includes('req/default.html'))).toHaveLength(1);
  });
});
