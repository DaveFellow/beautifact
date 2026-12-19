import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, contains, parseHtml, textOf } from '../support/html.js';
import {
  SPEC,
  byTag,
  childTag,
  expectRouted,
  expectTyped,
  makeThemeProject,
  oneIssue,
  oneReport,
  only,
  pageHtml,
  withId,
} from '../parser/themes-fixture.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

describe('Themes through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('004-S01-T7.1 «Build attributes on the root»', () => {
    // Test 004-S01-T7.1 «Build attributes on the root»: Exit code 0, stderr empty, docs/spec.md bytes unchanged; beautifact/docs/docs/spec.html renders <bf-card> with class="item", id="k5my", data-type="req", data-variant="card", a non-empty data-route, data-depends="a1b2", data-mentions="m9z0", and data-builds="a1b2"; nested <bf-req id="c3d4" data-type="req" data-variant="default"> has no data-route; the page contains no hidden <a data-ref citation link.
    const project = makeThemeProject(
      `${JSON.stringify({ mode: 'manual', watch: ['docs/**/*.md'], theme: 'docs' }, null, 2)}\n`,
      {
        'beautifact/themes/docs/req/card.html': '<bf-card class="item"><h3>{{title}}</h3>{{body}}</bf-card>\n',
        'beautifact/themes/docs/req/default.html': '<bf-req><h3>{{title}}</h3>{{body}}</bf-req>\n',
        [SPEC]: `### Base
<!-- bf:req a1b2 -->
Base.

### Ref
<!-- bf:req m9z0 -->
Ref.

### Target
<!-- bf:req/card k5my ^a1b2 ~m9z0 >a1b2 -->
Target.

#### Child
<!-- bf:req c3d4 -->
Nested.
`,
      },
    );
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['build', SPEC]);
    const html = pageHtml(project);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(project.bytes(SPEC)).toEqual(before);
    const doc = parseHtml(html);
    const card = withId(doc, 'k5my');
    expect(card.tag).toBe('bf-card');
    expect(attr(card, 'class')).toBe('item');
    expectTyped(card, 'req', 'card');
    expectRouted(card);
    expect(attr(card, 'data-depends')).toBe('a1b2');
    expect(attr(card, 'data-mentions')).toBe('m9z0');
    expect(attr(card, 'data-builds')).toBe('a1b2');
    expect(textOf(only(childTag(card, 'h3'), 'h3'))).toBe('Target');
    const child = withId(doc, 'c3d4');
    expect(child.tag).toBe('bf-req');
    expectTyped(child, 'req', 'default');
    expect(child.attrs.has('data-route')).toBe(false);
    expect(contains(card, child)).toBe(true);
    expect(textOf(only(childTag(child, 'p'), 'p'))).toBe('Nested.');
    const base = withId(doc, 'a1b2');
    expect(base.tag).toBe('bf-req');
    expectTyped(base, 'req', 'default');
    const ref = withId(doc, 'm9z0');
    expect(ref.tag).toBe('bf-req');
    expectTyped(ref, 'req', 'default');
    expect(html).not.toContain('data-ref');
    expect(byTag(doc, 'a').filter((element) => element.attrs.has('data-ref'))).toEqual([]);
  });

  it('004-S01-T8.1 «Broken variation falls back»', () => {
    // Test 004-S01-T8.1 «Broken variation falls back»: Exit code 0, stderr empty, docs/spec.md bytes unchanged; stdout prints exactly one report line naming req/card.html and line 5 (not repeated for the second block), plus one fixed: line naming stesp and steps; beautifact/docs/docs/spec.html renders the first two blocks through <bf-req data-type="req" data-variant="default" ...> and the third through <bf-steps data-type="req" data-variant="steps" ...>.
    const project = makeThemeProject(
      `${JSON.stringify({ mode: 'manual', watch: ['docs/**/*.md'], theme: 'default' }, null, 2)}\n`,
      {
        'beautifact/themes/default/req/default.html': '<bf-req>{{body}}</bf-req>\n',
        'beautifact/themes/default/req/steps.html': '<bf-steps>{{body}}</bf-steps>\n',
        'beautifact/themes/default/req/card.html': `<!--
description: Broken.
-->
<bf-card>
{{#if title}}<h3>{{title}}</h3>
{{body}}
</bf-card>
`,
        [SPEC]: `<!-- bf:req/card -->
First.

<!-- bf:req/card -->
Second.

<!-- bf:req/stesp -->
Third.
`,
      },
    );
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['build', SPEC]);
    const lines = run.stdout.split(/\r?\n/).filter((line) => line !== '');
    const html = pageHtml(project);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(project.bytes(SPEC)).toEqual(before);
    oneIssue(lines, 'req/card.html', 5);
    oneReport(lines, 'fixed:', ['stesp', 'steps']);
    expect(html).not.toContain('<bf-card');
    const reqs = byTag(html, 'bf-req');
    expect(reqs).toHaveLength(2);
    expect(reqs.map((block) => textOf(only(childTag(block, 'p'), 'p')))).toEqual(['First.', 'Second.']);
    for (const block of reqs) expectTyped(block, 'req', 'default');
    const steps = only(byTag(html, 'bf-steps'), 'bf-steps');
    expectTyped(steps, 'req', 'steps');
    expect(textOf(only(childTag(steps, 'p'), 'p'))).toBe('Third.');
  });
});
