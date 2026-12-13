import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { classes, contains, textOf, type HtmlElement } from '../support/html.js';
import { makeProject, type Page } from '../support/project.js';

const LOCKOUT_BODY = 'WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min';

/** A later paragraph in the same section that a hinted block must not swallow. */
const TIMER_NOTE = 'Users see a timer.';

/** The T16.4 start: `## Login` with its hint under it, then one paragraph. */
const LOGIN_START = `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.
`;

/** The last element whose visible text is exactly `text`. Asserts it exists. */
function elementWithText(page: Page, text: string): HtmlElement {
  const found = page.elements().filter((element) => textOf(element) === text).at(-1);
  expect(found, `element «${text}»`).toBeDefined();
  return found ?? page.doc;
}

describe('Hint placement', () => {
  it('T16.1 a hint above a heading types nothing, and the heading is reported as missing a hint', async () => {
    // Test T16.1 «Hint above a heading is ignored»: no element has id `k7m2` or the class `card`; the «Login lockout» block has no type from `beautifact/config.json`; the report has a missing-hint line that names «Login lockout»; the source bytes are unchanged
    const project = makeProject({
      'docs/login.md': `<!-- bf:req k7m2 -->
### Requirement: Login lockout
${LOCKOUT_BODY}
`,
    });
    const before = project.bytes('docs/login.md');

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    expect(page.find('k7m2')).toBeUndefined();
    expect(page.elements().filter((element) => classes(element).includes('card'))).toEqual([]);
    const heading = page.heading('Requirement: Login lockout');
    expect(page.isTyped(heading)).toBe(false);
    expect(page.typedAncestors(heading)).toEqual([]);
    expect(result.report.some((line) => /missing-hint/i.test(line) && line.includes('Login lockout'))).toBe(true);
    expect(project.bytes('docs/login.md')).toEqual(before);
  });

  it('T16.2 a hint above a heading inside a section types neither the section nor the paragraph above it', async () => {
    // Test T16.2 «Hint above a heading is ignored»: element `m4q1` is a `section` with no class `card`; the paragraph «Users sign in with email.» is a `p` with no class `card`; no element has id `k7m2`, and the report has a missing-hint line that names «Login lockout»
    const project = makeProject({
      'docs/login.md': `${LOGIN_START}
<!-- bf:req k7m2 -->
### Requirement: Login lockout
${LOCKOUT_BODY}
`,
    });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const login = page.get('m4q1');
    expect(login.tag).toBe('section');
    expect(classes(login)).not.toContain('card');
    const paragraph = elementWithText(page, 'Users sign in with email.');
    expect(paragraph.tag).toBe('p');
    expect(classes(paragraph)).not.toContain('card');
    expect(page.find('k7m2')).toBeUndefined();
    expect(result.report.some((line) => /missing-hint/i.test(line) && line.includes('Login lockout'))).toBe(true);
  });

  it('T16.3 a hint under one heading and above the next types only the first heading', async () => {
    // Test T16.3 «Hint above a heading counts for the heading above it»: element `k7m2` is an `article` that contains «Requirement: Login lockout» and not «Session timeout»; the «Session timeout» block has no type from `beautifact/config.json`; the report has a missing-hint line that names «Session timeout»
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->
### Requirement: Session timeout
WHEN 30 min pass THE SYSTEM SHALL end the session
`,
    });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const lockout = page.get('k7m2');
    expect(lockout.tag).toBe('article');
    expect(textOf(lockout)).toContain('Requirement: Login lockout');
    expect(textOf(lockout)).not.toContain('Session timeout');
    const timeout = page.heading('Requirement: Session timeout');
    expect(page.isTyped(timeout)).toBe(false);
    expect(page.typedAncestors(timeout)).toEqual([]);
    expect(result.report.some((line) => /missing-hint/i.test(line) && line.includes('Session timeout'))).toBe(true);
  });

  it('T16.4 a hint above a paragraph types that paragraph', async () => {
    // Test T16.4 «Hint above another element types it»: element `k7m2` is an `article` with the classes `card` and `warn`, and its text is that paragraph
    const project = makeProject({
      'docs/login.md': `${LOGIN_START}
<!-- bf:req.warn k7m2 -->
${LOCKOUT_BODY}

${TIMER_NOTE}
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const block = page.get('k7m2');
    expect(block.tag).toBe('article');
    expect(classes(block)).toEqual(expect.arrayContaining(['card', 'warn']));
    expect(textOf(block)).toBe(LOCKOUT_BODY);
    expect(textOf(block)).not.toContain(TIMER_NOTE);
    expect(contains(block, elementWithText(page, TIMER_NOTE))).toBe(false);
  });

  it('T16.5 a hint above a list types that list', async () => {
    // Test T16.5 «Hint above another element types it»: element `t2n8` is an `ol` with exactly the items «Add lockout counter» and «Show the timer»
    const project = makeProject({
      'docs/login.md': `${LOGIN_START}
<!-- bf:steps t2n8 -->
1. Add lockout counter
2. Show the timer

${TIMER_NOTE}
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const steps = page.get('t2n8');
    expect(steps.tag).toBe('ol');
    const items = steps.children.flatMap((child) => (child.kind === 'element' && child.tag === 'li' ? [textOf(child)] : []));
    expect(items).toEqual(['Add lockout counter', 'Show the timer']);
    expect(textOf(steps)).not.toContain(TIMER_NOTE);
    expect(contains(steps, elementWithText(page, TIMER_NOTE))).toBe(false);
  });

  it('T16.6 a hint above a fence types that fence', async () => {
    // Test T16.6 «Hint above another element types it»: element `d3k8` is a `figure`
    const project = makeProject({
      'docs/login.md': `${LOGIN_START}
<!-- bf:diagram d3k8 -->
\`\`\`mermaid
graph TD; A-->B
\`\`\`
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    expect(project.page().get('d3k8').tag).toBe('figure');
  });
});
