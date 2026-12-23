import { describe, expect, it } from 'vitest';
import { build, exportFeature } from '../../src/index.js';
import { attr, descendants, textOf, type HtmlElement } from '../support/html.js';
import { makeProject, type Project } from '../support/project.js';
import { runSplit, type SplitRun } from '../support/split-run.js';

function acceptanceSource(items: string[]): string {
  return `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

<!-- bf:ac p9w3 -->
${items.map((item) => `- ${item}`).join('\n')}
`;
}

/** The `data-field` values inside a block, in page order, one per field (a field nested in a field is part of it). */
function fieldsOf(block: HtmlElement): string[] {
  const insideAnotherField = (element: HtmlElement): boolean => {
    let parent = element.parent;
    while (parent && parent !== block) {
      if (parent.attrs.has('data-field')) return true;
      parent = parent.parent;
    }
    return false;
  };
  return descendants(block)
    .filter((element) => element.attrs.has('data-field') && !insideAnotherField(element))
    .map((element) => attr(element, 'data-field') ?? '');
}

/** The top-level field elements of a block, in page order. */
function topFields(block: HtmlElement): HtmlElement[] {
  const insideAnotherField = (element: HtmlElement): boolean => {
    let parent = element.parent;
    while (parent && parent !== block) {
      if (parent.attrs.has('data-field')) return true;
      parent = parent.parent;
    }
    return false;
  };
  return descendants(block).filter((element) => element.attrs.has('data-field') && !insideAnotherField(element));
}

/** The text of each top-level field of a block, in page order. */
function fieldTextsOf(block: HtmlElement): string[] {
  return topFields(block).map((element) => textOf(element));
}

/** Lines on the standard output, the error stream, and in `beautifact/build.log` that hold `p9w3` or a shape code. */
function shapeLines(project: Project, run: SplitRun): string[] {
  const log = (project.text('beautifact/build.log') ?? '').split(/\r?\n/).filter((line) => line !== '');
  return [...run.out, ...run.err, ...log].filter((line) => ['p9w3', 'missing-when', 'missing-then'].some((word) => line.includes(word)));
}

describe('Acceptance blocks and diagrams', () => {
  it('T4.1 Given, When, two Then, and But become a description list in order', async () => {
    // Test T4.1 «Given When two Then and But»: block `p9w3` is a `dl`. Its fields carry `data-field` set to `given`, `when`, `then`, `then`, and `but`, in that order.
    const project = makeProject({
      'docs/login.md': acceptanceSource([
        '**Given** 4 failed attempts',
        '**When** the user fails once more',
        '**Then** login is blocked',
        '**Then** a timer is shown',
        '**But** the counter is not reset',
      ]),
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const block = project.page().get('p9w3');
    expect(block.tag).toBe('dl');
    expect(fieldsOf(block)).toEqual(['given', 'when', 'then', 'then', 'but']);
  });

  it('T4.2 Gherkin labels match in any case', async () => {
    // Test T4.2 «Given When two Then and But»: the same five `data-field` values, in the same order
    const project = makeProject({
      'docs/login.md': acceptanceSource([
        '**given** 4 failed attempts',
        '**WHEN** the user fails once more',
        '**then** login is blocked',
        '**Then** a timer is shown',
        '**bUT** the counter is not reset',
      ]),
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    expect(fieldsOf(project.page().get('p9w3'))).toEqual(['given', 'when', 'then', 'then', 'but']);
  });

  it('T4.3 an acceptance block with no When is not reported', async () => {
    // Test T4.3 «Missing When or Then is reported»: `bf build docs/login.md` exits with code 0 and writes `beautifact/docs/docs/login.html`; block `p9w3` is a `dl` whose fields are `data-field="given"` then `data-field="then"`, holding «4 failed attempts» and «login is blocked»; no line on the standard output, on the error stream, or in `beautifact/build.log` holds `p9w3`, `missing-when`, or `missing-then`
    const project = makeProject({
      'docs/login.md': acceptanceSource(['**Given** 4 failed attempts', '**Then** login is blocked']),
    });

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(run.code, 'exit code').toBe(0);
    expect(project.bytes('beautifact/docs/docs/login.html'), 'page is written').toBeDefined();
    const block = project.page().get('p9w3');
    expect(block.tag).toBe('dl');
    expect(fieldsOf(block)).toEqual(['given', 'then']);
    const texts = fieldTextsOf(block);
    expect(texts[0]).toContain('4 failed attempts');
    expect(texts[1]).toContain('login is blocked');
    expect(shapeLines(project, run), 'lines holding p9w3, missing-when, or missing-then').toEqual([]);
  });

  it('T4.4 an acceptance block with no Then is not reported', async () => {
    // Test T4.4 «Missing When or Then is reported»: `bf build docs/login.md` exits with code 0 and writes `beautifact/docs/docs/login.html`; block `p9w3` is a `dl` whose fields are `data-field="given"` then `data-field="when"`, holding «4 failed attempts» and «the user fails once more»; no line on the standard output, on the error stream, or in `beautifact/build.log` holds `p9w3`, `missing-when`, or `missing-then`
    const project = makeProject({
      'docs/login.md': acceptanceSource(['**Given** 4 failed attempts', '**When** the user fails once more']),
    });

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(run.code, 'exit code').toBe(0);
    expect(project.bytes('beautifact/docs/docs/login.html'), 'page is written').toBeDefined();
    const block = project.page().get('p9w3');
    expect(block.tag).toBe('dl');
    expect(fieldsOf(block)).toEqual(['given', 'when']);
    const texts = fieldTextsOf(block);
    expect(texts[0]).toContain('4 failed attempts');
    expect(texts[1]).toContain('the user fails once more');
    expect(shapeLines(project, run), 'lines holding p9w3, missing-when, or missing-then').toEqual([]);
  });

  it('T4.5 two acceptance blocks export as two Gherkin scenarios', async () => {
    // Test T4.5 «Acceptance blocks become a feature file»: the file `beautifact/features/docs-login.feature` contains `Scenario: Fifth failure` and `Scenario: Lock expires`, and each scenario's `Given`, `When`, and `Then` lines
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked

#### Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass
- **Then** login is allowed
`,
    });

    await exportFeature({ root: project.root, file: 'docs/login.md' });

    const feature = project.text('beautifact/features/docs-login.feature');
    expect(feature).toBeTypeOf('string');
    const lines = (feature ?? '').split(/\r?\n/).map((line) => line.trim());
    const expected = [
      'Scenario: Fifth failure',
      'Given 4 failed attempts',
      'When the user fails once more',
      'Then login is blocked',
      'Scenario: Lock expires',
      'Given the account is locked',
      'When 15 min pass',
      'Then login is allowed',
    ];
    // Each expected line, in this order, each after the previous one: the steps sit under their own scenario.
    expect(lines.filter((line) => expected.includes(line))).toEqual(expected);
  });

  it('T4.6 SVG diagram source renders as live markup', async () => {
    // Test T4.6 «SVG renders live»: the page HTML holds that SVG string exactly; when the page is parsed as HTML, block `d3k8` holds exactly one `svg` element, and that `svg` holds exactly one `rect` element with `width="10"` and `height="10"`; the text of block `d3k8` does not hold `<svg` or `<rect`
    const svg = '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    const project = makeProject({
      'docs/login.md': `<!-- bf:diagram d3k8 -->
${svg}
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    expect(page.html, 'page HTML holds the SVG string').toContain(svg);
    const block = page.get('d3k8');
    const svgs = descendants(block).filter((element) => element.tag === 'svg');
    expect(svgs, 'svg elements in d3k8').toHaveLength(1);
    const rects = descendants(svgs[0] ?? block).filter((element) => element.tag === 'rect');
    expect(rects, 'rect elements in the svg').toHaveLength(1);
    expect(attr(rects[0] ?? block, 'width')).toBe('10');
    expect(attr(rects[0] ?? block, 'height')).toBe('10');
    const text = textOf(block);
    expect(text).not.toContain('<svg');
    expect(text).not.toContain('<rect');
  });

  it('T4.7 Mermaid diagram source is copied as the block text', async () => {
    // Test T4.7 «Diagram source is copied»: the text of block `d3k8` is `graph TD; A-->B`
    const project = makeProject({
      'docs/login.md': `<!-- bf:diagram d3k8 -->
\`\`\`mermaid
graph TD; A-->B
\`\`\`
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    expect(textOf(project.page().get('d3k8'))).toBe('graph TD; A-->B');
  });

  it('T4.8 script and event handlers in an SVG diagram render live, beside the JSON index', async () => {
    // Test T4.8 «SVG renders live»: the page HTML holds that SVG string exactly; when the page is parsed as HTML, the `svg` in block `d3k8` holds a `script` element whose text is `globalThis.bfRan = 1`; that `svg` also holds a `rect` element with `onclick="globalThis.bfRan = 2"`; the text of block `d3k8` does not hold `<script>`; the page has exactly three `script` elements: the one inside the `svg`, the inline event script with no `src`, and the parser's JSON index with `type="application/json"`, whose content parses as JSON and holds `d3k8`; the command exits with code 0
    const svg =
      '<svg viewBox="0 0 10 10"><script>globalThis.bfRan = 1</script><rect width="10" height="10" onclick="globalThis.bfRan = 2"/></svg>';
    const project = makeProject({
      'docs/login.md': `<!-- bf:diagram d3k8 -->
${svg}
`,
    });

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(run.code, 'exit code').toBe(0);
    const page = project.page();
    expect(page.html, 'page HTML holds the SVG string').toContain(svg);
    const block = page.get('d3k8');
    const svgs = descendants(block).filter((element) => element.tag === 'svg');
    expect(svgs, 'svg elements in d3k8').toHaveLength(1);
    const liveSvg = svgs[0] ?? block;
    const svgScripts = descendants(liveSvg).filter((element) => element.tag === 'script');
    expect(svgScripts, 'script elements in the svg').toHaveLength(1);
    const scriptText = (svgScripts[0]?.children ?? []).map((child) => (child.kind === 'text' ? child.value : '')).join('');
    expect(scriptText).toBe('globalThis.bfRan = 1');
    const rects = descendants(liveSvg).filter((element) => element.tag === 'rect');
    expect(rects.map((rect) => attr(rect, 'onclick')), 'onclick of each rect in the svg').toContain('globalThis.bfRan = 2');
    expect(textOf(block)).not.toContain('<script>');
    const scripts = page.elements().filter((element) => element.tag === 'script');
    expect(scripts, 'script elements on the page').toHaveLength(3);
    expect(scripts.filter((script) => script === svgScripts[0]), 'the script inside the svg').toHaveLength(1);
    const others = scripts.filter((script) => script !== svgScripts[0]);
    const events = others.filter((script) =>
      script.children.some((child) => child.kind === 'text' && child.value.includes('window.beautifact')),
    );
    expect(events, 'the event script').toHaveLength(1);
    expect(events[0]?.attrs.has('src'), 'the event script has a src').toBe(false);
    const index = others.filter((script) => script !== events[0]);
    expect(index.map((script) => attr(script, 'type')), 'the other script is the JSON index').toEqual(['application/json']);
    const body = (index[0]?.children ?? []).map((child) => (child.kind === 'text' ? child.value : '')).join('');
    const parsed: unknown = JSON.parse(body);
    expect(parsed).toBeTypeOf('object');
    expect(parsed).toHaveProperty('d3k8');
  });

  it('T4.9 the feature file name is the source path with its folders joined by a dash', async () => {
    // Test T4.9 «Feature file name comes from the path»: the file `beautifact/features/openspec-changes-001-demo-specs-auth-spec.feature` exists, and it is the only file in `beautifact/features/`
    const delta = 'openspec/changes/001-demo/specs/auth/spec.md';
    const project = makeProject({
      [delta]: `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`,
    });

    await exportFeature({ root: project.root, file: delta });

    expect([...project.snapshot('beautifact/features').keys()]).toEqual([
      'beautifact/features/openspec-changes-001-demo-specs-auth-spec.feature',
    ]);
  });
});
