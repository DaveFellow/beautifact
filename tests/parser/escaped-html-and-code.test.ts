import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { contains, textOf } from '../support/html.js';
import {
  buildLogin,
  expectOnlyIndexScript,
  handlerAttributes,
  mermaidPres,
  occurrences,
  planConfig,
  tagged,
} from '../support/open-design.js';
import { makeProject, type Page } from '../support/project.js';

/** Builds `docs/login.md` with the plan config and returns the parsed page. */
async function buildPage(source: string): Promise<Page> {
  const project = makeProject({ 'docs/login.md': source }, planConfig());
  await buildLogin(project);
  return project.page();
}

const SEC_HEAD = `## Login
<!-- bf:sec m4q1 -->
`;

const DIAGRAM_HEAD = `### Diagram: Login flow
<!-- bf:diagram d3k8 -->
`;

type Place = 'sec' | 'req' | 'top' | 'list' | 'inline';

/** The T3.3 source with `fragment` at `place`, or the same source without it when `fragment` is undefined. */
function fragmentSource(place: Place, fragment: string | undefined): string {
  const ownParagraph = fragment === undefined ? '' : `\n${fragment}\n`;
  switch (place) {
    case 'sec':
      return `${SEC_HEAD}Users sign in with email.\n${ownParagraph}`;
    case 'req':
      return `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
${ownParagraph}`;
    case 'top':
      return `${fragment === undefined ? '' : `${fragment}\n\n`}${SEC_HEAD}Users sign in with email.\n`;
    case 'list':
      return `${SEC_HEAD}- Users sign in with email.\n${fragment === undefined ? '' : `- ${fragment}\n`}`;
    case 'inline':
      return `${SEC_HEAD}Users sign in with email.${fragment === undefined ? '' : ` ${fragment}`}\n`;
  }
}

type Form = 'backtick' | 'tilde' | 'indented' | 'inline1' | 'inline2';

/** The T3.7 code form holding `content`. The language applies to fences only. */
function codeForm(form: Form, language: string, content: string): string {
  switch (form) {
    case 'backtick':
      return `\`\`\`${language}\n${content}\n\`\`\``;
    case 'tilde':
      return `~~~${language}\n${content}\n~~~`;
    case 'indented':
      return `    ${content}`;
    case 'inline1':
      return `See \`${content}\` here.`;
    case 'inline2':
      return `See \`\`${content}\`\` here.`;
  }
}

/** The T3.7 source: block `m4q1` or diagram block `d3k8`, with `code` after its paragraph, or without it. */
function codeSource(block: 'sec' | 'diagram', code: string | undefined): string {
  const head = block === 'sec' ? `${SEC_HEAD}Users sign in with email.\n` : `${DIAGRAM_HEAD}The login flow.\n`;
  return code === undefined ? head : `${head}\n${code}\n`;
}

describe('Escaped HTML and code', () => {
  it('003-S01-T3.1 «SVG outside a diagram stays text»', async () => {
    // Test 003-S01-T3.1 «SVG outside a diagram stays text»: when the page is parsed, the text of element `m4q1` holds `<svg><circle onclick="go()" r="4"/></svg>`; the page has no `svg` element and no `circle` element; no element has an attribute whose name starts with `on`
    const svg = '<svg><circle onclick="go()" r="4"/></svg>';
    const page = await buildPage(`${SEC_HEAD}Users sign in with email.

${svg}
`);

    expect(textOf(page.get('m4q1'))).toContain(svg);
    expect(tagged(page.doc, 'svg'), 'svg elements').toEqual([]);
    expect(tagged(page.doc, 'circle'), 'circle elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
  });

  it('003-S01-T3.2 «SVG outside a diagram stays text»', async () => {
    // Test 003-S01-T3.2 «SVG outside a diagram stays text»: when the page is parsed, block `d3k8` holds one live `svg` element; block `x8r5` is not inside block `d3k8`; the text of block `x8r5` holds its SVG string, and block `x8r5` holds no `svg` element; the page has exactly one `svg` element, and no element has an attribute whose name starts with `on`
    const typedSvg = '<svg viewBox="0 0 4 4"><rect onclick="go()" width="4" height="4"/></svg>';
    const page = await buildPage(`<!-- bf:diagram d3k8 -->
<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>

<!-- bf:sec x8r5 -->
${typedSvg}
`);

    const diagram = page.get('d3k8');
    const section = page.get('x8r5');
    expect(tagged(diagram, 'svg'), 'live svg elements in d3k8').toHaveLength(1);
    expect(contains(diagram, section), 'x8r5 sits inside d3k8').toBe(false);
    expect(textOf(section)).toContain(typedSvg);
    expect(tagged(section, 'svg'), 'svg elements in x8r5').toEqual([]);
    expect(tagged(page.doc, 'svg'), 'svg elements on the page').toHaveLength(1);
    expect(handlerAttributes(page)).toEqual([]);
  });

  it('003-S01-T3.3 «SVG outside a diagram stays text»', async () => {
    // Test 003-S01-T3.3 «SVG outside a diagram stays text»: when the page is parsed, the page text holds the fragment; only the index script exists; no element has an attribute whose name starts with `on`; the page has no more `svg`, `img`, `iframe`, `style`, `object`, or `embed` elements than the fresh copy's page
    const fragments = [
      '<svg onload="go()"><rect width="4" height="4"/></svg>',
      '<img src=x onerror="go()">',
      '<iframe src="https://example.com"></iframe>',
      '<script>go()</script>',
      '<div onclick="go()">x</div>',
      '<style>body{display:none}</style>',
      '<object data="x.svg"></object>',
      '<embed src="x.svg">',
    ];
    const counted = ['svg', 'img', 'iframe', 'style', 'object', 'embed'];
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...fragments),
        fc.constantFrom<Place>('sec', 'req', 'top', 'list', 'inline'),
        async (fragment, place) => {
          const page = await buildPage(fragmentSource(place, fragment));
          const freshPage = await buildPage(fragmentSource(place, undefined));

          expect(textOf(page.doc)).toContain(fragment);
          expectOnlyIndexScript(page);
          expect(handlerAttributes(page)).toEqual([]);
          for (const tag of counted) {
            expect(tagged(page.doc, tag).length, `${tag} elements`).toBeLessThanOrEqual(tagged(freshPage.doc, tag).length);
          }
        },
      ),
      { numRuns: 60 },
    );
  }, 60_000);

  it('003-S01-T3.4 «Code stays escaped»', async () => {
    // Test 003-S01-T3.4 «Code stays escaped»: when the page is parsed, the text of element `m4q1` holds `<script>go()</script>`; only the index script exists
    const page = await buildPage(`${SEC_HEAD}\`\`\`html
<script>go()</script>
\`\`\`
`);

    expect(textOf(page.get('m4q1'))).toContain('<script>go()</script>');
    expectOnlyIndexScript(page);
  });

  it('003-S01-T3.5 «Code stays escaped»', async () => {
    // Test 003-S01-T3.5 «Code stays escaped»: when the page is parsed, the text of element `m4q1` holds `Run <script>go()</script> now.`; only the index script exists
    const page = await buildPage(`${SEC_HEAD}Run \`<script>go()</script>\` now.
`);

    expect(textOf(page.get('m4q1'))).toContain('Run <script>go()</script> now.');
    expectOnlyIndexScript(page);
  });

  it('003-S01-T3.6 «Code stays escaped»', async () => {
    // Test 003-S01-T3.6 «Code stays escaped»: when the page is parsed, the text of element `d3k8` holds `<script>go()</script>` three times; the text of element `d3k8` holds `<img src=x onerror="go()">` and `Flow <script>go()</script> here.`; the page has no `img` element; only the index script exists; no element has an attribute whose name starts with `on`; block `d3k8` holds no `pre` element with the class `mermaid`; block `d3k8` holds one live `svg` element with one `rect`
    const page = await buildPage(`${DIAGRAM_HEAD}See \`<script>go()</script>\` below.

\`\`\`html
<script>go()</script>
\`\`\`

<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>

<img src=x onerror="go()">

Flow <script>go()</script> here.
`);

    const block = page.get('d3k8');
    const text = textOf(block);
    expect(occurrences(text, '<script>go()</script>')).toBe(3);
    expect(text).toContain('<img src=x onerror="go()">');
    expect(text).toContain('Flow <script>go()</script> here.');
    expect(tagged(page.doc, 'img'), 'img elements').toEqual([]);
    expectOnlyIndexScript(page);
    expect(handlerAttributes(page)).toEqual([]);
    expect(mermaidPres(block), 'pre elements with the class mermaid in d3k8').toEqual([]);
    const svgs = tagged(block, 'svg');
    expect(svgs, 'live svg elements in d3k8').toHaveLength(1);
    expect(svgs.flatMap((svg) => tagged(svg, 'rect')), 'rect elements in the svg').toHaveLength(1);
  });

  it('003-S01-T3.7 «Code stays escaped»', async () => {
    // Test 003-S01-T3.7 «Code stays escaped»: when the page is parsed, the page text holds the content; only the index script exists; no element has an attribute whose name starts with `on`; the page has no more `svg` elements than the fresh copy's page
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('<script>go()</script>', '<svg onload="go()"></svg>'),
        fc.constantFrom<Form>('backtick', 'tilde', 'indented', 'inline1', 'inline2'),
        fc.constantFrom('', 'html', 'svg', 'js', 'mermaid'),
        fc.constantFrom<'sec' | 'diagram'>('sec', 'diagram'),
        async (content, form, language, block) => {
          const page = await buildPage(codeSource(block, codeForm(form, language, content)));
          const freshPage = await buildPage(codeSource(block, undefined));

          expect(textOf(page.doc)).toContain(content);
          expectOnlyIndexScript(page);
          expect(handlerAttributes(page)).toEqual([]);
          expect(tagged(page.doc, 'svg').length, 'svg elements').toBeLessThanOrEqual(tagged(freshPage.doc, 'svg').length);
        },
      ),
      { numRuns: 80 },
    );
  }, 60_000);
});
