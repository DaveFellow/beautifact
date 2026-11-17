import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { closest, contains, textOf } from '../support/html.js';
import { makeProject } from '../support/project.js';

describe('Block nesting', () => {
  it('T15.1 a hinted list inside a hinted section is its own block inside it', async () => {
    // Test T15.1 «Element inside a section is a child»: element `t2n8` is an `ol` of its own, inside element `m4q1`; element `t2n8` has no `data-route`
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.

<!-- bf:steps t2n8 -->
1. Add lockout counter
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const steps = page.get('t2n8');
    expect(steps.tag).toBe('ol');
    expect(contains(page.get('m4q1'), steps)).toBe(true);
    expect(steps.attrs.has('data-route')).toBe(false);
  });

  it('T15.2 a hinted list before any section is top-level', async () => {
    // Test T15.2 «Element outside any block is top-level»: element `t2n8` is not inside element `m4q1` or any other block; element `t2n8` carries `data-route`
    const project = makeProject({
      'docs/login.md': `<!-- bf:steps t2n8 -->
1. Add lockout counter

## Login
<!-- bf:sec m4q1 -->

Users sign in with email.
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const steps = page.get('t2n8');
    expect(contains(page.get('m4q1'), steps)).toBe(false);
    expect(page.innerAncestors(steps).filter((element) => element.attrs.has('id') || page.isTyped(element))).toEqual([]);
    expect(steps.attrs.has('data-route')).toBe(true);
  });

  it('T15.3 a hint inside a list item nests the list in that item', async () => {
    // Test T15.3 «Hint inside a list item nests»: element `w5j3` is an `ol` inside element `t2n8`, within the item «Add lockout counter»
    const project = makeProject({
      'docs/login.md': `<!-- bf:steps t2n8 -->
1. Add lockout counter

   <!-- bf:steps w5j3 -->
   1. Store the count
   2. Reset after 15 min
2. Show the timer
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const outer = page.get('t2n8');
    const inner = page.get('w5j3');
    expect(inner.tag).toBe('ol');
    expect(contains(outer, inner)).toBe(true);
    const item = closest(inner, (element) => element.tag === 'li');
    expect(item && contains(outer, item)).toBe(true);
    expect(item && textOf(item)).toMatch(/^Add lockout counter/);
    expect(item && textOf(item)).not.toContain('Show the timer');
  });
});
