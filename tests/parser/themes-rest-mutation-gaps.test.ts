import { describe, expect, it } from 'vitest';
import { attr, descendants, textOf, type HtmlElement } from '../support/html.js';
import { makeProject, type Page } from '../support/project.js';
import { runSplit } from '../support/split-run.js';

const SPEC = 'docs/spec.md';
const SVG_LINE = '<svg onload="alert(1)"><circle r="4"/></svg>';

/** Builds `source` with the given template files of the default theme. */
async function build(source: string, templates: Record<string, string>): Promise<Page> {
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
  return project.page(SPEC);
}

function only(elements: HtmlElement[], label: string): HtmlElement {
  expect(elements, label).toHaveLength(1);
  return elements[0] as HtmlElement;
}

function tagged(element: HtmlElement, tag: string): HtmlElement[] {
  return descendants(element).filter((child) => child.tag === tag);
}

/** The single direct child of `element` with that tag. */
function child(element: HtmlElement, tag: string): HtmlElement {
  return only(
    element.children.flatMap((node) => (node.kind === 'element' && node.tag === tag ? [node] : [])),
    tag,
  );
}

/** How many times `text` appears in the visible text of the element. */
function occurrences(element: HtmlElement, text: string): number {
  return textOf(element).split(text).length - 1;
}

describe('Rest of the content', () => {
  it('004-S07-T10.10 «Rest works in any type»', async () => {
    // Test 004-S07-T10.10 «Rest works in any type»: The block has exactly one `hr` and no `b`. The `div` holds `The first paragraph.` once.
    const source = ['<!-- bf:note n1a2 -->', 'The first paragraph.', ''].join('\n');

    const page = await build(source, {
      'note/default': '<section>{{#if rest}}<hr>{{:else}}<b>none</b>{{/if}}<div>{{rest}}</div></section>',
    });

    const block = page.get('n1a2');
    expect(tagged(block, 'hr'), 'hr').toHaveLength(1);
    expect(tagged(block, 'b'), 'b').toEqual([]);
    expect(occurrences(child(block, 'div'), 'The first paragraph.')).toBe(1);
  });

  it('004-S07-T10.11 «Text beside the list is kept»', async () => {
    // Test 004-S07-T10.11 «Text beside the list is kept»: The `b` holds `a locked account`, and the `i` is empty. The `div` holds one list with exactly one `li`, which contains `the timer shows`. Each text appears once in the page's `main`.
    const source = [
      '<!-- bf:note n1a2 -->',
      '- **Given** a locked account',
      '- **Then** the timer shows',
      '',
    ].join('\n');

    const page = await build(source, {
      'note/default': '<section><b>{{items.given}}</b><i>{{items.when}}</i><div>{{rest}}</div></section>',
    });

    const block = page.get('n1a2');
    expect(textOf(child(block, 'b'))).toBe('a locked account');
    const missing = child(block, 'i');
    expect(descendants(missing)).toEqual([]);
    expect(textOf(missing)).toBe('');
    const list = only(tagged(child(block, 'div'), 'ul'), 'list in the rest');
    const item = only(tagged(list, 'li'), 'li');
    expect(textOf(item)).toContain('the timer shows');
    const main = only(
      page.elements().filter((element) => element.tag === 'main'),
      'main',
    );
    for (const text of ['a locked account', 'the timer shows']) expect(occurrences(main, text), text).toBe(1);
  });

  it('004-S07-T10.12 «Rest works in any type»', async () => {
    // Test 004-S07-T10.12 «Rest works in any type»: `n1a2` has no `svg` element and no `onload` attribute, and its text holds `<svg onload="alert(1)">`. `d3k8` holds exactly one live `svg` with that `onload` and a `circle` inside.
    const source = ['<!-- bf:note n1a2 -->', SVG_LINE, '', '<!-- bf:diagram d3k8 -->', SVG_LINE, ''].join('\n');

    const page = await build(source, {
      'note/default': '<bf-note>{{rest}}</bf-note>',
      'diagram/default': '<figure>{{rest}}</figure>',
    });

    const note = page.get('n1a2');
    expect(note.tag).toBe('bf-note');
    expect(tagged(note, 'svg'), 'svg in the note').toEqual([]);
    expect(
      [note, ...descendants(note)].filter((element) => element.attrs.has('onload')),
      'onload in the note',
    ).toEqual([]);
    expect(textOf(note)).toContain('<svg onload="alert(1)">');
    const diagram = page.get('d3k8');
    expect(diagram.tag).toBe('figure');
    const svg = only(tagged(diagram, 'svg'), 'svg in the diagram');
    expect(attr(svg, 'onload')).toBe('alert(1)');
    expect(tagged(svg, 'circle'), 'circle').toHaveLength(1);
  });
});
