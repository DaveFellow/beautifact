import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attr, textOf } from '../support/html.js';
import {
  buildLogin,
  childElements,
  handlerAttributes,
  mermaidPres,
  planConfig,
  preText,
  rawText,
  tagged,
} from '../support/open-design.js';
import { makeProject, pagePathFor } from '../support/project.js';
import { namesWord } from '../support/split-run.js';

const PAGE = pagePathFor('docs/login.md');

/** `docs/login.md` with a `diagram` hint above `body`. */
function diagramSource(body: string): string {
  return `<!-- bf:diagram d3k8 -->
${body}
`;
}

/** A `mermaid` fence holding `lines`, joined by LF. */
function mermaidFence(lines: string[]): string {
  return `\`\`\`mermaid
${lines.join('\n')}
\`\`\``;
}

describe('Live diagrams', () => {
  it('003-S01-T2.1 «SVG renders live»', async () => {
    // Test 003-S01-T2.1 «SVG renders live»: the page HTML holds the string `<svg><circle onclick="go()" r="4"/></svg>` exactly; when the page is parsed, element `d3k8` is a `figure` that holds one `svg` element; that `svg` holds one `circle` element with `onclick="go()"` and `r="4"`; the text of element `d3k8` does not hold `<svg`
    const svg = '<svg><circle onclick="go()" r="4"/></svg>';
    const project = makeProject({ 'docs/login.md': diagramSource(svg) }, planConfig());

    await buildLogin(project);

    expect(project.text(PAGE)).toContain(svg);
    const block = project.page().get('d3k8');
    expect(block.tag).toBe('figure');
    const svgs = tagged(block, 'svg');
    expect(svgs, 'svg elements in d3k8').toHaveLength(1);
    const circles = svgs.flatMap((element) => tagged(element, 'circle'));
    expect(circles, 'circle elements in the svg').toHaveLength(1);
    expect(circles.map((circle) => [attr(circle, 'onclick'), attr(circle, 'r')])).toEqual([['go()', '4']]);
    expect(textOf(block)).not.toContain('<svg');
  });

  it('003-S01-T2.2 «SVG renders live»', async () => {
    // Test 003-S01-T2.2 «SVG renders live»: the page HTML holds that SVG string exactly; when the page is parsed, the `svg` in block `d3k8` holds a `script` element whose text is `globalThis.bfRan = 1`; it also holds a `rect` element with `onclick="globalThis.bfRan = 2"`; no output line names `d3k8`, and the command exits with code 0
    const svg =
      '<svg viewBox="0 0 10 10"><script>globalThis.bfRan = 1</script><rect width="10" height="10" onclick="globalThis.bfRan = 2"/></svg>';
    const project = makeProject({ 'docs/login.md': diagramSource(svg) }, planConfig());

    const run = await buildLogin(project);

    expect(project.text(PAGE)).toContain(svg);
    const svgs = tagged(project.page().get('d3k8'), 'svg');
    expect(svgs, 'svg elements in d3k8').toHaveLength(1);
    const scripts = svgs.flatMap((element) => tagged(element, 'script'));
    expect(scripts.map((script) => rawText(script))).toContain('globalThis.bfRan = 1');
    const rects = svgs.flatMap((element) => tagged(element, 'rect'));
    expect(rects.map((rect) => attr(rect, 'onclick'))).toContain('globalThis.bfRan = 2');
    expect(run.lines.filter((line) => namesWord(line, 'd3k8')), 'output lines naming d3k8').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('003-S01-T2.3 «SVG renders live»', async () => {
    // Test 003-S01-T2.3 «SVG renders live»: the page HTML holds those 5 lines byte for byte; when the page is parsed, block `d3k8` holds one `svg` element, which holds one `rect` and one `circle`; the text of element `d3k8` does not hold `<rect` or `<circle`
    const svg = ['<svg viewBox="0 0 20 10">', '  <rect width="10" height="10"/>', '', '  <circle cx="15" cy="5" r="4"/>', '</svg>'].join(
      '\n',
    );
    const project = makeProject({ 'docs/login.md': diagramSource(svg) }, planConfig());

    await buildLogin(project);

    expect(project.text(PAGE)).toContain(svg);
    const block = project.page().get('d3k8');
    const svgs = tagged(block, 'svg');
    expect(svgs, 'svg elements in d3k8').toHaveLength(1);
    expect(svgs.flatMap((element) => tagged(element, 'rect')), 'rect elements in the svg').toHaveLength(1);
    expect(svgs.flatMap((element) => tagged(element, 'circle')), 'circle elements in the svg').toHaveLength(1);
    const text = textOf(block);
    expect(text).not.toContain('<rect');
    expect(text).not.toContain('<circle');
  });

  it('003-S01-T2.4 «Mermaid source is handed to Mermaid»', async () => {
    // Test 003-S01-T2.4 «Mermaid source is handed to Mermaid»: when the page is parsed, element `d3k8` is a `figure` that holds exactly one `pre` element, and it has the class `mermaid`; that `pre` has no child element; its text is `graph TD; A-->B`, after removing at most one final line break
    const project = makeProject({ 'docs/login.md': diagramSource(mermaidFence(['graph TD; A-->B'])) }, planConfig());

    await buildLogin(project);

    const block = project.page().get('d3k8');
    expect(block.tag).toBe('figure');
    const pres = tagged(block, 'pre');
    expect(pres, 'pre elements in d3k8').toHaveLength(1);
    expect(mermaidPres(block), 'pre elements with the class mermaid').toHaveLength(1);
    const pre = pres[0];
    expect(pre && childElements(pre), 'child elements of the pre').toEqual([]);
    expect(pre && preText(pre)).toBe('graph TD; A-->B');
  });

  it('003-S01-T2.5 «Mermaid source is handed to Mermaid»', async () => {
    // Test 003-S01-T2.5 «Mermaid source is handed to Mermaid»: when the page is parsed, the `pre` element with the class `mermaid` in block `d3k8` has no child element; its text is those two lines, joined by one LF, after removing at most one final line break; the page has no `img` element, and no element has an attribute whose name starts with `on`
    const lines = ['graph TD', '  A["</pre><img src=x onerror=go()>"] --> B'];
    const project = makeProject({ 'docs/login.md': diagramSource(mermaidFence(lines)) }, planConfig());

    await buildLogin(project);

    const page = project.page();
    const pres = mermaidPres(page.get('d3k8'));
    expect(pres, 'pre elements with the class mermaid in d3k8').toHaveLength(1);
    const pre = pres[0];
    expect(pre && childElements(pre), 'child elements of the pre').toEqual([]);
    expect(pre && preText(pre)).toBe(lines.join('\n'));
    expect(tagged(page.doc, 'img'), 'img elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
  });

  it('003-S01-T2.6 «Mermaid source is handed to Mermaid»', async () => {
    // Test 003-S01-T2.6 «Mermaid source is handed to Mermaid»: when the page is parsed, block `d3k8` holds exactly one `pre` element with the class `mermaid`, and it has no child element; its text equals the fence's lines joined by LF, after removing at most one final line break
    const token = fc.constantFrom('A', 'node', 'B2', ' ', '<', '>', '&', '&amp;', '"', "'", '-->', ';');
    const line = fc.array(token, { minLength: 1, maxLength: 8 }).map((parts) => parts.join(''));
    await fc.assert(
      fc.asyncProperty(fc.array(line, { minLength: 1, maxLength: 6 }), async (lines) => {
        const project = makeProject({ 'docs/login.md': diagramSource(mermaidFence(lines)) }, planConfig());

        await buildLogin(project);

        const pres = mermaidPres(project.page().get('d3k8'));
        expect(pres, 'pre elements with the class mermaid in d3k8').toHaveLength(1);
        const pre = pres[0];
        expect(pre && childElements(pre), 'child elements of the pre').toEqual([]);
        expect(pre && preText(pre)).toBe(lines.join('\n'));
      }),
      { numRuns: 40 },
    );
  }, 60_000);
});
