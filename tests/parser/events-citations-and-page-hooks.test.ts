import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { attr, contains, textOf } from '../support/html.js';
import { makeProject } from '../support/project.js';

describe('Events, citations, and page hooks', () => {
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
    // Test T3.6 «Routes ids and references»: elements `m4q1`, `k7m2`, `t2n8`, and `x8r5` each carry their `id`; `k7m2` carries `data-depends="x8r5"`, `t2n8` carries `data-builds="k7m2"`, and no element has `data-ref`; top-level `m4q1`, `x8r5`, and the artifact root carry `data-route`. Nested `k7m2` and `t2n8` do not.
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
    expect(lockout && attr(lockout, 'data-depends'), 'data-depends of k7m2').toBe('x8r5');
    expect(steps && attr(steps, 'data-builds'), 'data-builds of t2n8').toBe('k7m2');
    expect(page.elements().filter((element) => element.attrs.has('data-ref')), 'elements with data-ref').toEqual([]);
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
