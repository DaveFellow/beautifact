import { describe, expect, it } from 'vitest';
import { attr, contains, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectTyped,
  makeThemeProject,
  manualConfig,
  names,
  oneIssue,
  oneReport,
  only,
  pageHtml,
  rawText,
  withId,
} from './themes-fixture.js';

const REQ =
  '<bf-req><h3>{{title}}</h3><span class="slot-priority">{{slot.priority}}</span><div class="body">{{body}}</div></bf-req>\n';
const REQ_BODY = '<bf-req><div class="body">{{body}}</div></bf-req>\n';
const REQ_PLAIN = '<bf-req>{{body}}</bf-req>\n';
const NOTE = '<aside>{{body}}</aside>\n';
const SVG = '<svg onclick="go()"></svg>';
const SLOT_SHELL = '<title>{{page.title}}</title>{{page.content}}\n';
const NO_DOCTYPE_SHELL = '<html><head><title>{{page.title}}</title></head><body>{{page.content}}</body></html>\n';
const OK_TEMPLATE =
  '<bf-ok><!doctype html><p>{{$a}}<{{$b}}></p><p>1 < 2</p><div><STYLE>a < b c<=d e<0 f<9</STYLE></div>{{body}}</bf-ok>\n';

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

function errors(report: readonly string[]): string[] {
  return report.filter((line) => line.startsWith('E-'));
}

function parentSource(body: string): string {
  return `### Card\n<!-- bf:req k5my -->\n${body}`;
}

function wrapped(root: string, line2: string): string {
  return `<${root}>\n${line2}\n</${root}>\n`;
}

function attrNames(element: HtmlElement): string[] {
  return [...element.attrs.keys()].sort();
}

/** Reads one attribute from a raw opening tag, including unquoted values the page parser may skip. */
function rawAttr(tag: string, name: string): string | undefined {
  const match = new RegExp(`(?:^|[\\s"'])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`).exec(tag);
  return match?.[1] ?? match?.[2] ?? match?.[3];
}

function expectDefaultFallback(page: HtmlElement, id: string, text: string): void {
  const block = withId(page, id);
  expect(block.tag).toBe('bf-req');
  expectTyped(block, 'req', 'default');
  expect(textOf(only(childTag(block, 'p'), `${id} p`))).toBe(text);
}

describe('Slot mutation gaps', () => {
  it('004-S04-T1.10 «Slot with no block around it»', async () => {
    // Test 004-S04-T1.10 «Slot with no block around it»: Build 1 prints exactly three W- lines: one names #Bad, one names $:x, and one says notes has no block around it. The heading and Loose text. render once each, and <title> is Notes. Build 2 prints one W- line naming $:y, and the paragraph is in slot priority.
    const loose = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SLOT_SHELL,
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: '# Notes\n<!-- bf:#notes #Bad $:x -->\nLoose text.\n',
    });
    const slotted = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: parentSource('<!-- bf:#priority $:y -->\nSlotted text.\n'),
    });

    const looseResult = await buildSpec(loose);
    const slottedResult = await buildSpec(slotted);
    const looseHtml = pageHtml(loose);
    const loosePage = parseHtml(looseHtml);
    const slottedPage = parseHtml(pageHtml(slotted));
    const heading = only(
      byTag(loosePage, 'h1').filter((element) => textOf(element) === 'Notes'),
      'Notes',
    );
    const looseText = oneParagraph(loosePage, 'Loose text.');
    const title = only(byTag(loosePage, 'title'), 'title');
    const block = withId(slottedPage, 'k5my');
    const slottedParagraph = oneParagraph(slottedPage, 'Slotted text.');

    expect(looseResult.ok).toBe(true);
    expect(slottedResult.ok).toBe(true);
    oneReport(looseResult.report, 'W-', ['#Bad']);
    oneReport(looseResult.report, 'W-', ['$:x']);
    expect(
      warnings(looseResult.report).filter((line) => names(line, 'notes') && /block around it/i.test(line)),
      'W- line naming notes with no block around it',
    ).toHaveLength(1);
    expect(warnings(looseResult.report)).toHaveLength(3);
    expect(textOf(heading)).toBe('Notes');
    expect(byTag(loosePage, 'h1').filter((element) => textOf(element) === 'Notes')).toHaveLength(1);
    expect(paragraphs(loosePage, 'Loose text.')).toHaveLength(1);
    expect(textOf(looseText)).toBe('Loose text.');
    expect(textOf(title)).toBe('Notes');
    expect(looseHtml).toContain('<title>Notes</title>');
    oneReport(slottedResult.report, 'W-', ['$:y']);
    expect(warnings(slottedResult.report)).toHaveLength(1);
    expect(contains(named(block, 'slot-priority'), slottedParagraph)).toBe(true);
    expect(contains(named(block, 'body'), slottedParagraph)).toBe(false);
    expect(paragraphs(slottedPage, 'Slotted text.')).toHaveLength(1);
  });

  it('004-S04-T1.11 «Slot-only hint»', async () => {
    // Test 004-S04-T1.11 «Slot-only hint»: In k5my, slot priority is empty, Sub is in {{body}}, and one E- line reports that Sub has no hint. In m2n3, one <aside id="n1a2" data-type="note"> holds A note., and A note. appears once. Do not assert whether the note is in the slot or in the body, because Slice 5 may settle that.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/note/default.html': NOTE,
      [SPEC]: [
        '### Card',
        '<!-- bf:req k5my -->',
        'Intro.',
        '',
        '<!-- bf:#priority -->',
        '#### Sub',
        'Sub text.',
        '',
        '### Other',
        '<!-- bf:req m2n3 -->',
        'Intro.',
        '',
        '<!-- bf:#priority -->',
        '<!-- bf:note n1a2 -->',
        'A note.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const card = withId(page, 'k5my');
    const other = withId(page, 'm2n3');
    const sub = only(
      byTag(page, 'h4').filter((element) => textOf(element) === 'Sub'),
      'Sub',
    );
    const note = withId(page, 'n1a2');
    const noteText = oneParagraph(page, 'A note.');

    expect(result.ok).toBe(true);
    expect(textOf(named(card, 'slot-priority'))).toBe('');
    expect(contains(named(card, 'slot-priority'), sub)).toBe(false);
    expect(contains(named(card, 'body'), sub)).toBe(true);
    expect(contains(named(card, 'body'), oneParagraph(page, 'Sub text.'))).toBe(true);
    expect(errors(result.report).filter((line) => line.includes('Sub'))).toHaveLength(1);
    expect(note.tag).toBe('aside');
    expect(attr(note, 'id')).toBe('n1a2');
    expect(attr(note, 'data-type')).toBe('note');
    expect(contains(note, noteText)).toBe(true);
    expect(paragraphs(page, 'A note.')).toHaveLength(1);
    expect(byTag(page, 'aside').filter((element) => attr(element, 'id') === 'n1a2')).toHaveLength(1);
    expect(contains(other, note)).toBe(true);
  });

  it('004-S04-T2.14 «Template without that slot»', async () => {
    // Test 004-S04-T2.14 «Template without that slot»: Exactly one W- line for each of aaa, bbb, ccc, ddd, and eee. Every paragraph renders once, inside its own block.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ_BODY,
      'beautifact/themes/default/note/default.html': NOTE,
      [SPEC]: [
        '### Card',
        '<!-- bf:req k5my -->',
        '<!-- bf:note #aaa -->',
        'Note paragraph.',
        '',
        '- <!-- bf:#bbb -->',
        '  List paragraph.',
        '',
        '#### Part',
        '<!-- bf:#ccc -->',
        'Part paragraph.',
        '',
        '<!-- bf:#ddd -->',
        'Loose paragraph.',
        '',
        '## Other',
        '',
        '<!-- bf:note n1a2 -->',
        '- <!-- bf:#eee -->',
        '  Standalone paragraph.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const card = withId(page, 'k5my');
    const note = only(
      descendants(card).filter((element) => element.tag === 'aside' && attr(element, 'data-type') === 'note'),
      'card note',
    );
    const standalone = withId(page, 'n1a2');
    const listItem = only(
      byTag(card, 'li').filter((element) => textOf(element) === 'List paragraph.'),
      'list paragraph',
    );
    const standaloneItem = only(
      byTag(standalone, 'li').filter((element) => textOf(element) === 'Standalone paragraph.'),
      'standalone paragraph',
    );

    expect(result.ok).toBe(true);
    for (const slot of ['aaa', 'bbb', 'ccc', 'ddd', 'eee'] as const) {
      oneReport(result.report, 'W-', [slot]);
      expect(warnings(result.report).filter((line) => names(line, slot))).toHaveLength(1);
    }
    expect(contains(note, oneParagraph(page, 'Note paragraph.'))).toBe(true);
    expect(contains(card, listItem)).toBe(true);
    expect(contains(card, oneParagraph(page, 'Part paragraph.'))).toBe(true);
    expect(contains(card, oneParagraph(page, 'Loose paragraph.'))).toBe(true);
    expect(contains(standalone, standaloneItem)).toBe(true);
    expect(paragraphs(page, 'Note paragraph.')).toHaveLength(1);
    expect(html.split('List paragraph.').length - 1).toBe(1);
    expect(paragraphs(page, 'Part paragraph.')).toHaveLength(1);
    expect(paragraphs(page, 'Loose paragraph.')).toHaveLength(1);
    expect(html.split('Standalone paragraph.').length - 1).toBe(1);
  });

  it('004-S04-T2.15 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.15 «Content moves to the slot»: Block 1 has Gone. in the slot, one li in the body, and one .item with kept. Block 2 has All gone. in the slot, no .has-body, no ul, and no .item. Block 3 keeps three li elements, the middle one empty.
    const template =
      '<bf-req><span class="slot-extra">{{slot.extra}}</span>{{#each items}}<span class="item">{{item.body}}</span>{{/each}}{{#if body}}<div class="has-body">{{body}}</div>{{/if}}</bf-req>\n';
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': template,
      [SPEC]: [
        '### One',
        '<!-- bf:req k5my -->',
        '- <!-- bf:#extra -->',
        '  Gone.',
        '- kept',
        '',
        '### Two',
        '<!-- bf:req m2n3 -->',
        '- <!-- bf:#extra -->',
        '  All gone.',
        '',
        '### Three',
        '<!-- bf:req n4c5 -->',
        '- a',
        '-',
        '- b',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const first = withId(page, 'k5my');
    const second = withId(page, 'm2n3');
    const third = withId(page, 'n4c5');
    const firstItems = classed(first, 'item');
    const thirdItems = byTag(named(third, 'has-body'), 'li');

    expect(result.ok).toBe(true);
    expect(textOf(named(first, 'slot-extra'))).toContain('Gone.');
    expect(byTag(named(first, 'has-body'), 'li')).toHaveLength(1);
    expect(textOf(only(byTag(named(first, 'has-body'), 'li'), 'kept li'))).toBe('kept');
    expect(firstItems).toHaveLength(1);
    expect(textOf(at(firstItems, 0, 'item'))).toBe('kept');
    expect(textOf(named(second, 'slot-extra'))).toContain('All gone.');
    expect(classed(second, 'has-body')).toEqual([]);
    expect(byTag(second, 'ul')).toEqual([]);
    expect(classed(second, 'item')).toEqual([]);
    expect(thirdItems).toHaveLength(3);
    expect(textOf(at(thirdItems, 0, 'li'))).toBe('a');
    expect(textOf(at(thirdItems, 1, 'li'))).toBe('');
    expect(textOf(at(thirdItems, 2, 'li'))).toBe('b');
  });

  it('004-S04-T2.16 «Content moves to the slot»', async () => {
    // Test 004-S04-T2.16 «Content moves to the slot»: The req slot has no svg element and holds the SVG source as escaped text in <pre class="html">. The diagram slot holds one live svg element.
    const template = '<bf-req><div class="art">{{slot.art}}</div>{{body}}</bf-req>\n';
    const diagram = '<bf-diagram><div class="art">{{slot.art}}</div>{{body}}</bf-diagram>\n';
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': template,
      'beautifact/themes/default/diagram/default.html': diagram,
      [SPEC]: [
        '### Card',
        '<!-- bf:req k5my -->',
        '<!-- bf:#art -->',
        SVG,
        '',
        '### Flow',
        '<!-- bf:diagram d1a2 -->',
        '<!-- bf:#art -->',
        SVG,
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const req = withId(page, 'k5my');
    const figure = withId(page, 'd1a2');
    const reqSlot = named(req, 'art');
    const diagramSlot = named(figure, 'art');
    const escaped = only(
      byTag(reqSlot, 'pre').filter((element) => attr(element, 'class') === 'html'),
      'html pre',
    );

    expect(result.ok).toBe(true);
    expect(byTag(reqSlot, 'svg')).toEqual([]);
    expect(textOf(escaped)).toBe(SVG);
    expect(html).toContain('&lt;svg onclick=&quot;go()&quot;&gt;&lt;/svg&gt;');
    expect(byTag(diagramSlot, 'svg')).toHaveLength(1);
    expect(contains(diagramSlot, only(byTag(diagramSlot, 'svg'), 'live svg'))).toBe(true);
  });
});

describe('Template guard mutation gaps', () => {
  it('004-S04-T3.1 «Variable between tags is escaped»', async () => {
    // Test 004-S04-T3.1 «Variable between tags is escaped»: ok.html renders <!doctype html> once and unchanged inside <bf-ok>, <p>x&lt;script></p>, <p>1 &lt; 2</p>, and the raw style text a < b c<=d e<0 f<9. It creates no script element from $b. Each broken style file gives one E- line at line 2, text.html gives one at line 2, and all four blocks use default.html.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': NO_DOCTYPE_SHELL,
      'beautifact/themes/default/req/default.html': REQ_PLAIN,
      'beautifact/themes/default/req/ok.html': OK_TEMPLATE,
      'beautifact/themes/default/req/stylevar.html': wrapped('bf-s1', '<style>a<{{$b}}</style>'),
      'beautifact/themes/default/req/colon.html': wrapped('bf-s2', '<style>a<:b</style>'),
      'beautifact/themes/default/req/dot.html': wrapped('bf-s3', '<style>a<.b</style>'),
      'beautifact/themes/default/req/plain.html': '\n< plain\n',
      [SPEC]: [
        '<!-- bf:req/ok k5my $a:x $b:script -->',
        'Ok body.',
        '',
        '<!-- bf:req/stylevar m2n3 $a:x $b:script -->',
        'Style var.',
        '',
        '<!-- bf:req/colon n4c5 $a:x $b:script -->',
        'Colon.',
        '',
        '<!-- bf:req/dot p6d7 $a:x $b:script -->',
        'Dot.',
        '',
        '<!-- bf:req/plain q8e9 $a:x $b:script -->',
        'Plain.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const ok = withId(page, 'k5my');
    const okStart = html.indexOf('<bf-ok');
    const okEnd = html.indexOf('</bf-ok>');
    const style = only(byTag(ok, 'style'), 'style');

    expect(result.ok).toBe(true);
    expect(ok.tag).toBe('bf-ok');
    expect(okStart).toBeGreaterThanOrEqual(0);
    expect(okEnd).toBeGreaterThan(okStart);
    expect(html.split('<!doctype html>').length - 1).toBe(1);
    expect(html.slice(okStart, okEnd)).toContain('<!doctype html>');
    expect(html).toContain('<p>x&lt;script></p>');
    expect(html).toContain('<p>1 &lt; 2</p>');
    expect(rawText(style)).toBe('a < b c<=d e<0 f<9');
    expect(byTag(ok, 'script')).toEqual([]);
    expect(html.slice(okStart, okEnd)).not.toContain('<script');
    oneIssue(result.report, 'req/stylevar.html', 2);
    oneIssue(result.report, 'req/colon.html', 2);
    oneIssue(result.report, 'req/dot.html', 2);
    oneIssue(result.report, 'req/plain.html', 2);
    expect(errors(result.report).filter((line) => line.includes('req/stylevar.html'))).toHaveLength(1);
    expect(errors(result.report).filter((line) => line.includes('req/colon.html'))).toHaveLength(1);
    expect(errors(result.report).filter((line) => line.includes('req/dot.html'))).toHaveLength(1);
    expect(errors(result.report).filter((line) => line.includes('req/plain.html'))).toHaveLength(1);
    expect(byTag(page, 'bf-s1')).toEqual([]);
    expect(byTag(page, 'bf-s2')).toEqual([]);
    expect(byTag(page, 'bf-s3')).toEqual([]);
    expectDefaultFallback(page, 'm2n3', 'Style var.');
    expectDefaultFallback(page, 'n4c5', 'Colon.');
    expectDefaultFallback(page, 'p6d7', 'Dot.');
    expectDefaultFallback(page, 'q8e9', 'Plain.');
  });

  it('004-S04-T3.2 «Unquoted placeholder is an error»', async () => {
    // Test 004-S04-T3.2 «Unquoted placeholder is an error»: Exactly one E- line per file, at line 2 for the first six and line 1 for the last two. Every block uses default.html, and the build finishes.
    const files: Record<string, string> = {
      'beautifact/themes/default/req/default.html': REQ_PLAIN,
      'beautifact/themes/default/req/unquoted.html': wrapped('bf-u1', '<i class=a{{$x}}>t</i>'),
      'beautifact/themes/default/req/dquote.html': wrapped('bf-u2', '<i class=a"b>t</i>'),
      'beautifact/themes/default/req/squote.html': wrapped('bf-u3', "<i class=a'b>t</i>"),
      'beautifact/themes/default/req/equals.html': wrapped('bf-u4', '<i title==a>t</i>'),
      'beautifact/themes/default/req/brace.html': wrapped('bf-u5', '<i title={a}>t</i>'),
      'beautifact/themes/default/req/slash.html': wrapped('bf-u6', '<i title=/>t</i>'),
      'beautifact/themes/default/req/quoted.html': '<bf-x title="a',
      'beautifact/themes/default/req/bare.html': '<bf-x title=a',
    };
    const cases = [
      ['unquoted', 'k5my', 'Unquoted.', 2],
      ['dquote', 'm2n3', 'Dquote.', 2],
      ['squote', 'n4c5', 'Squote.', 2],
      ['equals', 'p6d7', 'Equals.', 2],
      ['brace', 'q8e9', 'Brace.', 2],
      ['slash', 'r1f2', 'Slash.', 2],
      ['quoted', 's3g4', 'Quoted.', 1],
      ['bare', 't5h6', 'Bare.', 1],
    ] as const;
    const project = makeThemeProject(manualConfig('default'), {
      ...files,
      [SPEC]: cases.map(([variation, id, text]) => `<!-- bf:req/${variation} ${id} $x:on -->\n${text}\n`).join('\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));

    expect(result.ok).toBe(true);
    for (const [variation, id, text, lineNo] of cases) {
      oneIssue(result.report, `req/${variation}.html`, lineNo);
      expect(errors(result.report).filter((line) => line.includes(`req/${variation}.html`))).toHaveLength(1);
      expectDefaultFallback(page, id, text);
    }
    expect(byTag(page, 'bf-u1')).toEqual([]);
    expect(byTag(page, 'bf-u2')).toEqual([]);
    expect(byTag(page, 'bf-u3')).toEqual([]);
    expect(byTag(page, 'bf-u4')).toEqual([]);
    expect(byTag(page, 'bf-u5')).toEqual([]);
    expect(byTag(page, 'bf-u6')).toEqual([]);
    expect(byTag(page, 'bf-x')).toEqual([]);
  });

  it('004-S04-T3.3 «Variable and default»', async () => {
    // Test 004-S04-T3.3 «Variable and default»: No E- line. The i element has class="plain", data-e="/x", data-c="d", data-f="neutral", data-g="g", title="b", and the text t.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html':
        '<bf-req><i class=plain data-e=/x data-c = "d" data-f="{{$tone = neutral}}"data-g="g" title=b>t</i>{{body}}</bf-req>\n',
      [SPEC]: parentSource('Body.\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const block = withId(page, 'k5my');
    const open = html.indexOf('<i ');
    const close = html.indexOf('</i>', open);
    const tag = html.slice(open, close);

    expect(result.ok).toBe(true);
    expect(errors(result.report)).toEqual([]);
    expect(block.tag).toBe('bf-req');
    expect(open).toBeGreaterThanOrEqual(0);
    expect(close).toBeGreaterThan(open);
    expect(tag).toContain('>t');
    expect(rawAttr(tag, 'class')).toBe('plain');
    expect(rawAttr(tag, 'data-e')).toBe('/x');
    expect(rawAttr(tag, 'data-c')).toBe('d');
    expect(rawAttr(tag, 'data-f')).toBe('neutral');
    expect(rawAttr(tag, 'data-g')).toBe('g');
    expect(rawAttr(tag, 'title')).toBe('b');
  });

  it('004-S04-T3.4 «Literal braces»', async () => {
    // Test 004-S04-T3.4 «Literal braces»: No E- line, and the root has title="{{ count }} left".
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req title="\\{{ count }} left">{{body}}</bf-req>\n',
      [SPEC]: parentSource('Body.\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const block = withId(page, 'k5my');

    expect(result.ok).toBe(true);
    expect(errors(result.report)).toEqual([]);
    expect(attr(block, 'title')).toBe('{{ count }} left');
    expect(html).toContain('title="{{ count }} left"');
    expect(html).not.toContain('\\{{');
  });

  it('004-S04-T3.5 «Title and body»', async () => {
    // Test 004-S04-T3.5 «Title and body»: No E- line. The page holds <bf-icon name="x"/><b>after</b><br/> (self-closing element with no children, b as a direct sibling of bf-icon, <br> as a sibling, and no stray > text).
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req><bf-icon name="x"/><b>after</b><br/>{{body}}</bf-req>\n',
      [SPEC]: parentSource('Body.\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const block = withId(page, 'k5my');
    const icon = only(childTag(block, 'bf-icon'), 'bf-icon');
    const bold = only(childTag(block, 'b'), 'b');
    const br = only(childTag(block, 'br'), 'br');
    const tags = block.children.flatMap((child) => (child.kind === 'element' ? [child.tag] : []));

    expect(result.ok).toBe(true);
    expect(errors(result.report)).toEqual([]);
    expect(attr(icon, 'name')).toBe('x');
    expect(icon.children).toEqual([]);
    expect(textOf(bold)).toBe('after');
    expect(icon.parent).toBe(block);
    expect(bold.parent).toBe(block);
    expect(br.parent).toBe(block);
    expect(tags.indexOf('bf-icon')).toBeLessThan(tags.indexOf('b'));
    expect(tags.indexOf('b')).toBeLessThan(tags.indexOf('br'));
    expect(block.children.filter((child) => child.kind === 'text' && child.value.includes('>'))).toEqual([]);
    expect(textOf(block)).not.toContain('>');
  });

  it('004-S04-T3.6 «Unquoted placeholder is an error»', async () => {
    // Test 004-S04-T3.6 «Unquoted placeholder is an error»: Exactly one E- line per file at line 2, and every block uses default.html.
    const cases = [
      ['glue', 'k5my', 'Glue.', '<i a{{#if $x}}b{{/if}}>t</i>'],
      ['before', 'm2n3', 'Before.', '<i{{#if $x}} a{{/if}}>t</i>'],
      ['after', 'n4c5', 'After.', '<i {{#if $x}}a{{/if}}b>t</i>'],
      ['elseglue', 'p6d7', 'Else glue.', '<i {{#if $x}}a {{:else}}b{{/if}}c>t</i>'],
      ['elsetrail', 'q8e9', 'Else trail.', '<i {{#if $x}}a{{:else}}b {{/if}}c>t</i>'],
    ] as const;
    const files: Record<string, string> = { 'beautifact/themes/default/req/default.html': REQ_PLAIN };
    for (const [variation, , , tag] of cases) {
      files[`beautifact/themes/default/req/${variation}.html`] = wrapped(`bf-${variation}`, tag);
    }
    const project = makeThemeProject(manualConfig('default'), {
      ...files,
      [SPEC]: cases.map(([variation, id, text]) => `<!-- bf:req/${variation} ${id} $x -->\n${text}\n`).join('\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));

    expect(result.ok).toBe(true);
    for (const [variation, id, text] of cases) {
      oneIssue(result.report, `req/${variation}.html`, 2);
      expect(errors(result.report).filter((line) => line.includes(`req/${variation}.html`))).toHaveLength(1);
      expect(byTag(page, `bf-${variation}`)).toEqual([]);
      expectDefaultFallback(page, id, text);
    }
  });

  it('004-S04-T3.7 «Boolean attribute»', async () => {
    // Test 004-S04-T3.7 «Boolean attribute»: No E- line. With $x, the four i elements have these attributes: none; a; a and c; a and c. Without $x: off; b; b and c; c.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html':
        '<bf-req><i {{#if $x}}{{:else}}off{{/if}}>1</i><i {{#if $x}}a{{ :else }}b{{ /if }}>2</i><i {{#if $x}}a {{:else}}b {{/if}}c>3</i><i {{#if $x}}a {{/if}}c>4</i>{{body}}</bf-req>\n',
      [SPEC]: ['<!-- bf:req k5my $x -->', 'With x.', '', '<!-- bf:req m2n3 -->', 'Without x.', ''].join('\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));
    const withX = byTag(withId(page, 'k5my'), 'i');
    const withoutX = byTag(withId(page, 'm2n3'), 'i');

    expect(result.ok).toBe(true);
    expect(errors(result.report)).toEqual([]);
    expect(withX).toHaveLength(4);
    expect(withoutX).toHaveLength(4);
    expect(attrNames(at(withX, 0, 'with'))).toEqual([]);
    expect(attrNames(at(withX, 1, 'with'))).toEqual(['a']);
    expect(attrNames(at(withX, 2, 'with'))).toEqual(['a', 'c']);
    expect(attrNames(at(withX, 3, 'with'))).toEqual(['a', 'c']);
    expect(attrNames(at(withoutX, 0, 'without'))).toEqual(['off']);
    expect(attrNames(at(withoutX, 1, 'without'))).toEqual(['b']);
    expect(attrNames(at(withoutX, 2, 'without'))).toEqual(['b', 'c']);
    expect(attrNames(at(withoutX, 3, 'without'))).toEqual(['c']);
    expect(textOf(at(withX, 0, 'with'))).toBe('1');
    expect(textOf(at(withoutX, 3, 'without'))).toBe('4');
  });

  it('004-S04-T3.8 «Broken variation falls back»', async () => {
    // Test 004-S04-T3.8 «Broken variation falls back»: Exactly one E- line per file: line 2 for the first three, line 3 for multiline.html, and line 2 for open.html. Every block uses default.html.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ_PLAIN,
      'beautifact/themes/default/req/split.html': wrapped('bf-p1', '<i {{#if $x}}title="a{{:else}}"{{/if}}>t</i>'),
      'beautifact/themes/default/req/cut.html': wrapped('bf-p2', '<i title="{{#if $x}}a" {{/if}}>t</i>'),
      'beautifact/themes/default/req/close.html': wrapped('bf-p3', '<i {{/if}}>t</i>'),
      'beautifact/themes/default/req/multiline.html': '<bf-m>\n<i\ntitle={{$x}}>t</i>\n</bf-m>\n',
      'beautifact/themes/default/req/open.html': '<bf-o>\n<i a\n',
      [SPEC]: [
        '<!-- bf:req/split k5my $x -->',
        'Split.',
        '',
        '<!-- bf:req/cut m2n3 $x -->',
        'Cut.',
        '',
        '<!-- bf:req/close n4c5 $x -->',
        'Close.',
        '',
        '<!-- bf:req/multiline p6d7 $x -->',
        'Multiline.',
        '',
        '<!-- bf:req/open q8e9 $x -->',
        'Open.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const page = parseHtml(pageHtml(project));

    expect(result.ok).toBe(true);
    oneIssue(result.report, 'req/split.html', 2);
    oneIssue(result.report, 'req/cut.html', 2);
    oneIssue(result.report, 'req/close.html', 2);
    oneIssue(result.report, 'req/multiline.html', 3);
    oneIssue(result.report, 'req/open.html', 2);
    expect(errors(result.report).filter((line) => line.includes('req/split.html'))).toHaveLength(1);
    expect(errors(result.report).filter((line) => line.includes('req/cut.html'))).toHaveLength(1);
    expect(errors(result.report).filter((line) => line.includes('req/close.html'))).toHaveLength(1);
    expect(errors(result.report).filter((line) => line.includes('req/multiline.html'))).toHaveLength(1);
    expect(errors(result.report).filter((line) => line.includes('req/open.html'))).toHaveLength(1);
    expect(byTag(page, 'bf-p1')).toEqual([]);
    expect(byTag(page, 'bf-p2')).toEqual([]);
    expect(byTag(page, 'bf-p3')).toEqual([]);
    expect(byTag(page, 'bf-m')).toEqual([]);
    expect(byTag(page, 'bf-o')).toEqual([]);
    expectDefaultFallback(page, 'k5my', 'Split.');
    expectDefaultFallback(page, 'm2n3', 'Cut.');
    expectDefaultFallback(page, 'n4c5', 'Close.');
    expectDefaultFallback(page, 'p6d7', 'Multiline.');
    expectDefaultFallback(page, 'q8e9', 'Open.');
  });
});
