import { describe, expect, it } from 'vitest';
import { attr, contains, descendants, textOf, type HtmlElement } from '../support/html.js';
import { makeProject, type Page, type Project } from '../support/project.js';
import { namesWord, runSplit, type SplitRun } from '../support/split-run.js';

const SPEC = 'docs/spec.md';

async function buildOnce(project: Project): Promise<{ run: SplitRun; page: Page }> {
  const before = project.bytes(SPEC);
  const run = await runSplit(project, ['build', SPEC]);
  expect(run.code, 'exit code').toBe(0);
  expect(project.bytes(SPEC), 'source bytes').toEqual(before);
  return { run, page: project.page(SPEC) };
}

function children(element: HtmlElement): HtmlElement[] {
  return element.children.flatMap((child) => (child.kind === 'element' ? [child] : []));
}

function tagged(element: HtmlElement, pattern: RegExp): HtmlElement[] {
  return descendants(element).filter((child) => pattern.test(child.tag));
}

function fields(element: HtmlElement): HtmlElement[] {
  return descendants(element).filter((child) => child.attrs.has('data-field'));
}

/** How many times `text` appears in the visible text of the element. */
function occurrences(element: HtmlElement, text: string): number {
  return textOf(element).split(text).length - 1;
}

describe('Default theme keeps all content', () => {
  it('004-S07-T2.1 «Default theme keeps all content»', async () => {
    // Test 004-S07-T2.1 «Default theme keeps all content»: `p9w3` is a `dl` with one heading element, then the intro `p`, then two fields. `t2n8` is an `ol` with one heading element, then its `p`, then two `li`. Each text appears once, with no `W-` line.
    const project = makeProject({
      [SPEC]: [
        '#### Scenario: Lockout',
        '<!-- bf:ac p9w3 -->',
        'An intro.',
        '',
        '- **Given** four failures',
        '- **When** one more failure happens',
        '',
        '### Tasks',
        '<!-- bf:steps t2n8 -->',
        'Before you start.',
        '',
        '- Add the counter',
        '- Show the timer',
        '',
      ].join('\n'),
    });

    const { run, page } = await buildOnce(project);

    expect(run.lines.filter((line) => line.startsWith('W-'))).toEqual([]);
    const scenario = page.get('p9w3');
    expect(scenario.tag).toBe('dl');
    expect(children(scenario).map((child) => (/^h[1-6]$/.test(child.tag) ? 'heading' : child.tag))).toEqual([
      'heading',
      'p',
      'div',
      'div',
    ]);
    expect(children(scenario).filter((child) => child.attrs.has('data-field')).map((child) => attr(child, 'data-field'))).toEqual([
      'given',
      'when',
    ]);
    const steps = page.get('t2n8');
    expect(steps.tag).toBe('ol');
    expect(children(steps).map((child) => (/^h[1-6]$/.test(child.tag) ? 'heading' : child.tag))).toEqual([
      'heading',
      'p',
      'li',
      'li',
    ]);
    for (const text of [
      'Scenario: Lockout',
      'An intro.',
      'four failures',
      'one more failure happens',
      'Tasks',
      'Before you start.',
      'Add the counter',
      'Show the timer',
    ]) {
      expect(occurrences(page.doc, text), `«${text}» in the page`).toBe(1);
    }
  });

  it('004-S07-T2.2 «Acceptance block shape is not linted»', async () => {
    // Test 004-S07-T2.2 «Acceptance block shape is not linted»: Each block's text is its paragraph, once, in a `p`. Neither block holds a heading element, a field, or an `li`. No line names either id.
    const project = makeProject({
      [SPEC]: [
        '<!-- bf:ac p9w3 -->',
        'The lockout rule is still open.',
        '',
        '<!-- bf:steps t2n8 -->',
        'No tasks yet.',
        '',
      ].join('\n'),
    });

    const { run, page } = await buildOnce(project);

    for (const [id, text] of [
      ['p9w3', 'The lockout rule is still open.'],
      ['t2n8', 'No tasks yet.'],
    ] as const) {
      const block = page.get(id);
      expect(textOf(block), id).toBe(text);
      expect(
        tagged(block, /^p$/).map((paragraph) => textOf(paragraph)),
        `${id} paragraphs`,
      ).toEqual([text]);
      expect(tagged(block, /^(h[1-6]|li)$/), `${id} headings and items`).toEqual([]);
      expect(fields(block), `${id} fields`).toEqual([]);
      expect(occurrences(page.doc, text), `«${text}» in the page`).toBe(1);
      expect(
        run.lines.filter((line) => namesWord(line, id)),
        `lines naming ${id}`,
      ).toEqual([]);
    }
  });

  it('004-S07-T2.3 «Default theme keeps all content»', async () => {
    // Test 004-S07-T2.3 «Default theme keeps all content»: In each block, the order is heading, closing paragraph, a `ul` holding `Extra one`, then the first list's fields or `li` items. Each text appears once, and `Extra one` is in no field.
    const project = makeProject({
      [SPEC]: [
        '#### Scenario: Lockout',
        '<!-- bf:ac p9w3 -->',
        '- **Given** four failures',
        '- **When** one more failure happens',
        '',
        'The lockout closing.',
        '',
        '- Extra one',
        '',
        '### Tasks',
        '<!-- bf:steps t2n8 -->',
        '1. Add the counter',
        '2. Show the timer',
        '',
        'The tasks closing.',
        '',
        '- Extra one',
        '',
      ].join('\n'),
    });

    const { page } = await buildOnce(project);

    for (const block of [
      { id: 'p9w3', heading: 'Scenario: Lockout', closing: 'The lockout closing.', first: ['four failures', 'one more failure happens'] },
      { id: 't2n8', heading: 'Tasks', closing: 'The tasks closing.', first: ['Add the counter', 'Show the timer'] },
    ]) {
      const element = page.get(block.id);
      const text = textOf(element);
      const order = [block.heading, block.closing, 'Extra one', ...block.first];
      const positions = order.map((part) => text.indexOf(part));
      expect(positions.every((position) => position >= 0), `${block.id} holds every text: ${text}`).toBe(true);
      expect([...positions].sort((left, right) => left - right), `${block.id} order: ${text}`).toEqual(positions);
      for (const part of order) expect(occurrences(element, part), `«${part}» in ${block.id}`).toBe(1);
      const extra = tagged(element, /^ul$/).filter((list) => textOf(list) === 'Extra one');
      expect(extra, `${block.id} ul holding Extra one`).toHaveLength(1);
      expect(
        fields(element).filter((field) => textOf(field).includes('Extra one')),
        `${block.id} fields holding Extra one`,
      ).toEqual([]);
      const firstItems = block.id === 'p9w3' ? fields(element) : children(element).filter((child) => child.tag === 'li');
      expect(firstItems, `${block.id} first-list items`).toHaveLength(2);
      expect(firstItems.every((item) => extra.every((list) => !contains(list, item)))).toBe(true);
    }
  });
});
