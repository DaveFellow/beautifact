import { describe, expect, it } from 'vitest';
import { exportFeature } from '../../src/index.js';
import { attr, contains, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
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
  oneIssue,
  oneReport,
  only,
  pageHtml,
} from './themes-fixture.js';
import { single } from './themes-shell-support.js';

const DL = '<dl>{{body}}</dl>\n';
const FEATURE = 'beautifact/features/docs-spec.feature';
const SVG = '<svg onclick="go()"></svg>';
const LIST_ITEM =
  '<bf-list>{{#each items}}<div data-name="{{item.name}}"><i>{{item.label}}</i><b>{{item}}</b></div>{{/each}}</bf-list>\n';
const LABEL_LIST =
  '<bf-list>{{#each items}}<div data-name="{{item.name}}"><span class="label">{{item.label}}</span><span class="body">{{item.body}}</span></div>{{/each}}</bf-list>\n';

const URL_LINKS = [
  '<bf-req>',
  '<a href="{{#each items}}https://x.example/{{/each}}{{$url}}">1</a>',
  '<a href="{{#each items}}{{item.name}}https://x.example/{{/each}}{{$url}}">2</a>',
  '<a href="{{#if $a}}https://x.example/{{#each items}}y{{/each}}{{:else}}{{/if}}{{$url}}">3</a>',
  '<a download href="{{$url}}">4</a>',
  '<a/href="{{$url}}">5</a>',
  '<a href="https://x.example/{{#each items}}y{{/each}}{{$slug}}">6</a>',
  '</bf-req>\n',
].join('\n');

const BROKEN_VARIATIONS: Record<string, string> = {
  'beautifact/themes/default/ac/a.html': '<bf-a>\n{{#if title}}{{#each items}}x{{/if}}{{/each}}\n</bf-a>\n',
  'beautifact/themes/default/ac/b.html': '<bf-b>\n{{#each items}}{{#if title}}x{{/each}}{{/if}}\n</bf-b>\n',
  'beautifact/themes/default/ac/c.html': '<bf-c>\n{{#if title}}{{#each items}}x{{:else}}y{{/each}}{{/if}}\n</bf-c>\n',
  'beautifact/themes/default/ac/d.html': '<bf-d>\nx{{/each}}\n</bf-d>\n',
  'beautifact/themes/default/ac/e.html': '<bf-e>\n{{#each items}}</bf-e>{{/each}}</bf-e>\n',
  'beautifact/themes/default/ac/f.html': '<bf-f>\n<i data-a="{{#each items}}x" data-b="y{{/each}}"></i>\n</bf-f>\n',
  'beautifact/themes/default/ac/g.html': '<bf-g>\n<i data-a="{{#if title}}x" data-b="y{{/if}}"></i>\n</bf-g>\n',
  'beautifact/themes/default/ac/h.html': '<bf-h>\n<i {{#if title}}open></i>\n</bf-h>\n',
  'beautifact/themes/default/ac/i.html': '<bf-i></bf-i>\n{{#each items}}x\n',
};

function at(items: readonly HtmlElement[], index: number, label: string): HtmlElement {
  const item = items[index];
  expect(item, `${label} ${String(index)}`).toBeDefined();
  return item as HtmlElement;
}

function hrefCount(html: string): number {
  return html.split('href=""').length - 1;
}

function nestedAcSource(depth: number): string {
  const lines = ['<!-- bf:ac -->'];
  for (let level = 1; level < depth; level += 1) {
    lines.push(`${'  '.repeat(level - 1)}- <!-- bf:ac -->`);
  }
  lines.push(`${'  '.repeat(depth - 1)}- leaf`);
  return `${lines.join('\n')}\n`;
}

function typed(source: string | HtmlElement, type: string): HtmlElement {
  return only(
    descendants(typeof source === 'string' ? parseHtml(source) : source).filter(
      (element) => attr(element, 'data-type') === type,
    ),
    `data-type=${type}`,
  );
}

function listRows(block: HtmlElement): HtmlElement[] {
  const list = block.tag === 'bf-list' ? block : only(byTag(block, 'bf-list'), 'bf-list');
  return childTag(list, 'div');
}

describe('Lists, fields, and the default theme mutation gaps', () => {
  it('004-S03-T4.1 «Item lookup by name»', async () => {
    // Test 004-S03-T4.1 «Item lookup by name»: Build exits 0. Raw page holds href="" exactly five times and never holds javascript:. Link 6 keeps href="https://x.example/a:b".
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': URL_LINKS,
      [SPEC]: '<!-- bf:req $url:"javascript:alert(1)" $slug:a:b -->\nA paragraph with no list.\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    expect(hrefCount(html), 'href="" count').toBe(5);
    expect(html).not.toContain('javascript:');
    expect(html).toContain('href="https://x.example/a:b"');
  });

  it('004-S03-T4.2 «Paired tabs share an id»', async () => {
    // Test 004-S03-T4.2 «Paired tabs share an id»: Build exits 0. Exactly one E- line names each variation file with line 2. No <bf-a to <bf-i appears in the page, and all 9 blocks render as <dl data-type="ac" data-variant="default">. Do not assert the message wording.
    const variations = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] as const;
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/ac/default.html': DL,
      ...BROKEN_VARIATIONS,
      [SPEC]: variations.map((name) => `<!-- bf:ac/${name} -->\nBlock ${name}.\n`).join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const lists = byTag(html, 'dl');

    expect(result.ok).toBe(true);
    for (const name of variations) oneIssue(result.report, `ac/${name}.html`, 2);
    expect(result.report.filter((line) => line.startsWith('E-')), 'E- lines').toHaveLength(9);
    for (const name of variations) {
      expect(html.includes(`<bf-${name}`), `<bf-${name}`).toBe(false);
      expect(byTag(html, `bf-${name}`), `bf-${name}`).toEqual([]);
    }
    expect(lists).toHaveLength(9);
    for (const list of lists) expectTyped(list, 'ac', 'default');
  });

  it('004-S03-T4.3 «Paired tabs share an id»', async () => {
    // Test 004-S03-T4.3 «Paired tabs share an id»: Build exits 0. data-names is exactly given;when;, and both i elements have class="red". No warning names $tone, and exactly one W- line names $absent.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/ac/default.html': DL,
      'beautifact/themes/default/ac/tabs.html':
        '<bf-tabs data-names="{{#each items}}{{item.name}};{{/each}}">{{#each items}}<i class="{{$tone}}">{{$absent}}</i>{{/each}}</bf-tabs>\n',
      [SPEC]: '<!-- bf:ac/tabs $tone:red -->\n- **Given** a\n- **When** b\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const tabs = single(html, 'bf-tabs');
    const marks = childTag(tabs, 'i');

    expect(result.ok).toBe(true);
    expect(attr(tabs, 'data-names')).toBe('given;when;');
    expect(marks).toHaveLength(2);
    expect(attr(at(marks, 0, 'i'), 'class')).toBe('red');
    expect(attr(at(marks, 1, 'i'), 'class')).toBe('red');
    expect(
      result.report.filter((line) => line.startsWith('W-') && names(line, '$tone')),
      'warnings naming $tone',
    ).toEqual([]);
    oneReport(result.report, 'W-', ['$absent']);
    expect(result.report.filter((line) => line.startsWith('W-') && names(line, '$absent'))).toHaveLength(1);
  });

  it('004-S03-T4.4 «Item lookup by name»', async () => {
    // Test 004-S03-T4.4 «Item lookup by name»: Build finishes and exits 0. Decoded data-text values are exactly Bold text and Flow 1 < 2.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req data-text="{{body}}"></bf-req>\n',
      'beautifact/themes/default/diagram/default.html': '<bf-diagram data-text="{{body}}"></bf-diagram>\n',
      [SPEC]: ['<!-- bf:req -->', '- **Bold** text', '', '<!-- bf:diagram -->', '<svg><title>Flow</title></svg> 1 < 2', ''].join(
        '\n',
      ),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    expect(attr(single(html, 'bf-req'), 'data-text')).toBe('Bold text');
    expect(attr(single(html, 'bf-diagram'), 'data-text')).toBe('Flow 1 < 2');
  });

  it('004-S03-T4.5 «Paired tabs share an id»', async () => {
    // Test 004-S03-T4.5 «Paired tabs share an id»: Build finishes within normal test timeout and exits 0. Page holds exactly 28 bf-n elements and the text leaf once.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/ac/default.html':
        '<bf-n>{{#if body}}{{#each items}}{{item}}{{/each}}{{/if}}</bf-n>\n',
      [SPEC]: nestedAcSource(28),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const blocks = byTag(html, 'bf-n');

    expect(result.ok).toBe(true);
    expect(blocks).toHaveLength(28);
    expect(html.split('leaf').length - 1, 'leaf count').toBe(1);
    expect(textOf(parseHtml(html)).split('leaf').length - 1).toBe(1);
  });

  it('004-S03-T4.6 «Requirement card in the default theme»', async () => {
    // Test 004-S03-T4.6 «Requirement card in the default theme»: Both builds exit 0. Each page has exactly one live svg element, inside its diagram block; every other SVG is escaped text. In build 1, both items have data-name="" and empty i. In build 2, the req div text is exactly <svg onclick="go()"></svg>, and the diagram div holds only the live SVG with no extra text.
    const listed = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/ac/default.html': LIST_ITEM,
      'beautifact/themes/default/diagram/default.html': LIST_ITEM,
      [SPEC]: [SVG, '', '<!-- bf:ac -->', `- ${SVG}`, '', '<!-- bf:diagram -->', `- ${SVG}`, ''].join('\n'),
    });
    const missing = makeThemeProject(manualConfig('missing'), {
      [SPEC]: [SVG, '', '<!-- bf:req -->', SVG, '', '<!-- bf:diagram -->', SVG, ''].join('\n'),
    });

    const listedResult = await buildSpec(listed);
    const missingResult = await buildSpec(missing);
    const listedHtml = pageHtml(listed);
    const missingHtml = pageHtml(missing);
    const listedPage = parseHtml(listedHtml);
    const missingPage = parseHtml(missingHtml);

    expect(listedResult.ok).toBe(true);
    expect(missingResult.ok).toBe(true);

    const listedSvg = only(byTag(listedPage, 'svg'), 'listed live svg');
    const listedDiagram = typed(listedPage, 'diagram');
    expect(contains(listedDiagram, listedSvg)).toBe(true);
    expect(listedHtml).toContain('&lt;svg onclick=&quot;go()&quot;&gt;&lt;/svg&gt;');
    const acBlock = typed(listedPage, 'ac');
    const acItem = only(listRows(acBlock), 'ac item');
    const diagramItem = only(listRows(listedDiagram), 'diagram item');
    expect(attr(acItem, 'data-name')).toBe('');
    expect(attr(diagramItem, 'data-name')).toBe('');
    expect(textOf(only(childTag(acItem, 'i'), 'ac i'))).toBe('');
    expect(textOf(only(childTag(diagramItem, 'i'), 'diagram i'))).toBe('');
    expect(byTag(acBlock, 'svg')).toEqual([]);
    expect(textOf(acBlock)).toContain(SVG);

    const missingSvg = only(byTag(missingPage, 'svg'), 'missing live svg');
    const missingDiagram = typed(missingPage, 'diagram');
    const missingReq = typed(missingPage, 'req');
    expect(missingDiagram.tag).toBe('div');
    expect(missingReq.tag).toBe('div');
    expect(contains(missingDiagram, missingSvg)).toBe(true);
    expect(textOf(missingReq)).toBe(SVG);
    expect(byTag(missingReq, 'svg')).toEqual([]);
    expect(textOf(missingDiagram)).toBe('');
    expect(missingDiagram.children.filter((child) => child.kind === 'element').map((child) => child.tag)).toEqual(['svg']);
    expect(missingHtml).toContain('&lt;svg onclick=&quot;go()&quot;&gt;&lt;/svg&gt;');
  });

  it('004-S03-T4.7 «Bold label»', async () => {
    // Test 004-S03-T4.7 «Bold label»: Build exits 0 with no warnings. (1) Empty name/label, body Export the spec file; (2) empty name/label, body **Unclosed label; (3) name a, label A, body first option; (4) name owner, label Owner, body : Alice Smith; (5) name then, body holds it builds followed by <ul><li>detail one</li><li>detail two</li></ul>; (6) name notes, label Notes, body is <ul><li>one</li><li>two</li></ul>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/ac/default.html': LABEL_LIST,
      [SPEC]: [
        '<!-- bf:ac -->',
        '- Export the **spec** file',
        '- **Unclosed label',
        '- **A** first option',
        '- **Owner**: Alice Smith',
        '- **Then** it builds',
        '  - detail one',
        '  - detail two',
        '- Notes',
        '  - one',
        '  - two',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const rows = childTag(single(html, 'bf-list'), 'div');

    expect(result.ok).toBe(true);
    expectClean(result.report);
    expect(rows).toHaveLength(6);

    const first = at(rows, 0, 'item');
    expect(attr(first, 'data-name')).toBe('');
    expect(textOf(spanLabel(first))).toBe('');
    expect(textOf(spanBody(first))).toBe('Export the spec file');

    const second = at(rows, 1, 'item');
    expect(attr(second, 'data-name')).toBe('');
    expect(textOf(spanLabel(second))).toBe('');
    expect(textOf(spanBody(second))).toBe('**Unclosed label');

    const third = at(rows, 2, 'item');
    expect(attr(third, 'data-name')).toBe('a');
    expect(textOf(spanLabel(third))).toBe('A');
    expect(textOf(spanBody(third))).toBe('first option');

    const fourth = at(rows, 3, 'item');
    expect(attr(fourth, 'data-name')).toBe('owner');
    expect(textOf(spanLabel(fourth))).toBe('Owner');
    expect(textOf(spanBody(fourth))).toBe(': Alice Smith');

    const fifth = at(rows, 4, 'item');
    const fifthBody = spanBody(fifth);
    expect(attr(fifth, 'data-name')).toBe('then');
    expect(textOf(fifthBody)).toContain('it builds');
    expect(textOf(fifthBody).indexOf('it builds')).toBeLessThan(textOf(fifthBody).indexOf('detail one'));
    const fifthList = only(childTag(fifthBody, 'ul'), 'then nested list');
    expect(childTag(fifthList, 'li').map((item) => textOf(item))).toEqual(['detail one', 'detail two']);

    const sixth = at(rows, 5, 'item');
    const sixthBody = spanBody(sixth);
    expect(attr(sixth, 'data-name')).toBe('notes');
    expect(textOf(spanLabel(sixth))).toBe('Notes');
    const sixthList = only(childTag(sixthBody, 'ul'), 'notes nested list');
    expect(childTag(sixthList, 'li').map((item) => textOf(item))).toEqual(['one', 'two']);
    expect(textOf(sixthBody)).toBe('one two');
  });

  it('004-S03-T4.8 «Given When two Then and But»', async () => {
    // Test 004-S03-T4.8 «Given When two Then and But»: Command exits 0. beautifact/features/docs-spec.feature is exactly Feature: docs-spec\n\n  Scenario: Export\n    Given a config\n    Then it builds\n.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/ac/default.html': DL,
      'beautifact/themes/default/check/default.html': '<section>{{body}}</section>\n',
      [SPEC]: [
        '#### Scenario: Export',
        '<!-- bf:ac -->',
        '- **GIVEN** a config',
        '- **Owner** Alice',
        '- When',
        '  two-line step',
        '- Plain item',
        '- **Then** it builds',
        '',
        'A paragraph after the first list.',
        '',
        '- **But** ignored',
        '',
        '### Checklist',
        '<!-- bf:check -->',
        '- **Given** a file',
        '- **Then** it passes',
        '',
      ].join('\n'),
    });

    const result = await exportFeature({ root: project.root, file: SPEC });
    const feature = project.text(FEATURE);

    expect(result.ok).not.toBe(false);
    expect(feature, FEATURE).toBe('Feature: docs-spec\n\n  Scenario: Export\n    Given a config\n    Then it builds\n');
  });
});

function spanLabel(row: HtmlElement): HtmlElement {
  return only(
    childTag(row, 'span').filter((element) => attr(element, 'class') === 'label'),
    'label',
  );
}

function spanBody(row: HtmlElement): HtmlElement {
  return only(
    childTag(row, 'span').filter((element) => attr(element, 'class') === 'body'),
    'body',
  );
}
