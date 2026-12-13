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

  it('T4.6 SVG diagram source is copied as the block text, not as live markup', async () => {
    // Test T4.6 «Diagram source is copied»: when the page is parsed as HTML, the text of block `d3k8` equals that SVG string, and block `d3k8` holds no `svg` element
    const svg = '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    const project = makeProject({
      'docs/login.md': `<!-- bf:diagram d3k8 -->
${svg}
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const block = project.page().get('d3k8');
    expect(textOf(block)).toBe(svg);
    expect(descendants(block).filter((element) => element.tag === 'svg')).toEqual([]);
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

  it('T4.8 script and event handlers in an SVG diagram stay text, and the only script is the JSON index', async () => {
    // Test T4.8 «Diagram script stays text»: when the page is parsed as HTML, the text of block `d3k8` holds `<script>globalThis.bfRan = 1</script>` and `onclick="globalThis.bfRan = 2"`; every `script` element on the page has `type="application/json"` and is the parser's own JSON index; no other `script` element exists; no element on the page has an attribute whose name starts with `on`
    const project = makeProject({
      'docs/login.md': `<!-- bf:diagram d3k8 -->
<svg viewBox="0 0 10 10"><script>globalThis.bfRan = 1</script><rect width="10" height="10" onclick="globalThis.bfRan = 2"/></svg>
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const text = textOf(page.get('d3k8'));
    expect(text).toContain('<script>globalThis.bfRan = 1</script>');
    expect(text).toContain('onclick="globalThis.bfRan = 2"');
    const scripts = page.elements().filter((element) => element.tag === 'script');
    expect(scripts, 'one script element: the JSON index').toHaveLength(1);
    expect(scripts.map((script) => attr(script, 'type'))).toEqual(['application/json']);
    const body = (scripts[0]?.children ?? []).map((child) => (child.kind === 'text' ? child.value : '')).join('');
    const parsed: unknown = JSON.parse(body);
    expect(parsed).toBeTypeOf('object');
    expect(parsed).toMatchObject({ d3k8: { file: 'docs/login.md', status: 'active' } });
    const handlers = page.elements().flatMap((element) => [...element.attrs.keys()].filter((name) => name.startsWith('on')));
    expect(handlers).toEqual([]);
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
