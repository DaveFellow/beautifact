import { describe, expect, it } from 'vitest';
import { build, type Config } from '../../src/index.js';
import { attr, classes, contains, descendants, textOf, type HtmlElement } from '../support/html.js';
import { makeProject, SHARED_CONFIG } from '../support/project.js';

/** «Login lockout» with `hint` as the first line under its heading. */
function lockoutWithHint(hint: string): string {
  return `### Requirement: Login lockout
${hint}
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;
}

describe('Events, citations, and page hooks', () => {
  it('T3.1 one named action copies the trigger and the action, and marks the child', async () => {
    // Test T3.1 «One named action copies its trigger»: block `k7m2` has `data-on="click"`, a `data-call` for the event's action, and the class `warn`; its `button` child has `data-part="button"` and `data-fn="open"`
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req/card.warn k7m2|openModal -->') });

    await build({ root: project.root, files: ['docs/login.md'] });

    const block = project.page().get('k7m2');
    expect(attr(block, 'data-on')).toBe('click');
    expect(attr(block, 'data-call')).toBe('button.open');
    expect(classes(block)).toContain('warn');
    const button = descendants(block).find((element) => element.tag === 'button');
    expect(button && attr(button, 'data-part')).toBe('button');
    expect(button && attr(button, 'data-fn')).toBe('open');
  });

  it('T3.2 an action no event names is reported and no trigger is invented', async () => {
    // Test T3.2 «Half pair is not guessed»: the report names `closeModal` for `k7m2`, and block `k7m2` has no `data-on`
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req/card k7m2|closeModal -->') });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    expect(result.report.some((line) => line.includes('closeModal') && line.includes('k7m2'))).toBe(true);
    expect(project.page().get('k7m2').attrs.has('data-on')).toBe(false);
  });

  it('T3.3 an action two events name is reported as ambiguous and no trigger is chosen', async () => {
    // Test T3.3 «Half pair is not guessed»: the report names the ambiguous `openModal` for `k7m2`, and block `k7m2` has no `data-on`
    const config: Config = {
      ...SHARED_CONFIG,
      types: {
        ...SHARED_CONFIG.types,
        req: {
          tag: 'article',
          class: ['card'],
          mods: ['wide', 'warn', 'must', 'should', 'could', 'wont'],
          variants: {
            card: {
              events: [
                { name: 'openModal', on: 'click', call: 'button.open' },
                { name: 'openModal', on: 'hover', call: 'button.open' },
              ],
              children: { button: { tag: 'button', functions: ['open'] } },
            },
          },
        },
      },
    };
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req/card k7m2|openModal -->') }, config);

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    expect(
      result.report.some((line) => line.includes('openModal') && line.includes('k7m2') && /ambiguous/i.test(line)),
    ).toBe(true);
    expect(project.page().get('k7m2').attrs.has('data-on')).toBe(false);
  });

  it('T3.4 depends and mentions become data attributes with no visible sentence', async () => {
    // Test T3.4 «Depends and mentions»: element `k7m2` has `data-depends="m4q1"` and `data-mentions="x8r5"`; the block's visible text shows neither `^m4q1` nor `~x8r5`, and no sentence about depending or mentioning
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 ^m4q1 ~x8r5 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const block = project.page().get('k7m2');
    expect(attr(block, 'data-depends')).toBe('m4q1');
    expect(attr(block, 'data-mentions')).toBe('x8r5');
    const text = textOf(block);
    expect(text).not.toContain('^m4q1');
    expect(text).not.toContain('~x8r5');
    expect(text).not.toMatch(/depend|mention/i);
  });

  it('T3.6 ids, references, and routes are on the page', async () => {
    // Test T3.6 «Routes ids and references»: elements `m4q1`, `k7m2`, `t2n8`, and `x8r5` each carry their `id`; the references carry `data-ref="x8r5"` and `data-ref="k7m2"`; top-level `m4q1`, `x8r5`, and the artifact root carry `data-route`. Nested `k7m2` and `t2n8` do not.
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 ^x8r5 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.

<!-- bf:steps t2n8 >k7m2 -->
1. End idle sessions
2. Show the timer
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const [login, lockout, steps, timeout] = ['m4q1', 'k7m2', 't2n8', 'x8r5'].map((id) => page.get(id));
    const within = (block: HtmlElement | undefined) => (element: HtmlElement): boolean =>
      block !== undefined && (element === block || contains(block, element));
    expect(page.withAttr('data-ref', 'x8r5').some(within(lockout)), 'data-ref="x8r5" on or inside k7m2').toBe(true);
    expect(page.withAttr('data-ref', 'k7m2').some(within(steps)), 'data-ref="k7m2" on or inside t2n8').toBe(true);
    // `m4q1` and `x8r5` are the top-level «Login» and «Session timeout» sections: each hint sits under its heading.
    expect(login && contains(login, page.heading('Login')), 'm4q1 holds the heading «Login»').toBe(true);
    expect(timeout && contains(timeout, page.heading('Session timeout')), 'x8r5 holds the heading «Session timeout»').toBe(true);
    expect(login?.attrs.has('data-route')).toBe(true);
    expect(timeout?.attrs.has('data-route')).toBe(true);
    const artifactRoot = page
      .elements()
      .find((element) => element.attrs.has('data-route') && login !== undefined && contains(element, login));
    expect(artifactRoot, 'artifact root with data-route around m4q1').toBeDefined();
    expect(lockout?.attrs.has('data-route')).toBe(false);
    expect(steps?.attrs.has('data-route')).toBe(false);
  });

  it('T3.7 a citation to an unknown id is reported and the source is untouched', async () => {
    // Test T3.7 «Citation to an unknown id»: the report names the unknown id `z5c2` for block `k7m2`, and the source bytes are unchanged
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 ^z5c2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`,
    });
    const before = project.bytes('docs/login.md');

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    expect(
      result.report.some((line) => line.includes('z5c2') && line.includes('k7m2') && /unknown/i.test(line)),
    ).toBe(true);
    expect(project.bytes('docs/login.md')).toEqual(before);
  });

  it('T3.8 builds mark on the Tasks section becomes a data attribute with no visible sentence', async () => {
    // Test T3.8 «Builds mark»: element `t2n8` has `data-builds="k7m2"`; its visible text holds «Add lockout counter» and «Show the timer», with no `>k7m2` and no sentence about building
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Tasks
<!-- bf:steps t2n8 >k7m2 -->
1. Add lockout counter
2. Show the timer
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const steps = project.page().get('t2n8');
    expect(attr(steps, 'data-builds')).toBe('k7m2');
    const text = textOf(steps);
    expect(text).toContain('Add lockout counter');
    expect(text).toContain('Show the timer');
    expect(text).not.toContain('>k7m2');
    expect(text).not.toMatch(/\bbuild/i);
  });
});
