import { describe, expect, it } from 'vitest';
import { attr, contains, textOf } from '../support/html.js';
import { buildLogin, expectOnlyIndexScript, handlerAttributes, planConfig, tagged } from '../support/open-design.js';
import { makeProject, pagePathFor, type Project } from '../support/project.js';

const PAGE = pagePathFor('docs/login.md');

const DIAGRAM_HINT = '<!-- bf:diagram d3k8 -->';
const SEC_HINT = '<!-- bf:sec x8r5 -->';
const FENCE = '```';

/** `docs/login.md` made of `lines`, joined by LF, with one final LF. */
function source(lines: string[]): string {
  return `${lines.join('\n')}\n`;
}

/** A project whose `docs/login.md` is `lines`, with the plan config. */
function projectWith(lines: string[]): Project {
  return makeProject({ 'docs/login.md': source(lines) }, planConfig());
}

describe('Hint lines and fences', () => {
  it('003-S01-T6.1 «Hint line right after an unclosed SVG»', async () => {
    // Test 003-S01-T6.1 «Hint line right after an unclosed SVG»: the page is written, and the command exits with code 0; when the page is parsed, element `x8r5` is a `section` with `data-type="sec"`; block `x8r5` is not inside block `d3k8`, and its text holds «Users sign in with email.»; the text of block `x8r5` does not hold `<svg` or `bf:sec`; the page text holds `<svg onclick="go()">`; the page has no `svg` element, and no element has an attribute whose name starts with `on`
    const project = projectWith([DIAGRAM_HINT, '<svg onclick="go()">', SEC_HINT, 'Users sign in with email.']);

    const run = await buildLogin(project);

    expect(project.text(PAGE), `page ${PAGE} is written`).toBeTypeOf('string');
    expect(run.code).toBe(0);
    const page = project.page();
    const section = page.get('x8r5');
    expect(section.tag).toBe('section');
    expect(attr(section, 'data-type')).toBe('sec');
    expect(contains(page.get('d3k8'), section), 'x8r5 sits inside d3k8').toBe(false);
    const sectionText = textOf(section);
    expect(sectionText).toContain('Users sign in with email.');
    expect(sectionText).not.toContain('<svg');
    expect(sectionText).not.toContain('bf:sec');
    expect(textOf(page.doc)).toContain('<svg onclick="go()">');
    expect(tagged(page.doc, 'svg'), 'svg elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
  });

  it('003-S01-T6.2 «Hint line right after an unclosed SVG»', async () => {
    // Test 003-S01-T6.2 «Hint line right after an unclosed SVG»: the page is written, and the command exits with code 0; when the page is parsed, element `t2n8` is an `ol` element with one `li` whose text is «Add lockout counter»; the text of element `m4q1` holds `<div onclick="go()">Draft`; the text of element `t2n8` does not hold `<div` or `bf:steps`; no element has an attribute whose name starts with `on`
    const project = projectWith([
      '## Login',
      '<!-- bf:sec m4q1 -->',
      '<div onclick="go()">Draft',
      '<!-- bf:steps t2n8 -->',
      '1. Add lockout counter',
    ]);

    const run = await buildLogin(project);

    expect(project.text(PAGE), `page ${PAGE} is written`).toBeTypeOf('string');
    expect(run.code).toBe(0);
    const page = project.page();
    const steps = page.get('t2n8');
    expect(steps.tag).toBe('ol');
    expect(
      tagged(steps, 'li').map((item) => textOf(item).trim()),
      'li elements in t2n8',
    ).toEqual(['Add lockout counter']);
    expect(textOf(page.get('m4q1'))).toContain('<div onclick="go()">Draft');
    const stepsText = textOf(steps);
    expect(stepsText).not.toContain('<div');
    expect(stepsText).not.toContain('bf:steps');
    expect(handlerAttributes(page)).toEqual([]);
  });

  it('003-S01-T6.3 «Hint line right after an unclosed SVG»', async () => {
    // Test 003-S01-T6.3 «Hint line right after an unclosed SVG»: when the page is parsed, the page text holds `<svg onclick="go()">` and `</svg>`; the page has no `svg` element; no element has an attribute whose name starts with `on`; element `x8r5` is a `section` with `data-type="sec"`, it is not inside block `d3k8`, and its text holds «Users sign in with email.»
    const project = projectWith([
      DIAGRAM_HINT,
      '<svg onclick="go()">',
      SEC_HINT,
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
    expect(handlerAttributes(page)).toEqual([]);
    const section = page.get('x8r5');
    expect(section.tag).toBe('section');
    expect(attr(section, 'data-type')).toBe('sec');
    expect(contains(page.get('d3k8'), section), 'x8r5 sits inside d3k8').toBe(false);
    expect(textOf(section)).toContain('Users sign in with email.');
  });

  it('003-S01-T6.4 «Unclosed SVG stays text»', async () => {
    // Test 003-S01-T6.4 «Unclosed SVG stays text»: the page is written, and the command exits with code 0; when the page is parsed, the page text holds `<svg onclick="go()">`; the page has no `svg` element; no element has an attribute whose name starts with `on`; only the index script exists
    const project = projectWith([DIAGRAM_HINT, '<svg onclick="go()">', FENCE, SEC_HINT, FENCE, '</svg>']);

    const run = await buildLogin(project);

    expect(project.text(PAGE), `page ${PAGE} is written`).toBeTypeOf('string');
    expect(run.code).toBe(0);
    const page = project.page();
    expect(textOf(page.doc)).toContain('<svg onclick="go()">');
    expect(tagged(page.doc, 'svg'), 'svg elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
    expectOnlyIndexScript(page);
  });

  it('003-S01-T6.5 «SVG renders live»', async () => {
    // Test 003-S01-T6.5 «SVG renders live»: the page HTML holds those 5 lines byte for byte; when the page is parsed, block `d3k8` holds one `svg` element, which holds one `rect` element; block `d3k8` holds no `pre` element and no `code` element; the text of element `d3k8` does not hold `<rect` or `<svg`
    const lines = ['<svg viewBox="0 0 10 10">', FENCE, '<rect width="10" height="10"/>', FENCE, '</svg>'];
    const project = projectWith([DIAGRAM_HINT, ...lines]);

    await buildLogin(project);

    expect(project.text(PAGE), 'page HTML').toContain(lines.join('\n'));
    const block = project.page().get('d3k8');
    const svgs = tagged(block, 'svg');
    expect(svgs, 'svg elements in d3k8').toHaveLength(1);
    expect(svgs.flatMap((svg) => tagged(svg, 'rect')), 'rect elements in the svg').toHaveLength(1);
    expect(tagged(block, 'pre'), 'pre elements in d3k8').toEqual([]);
    expect(tagged(block, 'code'), 'code elements in d3k8').toEqual([]);
    const text = textOf(block);
    expect(text).not.toContain('<rect');
    expect(text).not.toContain('<svg');
  });

  it('003-S01-T6.6 «SVG renders live»', async () => {
    // Test 003-S01-T6.6 «SVG renders live»: the page HTML holds those 4 lines byte for byte; when the page is parsed, block `d3k8` holds one `svg` element, which holds one `rect` element; the page has no element `x8r5`; block `d3k8` holds no `li` element
    const cases: { name: string; nested: string }[] = [
      { name: 'after a list marker', nested: `- ${SEC_HINT}` },
      { name: 'indented', nested: `    ${SEC_HINT}` },
    ];
    for (const { name, nested } of cases) {
      const lines = ['<svg viewBox="0 0 10 10">', nested, '<rect width="10" height="10"/>', '</svg>'];
      const project = projectWith([DIAGRAM_HINT, ...lines]);

      await buildLogin(project);

      expect(project.text(PAGE), `page HTML for ${name}`).toContain(lines.join('\n'));
      const page = project.page();
      const block = page.get('d3k8');
      const svgs = tagged(block, 'svg');
      expect(svgs, `svg elements in d3k8 for ${name}`).toHaveLength(1);
      expect(svgs.flatMap((svg) => tagged(svg, 'rect')), `rect elements in the svg for ${name}`).toHaveLength(1);
      expect(page.find('x8r5'), `element x8r5 for ${name}`).toBeUndefined();
      expect(tagged(block, 'li'), `li elements in d3k8 for ${name}`).toEqual([]);
    }
  });
});
