import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attr, classes, descendants, type HtmlElement } from '../support/html.js';
import {
  buildLogin,
  CONFIG_PATH,
  configWithTag,
  handlerAttributes,
  namesConfigLine,
  planConfig,
  tagLine,
  type TagTarget,
} from '../support/open-design.js';
import { makeProject, pagePathFor, type Page } from '../support/project.js';
import { namesWord } from '../support/split-run.js';

const PAGE = pagePathFor('docs/login.md');

/** The T1.3 source: a `sec` block, then a `req/card` block with the `openModal` event. */
const SEC_AND_CARD_SOURCE = `## Login
<!-- bf:sec m4q1 -->
Users sign in with email.

### Requirement: Login lockout
<!-- bf:req/card k7m2|openModal -->
`;

/** The elements with `data-part="button"` inside block `k7m2`. */
function buttonsOf(page: Page): HtmlElement[] {
  return descendants(page.get('k7m2')).filter((element) => attr(element, 'data-part') === 'button');
}

const LOWER = 'abcdefghijklmnopqrstuvwxyz'.split('');
const DIGITS = '0123456789'.split('');

/** A custom element name: a letter, then letters and digits, then `-`, then letters, digits, and `-`. */
const customElementName = fc
  .tuple(
    fc.constantFrom(...LOWER),
    fc.string({ unit: fc.constantFrom(...LOWER, ...DIGITS), maxLength: 6 }),
    fc.string({ unit: fc.constantFrom(...LOWER, ...DIGITS, '-'), maxLength: 6 }),
  )
  .map(([first, middle, last]) => `${first}${middle}-${last}`);

const invalidTag = fc.oneof(
  fc.constantFrom('Div', '1x', '-a', 'my tag', 'a_b', '', 'script>', 'img onerror=x'),
  fc.string({ minLength: 1, maxLength: 8 }).filter((tag) => !/^[a-z][a-z0-9-]*$/.test(tag)),
);

describe('Open config tags', () => {
  it('003-S01-T1.1 «Invalid tag is refused»', async () => {
    // Test 003-S01-T1.1 «Invalid tag is refused»: one report line names `beautifact/config.json`, the line number of `"tag": "My Card"`, and the type `req`; `beautifact/docs/docs/login.html` is written; block `k7m2` is a plain `div` with the class `card`; the command exits with code 0
    const config = planConfig();
    const req = config.types['req'];
    if (req) {
      req.tag = 'My Card';
      req.class = ['card'];
    }
    const project = makeProject(
      {
        'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->
`,
      },
      config,
    );
    const lineNumber = tagLine(project, 'My Card');

    const run = await buildLogin(project);

    const reported = run.lines.filter((line) => namesConfigLine(line, lineNumber) && namesWord(line, 'req'));
    expect(reported, `report lines naming ${CONFIG_PATH}, line ${lineNumber}, and req`).toHaveLength(1);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    const block = project.page().get('k7m2');
    expect(block.tag).toBe('div');
    expect(classes(block)).toContain('card');
    expect(run.code).toBe(0);
  });

  it('003-S01-T1.2 «Invalid tag is refused»', async () => {
    // Test 003-S01-T1.2 «Invalid tag is refused»: one report line names `beautifact/config.json`, the line number of `"tag": "My Button"`, and the child `button`; `beautifact/docs/docs/login.html` is written; the element with `data-part="button"` inside block `k7m2` is a plain `div`; block `k7m2` is still an `article`, and the command exits with code 0
    const project = makeProject(
      {
        'docs/login.md': `### Requirement: Login lockout
<!-- bf:req/card k7m2|openModal -->
`,
      },
      configWithTag('button', 'My Button'),
    );
    const lineNumber = tagLine(project, 'My Button');

    const run = await buildLogin(project);

    const reported = run.lines.filter((line) => namesConfigLine(line, lineNumber) && namesWord(line, 'button'));
    expect(reported, `report lines naming ${CONFIG_PATH}, line ${lineNumber}, and button`).toHaveLength(1);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    const page = project.page();
    const buttons = buttonsOf(page);
    expect(buttons, 'the button child of k7m2').toHaveLength(1);
    expect(buttons.map((element) => element.tag)).toEqual(['div']);
    expect(page.get('k7m2').tag).toBe('article');
    expect(run.code).toBe(0);
  });

  it('003-S01-T1.3 «Invalid tag is refused»', async () => {
    // Test 003-S01-T1.3 «Invalid tag is refused»: one report line names `beautifact/config.json` and the line of that tag; the page is written, and the command exits with code 0; each element from that type or child is a plain `div`; when the `sec` tag is the bad value, block `m4q1` is a plain `div` with the class `area`; when the page is parsed, no element has an attribute whose name starts with `on`
    await fc.assert(
      fc.asyncProperty(fc.constantFrom<TagTarget>('sec', 'button'), invalidTag, async (target, tag) => {
        const project = makeProject({ 'docs/login.md': SEC_AND_CARD_SOURCE }, configWithTag(target, tag));
        const lineNumber = tagLine(project, tag);

        const run = await buildLogin(project);

        const reported = run.lines.filter((line) => namesConfigLine(line, lineNumber));
        expect(reported, `report lines naming ${CONFIG_PATH} and line ${lineNumber}`).toHaveLength(1);
        expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
        expect(run.code).toBe(0);
        const page = project.page();
        if (target === 'sec') {
          const block = page.get('m4q1');
          expect(block.tag).toBe('div');
          expect(classes(block)).toContain('area');
        } else {
          const buttons = buttonsOf(page);
          expect(buttons, 'the button child of k7m2').toHaveLength(1);
          expect(buttons.map((element) => element.tag)).toEqual(['div']);
        }
        expect(handlerAttributes(page)).toEqual([]);
      }),
      { numRuns: 30 },
    );
  }, 60_000);

  it('003-S01-T1.4 «Any matching tag is accepted»', async () => {
    // Test 003-S01-T1.4 «Any matching tag is accepted»: when the page is parsed, element `m4q1` is a `script` element and element `t2n8` is an `iframe` element; no output line names `script`, `iframe`, or `beautifact/config.json`; the output has the same lines as the fresh copy's output; the page is written, and the command exits with code 0
    const source = `<!-- bf:steps t2n8 -->
1. Add lockout counter

## Login
<!-- bf:sec m4q1 -->
Users sign in with email.
`;
    const project = makeProject({ 'docs/login.md': source }, configWithTag('steps', 'iframe', configWithTag('sec', 'script')));
    const fresh = makeProject({ 'docs/login.md': source }, planConfig());

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    expect(page.get('m4q1').tag).toBe('script');
    expect(page.get('t2n8').tag).toBe('iframe');
    const named = run.lines.filter(
      (line) => namesWord(line, 'script') || namesWord(line, 'iframe') || line.includes(CONFIG_PATH),
    );
    expect(named, 'output lines naming script, iframe, or the config').toEqual([]);
    expect(run.lines).toEqual(freshRun.lines);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    expect(run.code).toBe(0);
  });

  it('003-S01-T1.5 «Any matching tag is accepted»', async () => {
    // Test 003-S01-T1.5 «Any matching tag is accepted»: when the page is parsed, element `m4q1`, or the element with `data-part="button"` inside block `k7m2`, has that tag name; no output line names `beautifact/config.json`; the output has the same lines as the fresh copy's output, and the command exits with code 0
    const matchingTag = fc.oneof(fc.constantFrom('script', 'style', 'iframe', 'object', 'embed'), customElementName);
    await fc.assert(
      fc.asyncProperty(fc.constantFrom<TagTarget>('sec', 'button'), matchingTag, async (target, tag) => {
        const project = makeProject({ 'docs/login.md': SEC_AND_CARD_SOURCE }, configWithTag(target, tag));
        const fresh = makeProject({ 'docs/login.md': SEC_AND_CARD_SOURCE }, planConfig());

        const run = await buildLogin(project);
        const freshRun = await buildLogin(fresh);

        const page = project.page();
        if (target === 'sec') {
          expect(page.get('m4q1').tag).toBe(tag);
        } else {
          const buttons = buttonsOf(page);
          expect(buttons, 'the button child of k7m2').toHaveLength(1);
          expect(buttons.map((element) => element.tag)).toEqual([tag]);
        }
        expect(run.lines.filter((line) => line.includes(CONFIG_PATH))).toEqual([]);
        expect(run.lines).toEqual(freshRun.lines);
        expect(run.code).toBe(0);
      }),
      { numRuns: 30 },
    );
  }, 60_000);

  it('003-S01-T1.6 «Config drives the page»', async () => {
    // Test 003-S01-T1.6 «Config drives the page»: element `k7m2` is an `md-outlined-card` element; it has the classes `card` and `wide`; it has no class `purple`
    const config = planConfig();
    const req = config.types['req'];
    if (req) {
      req.tag = 'md-outlined-card';
      req.class = ['card'];
      req.mods = ['wide', 'warn'];
    }
    const project = makeProject(
      {
        'docs/login.md': `### Requirement: Login lockout
<!-- bf:req.wide.purple k7m2 -->
`,
      },
      config,
    );

    await buildLogin(project);

    const block = project.page().get('k7m2');
    expect(block.tag).toBe('md-outlined-card');
    expect(classes(block)).toEqual(expect.arrayContaining(['card', 'wide']));
    expect(classes(block)).not.toContain('purple');
  });
});
