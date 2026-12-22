import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ancestors, attr, classes, contains, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectClean,
  expectTyped,
  makeThemeProject,
  manualConfig,
  only,
  pageHtml,
  scriptSource,
  withId,
} from './themes-fixture.js';
import { seedShippedDefaultTheme, shippedDefaultThemeDir } from './themes-loops-support.js';
import { expectCleanBesidesHeading } from './themes-shell-support.js';

const SHELL =
  '<!doctype html><html><head><title>{{page.title}}</title></head><body>{{page.content}}</body></html>\n';
const DL = '<dl>{{body}}</dl>\n';
const LIST =
  '<bf-list>{{#each items}}<div data-name="{{item.name}}"><span class="whole">{{item}}</span><span class="label">{{item.label}}</span><span class="body">{{item.body}}</span></div>{{/each}}</bf-list>\n';
const TABS =
  '<bf-tabs>{{#each items}}<bf-tab panel="{{id}}" data-i="{{index}}">{{item.label}}</bf-tab>{{/each}}{{#each items}}<bf-tab-panel name="{{id}}">{{item.body}}</bf-tab-panel>{{/each}}</bf-tabs>\n';

const SHIPPED_FILES = [
  'theme.html',
  'req/default.html',
  'ac/default.html',
  'sec/default.html',
  'steps/default.html',
  'diagram/default.html',
] as const;

interface FieldRow {
  name: string;
  label: string;
  body: string;
}

function at(items: readonly HtmlElement[], index: number, label: string): HtmlElement {
  const item = items[index];
  expect(item, `${label} ${String(index)}`).toBeDefined();
  return item as HtmlElement;
}

function classed(root: HtmlElement, className: string): HtmlElement[] {
  return descendants(root).filter((element) => classes(element).includes(className));
}

function named(root: HtmlElement, className: string): HtmlElement {
  return only(classed(root, className), `.${className}`);
}

function block(source: string | HtmlElement, id: string, tag: string): HtmlElement {
  const element = withId(source, id);
  expect(element.tag, id).toBe(tag);
  return element;
}

function fieldsOf(element: HtmlElement): HtmlElement[] {
  return childTag(element, 'div').filter((child) => attr(child, 'data-field') !== undefined);
}

function expectFields(element: HtmlElement, rows: readonly FieldRow[]): void {
  const fields = fieldsOf(element);
  expect(fields, 'data-field children').toHaveLength(rows.length);
  rows.forEach((row, index) => {
    const field = at(fields, index, 'field');
    expect(attr(field, 'data-field'), `field ${String(index)}`).toBe(row.name);
    expect(textOfDt(field), `dt ${row.name}`).toBe(row.label);
    expect(textOfDd(field), `dd ${row.name}`).toBe(row.body);
  });
}

function textOfDt(field: HtmlElement): string {
  return textOf(only(childTag(field, 'dt'), 'dt'));
}

function textOfDd(field: HtmlElement): string {
  return textOf(only(childTag(field, 'dd'), 'dd'));
}

function issueLines(report: readonly string[], file: string): string[] {
  return report.filter((line) => line.startsWith('E-') && line.includes(file));
}

function reportMessage(line: string, file: string, lineNo: number): string {
  const marker = `${file}:${String(lineNo)}`;
  const at = line.indexOf(marker);
  return at < 0 ? line : line.slice(at + marker.length);
}

function expectIssueAt(report: readonly string[], file: string, lineNo: number, message?: RegExp): void {
  const lines = issueLines(report, file);
  expect(lines, file).toHaveLength(1);
  const line = lines[0] ?? '';
  expect(line, `${file} line`).toContain(`${file}:${String(lineNo)}`);
  if (message !== undefined) expect(reportMessage(line, file, lineNo), `${file} message`).toMatch(message);
}

function defaultProject(source: string) {
  const project = makeThemeProject(manualConfig('default'), { [SPEC]: source });
  seedShippedDefaultTheme(project);
  return project;
}

function expectShippedDescriptions(): void {
  for (const relative of SHIPPED_FILES) {
    const full = join(shippedDefaultThemeDir, relative);
    const present = existsSync(full);
    expect(present, `themes/default/${relative} exists`).toBe(true);
    if (!relative.endsWith('/default.html') || !present) continue;
    const source = readFileSync(full, 'utf8');
    const trimmed = source.trimStart();
    expect(trimmed.startsWith('<!--'), `${relative} begins with a metadata comment`).toBe(true);
    const end = trimmed.indexOf('-->');
    expect(end, `${relative} metadata comment closes`).toBeGreaterThan(3);
    const comment = trimmed.slice(0, end);
    const descriptions = comment
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('description:'));
    expect(descriptions, `${relative} description`).toHaveLength(1);
    const value = (descriptions[0] ?? '').slice('description:'.length).trim();
    expect(value, `${relative} description text`).not.toBe('');
  }
}

describe('Template loops', () => {
  it('004-S03-T1.1 «Paired tabs share an id»', async () => {
    // Test 004-S03-T1.1 «Paired tabs share an id»: Build exits 0 with no warnings or errors; in beautifact/docs/docs/spec.html, <bf-tabs id="k5my" data-type="ac" data-variant="tabs" data-route="k5my"> holds two <bf-tab> elements (panel="k5my-1" data-i="1" with text Given, and panel="k5my-2" data-i="2" with text When) followed by two <bf-tab-panel> elements (name="k5my-1" with text a config, and name="k5my-2" with text the user runs bf build).
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/ac/default.html': DL,
      'beautifact/themes/default/ac/tabs.html': TABS,
      [SPEC]: '<!-- bf:ac/tabs k5my -->\n- **Given** a config\n- **When** the user runs bf build\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const tabs = block(html, 'k5my', 'bf-tabs');

    expectTyped(tabs, 'ac', 'tabs');
    expect(attr(tabs, 'data-route')).toBe('k5my');
    const tabElements = childTag(tabs, 'bf-tab');
    const panels = childTag(tabs, 'bf-tab-panel');
    expect(tabElements).toHaveLength(2);
    expect(panels).toHaveLength(2);
    expect(childTag(tabs, 'bf-tab').map((tab) => attr(tab, 'panel'))).toEqual(['k5my-1', 'k5my-2']);
    expect(at(tabElements, 0, 'bf-tab').attrs.get('data-i')).toBe('1');
    expect(textOf(at(tabElements, 0, 'bf-tab'))).toBe('Given');
    expect(at(tabElements, 1, 'bf-tab').attrs.get('data-i')).toBe('2');
    expect(textOf(at(tabElements, 1, 'bf-tab'))).toBe('When');
    expect(attr(at(panels, 0, 'bf-tab-panel'), 'name')).toBe('k5my-1');
    expect(textOf(at(panels, 0, 'bf-tab-panel'))).toBe('a config');
    expect(attr(at(panels, 1, 'bf-tab-panel'), 'name')).toBe('k5my-2');
    expect(textOf(at(panels, 1, 'bf-tab-panel'))).toBe('the user runs bf build');
    const tags = tabs.children.flatMap((child) => (child.kind === 'element' ? [child.tag] : []));
    expect(tags).toEqual(['bf-tab', 'bf-tab', 'bf-tab-panel', 'bf-tab-panel']);
    expectClean(result.report);
  });

  it('004-S03-T1.2 «Paired tabs share an id»', async () => {
    // Test 004-S03-T1.2 «Paired tabs share an id»: Build exits 0 with no warnings; block 1 has data-route="line-2" and exactly two <bf-tab>/<bf-tab-panel> pairs (line-2-1 with 1:given/alpha and line-2-2 with 2:when/beta, ignoring the second list); nested block 2 (hint on line 15, no data-route attribute) has exactly two <bf-tab>/<bf-tab-panel> pairs (line-15-1 with 1:first/one and line-15-2 with 2:second/two).
    const source = [
      '## First',
      '<!-- bf:ac/tabs -->',
      'Intro.',
      '',
      '- **Given** alpha',
      '- **When** beta',
      '',
      'Second paragraph.',
      '',
      '- **Then** ignored',
      '',
      '## Outer',
      '<!-- bf:sec s1a2 -->',
      '',
      '<!-- bf:ac/tabs -->',
      '1. **First** one',
      '2. **Second** two',
      '',
    ].join('\n');
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/sec/default.html': '<section><h2>{{title}}</h2>{{body}}</section>\n',
      'beautifact/themes/default/ac/tabs.html':
        '<bf-tabs>{{#each items}}<bf-tab panel="{{id}}">{{index}}:{{item.name}}</bf-tab>{{/each}}{{#each items}}<bf-tab-panel name="{{id}}">{{item.body}}</bf-tab-panel>{{/each}}</bf-tabs>\n',
      [SPEC]: source,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const groups = byTag(html, 'bf-tabs');
    expect(groups).toHaveLength(2);
    const top = at(groups, 0, 'bf-tabs');
    const nested = at(groups, 1, 'bf-tabs');
    expect(attr(top, 'data-route')).toBe('line-2');
    expect(attr(nested, 'data-route')).toBeUndefined();
    expect(textOf(top)).not.toContain('ignored');
    expectPairs(top, [
      { id: 'line-2-1', tab: '1:given', body: 'alpha' },
      { id: 'line-2-2', tab: '2:when', body: 'beta' },
    ]);
    expectPairs(nested, [
      { id: 'line-15-1', tab: '1:first', body: 'one' },
      { id: 'line-15-2', tab: '2:second', body: 'two' },
    ]);
    expectClean(result.report);
  });

  it('004-S03-T1.3 «Bold label»', async () => {
    // Test 004-S03-T1.3 «Bold label»: Build exits 0 with no warnings; item 1 has data-name="when", .label text When, .body text the user runs bf build, and .whole holding <strong>When</strong> the user runs bf build; item 2 has data-name="then", .label text Then, and .body holding login is blocked and <code>bf</code> shows a <strong>timer</strong>; item 3 has data-name="owner", .label text OWNER, and .body text Alice.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/ac/default.html': LIST,
      [SPEC]: [
        '<!-- bf:ac -->',
        '- **When** the user runs bf build',
        '- **Then** login is blocked and `bf` shows a **timer**',
        '- **OWNER** Alice',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const list = only(byTag(html, 'bf-list'), 'bf-list');
    const rows = childTag(list, 'div');
    expect(rows).toHaveLength(3);
    const first = at(rows, 0, 'item');
    const second = at(rows, 1, 'item');
    const third = at(rows, 2, 'item');
    expect(attr(first, 'data-name')).toBe('when');
    expect(textOf(named(first, 'label'))).toBe('When');
    expect(textOf(named(first, 'body'))).toBe('the user runs bf build');
    const whole = named(first, 'whole');
    expect(textOf(only(childTag(whole, 'strong'), 'strong'))).toBe('When');
    expect(textOf(whole)).toBe('When the user runs bf build');
    expect(attr(second, 'data-name')).toBe('then');
    expect(textOf(named(second, 'label'))).toBe('Then');
    const body = named(second, 'body');
    expect(textOf(only(childTag(body, 'code'), 'code'))).toBe('bf');
    expect(textOf(only(childTag(body, 'strong'), 'strong'))).toBe('timer');
    expect(textOf(body)).toBe('login is blocked and bf shows a timer');
    expect(attr(third, 'data-name')).toBe('owner');
    expect(textOf(named(third, 'label'))).toBe('OWNER');
    expect(textOf(named(third, 'body'))).toBe('Alice');
    expectClean(result.report);
  });

  it('004-S03-T1.4 «Two-line item»', async () => {
    // Test 004-S03-T1.4 «Two-line item»: Build exits 0 with no warnings; item 1 has data-name="given", <dt> text Given, and <dd> text A config with two types.; item 2 has data-name="notes", <dt> text Notes, and <dd> holding Line one with <code>code</code>. and Line two.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/ac/default.html':
        '<bf-list>{{#each items}}<div data-name="{{item.name}}"><dt>{{item.label}}</dt><dd>{{item.body}}</dd></div>{{/each}}</bf-list>\n',
      [SPEC]: ['<!-- bf:ac -->', '- Given', '  A config with two types.', '- Notes', '  Line one with `code`.', '  Line two.', ''].join(
        '\n',
      ),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const rows = childTag(only(byTag(html, 'bf-list'), 'bf-list'), 'div');
    expect(rows).toHaveLength(2);
    const first = at(rows, 0, 'item');
    const second = at(rows, 1, 'item');
    expect(attr(first, 'data-name')).toBe('given');
    expect(textOf(only(childTag(first, 'dt'), 'dt'))).toBe('Given');
    expect(textOf(only(childTag(first, 'dd'), 'dd'))).toBe('A config with two types.');
    expect(attr(second, 'data-name')).toBe('notes');
    expect(textOf(only(childTag(second, 'dt'), 'dt'))).toBe('Notes');
    const notes = only(childTag(second, 'dd'), 'dd');
    expect(html).toContain('Line one with <code>code</code>.');
    expect(textOf(notes)).toContain('Line two.');
    expect(textOf(only(byTag(notes, 'code'), 'code'))).toBe('code');
    expectClean(result.report);
  });

  it('004-S03-T1.5 «One-line item»', async () => {
    // Test 004-S03-T1.5 «One-line item»: Build exits 0 with no warnings; item 1 has data-name="", empty .label, .body text Export the spec, and .whole text Export the spec; item 2 has data-name="", empty .label, and .body text Handle $& and $' safely (literal $& and $' preserved).
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/ac/default.html': LIST,
      [SPEC]: ['<!-- bf:ac -->', '- Export the spec', "- Handle $& and $' safely", ''].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const rows = childTag(only(byTag(html, 'bf-list'), 'bf-list'), 'div');
    expect(rows).toHaveLength(2);
    const first = at(rows, 0, 'item');
    const second = at(rows, 1, 'item');
    expect(attr(first, 'data-name')).toBe('');
    expect(textOf(named(first, 'label'))).toBe('');
    expect(textOf(named(first, 'body'))).toBe('Export the spec');
    expect(textOf(named(first, 'whole'))).toBe('Export the spec');
    expect(attr(second, 'data-name')).toBe('');
    expect(textOf(named(second, 'label'))).toBe('');
    expect(textOf(named(second, 'body'))).toBe("Handle $& and $' safely");
    expect(html).toContain('Handle $&amp; and $&#39; safely');
    expectClean(result.report);
  });

  it('004-S03-T1.6 «Item lookup by name»', async () => {
    // Test 004-S03-T1.6 «Item lookup by name»: Build exits 0 with no warnings; block 1 renders .when text the user runs it, .then text first outcome (first match only), empty .miss (no warning for missing but), .note text From two lines., <ul> with 5 <li> items (1:given, 2:when, 3:then, 4:then, 5:notes), and no .empty or .none; block 2 renders .empty text No items, <span class="none">0</span>, and no <ul> or <li>.
    const summary =
      '<bf-summary>{{#if items}}<p class="when">{{items.when}}</p><p class="then">{{items.then}}</p><p class="miss">{{items.but}}</p><p class="note">{{items.notes}}</p><ul>{{#each items}}<li>{{index}}:{{item.name}}</li>{{/each}}</ul>{{:else}}<p class="empty">No items</p>{{/if}}{{#if !items}}<span class="none">0</span>{{/if}}</bf-summary>\n';
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/ac/default.html': DL,
      'beautifact/themes/default/ac/summary.html': summary,
      [SPEC]: [
        '<!-- bf:ac/summary -->',
        '- **Given** a config',
        '- **WHEN** the user runs it',
        '- **Then** first outcome',
        '- **Then** second outcome',
        '- Notes',
        '  From two lines.',
        '',
        '<!-- bf:ac/summary -->',
        'Just a paragraph, no list.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const blocks = byTag(html, 'bf-summary');
    expect(blocks).toHaveLength(2);
    const first = at(blocks, 0, 'bf-summary');
    const second = at(blocks, 1, 'bf-summary');
    expect(textOf(named(first, 'when'))).toBe('the user runs it');
    expect(textOf(named(first, 'then'))).toBe('first outcome');
    expect(textOf(named(first, 'miss'))).toBe('');
    expect(textOf(named(first, 'note'))).toBe('From two lines.');
    expect(childTag(only(byTag(first, 'ul'), 'ul'), 'li').map((item) => textOf(item))).toEqual([
      '1:given',
      '2:when',
      '3:then',
      '4:then',
      '5:notes',
    ]);
    expect(classed(first, 'empty')).toEqual([]);
    expect(classed(first, 'none')).toEqual([]);
    expect(textOf(named(second, 'empty'))).toBe('No items');
    expect(textOf(only(childTag(second, 'span'), 'span.none'))).toBe('0');
    expect(named(second, 'none').tag).toBe('span');
    expect(byTag(second, 'ul')).toEqual([]);
    expect(byTag(second, 'li')).toEqual([]);
    expectClean(result.report);
  });

  it('004-S03-T1.7 «Item lookup by name»', async () => {
    // Test 004-S03-T1.7 «Item lookup by name»: Build exits 0; in beautifact/docs/docs/spec.html, <bf-sec> contains no <script> or <img> element and no element gains an onclick or onerror attribute; <bf-sec> decoded data-when is plain text run bf & <script>alert(1)</script> "x" onclick="evil()" (no <code> tags, quotes escaped in raw HTML); .lookup holds <code>bf</code> and escaped <script> text; .badlink has href="" while .goodlink has href="https://ok.example/spec"; row 2's .rowurl has href="", row 3's .rowurl has href="https://ok.example/spec", and row 4 escapes quotes and angle brackets in data-label, data-name, data-body, and data-whole.
    const template = [
      '<bf-sec data-when="{{items.when}}">',
      '<div class="lookup">{{items.when}}</div>',
      '<a class="badlink" href="{{items.badurl}}">bad</a>',
      '<a class="goodlink" href="{{items.goodurl}}">good</a>',
      '{{#each items}}<div class="row" data-label="{{item.label}}" data-name="{{item.name}}" data-body="{{item.body}}" data-whole="{{item}}">',
      '<span class="l">{{item.label}}</span><span class="b">{{item.body}}</span><a class="rowurl" href="{{item.body}}">u</a>',
      '</div>{{/each}}</bf-sec>\n',
    ].join('');
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/ac/default.html': DL,
      'beautifact/themes/default/ac/sec.html': template,
      [SPEC]: [
        '<!-- bf:ac/sec -->',
        '- **When** run `bf` & <script>alert(1)</script> "x" onclick="evil()"',
        '- **Badurl** javascript:alert(1)',
        '- **Goodurl** https://ok.example/spec',
        '- **A" onclick="x** <img src=x onerror=alert(1)>',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const sec = only(byTag(html, 'bf-sec'), 'bf-sec');
    expect(byTag(sec, 'script')).toEqual([]);
    expect(byTag(sec, 'img')).toEqual([]);
    for (const element of [sec, ...descendants(sec)]) {
      expect(element.attrs.has('onclick'), `${element.tag} onclick`).toBe(false);
      expect(element.attrs.has('onerror'), `${element.tag} onerror`).toBe(false);
    }
    expect(attr(sec, 'data-when')).toBe('run bf & <script>alert(1)</script> "x" onclick="evil()"');
    expect(html).toContain(
      'data-when="run bf &amp; &lt;script&gt;alert(1)&lt;/script&gt; &quot;x&quot; onclick=&quot;evil()&quot;"',
    );
    expect(html).not.toContain('<code>bf</code> "x"');
    const lookup = named(sec, 'lookup');
    expect(textOf(only(childTag(lookup, 'code'), 'code'))).toBe('bf');
    expect(byTag(lookup, 'script')).toEqual([]);
    expect(html).toContain('run <code>bf</code> &amp; &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(attr(named(sec, 'badlink'), 'href')).toBe('');
    expect(attr(named(sec, 'goodlink'), 'href')).toBe('https://ok.example/spec');
    expect(html).not.toContain('href="javascript:');
    const rows = classed(sec, 'row');
    expect(rows).toHaveLength(4);
    const bad = at(rows, 1, 'row');
    const good = at(rows, 2, 'row');
    const quoted = at(rows, 3, 'row');
    expect(attr(named(bad, 'rowurl'), 'href')).toBe('');
    expect(attr(named(good, 'rowurl'), 'href')).toBe('https://ok.example/spec');
    expect(attr(quoted, 'data-label')).toBe('A" onclick="x');
    expect(attr(quoted, 'data-name')).toBe('a" onclick="x');
    expect(attr(quoted, 'data-body')).toBe('<img src=x onerror=alert(1)>');
    expect(attr(quoted, 'data-whole')).toContain('A" onclick="x');
    expect(attr(quoted, 'data-whole')).toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('data-label="A&quot; onclick=&quot;x"');
    expect(html).toContain('data-name="a&quot; onclick=&quot;x"');
    expect(html).toContain('data-body="&lt;img src=x onerror=alert(1)&gt;"');
    const wholes = [...html.matchAll(/data-whole="([^"]*)"/g)].map((match) => match[1] ?? '');
    const escapedWhole = wholes.find((value) => value.includes('&lt;img'));
    expect(escapedWhole, 'escaped data-whole').toBeDefined();
    expect(escapedWhole ?? '').toContain('&quot;');
    expect(escapedWhole ?? '').not.toContain('<');
    expect(result.ok).toBe(true);
  });

  it('004-S03-T1.8 «Paired tabs share an id»', async () => {
    // Test 004-S03-T1.8 «Paired tabs share an id»: Build exits 0; stdout prints exactly one E- report line each for ac/nested.html line 3 (not repeated), ac/unclosed.html line 2, ac/badtarget.html line 2, ac/outside.html line 2, and ac/badlookup.html line 2; none of <bf-a>..<bf-e> appear in beautifact/docs/docs/spec.html, and all six blocks fall back to <dl data-type="ac" data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html': SHELL,
      'beautifact/themes/default/ac/default.html': DL,
      'beautifact/themes/default/ac/nested.html':
        '<bf-a>\n{{#each items}}\n{{#each items}}{{item}}{{/each}}\n{{/each}}\n</bf-a>',
      'beautifact/themes/default/ac/unclosed.html': '<bf-b>\n{{#each items}}{{item}}\n</bf-b>',
      'beautifact/themes/default/ac/badtarget.html': '<bf-c>\n{{#each other}}{{item}}{{/each}}\n</bf-c>',
      'beautifact/themes/default/ac/outside.html': '<bf-d>\n<span>{{item.label}}</span>\n</bf-d>',
      'beautifact/themes/default/ac/badlookup.html': '<bf-e>\n<span>{{items.1bad}}</span>\n</bf-e>',
      [SPEC]: [
        '<!-- bf:ac/nested -->',
        'One.',
        '',
        '<!-- bf:ac/nested -->',
        'Two.',
        '',
        '<!-- bf:ac/unclosed -->',
        'Three.',
        '',
        '<!-- bf:ac/badtarget -->',
        'Four.',
        '',
        '<!-- bf:ac/outside -->',
        'Five.',
        '',
        '<!-- bf:ac/badlookup -->',
        'Six.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const errors = result.report.filter((line) => line.startsWith('E-'));
    expect(errors, 'E- lines').toHaveLength(5);
    expectIssueAt(result.report, 'ac/nested.html', 3, /loop inside a loop/);
    expect(issueLines(result.report, 'ac/nested.html')[0] ?? '').not.toContain('ac/nested.html:2');
    // `{{item}}` inside the loop is valid, so the report names the unclosed loop on line 2.
    expectIssueAt(result.report, 'ac/unclosed.html', 2, /unclosed/);
    expect(reportMessage(issueLines(result.report, 'ac/unclosed.html')[0] ?? '', 'ac/unclosed.html', 2)).not.toMatch(
      /unknown placeholder/,
    );
    expectIssueAt(result.report, 'ac/badtarget.html', 2, /each/i);
    // A loop placeholder outside a loop is misplaced, not an unknown placeholder.
    expectIssueAt(result.report, 'ac/outside.html', 2);
    expect(reportMessage(issueLines(result.report, 'ac/outside.html')[0] ?? '', 'ac/outside.html', 2)).not.toMatch(
      /unknown placeholder/,
    );
    expectIssueAt(result.report, 'ac/badlookup.html', 2);
    for (const tag of ['bf-a', 'bf-b', 'bf-c', 'bf-d', 'bf-e']) {
      expect(byTag(html, tag), tag).toEqual([]);
      expect(html.includes(`<${tag}`), `<${tag}`).toBe(false);
    }
    const lists = byTag(html, 'dl');
    expect(lists).toHaveLength(6);
    for (const list of lists) expectTyped(list, 'ac', 'default');
  });
});

function expectPairs(group: HtmlElement, pairs: readonly { id: string; tab: string; body: string }[]): void {
  const tabs = childTag(group, 'bf-tab');
  const panels = childTag(group, 'bf-tab-panel');
  expect(tabs).toHaveLength(pairs.length);
  expect(panels).toHaveLength(pairs.length);
  pairs.forEach((pair, index) => {
    const tab = at(tabs, index, 'bf-tab');
    const panel = at(panels, index, 'bf-tab-panel');
    expect(attr(tab, 'panel')).toBe(pair.id);
    expect(textOf(tab)).toBe(pair.tab);
    expect(attr(panel, 'name')).toBe(pair.id);
    expect(textOf(panel)).toBe(pair.body);
  });
}

describe('Default theme', () => {
  it('004-S03-T2.1 «Acceptance block in the default theme»', async () => {
    // Test 004-S03-T2.1 «Acceptance block in the default theme»: Build exits 0 with no warnings; beautifact/docs/docs/spec.html holds <dl id="a1b2" data-type="ac" data-variant="default" data-route="a1b2"> containing <div data-field="given"><dt>Given</dt><dd>a config</dd></div> followed by <div data-field="when"><dt>When</dt><dd>the user runs bf build</dd></div>.
    const project = defaultProject(
      ['#### Scenario: Build spec', '<!-- bf:ac a1b2 -->', '- **Given** a config', '- **When** the user runs bf build', ''].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const dl = block(html, 'a1b2', 'dl');
    expectTyped(dl, 'ac', 'default');
    expect(attr(dl, 'data-route')).toBe('a1b2');
    expectFields(dl, [
      { name: 'given', label: 'Given', body: 'a config' },
      { name: 'when', label: 'When', body: 'the user runs bf build' },
    ]);
    expectClean(result.report);
  });

  it('004-S03-T2.2 «Requirement card in the default theme»', async () => {
    // Test 004-S03-T2.2 «Requirement card in the default theme»: Build exits 0 with no warnings; block 1 renders as <article class="card" id="k5my" data-type="req" data-variant="default" data-route="k5my"> holding <h3>Export the spec</h3> and <p>The user runs bf export.</p>; block 2 renders as <article class="card" data-type="req" data-variant="default" ...> holding <p>Standalone requirement.</p> with no empty <h3></h3>.
    const project = defaultProject(
      [
        '### Export the spec',
        '<!-- bf:req k5my -->',
        'The user runs bf export.',
        '',
        '<!-- bf:req -->',
        'Standalone requirement.',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const card = block(html, 'k5my', 'article');
    expect(classes(card)).toContain('card');
    expectTyped(card, 'req', 'default');
    expect(attr(card, 'data-route')).toBe('k5my');
    expect(childTag(card, 'h3')).toHaveLength(1);
    expect(textOf(only(childTag(card, 'h3'), 'h3'))).toBe('Export the spec');
    expect(textOf(only(childTag(card, 'p'), 'p'))).toBe('The user runs bf export.');
    const articles = byTag(html, 'article');
    expect(articles).toHaveLength(2);
    const standalone = only(
      articles.filter((element) => attr(element, 'id') === undefined),
      'standalone article',
    );
    expect(classes(standalone)).toContain('card');
    expectTyped(standalone, 'req', 'default');
    expect(childTag(standalone, 'h3')).toEqual([]);
    expect(textOf(only(childTag(standalone, 'p'), 'p'))).toBe('Standalone requirement.');
    expect(html).not.toContain('<h3></h3>');
    expectClean(result.report);
  });

  it('004-S03-T2.3 «Requirement card in the default theme»', async () => {
    // Test 004-S03-T2.3 «Requirement card in the default theme»: All 6 files exist in themes/default/, and each of the 5 default.html files begins with a metadata comment containing a non-empty one-line description: entry; build exits 0 with no warnings or errors; in beautifact/docs/docs/spec.html, <section id="s1a2" data-type="sec" data-variant="default" data-route="s1a2"> holds <h2>Auth</h2> and nests <article class="card" id="r1a2" data-type="req"> (holding <dl id="a1a2" data-type="ac"> with given and when fields), <ol id="t1a2" data-type="steps" data-variant="default"> holding <li>Add form</li> and <li>Check password</li>, and <figure id="d1a2" data-type="diagram" data-variant="default"> holding <figcaption>Flow</figcaption> and <pre class="mermaid"> with text graph TD; A-->B (no <code> inside); none of the 5 metadata comments or description: lines appear in beautifact/docs/docs/spec.html.
    expectShippedDescriptions();
    const project = defaultProject(
      [
        '## Auth',
        '<!-- bf:sec s1a2 -->',
        '',
        '### Login',
        '<!-- bf:req r1a2 -->',
        'Users sign in.',
        '',
        '<!-- bf:ac a1a2 -->',
        '- **Given** an account',
        '- **When** they sign in',
        '',
        '### Tasks',
        '<!-- bf:steps t1a2 -->',
        '1. Add form',
        '2. Check password',
        '',
        '### Flow',
        '<!-- bf:diagram d1a2 -->',
        '```mermaid',
        'graph TD; A-->B',
        '```',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const section = block(page, 's1a2', 'section');
    expectTyped(section, 'sec', 'default');
    expect(attr(section, 'data-route')).toBe('s1a2');
    expect(textOf(only(childTag(section, 'h2'), 'h2'))).toBe('Auth');
    const card = block(page, 'r1a2', 'article');
    expect(classes(card)).toContain('card');
    expect(attr(card, 'data-type')).toBe('req');
    expect(contains(section, card)).toBe(true);
    const dl = block(page, 'a1a2', 'dl');
    expect(attr(dl, 'data-type')).toBe('ac');
    expect(contains(card, dl)).toBe(true);
    expect(fieldsOf(dl).map((field) => attr(field, 'data-field'))).toEqual(['given', 'when']);
    const steps = block(page, 't1a2', 'ol');
    expectTyped(steps, 'steps', 'default');
    expect(contains(section, steps)).toBe(true);
    expect(childTag(steps, 'li').map((item) => textOf(item))).toEqual(['Add form', 'Check password']);
    const figure = block(page, 'd1a2', 'figure');
    expectTyped(figure, 'diagram', 'default');
    expect(contains(section, figure)).toBe(true);
    expect(textOf(only(childTag(figure, 'figcaption'), 'figcaption'))).toBe('Flow');
    const pre = only(byTag(figure, 'pre'), 'pre');
    expect(classes(pre)).toContain('mermaid');
    expect(byTag(pre, 'code')).toEqual([]);
    expect(textOf(pre)).toBe('graph TD; A-->B');
    expect(html).not.toContain('description:');
    expectClean(result.report);
  });

  it('004-S03-T2.4 «Requirement card in the default theme»', async () => {
    // Test 004-S03-T2.4 «Requirement card in the default theme»: Build exits 0; in beautifact/docs/docs/spec.html, <figure id="d1a2"> holds a live <svg> with <circle onclick="go()" r="4"/> and <script>window.x=1</script>; <figure id="d2b3"> holds <pre class="mermaid"> with text graph TD; A-->B and no <code>; <figure id="d3c4"> renders <svg-chart onclick="go()"></svg-chart> as escaped text with no live <svg-chart> element; <figure id="d4d5"> renders <svg onclick="go()"> as escaped text with no live <svg> and <section id="x8r5" data-type="sec"> renders outside <figure id="d4d5"> holding <p>After unclosed.</p>; <article id="r5e6"> renders the SVG as escaped text with no live <svg> element.
    const project = defaultProject(
      [
        '<!-- bf:diagram d1a2 -->',
        '<svg><circle onclick="go()" r="4"/><script>window.x=1</script></svg>',
        '',
        '<!-- bf:diagram d2b3 -->',
        '```mermaid',
        'graph TD; A-->B',
        '```',
        '',
        '<!-- bf:diagram d3c4 -->',
        '<svg-chart onclick="go()"></svg-chart>',
        '',
        '<!-- bf:diagram d4d5 -->',
        '<svg onclick="go()">',
        '<!-- bf:sec x8r5 -->',
        'After unclosed.',
        '',
        '<!-- bf:req r5e6 -->',
        '<svg><circle onclick="go()" r="4"/></svg>',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const page = parseHtml(html);
    const live = block(page, 'd1a2', 'figure');
    const svg = only(byTag(live, 'svg'), 'svg');
    const circle = only(byTag(svg, 'circle'), 'circle');
    expect(attr(circle, 'onclick')).toBe('go()');
    expect(attr(circle, 'r')).toBe('4');
    expect(scriptSource(svg)).toBe('window.x=1');
    const mermaid = block(page, 'd2b3', 'figure');
    const pre = only(byTag(mermaid, 'pre'), 'pre');
    expect(classes(pre)).toContain('mermaid');
    expect(textOf(pre)).toBe('graph TD; A-->B');
    expect(byTag(pre, 'code')).toEqual([]);
    const chart = block(page, 'd3c4', 'figure');
    expect(textOf(chart)).toContain('<svg-chart onclick="go()"></svg-chart>');
    expect(byTag(html, 'svg-chart')).toEqual([]);
    const unclosed = block(page, 'd4d5', 'figure');
    expect(textOf(unclosed)).toContain('<svg onclick="go()">');
    expect(byTag(unclosed, 'svg')).toEqual([]);
    const section = block(page, 'x8r5', 'section');
    expect(attr(section, 'data-type')).toBe('sec');
    expect(contains(unclosed, section)).toBe(false);
    expect(textOf(only(childTag(section, 'p'), 'p'))).toBe('After unclosed.');
    const article = block(page, 'r5e6', 'article');
    expect(byTag(article, 'svg')).toEqual([]);
    expect(textOf(article)).toContain('<svg><circle onclick="go()" r="4"/></svg>');
    expect(result.ok).toBe(true);
  });
});

describe('Gherkin fields', () => {
  it('004-S03-T3.1 «Given When two Then and But»', async () => {
    // Test 004-S03-T3.1 «Given When two Then and But»: Build exits 0 with no warnings; <dl id="a1b2" data-type="ac"> holds 5 <div data-field> children in source order (given, when, then, then, but) with matching <dt> labels and <dd> bodies; <dl id="a3b4" data-type="ac"> holds 3 <div data-field> children in source order: given (<dt>GIVEN</dt><dd>a draft</dd>), owner (<dt>owner</dt><dd>Alice</dd>), and result (<dt>Result</dt><dd>approved</dd>).
    const project = defaultProject(
      [
        '<!-- bf:ac a1b2 -->',
        '- **Given** 4 failed attempts',
        '- **When** the user fails once more',
        '- **Then** login is blocked',
        '- **Then** a timer is shown',
        '- **But** the counter is not reset',
        '',
        '<!-- bf:ac a3b4 -->',
        '- **GIVEN** a draft',
        '- **owner** Alice',
        '- **Result** approved',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const first = block(html, 'a1b2', 'dl');
    const second = block(html, 'a3b4', 'dl');
    expect(attr(first, 'data-type')).toBe('ac');
    expect(attr(second, 'data-type')).toBe('ac');
    expectFields(first, [
      { name: 'given', label: 'Given', body: '4 failed attempts' },
      { name: 'when', label: 'When', body: 'the user fails once more' },
      { name: 'then', label: 'Then', body: 'login is blocked' },
      { name: 'then', label: 'Then', body: 'a timer is shown' },
      { name: 'but', label: 'But', body: 'the counter is not reset' },
    ]);
    expectFields(second, [
      { name: 'given', label: 'GIVEN', body: 'a draft' },
      { name: 'owner', label: 'owner', body: 'Alice' },
      { name: 'result', label: 'Result', body: 'approved' },
    ]);
    expectClean(result.report);
  });

  it('004-S03-T3.2 «Missing When or Then is reported»', async () => {
    // Test 004-S03-T3.2 «Missing When or Then is reported»: Build exits 0; stdout has no report line about missing When or Then; beautifact/docs/docs/spec.html renders <dl data-type="ac" data-variant="default" ...> holding <div data-field="given"><dt>Given</dt><dd>a clean workspace</dd></div>.
    const project = defaultProject(['<!-- bf:ac -->', '- **Given** a clean workspace', ''].join('\n'));

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const dl = only(
      byTag(html, 'dl').filter((element) => attr(element, 'data-type') === 'ac'),
      'dl',
    );
    expectTyped(dl, 'ac', 'default');
    expectFields(dl, [{ name: 'given', label: 'Given', body: 'a clean workspace' }]);
    expectClean(result.report);
    expect(result.ok).toBe(true);
  });

  it('004-S03-T3.3 «Missing When is not reported»', async () => {
    // Test 004-S03-T3.3 «Missing When is not reported»: Build exits 0; stdout has no report line about missing When; beautifact/docs/docs/spec.html renders <dl data-type="ac"> holding given then then in source order.
    const project = defaultProject(['<!-- bf:ac -->', '- **Given** a config', '- **Then** the page builds', ''].join('\n'));

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const dl = only(
      byTag(html, 'dl').filter((element) => attr(element, 'data-type') === 'ac'),
      'dl',
    );
    expect(attr(dl, 'data-type')).toBe('ac');
    expectFields(dl, [
      { name: 'given', label: 'Given', body: 'a config' },
      { name: 'then', label: 'Then', body: 'the page builds' },
    ]);
    expectClean(result.report);
    expect(result.ok).toBe(true);
  });

  it('004-S03-T3.4 «Missing Then is not reported»', async () => {
    // Test 004-S03-T3.4 «Missing Then is not reported»: Build exits 0; stdout has no report line about missing Then; beautifact/docs/docs/spec.html renders <dl data-type="ac"> holding given then when in source order.
    const project = defaultProject(['<!-- bf:ac -->', '- **Given** a config', '- **When** the user builds', ''].join('\n'));

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const dl = only(
      byTag(html, 'dl').filter((element) => attr(element, 'data-type') === 'ac'),
      'dl',
    );
    expect(attr(dl, 'data-type')).toBe('ac');
    expectFields(dl, [
      { name: 'given', label: 'Given', body: 'a config' },
      { name: 'when', label: 'When', body: 'the user builds' },
    ]);
    expectClean(result.report);
    expect(result.ok).toBe(true);
  });

  it('004-S03-T3.5 «More than one When is not reported»', async () => {
    // Test 004-S03-T3.5 «More than one When is not reported»: Build exits 0; stdout has no report line about an extra When; beautifact/docs/docs/spec.html renders <dl data-type="ac"> holding given, when (the user builds), when (the user builds again), and then in source order.
    const project = defaultProject(
      [
        '<!-- bf:ac -->',
        '- **Given** a config',
        '- **When** the user builds',
        '- **When** the user builds again',
        '- **Then** both pages match',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const dl = only(
      byTag(html, 'dl').filter((element) => attr(element, 'data-type') === 'ac'),
      'dl',
    );
    expect(attr(dl, 'data-type')).toBe('ac');
    expectFields(dl, [
      { name: 'given', label: 'Given', body: 'a config' },
      { name: 'when', label: 'When', body: 'the user builds' },
      { name: 'when', label: 'When', body: 'the user builds again' },
      { name: 'then', label: 'Then', body: 'both pages match' },
    ]);
    expectClean(result.report);
    expect(result.ok).toBe(true);
  });

  it('004-S03-T3.6 «Unusual order is not reported»', async () => {
    // Test 004-S03-T3.6 «Unusual order is not reported»: Build exits 0; stdout has no report line about step order; beautifact/docs/docs/spec.html renders <dl data-type="ac"> holding then, when, and and in that exact source order.
    const project = defaultProject(
      [
        '<!-- bf:ac -->',
        '- **Then** the page builds',
        '- **When** the user runs bf build',
        '- **And** the source stays unchanged',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const dl = only(
      byTag(html, 'dl').filter((element) => attr(element, 'data-type') === 'ac'),
      'dl',
    );
    expect(attr(dl, 'data-type')).toBe('ac');
    expectFields(dl, [
      { name: 'then', label: 'Then', body: 'the page builds' },
      { name: 'when', label: 'When', body: 'the user runs bf build' },
      { name: 'and', label: 'And', body: 'the source stays unchanged' },
    ]);
    expectClean(result.report);
    expect(result.ok).toBe(true);
  });

  it('004-S03-T3.7 «And or But first is not reported»', async () => {
    // Test 004-S03-T3.7 «And or But first is not reported»: Build exits 0; stdout has no report line about the first step; <dl id="a1b2"> holds and then then in source order, and <dl id="c3d4"> holds but.
    const project = defaultProject(
      [
        '<!-- bf:ac a1b2 -->',
        '- **And** the cache is warm',
        '- **Then** it responds fast',
        '',
        '<!-- bf:ac c3d4 -->',
        '- **But** no file changes',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const first = block(html, 'a1b2', 'dl');
    const second = block(html, 'c3d4', 'dl');
    expectFields(first, [
      { name: 'and', label: 'And', body: 'the cache is warm' },
      { name: 'then', label: 'Then', body: 'it responds fast' },
    ]);
    expectFields(second, [{ name: 'but', label: 'But', body: 'no file changes' }]);
    expectClean(result.report);
    expect(result.ok).toBe(true);
  });

  it('004-S03-T3.8 «No steps is not reported»', async () => {
    // Test 004-S03-T3.8 «No steps is not reported»: Build exits 0; stdout has no report line about missing When or missing Then; beautifact/docs/docs/spec.html is written and renders both <dl id="a1b2" data-type="ac"> and <dl id="c3d4" data-type="ac"> without error.
    const project = defaultProject(
      [
        '<!-- bf:ac a1b2 -->',
        '- Plain item without bold',
        '- ',
        '',
        '<!-- bf:ac c3d4 -->',
        'Just prose with no list.',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const first = block(html, 'a1b2', 'dl');
    const second = block(html, 'c3d4', 'dl');
    expect(attr(first, 'data-type')).toBe('ac');
    expect(attr(second, 'data-type')).toBe('ac');
    expect(fieldsOf(second)).toEqual([]);
    expectClean(result.report);
    expect(result.ok).toBe(true);
  });

  it('004-S03-T3.9 «Custom type with fields is not reported»', async () => {
    // Test 004-S03-T3.9 «Custom type with fields is not reported»: Build exits 0; stdout has no report line about missing When; beautifact/docs/docs/spec.html renders <section data-type="check" data-variant="default" ...> holding <div data-field="given"><dt>Given</dt><dd>a file</dd></div> followed by <div data-field="then"><dt>Then</dt><dd>it passes</dd></div>.
    const project = defaultProject(['<!-- bf:check -->', '- **Given** a file', '- **Then** it passes', ''].join('\n'));
    project.write(
      'beautifact/themes/default/check/default.html',
      '<section>{{#each items}}<div data-field="{{item.name}}"><dt>{{item.label}}</dt><dd>{{item.body}}</dd></div>{{/each}}</section>\n',
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const section = only(
      byTag(html, 'section').filter((element) => attr(element, 'data-type') === 'check'),
      'section',
    );
    expectTyped(section, 'check', 'default');
    expectFields(section, [
      { name: 'given', label: 'Given', body: 'a file' },
      { name: 'then', label: 'Then', body: 'it passes' },
    ]);
    expectClean(result.report);
    expect(result.ok).toBe(true);
  });

  it('004-S03-T3.10 «Other lint still reports»', async () => {
    // Test 004-S03-T3.10 «Other lint still reports»: Build exits 0; stdout prints one report line for the missing hint on Unhinted heading and prints no report line about a missing When; beautifact/docs/docs/spec.html renders <dl data-type="ac"> with given and then in source order and leaves Unhinted heading untyped.
    const project = defaultProject(
      [
        '### Unhinted heading',
        '',
        '#### Scenario: No when',
        '<!-- bf:ac -->',
        '- **Given** a config',
        '- **Then** it builds',
        '',
      ].join('\n'),
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const dl = only(
      byTag(html, 'dl').filter((element) => attr(element, 'data-type') === 'ac'),
      'dl',
    );
    expect(attr(dl, 'data-type')).toBe('ac');
    expectFields(dl, [
      { name: 'given', label: 'Given', body: 'a config' },
      { name: 'then', label: 'Then', body: 'it builds' },
    ]);
    const heading = only(
      byTag(html, 'h3').filter((element) => textOf(element) === 'Unhinted heading'),
      'Unhinted heading',
    );
    expect(ancestors(heading).some((element) => attr(element, 'data-type') !== undefined)).toBe(false);
    const hintLines = result.report.filter((line) => line.includes('Unhinted heading') && /hint/i.test(line));
    expect(hintLines, 'missing hint on Unhinted heading').toHaveLength(1);
    expectCleanBesidesHeading(result.report, 'Unhinted heading');
    expect(result.ok).toBe(true);
  });
});
