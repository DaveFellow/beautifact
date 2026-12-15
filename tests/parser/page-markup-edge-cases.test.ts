import { describe, expect, it } from 'vitest';
import { attr, contains, descendants, textOf, type HtmlElement } from '../support/html.js';
import { runCli, type CliRun } from '../support/outside-root.js';
import { makeProject, pagePathFor, type Page, type Project } from '../support/project.js';

/** Builds `docs/login.md` holding `source`. */
async function built(source: string): Promise<{ project: Project; page: Page; run: CliRun }> {
  const project = makeProject({ 'docs/login.md': source });
  const run = await runCli(project, ['build', 'docs/login.md']);
  return { project, page: project.page(), run };
}

/** The text nodes of `element` joined as they are, with no space added. */
function rawText(element: HtmlElement): string {
  return element.children.map((child) => (child.kind === 'text' ? child.value : rawText(child))).join('');
}

/** The first element with tag `tag` whose visible text includes `text`. Asserts it exists. */
function elementWithText(page: Page, tag: string, text: string): HtmlElement {
  const found = page.elements().find((element) => element.tag === tag && textOf(element).includes(text));
  expect(found, `${tag} holding «${text}»`).toBeDefined();
  return found as HtmlElement;
}

function missingHintLines(run: CliRun, name: string): string[] {
  return run.lines.filter((line) => /missing-hint/i.test(line) && line.includes(name));
}

describe('Page markup edge cases', () => {
  it('T35.24 an acceptance block shows the heading and each item once, in source order', async () => {
    // Test T35.24 «Given When two Then and But»: the block's text, with spaces collapsed, is the heading text followed by each item's text exactly once, in source order. The `note` item is shown. No other text appears.
    const { page } = await built(`#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked

  The lock lasts 15 min.
- **Then** a timer is shown
- **But** the counter is not reset
- note
`);

    expect(textOf(page.get('p9w3'))).toBe(
      [
        'Scenario: Fifth failure',
        'Given 4 failed attempts',
        'When the user fails once more',
        'Then login is blocked The lock lasts 15 min.',
        'Then a timer is shown',
        'But the counter is not reset',
        'note',
      ].join(' '),
    );
  });

  it('T35.25 a loose steps list, a bare fence, and a two-line paragraph keep their own text only', async () => {
    // Test T35.25 «Hint above another element types it»: block `t2n8` holds both items, and its text equals the source words. The `<code>` element has no attribute. The paragraph reads «line one line two», with a space or line break between the two lines. No text appears that is not in the source.
    const source = `<!-- bf:steps t2n8 -->
1. Add lockout counter

   Store it per account.

2. Show the timer

   Count down from 15 min.

\`\`\`
counter = 5
\`\`\`

line one
line two
`;
    const { page } = await built(source);

    const steps = page.get('t2n8');
    expect(steps.children.filter((child) => child.kind === 'element' && child.tag === 'li'), 'items of t2n8').toHaveLength(2);
    expect(textOf(steps)).toBe('Add lockout counter Store it per account. Show the timer Count down from 15 min.');
    const code = page.elements().find((element) => element.tag === 'code');
    expect(code, 'code element').toBeDefined();
    expect([...(code?.attrs.keys() ?? [])], 'code attributes').toEqual([]);
    expect(textOf(elementWithText(page, 'p', 'line one'))).toBe('line one line two');
    const sourceWords = new Set(source.split(/\s+/));
    const root = page.artifactRoot() ?? page.doc;
    const extra = textOf(root).split(' ').filter((word) => !sourceWords.has(word));
    expect(extra, 'page words not in the source').toEqual([]);
  });

  it('T35.26 only typed blocks with classes carry a class attribute', async () => {
    // Test T35.26 «Allowed modifier becomes a class»: the class attribute of `k7m2` is exactly `card warn`. `x8r5`, the untyped paragraph, and the untyped list have no class attribute.
    const { page } = await built(`### Requirement: Login lockout
<!-- bf:req.warn k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

<!-- bf:sec x8r5 -->
Sessions end after 30 min idle.

Untyped paragraph.

- untyped item
`);

    expect(attr(page.get('k7m2'), 'class')).toBe('card warn');
    expect(attr(page.get('x8r5'), 'class'), 'class of x8r5').toBeUndefined();
    expect(attr(elementWithText(page, 'p', 'Untyped paragraph.'), 'class'), 'class of the untyped paragraph').toBeUndefined();
    expect(attr(elementWithText(page, 'ul', 'untyped item'), 'class'), 'class of the untyped list').toBeUndefined();
  });

  it('T35.27 a modifier far from every allowed one is reported once and not fixed', async () => {
    // Test T35.27 «Config drives the page»: the class of `k7m2` is exactly `card`. There is exactly one `E-unknown-modifier` line naming `zzzzzz`, and no `fixed:` line.
    const { page, run } = await built('### Requirement: Login lockout\n<!-- bf:req.zzzzzz k7m2 -->\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n');

    expect(attr(page.get('k7m2'), 'class')).toBe('card');
    expect(run.lines.filter((line) => /E-unknown-modifier/.test(line) && line.includes('zzzzzz')), 'E-unknown-modifier lines').toHaveLength(1);
    expect(run.lines.filter((line) => /fixed:/.test(line)), 'fixed: lines').toEqual([]);
  });

  it('T35.28 an event named with its trigger copies it only when the trigger matches', async () => {
    // Test T35.28 «Half pair is not guessed»: `k7m2` has `data-on="click"` and `data-call="button.open"`. `x8r5` has no `data-on`, and one report line names `openModal`.
    const { page, run } = await built(`### Requirement: Login lockout
<!-- bf:req/card|click:openModal k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req/card|hover:openModal x8r5 -->
WHEN 30 min pass THE SYSTEM SHALL end the session
`);

    expect(attr(page.get('k7m2'), 'data-on')).toBe('click');
    expect(attr(page.get('k7m2'), 'data-call')).toBe('button.open');
    expect(attr(page.get('x8r5'), 'data-on'), 'data-on of x8r5').toBeUndefined();
    expect(run.lines.filter((line) => line.includes('openModal')), 'lines naming openModal').toHaveLength(1);
  });

  it('T35.31 a hint with a type that is not configured leaves the paragraph untyped, with one line', async () => {
    // Test T35.31 «Untyped block is reported»: the page is written, the paragraph is untyped, one line names `widget`, and the exit code is 0.
    const { project, page, run } = await built('<!-- bf:widget -->\nOpen items.\n');

    expect(project.bytes(pagePathFor('docs/login.md')), 'page is written').toBeDefined();
    const paragraph = elementWithText(page, 'p', 'Open items.');
    expect(page.isTyped(paragraph), 'the paragraph is typed').toBe(false);
    expect(page.typedAncestors(paragraph), 'typed blocks around the paragraph').toEqual([]);
    expect(run.lines.filter((line) => line.includes('widget')), 'lines naming widget').toHaveLength(1);
    expect(run.code).toBe(0);
  });

  it('T35.32 a hint followed by another hint is dangling, and the second hint types the paragraph', async () => {
    // Test T35.32 «Dangling hint is reported»: the page is written. One dangling line is printed for the first hint. The paragraph is block `x8r5`. Exit code 0.
    const { project, page, run } = await built('<!-- bf:sec -->\n<!-- bf:sec x8r5 -->\nSessions end after 30 min idle.\n');

    expect(project.bytes(pagePathFor('docs/login.md')), 'page is written').toBeDefined();
    expect(run.lines.filter((line) => /dangling/i.test(line)), 'dangling lines').toHaveLength(1);
    expect(textOf(page.get('x8r5'))).toBe('Sessions end after 30 min idle.');
    expect(run.code).toBe(0);
  });

  it('T35.33 a hint after a blank line, right after a paragraph, or under a heading after a paragraph is placed right', async () => {
    // Test T35.33 «Hint above another element types it»: case 1: the heading is untyped and reported as missing a hint, and the paragraph is block `x8r5`; case 2: `x8r5` holds «Typed text.», and no hint text shows; case 3: the heading is block `k7m2`
    const first = await built('### Requirement: Login lockout\n\n<!-- bf:sec x8r5 -->\nSessions end after 30 min idle.\n');
    const heading = first.page.heading('Requirement: Login lockout');
    expect(first.page.isTyped(heading) || first.page.typedAncestors(heading).length > 0, 'case 1: the heading is typed').toBe(false);
    expect(missingHintLines(first.run, 'Login lockout'), 'case 1: missing-hint lines').toHaveLength(1);
    expect(textOf(first.page.get('x8r5')), 'case 1: block x8r5').toBe('Sessions end after 30 min idle.');

    const second = await built('Intro line.\n<!-- bf:sec x8r5 -->\nTyped text.\n');
    const typed = second.page.get('x8r5');
    expect(textOf(typed), 'case 2: block x8r5').toBe('Typed text.');
    expect(contains(typed, elementWithText(second.page, 'p', 'Intro line.')), 'case 2: «Intro line.» inside x8r5').toBe(false);
    expect(textOf(second.page.artifactRoot() ?? second.page.doc), 'case 2: page text').not.toMatch(/bf:|<!--|-->/);

    const third = await built('Intro line.\n### Requirement: Login lockout\n<!-- bf:req k7m2 -->\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n');
    const block = third.page.get('k7m2');
    expect(contains(block, third.page.heading('Requirement: Login lockout')), 'case 3: k7m2 holds the heading').toBe(true);
  });

  it('T35.34 a hint above a blank line and a heading types neither the heading nor a new block', async () => {
    // Test T35.34 «Hint above a heading is ignored»: `k7m2` does not contain «Requirement: B». B is untyped and reported as missing a hint. There is no block `x8r5`.
    const { page, run } = await built(`### Requirement: A
<!-- bf:req k7m2 -->
WHEN A happens THE SYSTEM SHALL act

<!-- bf:req x8r5 -->

### Requirement: B
WHEN B happens THE SYSTEM SHALL act
`);

    expect(textOf(page.get('k7m2'))).not.toContain('Requirement: B');
    const heading = page.heading('Requirement: B');
    expect(page.isTyped(heading) || page.typedAncestors(heading).length > 0, 'B is typed').toBe(false);
    expect(missingHintLines(run, 'Requirement: B'), 'missing-hint lines for B').toHaveLength(1);
    expect(page.find('x8r5'), 'block x8r5').toBeUndefined();
  });

  it('T35.35 a four-backtick fence holding shorter fences and a hint keeps the hint as code', async () => {
    // Test T35.35 «Fenced hint is not a hint»: the hint line shows as text inside the code. There is no block `x8r5`.
    const { page } = await built('````\n```\n~~~\n<!-- bf:sec x8r5 -->\n````\n');

    const code = page.elements().find((element) => element.tag === 'code');
    expect(code, 'code element').toBeDefined();
    expect(rawText(code ?? page.doc)).toContain('<!-- bf:sec x8r5 -->');
    expect(page.find('x8r5'), 'block x8r5').toBeUndefined();
  });

  it('T35.36 a diagram renders its whole fragment live, ends at its markup, and survives an unclosed tag', async () => {
    // Test T35.36 «SVG renders live»: case 1: the page HTML holds the fragment byte for byte. When the page is parsed, block `d3k8` holds exactly one `svg`, which holds one `rect` and one `circle`, and the text of `d3k8` does not hold `<rect` or `<circle`; cases 2 and 3: `x8r5` is its own block, outside the diagram; case 4: the page is written and the exit code is 0
    const fragment = '  <svg viewBox="0 0 10 10">\n    <rect width="10" height="10"/>\n\n    <circle r="2"/>\n  </svg>';
    const first = await built(`<!-- bf:diagram d3k8 -->\n${fragment}\n`);
    expect(first.page.html, 'case 1: page HTML holds the fragment').toContain(fragment);
    const diagram = first.page.get('d3k8');
    const svgs = descendants(diagram).filter((element) => element.tag === 'svg');
    expect(svgs, 'case 1: svg elements in d3k8').toHaveLength(1);
    const inSvg = descendants(svgs[0] ?? diagram);
    expect(inSvg.filter((element) => element.tag === 'rect'), 'case 1: rect elements in the svg').toHaveLength(1);
    expect(inSvg.filter((element) => element.tag === 'circle'), 'case 1: circle elements in the svg').toHaveLength(1);
    const diagramText = textOf(diagram);
    expect(diagramText, 'case 1: diagram text').not.toContain('<rect');
    expect(diagramText, 'case 1: diagram text').not.toContain('<circle');

    const second = await built(`<!-- bf:diagram d3k8 -->\n${fragment}\n\n<!-- bf:sec x8r5 -->\nSessions end after 30 min idle.\n`);
    expect(contains(second.page.get('d3k8'), second.page.get('x8r5')), 'case 2: x8r5 inside the diagram').toBe(false);
    expect(textOf(second.page.get('x8r5')), 'case 2: block x8r5').toBe('Sessions end after 30 min idle.');

    const third = await built('<!-- bf:diagram d3k8 -->\n<div>x</div>\n\n<!-- bf:sec x8r5 -->\nSessions end after 30 min idle.\n');
    expect(contains(third.page.get('d3k8'), third.page.get('x8r5')), 'case 3: x8r5 inside the diagram').toBe(false);
    expect(textOf(third.page.get('x8r5')), 'case 3: block x8r5').toBe('Sessions end after 30 min idle.');

    const fourth = await built('## Login\n<!-- bf:sec m4q1 -->\n\n<!-- bf:diagram d3k8 -->\n<svg viewBox="0 0 10 10">\n');
    expect(fourth.project.bytes(pagePathFor('docs/login.md')), 'case 4: page is written').toBeDefined();
    expect(fourth.run.code, 'case 4: exit code').toBe(0);
  });

  it('T35.38 two protocol-relative links on one line give two warnings with exact targets', async () => {
    // Test T35.38 «Protocol-relative link stays text»: exactly two warning lines, with labels exactly `//h/one` and `//h/two`.
    const { run } = await built('[a](//h/one)[b](//h/two)\n');

    const warnings = run.lines.filter((line) => line.includes('//h/'));
    expect(warnings, 'warning lines').toHaveLength(2);
    const targets = warnings.map((line) => line.match(/\/\/[^\s"'`]+/g) ?? []);
    expect(targets.map((found) => found.length), 'targets per line').toEqual([1, 1]);
    expect(targets.flat().sort()).toEqual(['//h/one', '//h/two']);
  });

  it('T35.39 script and data links stay text, and web, file, and anchor links keep their exact href', async () => {
    // Test T35.39 «Protocol-relative link stays text»: `x` and `y` are text with no href. `w`, `r`, and `h` are each one `<a>` whose href is exactly `https://example.com/p`, `docs/b.md`, or `#k7m2`, with the label as its text.
    const { page } = await built(
      '[x](javascript:alert(1))\n\n[y](data:text/html,hi)\n\n[w](https://example.com/p)\n\n[r](docs/b.md)\n\n[h](#k7m2)\n',
    );

    const links = descendants(page.doc).filter((element) => element.attrs.has('href'));
    for (const label of ['x', 'y']) {
      expect(links.filter((link) => textOf(link) === label), `links labeled ${label}`).toEqual([]);
      expect(elementWithText(page, 'p', label), `paragraph showing ${label}`).toBeDefined();
    }
    expect(links.filter((link) => /^(javascript|data):/i.test(attr(link, 'href') ?? '')), 'script or data hrefs').toEqual([]);
    for (const [label, href] of [['w', 'https://example.com/p'], ['r', 'docs/b.md'], ['h', '#k7m2']] as const) {
      const matching = links.filter((link) => attr(link, 'href') === href);
      expect(matching, `links to ${href}`).toHaveLength(1);
      expect(matching[0]?.tag, `element linking to ${href}`).toBe('a');
      expect(textOf(matching[0] ?? page.doc), `label of the link to ${href}`).toBe(label);
    }
  });
});
