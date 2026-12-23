import { describe, expect, it } from 'vitest';
import { attr, contains, descendants, textOf, type HtmlElement } from '../support/html.js';
import { makeProject, type Page } from '../support/project.js';
import { namesWord, runSplit } from '../support/split-run.js';

const SPEC = 'docs/spec.md';
const HEADING = /^h[1-6]$/;

/** Builds `source` with a custom `note` type whose template files are `templates`. */
async function buildNote(source: string, templates: Record<string, string>): Promise<{ page: Page; warnings: string[] }> {
  const files: Record<string, string> = { [SPEC]: source };
  for (const [name, text] of Object.entries(templates)) files[`beautifact/themes/default/${name}.html`] = `${text}\n`;
  const project = makeProject(files);
  const before = project.bytes(SPEC);
  const run = await runSplit(project, ['build', SPEC]);
  expect(run.code, 'exit code').toBe(0);
  expect(project.bytes(SPEC), 'source bytes').toEqual(before);
  expect(
    run.lines.filter((line) => line.startsWith('E-') && !line.startsWith('E-missing-hint')),
    'E- lines',
  ).toEqual([]);
  return { page: project.page(SPEC), warnings: run.lines.filter((line) => line.startsWith('W-')) };
}

function only(elements: HtmlElement[], label: string): HtmlElement {
  expect(elements, label).toHaveLength(1);
  return elements[0] as HtmlElement;
}

function tagged(element: HtmlElement, tag: string): HtmlElement[] {
  return descendants(element).filter((child) => child.tag === tag);
}

function classed(element: HtmlElement, name: string): HtmlElement {
  return only(
    descendants(element).filter((child) => attr(child, 'class') === name),
    `.${name}`,
  );
}

function children(element: HtmlElement): HtmlElement[] {
  return element.children.flatMap((child) => (child.kind === 'element' ? [child] : []));
}

/** How many times `text` appears in the visible text of the element. */
function occurrences(element: HtmlElement, text: string): number {
  return textOf(element).split(text).length - 1;
}

/** Asserts that `element` holds every part, in this order. */
function expectInOrder(element: HtmlElement, parts: string[]): void {
  const text = textOf(element);
  const positions = parts.map((part) => text.indexOf(part));
  expect(positions.every((position) => position >= 0), `holds ${parts.join(', ')}: ${text}`).toBe(true);
  expect([...positions].sort((left, right) => left - right), `order: ${text}`).toEqual(positions);
}

describe('Rest of the content', () => {
  it('004-S07-T10.1 «Text beside the list is kept»', async () => {
    // Test 004-S07-T10.1 «Text beside the list is kept»: The rest `div` holds the intro, the closing paragraph, and the second list, in that order. The first list's items are only in the loop `div`.
    const source = [
      '<!-- bf:note n1a2 -->',
      'The intro.',
      '',
      '- Alpha item',
      '- Beta item',
      '',
      'The closing.',
      '',
      '- Gamma item',
      '',
      '<!-- /bf n1a2 -->',
      '',
    ].join('\n');

    const { page, warnings } = await buildNote(source, {
      'note/default':
        '<bf-note><div class="rest">{{rest}}</div><div class="loop">{{#each items}}<p>{{item}}</p>{{/each}}</div></bf-note>',
    });

    expect(warnings).toEqual([]);
    const block = page.get('n1a2');
    const rest = classed(block, 'rest');
    expectInOrder(rest, ['The intro.', 'The closing.', 'Gamma item']);
    expect(only(tagged(rest, 'ul'), 'second list').children.length).toBeGreaterThan(0);
    const loop = classed(block, 'loop');
    for (const item of ['Alpha item', 'Beta item']) {
      expect(occurrences(loop, item), item).toBe(1);
      expect(occurrences(page.doc, item), `${item} in the page`).toBe(1);
    }
    expect(textOf(loop)).not.toContain('Gamma item');
    for (const text of ['The intro.', 'The closing.', 'Gamma item']) expect(occurrences(page.doc, text), text).toBe(1);
  });

  it('004-S07-T10.2 «Rest works in any type»', async () => {
    // Test 004-S07-T10.2 «Rest works in any type»: The rest `div` holds an `h3` `Release`, then the first paragraph. The owner paragraph is once in the page, in the slot `div`.
    const source = [
      '### Release',
      '<!-- bf:note n1a2 -->',
      'The first paragraph.',
      '',
      '<!-- bf:#owner -->',
      'The owner paragraph.',
      '',
    ].join('\n');

    const { page, warnings } = await buildNote(source, {
      'note/default': '<bf-note><div class="owner">{{slot.owner}}</div><div class="rest">{{rest}}</div></bf-note>',
    });

    expect(warnings).toEqual([]);
    const block = page.get('n1a2');
    const rest = classed(block, 'rest');
    expect(children(rest).map((child) => [child.tag, textOf(child)])).toEqual([
      ['h3', 'Release'],
      ['p', 'The first paragraph.'],
    ]);
    expect(occurrences(classed(block, 'owner'), 'The owner paragraph.')).toBe(1);
    expect(occurrences(page.doc, 'The owner paragraph.')).toBe(1);
  });

  it('004-S07-T10.3 «Nothing left»', async () => {
    // Test 004-S07-T10.3 «Nothing left»: The `i` is empty, and the block has no `hr`. The heading text, paragraph, and items each appear once.
    const source = ['### Release', '<!-- bf:note n1a2 -->', 'The paragraph.', '', '- Alpha item', '- Beta item', ''].join('\n');

    const { page, warnings } = await buildNote(source, {
      'note/default': '<article><h3>{{title}}</h3>{{body}}{{#if rest}}<hr>{{/if}}<i>{{rest}}</i></article>',
    });

    expect(warnings).toEqual([]);
    const block = page.get('n1a2');
    const empty = only(tagged(block, 'i'), 'i');
    expect(children(empty)).toEqual([]);
    expect(textOf(empty)).toBe('');
    expect(tagged(block, 'hr')).toEqual([]);
    for (const text of ['Release', 'The paragraph.', 'Alpha item', 'Beta item']) {
      expect(occurrences(block, text), text).toBe(1);
    }
  });

  it('004-S07-T10.4 «Text beside the list is kept»', async () => {
    // Test 004-S07-T10.4 «Text beside the list is kept»: The `b` holds `first`. The `div` holds the intro, then one list with exactly two `li`: the Given item and the `second` item. `first` appears once.
    const source = [
      '<!-- bf:note n1a2 -->',
      'The intro.',
      '',
      '- **Given** a locked account',
      '- **Then** first',
      '- **Then** second',
      '',
      '<!-- /bf n1a2 -->',
      '',
    ].join('\n');

    const { page, warnings } = await buildNote(source, {
      'note/default': '<section><b>{{items.then}}</b><div>{{rest}}</div></section>',
    });

    expect(warnings).toEqual([]);
    const block = page.get('n1a2');
    const written = only(children(block).filter((child) => child.tag === 'b'), 'b');
    expect(textOf(written)).toBe('first');
    const rest = only(children(block).filter((child) => child.tag === 'div'), 'div');
    expectInOrder(rest, ['The intro.', 'a locked account', 'second']);
    const list = only(
      tagged(rest, 'ul'),
      'list in the rest',
    );
    const items = tagged(list, 'li');
    expect(items).toHaveLength(2);
    expect(textOf(items[0] as HtmlElement)).toContain('a locked account');
    expect(textOf(items[1] as HtmlElement)).toContain('second');
    expect(occurrences(page.doc, 'first')).toBe(1);
  });

  it('004-S07-T10.5 «Rest works in any type»', async () => {
    // Test 004-S07-T10.5 «Rest works in any type»: The `div` holds both paragraphs in source order, and no heading. Exactly one `W-` line names `notes`.
    const source = [
      '### Release',
      '<!-- bf:note n1a2 -->',
      'The first paragraph.',
      '',
      '<!-- bf:#notes -->',
      'The notes paragraph.',
      '',
    ].join('\n');

    const { page, warnings } = await buildNote(source, {
      'note/default': '<section><h3>{{title}}</h3><div>{{rest}}</div></section>',
    });

    const block = page.get('n1a2');
    const rest = only(children(block).filter((child) => child.tag === 'div'), 'div');
    expect(tagged(rest, 'p').map((paragraph) => textOf(paragraph))).toEqual([
      'The first paragraph.',
      'The notes paragraph.',
    ]);
    expect(descendants(rest).filter((child) => HEADING.test(child.tag))).toEqual([]);
    expect(occurrences(page.doc, 'Release')).toBe(1);
    expect(warnings).toHaveLength(1);
    expect(namesWord(warnings[0] ?? '', 'notes'), warnings[0]).toBe(true);
  });

  it('004-S07-T10.6 «Rest works in any type»', async () => {
    // Test 004-S07-T10.6 «Rest works in any type»: The `div` holds the heading, both paragraphs, and the list, in source order, each once. Exactly one `W-` line names `owner`.
    const source = [
      '### Release',
      '<!-- bf:note n1a2 -->',
      'The first paragraph.',
      '',
      '- Alpha item',
      '',
      '<!-- bf:#owner -->',
      'The owner paragraph.',
      '',
    ].join('\n');

    const { page, warnings } = await buildNote(source, {
      'note/default':
        '<section>{{#if title}}<hr>{{/if}}{{#if body}}<hr>{{/if}}{{#if items}}<hr>{{/if}}{{#if slot.owner}}<hr>{{/if}}<div>{{rest}}</div></section>',
    });

    const block = page.get('n1a2');
    const rest = only(children(block).filter((child) => child.tag === 'div'), 'div');
    const parts = ['Release', 'The first paragraph.', 'Alpha item', 'The owner paragraph.'];
    expectInOrder(rest, parts);
    for (const part of parts) expect(occurrences(page.doc, part), part).toBe(1);
    expect(tagged(rest, 'h3')).toHaveLength(1);
    expect(tagged(rest, 'li')).toHaveLength(1);
    expect(warnings).toHaveLength(1);
    expect(namesWord(warnings[0] ?? '', 'owner'), warnings[0]).toBe(true);
  });

  it('004-S07-T10.7 «Rest works in any type»', async () => {
    // Test 004-S07-T10.7 «Rest works in any type»: The `div` holds the paragraph, then a `bf-risk` with id `r1a2` and `data-type="risk"` that holds its text. The nested text appears once.
    const source = [
      '<!-- bf:note n1a2 -->',
      'The release paragraph.',
      '',
      '<!-- bf:risk r1a2 -->',
      'The rollback may fail.',
      '',
      '<!-- /bf n1a2 -->',
      '',
    ].join('\n');

    const { page, warnings } = await buildNote(source, {
      'note/default': '<div>{{rest}}</div>',
      'risk/default': '<bf-risk>{{body}}</bf-risk>',
    });

    expect(warnings).toEqual([]);
    const block = page.get('n1a2');
    expect(block.tag).toBe('div');
    expect(children(block).map((child) => child.tag)).toEqual(['p', 'bf-risk']);
    expect(textOf(children(block)[0] as HtmlElement)).toBe('The release paragraph.');
    const risk = page.get('r1a2');
    expect(risk.tag).toBe('bf-risk');
    expect(attr(risk, 'data-type')).toBe('risk');
    expect(contains(block, risk)).toBe(true);
    expect(textOf(risk)).toBe('The rollback may fail.');
    expect(occurrences(page.doc, 'The rollback may fail.')).toBe(1);
  });

  it('004-S07-T10.8 «Rest works in any type»', async () => {
    // Test 004-S07-T10.8 «Rest works in any type»: Decoded, `data-rest` is `Run bf "x" <img src=x onerror=alert(1)>`. The raw attribute holds `&quot;` and `&lt;img`. The page has no `img` and no `onerror` attribute.
    const source = ['<!-- bf:note n1a2 -->', 'Run `bf` "x" <img src=x onerror=alert(1)>', ''].join('\n');

    const { page } = await buildNote(source, { 'note/default': '<bf-note data-rest="{{rest}}"></bf-note>' });

    expect(attr(page.get('n1a2'), 'data-rest')).toBe('Run bf "x" <img src=x onerror=alert(1)>');
    const raw = /data-rest="([^"]*)"/.exec(page.html)?.[1] ?? '';
    expect(raw).toContain('&quot;');
    expect(raw).toContain('&lt;img');
    expect(page.elements().filter((element) => element.tag === 'img')).toEqual([]);
    expect(page.elements().filter((element) => element.attrs.has('onerror'))).toEqual([]);
  });

  it('004-S07-T10.9 «Nothing left»', async () => {
    // Test 004-S07-T10.9 «Nothing left»: Both blocks have the `hr`, and neither holds a heading element. The item appears once in each.
    const tail = '{{#each items}}<p>{{item}}</p>{{/each}}{{#if !rest}}<hr>{{/if}}{{rest}}';
    const source = [
      '### Attribute case',
      '<!-- bf:note/attr a1b2 -->',
      '- Alpha item',
      '',
      '### Branch case',
      '<!-- bf:note/branch f3c4 -->',
      '- Beta item',
      '',
    ].join('\n');

    const { page, warnings } = await buildNote(source, {
      'note/default': '<bf-note>{{body}}</bf-note>',
      'note/attr': `<bf-note><b data-t="{{title}}"></b>${tail}</bf-note>`,
      'note/branch': `<bf-note>{{#if $show}}{{title}}{{/if}}${tail}</bf-note>`,
    });

    expect(warnings).toEqual([]);
    for (const [id, item] of [
      ['a1b2', 'Alpha item'],
      ['f3c4', 'Beta item'],
    ] as const) {
      const block = page.get(id);
      expect(tagged(block, 'hr'), `${id} hr`).toHaveLength(1);
      expect(
        descendants(block).filter((child) => HEADING.test(child.tag)),
        `${id} headings`,
      ).toEqual([]);
      expect(occurrences(block, item), item).toBe(1);
    }
  });
});
