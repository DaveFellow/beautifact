import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attr, classes, contains, textOf } from '../support/html.js';
import {
  buildLogin,
  expectOnlyIndexScript,
  handlerAttributes,
  planConfig,
  tagged,
} from '../support/open-design.js';
import { makeProject, pagePathFor, type Project } from '../support/project.js';

const PAGE = pagePathFor('docs/login.md');

const DIAGRAM_HINT = '<!-- bf:diagram d3k8 -->';

/** `docs/login.md` made of `lines`, joined by LF, with one final LF. */
function source(lines: string[]): string {
  return `${lines.join('\n')}\n`;
}

/** A project whose `docs/login.md` is `lines`, with the plan config. */
function projectWith(lines: string[]): Project {
  return makeProject({ 'docs/login.md': source(lines) }, planConfig());
}

describe('Where a live SVG starts', () => {
  it('003-S01-T4.1 «Only an svg element renders live»', async () => {
    // Test 003-S01-T4.1 «Only an svg element renders live»: the page is written, and the command exits with code 0; when the page is parsed, the text of element `d3k8` holds `<svg-chart onclick="go()"></svg-chart>`; the page has no `svg-chart` element and no `svg` element; no element has an attribute whose name starts with `on`
    const chart = '<svg-chart onclick="go()"></svg-chart>';
    const project = projectWith([DIAGRAM_HINT, chart]);

    const run = await buildLogin(project);

    expect(project.text(PAGE), `page ${PAGE} is written`).toBeTypeOf('string');
    expect(run.code).toBe(0);
    const page = project.page();
    expect(textOf(page.get('d3k8'))).toContain(chart);
    expect(tagged(page.doc, 'svg-chart'), 'svg-chart elements').toEqual([]);
    expect(tagged(page.doc, 'svg'), 'svg elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
  });

  it('003-S01-T4.2 «Only an svg element renders live»', async () => {
    // Test 003-S01-T4.2 «Only an svg element renders live»: when the page is parsed, the page text holds line 1 and `</svg>`; the page has no `svg` element, and no element whose tag name starts with `svg`; no element has an attribute whose name starts with `on`; only the index script exists
    const generated = fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789_.'.split(''));
    await fc.assert(
      fc.asyncProperty(fc.oneof(fc.constantFrom(':', '-'), generated), async (c) => {
        const lineOne = `<svg${c}x onclick="go()">`;
        const project = projectWith([DIAGRAM_HINT, lineOne, '</svg>']);

        await buildLogin(project);

        const page = project.page();
        const text = textOf(page.doc);
        expect(text).toContain(lineOne);
        expect(text).toContain('</svg>');
        expect(tagged(page.doc, 'svg'), 'svg elements').toEqual([]);
        expect(
          page.elements().filter((element) => element.tag.startsWith('svg')).map((element) => element.tag),
          'elements whose tag name starts with svg',
        ).toEqual([]);
        expect(handlerAttributes(page)).toEqual([]);
        expectOnlyIndexScript(page);
      }),
      { numRuns: 40, examples: [[':'], ['-']] },
    );
  }, 60_000);

  it('003-S01-T4.3 «Only an svg element renders live»', async () => {
    // Test 003-S01-T4.3 «Only an svg element renders live»: the page HTML holds the source lines byte for byte; when the page is parsed, block `d3k8` holds exactly one `svg` element; except for `<svg/></svg>`, that `svg` holds one `rect` element; the text of element `d3k8` does not hold `<svg`
    const sources: { name: string; lines: string[]; rects: number }[] = [
      { name: '<svg>', lines: ['<svg><rect width="10" height="10"/></svg>'], rects: 1 },
      { name: '<svg and a space', lines: ['<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'], rects: 1 },
      { name: '<svg/', lines: ['<svg/></svg>'], rects: 0 },
      {
        name: '<svg and the line end',
        lines: ['<svg', '  viewBox="0 0 10 10">', '  <rect width="10" height="10"/>', '</svg>'],
        rects: 1,
      },
    ];
    for (const { name, lines, rects } of sources) {
      const project = projectWith([DIAGRAM_HINT, ...lines]);

      await buildLogin(project);

      expect(project.text(PAGE), `page HTML for ${name}`).toContain(lines.join('\n'));
      const block = project.page().get('d3k8');
      const svgs = tagged(block, 'svg');
      expect(svgs, `svg elements in d3k8 for ${name}`).toHaveLength(1);
      if (rects > 0) {
        expect(svgs.flatMap((svg) => tagged(svg, 'rect')), `rect elements in the svg for ${name}`).toHaveLength(rects);
      }
      expect(textOf(block), `text of d3k8 for ${name}`).not.toContain('<svg');
    }
  });
});

describe('Where a live SVG ends', () => {
  it('003-S01-T5.1 «SVG renders live»', async () => {
    // Test 003-S01-T5.1 «SVG renders live»: when the page is parsed, block `d3k8` holds one `svg` element, which holds one `rect` element; block `d3k8` holds one live `span` element with the class `legend` and the text «Login flow»; the text of element `d3k8` does not hold `<span` or `<svg`
    const project = projectWith([
      DIAGRAM_HINT,
      '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg><span class="legend">Login flow</span>',
    ]);

    await buildLogin(project);

    const block = project.page().get('d3k8');
    const svgs = tagged(block, 'svg');
    expect(svgs, 'svg elements in d3k8').toHaveLength(1);
    expect(svgs.flatMap((svg) => tagged(svg, 'rect')), 'rect elements in the svg').toHaveLength(1);
    const legends = tagged(block, 'span').filter((span) => classes(span).includes('legend'));
    expect(legends.map((span) => textOf(span)), 'span elements with the class legend in d3k8').toEqual(['Login flow']);
    const text = textOf(block);
    expect(text).not.toContain('<span');
    expect(text).not.toContain('<svg');
  });

  it('003-S01-T5.2 «Only an svg element renders live»', async () => {
    // Test 003-S01-T5.2 «Only an svg element renders live»: when the page is parsed, block `d3k8` holds one `svg` element, which holds one `rect` element; the page text holds `<img src=x onerror="go()">`; the page has no `img` element; no element has an attribute whose name starts with `on`
    const img = '<img src=x onerror="go()">';
    const project = projectWith([DIAGRAM_HINT, '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>', img]);

    await buildLogin(project);

    const page = project.page();
    const svgs = tagged(page.get('d3k8'), 'svg');
    expect(svgs, 'svg elements in d3k8').toHaveLength(1);
    expect(svgs.flatMap((svg) => tagged(svg, 'rect')), 'rect elements in the svg').toHaveLength(1);
    expect(textOf(page.doc)).toContain(img);
    expect(tagged(page.doc, 'img'), 'img elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
  });

  it('003-S01-T5.3 «Unclosed SVG stays text»', async () => {
    // Test 003-S01-T5.3 «Unclosed SVG stays text»: the page is written, and the command exits with code 0; when the page is parsed, the page text holds `<svg onclick="go()">`; the page has no `svg` element, and no element has an attribute whose name starts with `on`; element `x8r5` is a `section` with `data-type="sec"`, and its text holds «Users sign in with email.»; block `x8r5` is not inside block `d3k8`, and its text does not hold `<svg`
    const project = projectWith([
      DIAGRAM_HINT,
      '<svg onclick="go()">',
      '',
      '<!-- bf:sec x8r5 -->',
      'Users sign in with email.',
    ]);

    const run = await buildLogin(project);

    expect(project.text(PAGE), `page ${PAGE} is written`).toBeTypeOf('string');
    expect(run.code).toBe(0);
    const page = project.page();
    expect(textOf(page.doc)).toContain('<svg onclick="go()">');
    expect(tagged(page.doc, 'svg'), 'svg elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
    const section = page.get('x8r5');
    expect(section.tag).toBe('section');
    expect(attr(section, 'data-type')).toBe('sec');
    expect(textOf(section)).toContain('Users sign in with email.');
    expect(contains(page.get('d3k8'), section), 'x8r5 sits inside d3k8').toBe(false);
    expect(textOf(section)).not.toContain('<svg');
  });

  it('003-S01-T5.4 «Unclosed SVG stays text»', async () => {
    // Test 003-S01-T5.4 «Unclosed SVG stays text»: the page is written, and the command exits with code 0; when the page is parsed, the page text holds both lines; the page has no `svg` element and no `rect` element; no element has an attribute whose name starts with `on`
    const lineOne = '<svg onclick="go()">';
    const lineTwo = '  <rect onclick="go()" width="4" height="4"/>';
    const project = projectWith([DIAGRAM_HINT, lineOne, lineTwo]);

    const run = await buildLogin(project);

    expect(project.text(PAGE), `page ${PAGE} is written`).toBeTypeOf('string');
    expect(run.code).toBe(0);
    const page = project.page();
    const text = textOf(page.doc);
    expect(text).toContain(lineOne);
    expect(text).toContain(lineTwo.trim());
    expect(tagged(page.doc, 'svg'), 'svg elements').toEqual([]);
    expect(tagged(page.doc, 'rect'), 'rect elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
  });

  it('003-S01-T5.5 «Unclosed SVG stays text»', async () => {
    // Test 003-S01-T5.5 «Unclosed SVG stays text»: when the page is parsed, the page text holds `<svg onclick="go()">` and `</svg>`; the page has no `svg` element and no `rect` element; no element has an attribute whose name starts with `on`; element `x8r5` is a `section` with `data-type="sec"`, it is not inside block `d3k8`, and its text holds «Users sign in with email.»
    const project = projectWith([
      DIAGRAM_HINT,
      '<svg onclick="go()">',
      '  <rect onclick="go()" width="4" height="4"/>',
      '',
      '<!-- bf:sec x8r5 -->',
      'Users sign in with email.',
      '',
      '</svg>',
    ]);

    await buildLogin(project);

    const page = project.page();
    const text = textOf(page.doc);
    expect(text).toContain('<svg onclick="go()">');
    expect(text).toContain('</svg>');
    expect(tagged(page.doc, 'svg'), 'svg elements').toEqual([]);
    expect(tagged(page.doc, 'rect'), 'rect elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
    const section = page.get('x8r5');
    expect(section.tag).toBe('section');
    expect(attr(section, 'data-type')).toBe('sec');
    expect(contains(page.get('d3k8'), section), 'x8r5 sits inside d3k8').toBe(false);
    expect(textOf(section)).toContain('Users sign in with email.');
  });
});
