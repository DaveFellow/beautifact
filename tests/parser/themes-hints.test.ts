import { describe, expect, it } from 'vitest';
import { ancestors, attr, contains, parseHtml, textOf } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectClean,
  expectRouted,
  expectTyped,
  makeThemeProject,
  manualConfig,
  oneReport,
  only,
  pageHtml,
  withId,
} from './themes-fixture.js';

function outsideCard(html: string, text: string): boolean {
  return byTag(html, 'p').some((paragraph) => textOf(paragraph) === text && ancestors(paragraph).every((element) => element.tag !== 'bf-card'));
}

function atCallout<T>(items: readonly T[], index: number): T {
  const item = items[index];
  expect(item, `bf-callout ${String(index)}`).toBeDefined();
  return item as T;
}

describe('Hint types the block', () => {
  it('004-S01-T9.1 «Hint under a heading types the section»', async () => {
    // Test 004-S01-T9.1 «Hint under a heading types the section»: Build exits 0; beautifact/docs/docs/spec.html renders the first section as <bf-card id="k5my" data-type="req" data-variant="card" ...> with a non-empty data-route holding <h3>Export the spec</h3>, <p>Paragraph one.</p>, and <p>Paragraph two.</p> (and not Next section), followed by sibling <bf-req data-type="req" data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html': '<bf-card><h3>{{title}}</h3>{{body}}</bf-card>\n',
      'beautifact/themes/default/req/default.html': '<bf-req><h3>{{title}}</h3>{{body}}</bf-req>\n',
      [SPEC]: `### Export the spec
<!-- bf:req/card k5my -->
Paragraph one.

Paragraph two.

### Next section
<!-- bf:req -->
Other.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    const doc = parseHtml(html);
    const card = withId(doc, 'k5my');
    expect(card.tag).toBe('bf-card');
    expectTyped(card, 'req', 'card');
    expectRouted(card);
    expect(textOf(only(childTag(card, 'h3'), 'h3'))).toBe('Export the spec');
    expect(childTag(card, 'p').map((paragraph) => textOf(paragraph))).toEqual(['Paragraph one.', 'Paragraph two.']);
    expect(textOf(card)).not.toContain('Next section');
    expect(textOf(card)).not.toContain('Other.');
    const next = only(byTag(doc, 'bf-req'), 'bf-req');
    expectTyped(next, 'req', 'default');
    expect(textOf(only(childTag(next, 'h3'), 'h3'))).toBe('Next section');
    expect(card.parent).toBe(next.parent);
  });

  it('004-S01-T9.2 «Hint above a heading is ignored»', async () => {
    // Test 004-S01-T9.2 «Hint above a heading is ignored»: Build exits 0; stdout reports Ignored heading as missing a hint; beautifact/docs/docs/spec.html contains only one <bf-card> (wrapping Typed heading), while <h3>Ignored heading</h3> stays untyped outside any <bf-card>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html': '<bf-card><h3>{{title}}</h3>{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/card -->
### Ignored heading

Untyped text.

### Typed heading
<!-- bf:req/card -->
Typed text.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    const missing = result.report.filter((line) => line.includes('Ignored heading') && /missing/i.test(line) && /hint/i.test(line));
    expect(missing, 'Ignored heading is missing a hint').toHaveLength(1);
    const card = only(byTag(html, 'bf-card'), 'bf-card');
    expectTyped(card, 'req', 'card');
    expect(textOf(only(childTag(card, 'h3'), 'h3'))).toBe('Typed heading');
    expect(textOf(only(childTag(card, 'p'), 'p'))).toBe('Typed text.');
    expect(textOf(card)).not.toContain('Ignored heading');
    const ignored = only(
      byTag(html, 'h3').filter((heading) => textOf(heading) === 'Ignored heading'),
      'Ignored heading',
    );
    expect(ignored.attrs.has('data-type')).toBe(false);
    expect(ancestors(ignored).some((element) => element.tag === 'bf-card')).toBe(false);
    expect(outsideCard(html, 'Untyped text.')).toBe(true);
  });

  it('004-S01-T9.3 «Hint above a heading counts for the heading above it»', async () => {
    // Test 004-S01-T9.3 «Hint above a heading counts for the heading above it»: Build exits 0; stdout reports Second heading as missing a hint; beautifact/docs/docs/spec.html renders <bf-sec id="s1a2" data-type="sec" data-variant="default" ...> holding <h2>First section</h2>, and ### Second heading stays untyped.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/sec/default.html': '<bf-sec><h2>{{title}}</h2>{{body}}</bf-sec>\n',
      [SPEC]: `## First section
<!-- bf:sec s1a2 -->
### Second heading
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    const missing = result.report.filter((line) => line.includes('Second heading') && /missing/i.test(line) && /hint/i.test(line));
    expect(missing, 'Second heading is missing a hint').toHaveLength(1);
    const doc = parseHtml(html);
    const section = withId(doc, 's1a2');
    expect(section.tag).toBe('bf-sec');
    expectTyped(section, 'sec', 'default');
    expect(textOf(only(childTag(section, 'h2'), 'h2'))).toBe('First section');
    const heading = only(
      byTag(doc, 'h3').filter((element) => textOf(element) === 'Second heading'),
      'Second heading',
    );
    expect(heading.attrs.has('data-type')).toBe(false);
    expect(contains(section, heading)).toBe(true);
    expect(ancestors(heading).filter((element) => element.attrs.has('data-type')).map((element) => element.tag)).toEqual(['bf-sec']);
  });

  it('004-S01-T9.4 «Hint above another element types it»', async () => {
    // Test 004-S01-T9.4 «Hint above another element types it»: Build exits 0; beautifact/docs/docs/spec.html holds three <bf-callout data-type="note" data-variant="callout" ...> elements wrapping respectively <p>A note.</p>, the <ul> list, and the <pre><code> code fence.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/note/callout.html': '<bf-callout>{{body}}</bf-callout>\n',
      [SPEC]: `<!-- bf:note/callout -->
A note.

<!-- bf:note/callout -->
- One
- Two

<!-- bf:note/callout -->
\`\`\`ts
const x = 1;
\`\`\`
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    const callouts = byTag(html, 'bf-callout');
    expect(callouts).toHaveLength(3);
    for (const callout of callouts) expectTyped(callout, 'note', 'callout');
    const note = atCallout(callouts, 0);
    const list = atCallout(callouts, 1);
    const fence = atCallout(callouts, 2);
    expect(textOf(only(childTag(note, 'p'), 'p'))).toBe('A note.');
    const items = childTag(only(childTag(list, 'ul'), 'ul'), 'li').map((item) => textOf(item));
    expect(items).toEqual(['One', 'Two']);
    const code = only(childTag(only(childTag(fence, 'pre'), 'pre'), 'code'), 'code');
    expect(textOf(code)).toContain('const x = 1');
  });

  it('004-S01-T9.5 «Hint under a heading includes the heading»', async () => {
    // Test 004-S01-T9.5 «Hint under a heading includes the heading»: Build exits 0; beautifact/docs/docs/spec.html renders <bf-card data-type="req" data-variant="card" ...> holding <header>Login rules</header> and <div class="content"><p>Users need MFA.</p></div>, with no duplicate <h3>Login rules</h3> outside <bf-card> or inside <div class="content">.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html':
        '<bf-card><header>{{title}}</header><div class="content">{{body}}</div></bf-card>\n',
      [SPEC]: `### Login rules
<!-- bf:req/card -->
Users need MFA.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    const card = only(byTag(html, 'bf-card'), 'bf-card');
    expectTyped(card, 'req', 'card');
    expect(textOf(only(childTag(card, 'header'), 'header'))).toBe('Login rules');
    const content = only(
      childTag(card, 'div').filter((element) => attr(element, 'class') === 'content'),
      'content',
    );
    expect(textOf(only(childTag(content, 'p'), 'p'))).toBe('Users need MFA.');
    expect(childTag(content, 'h3')).toEqual([]);
    expect(byTag(html, 'h3').filter((heading) => textOf(heading) === 'Login rules')).toEqual([]);
  });
});

describe('Hint variables', () => {
  it('004-S01-T10.1 «Three variable forms»', async () => {
    // Test 004-S01-T10.1 «Three variable forms»: Build exits 0 with no warnings; beautifact/docs/docs/spec.html renders <bf-card> with id="k5my", data-type="req", data-variant="card", data-depends="a1b2", variant="danger", elevated, and <span class="t">Export the spec</span>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req><h3>{{title}}</h3>{{body}}</bf-req>\n',
      'beautifact/themes/default/req/card.html':
        '<bf-card variant="{{$tone}}" {{#if $elevated}}elevated{{/if}}><span class="t">{{$title}}</span>{{body}}</bf-card>\n',
      [SPEC]: `### Base
<!-- bf:req a1b2 -->
Base.

### Item
<!-- bf:req/card $tone:danger ^a1b2 $title:"Export the spec" k5my $elevated -->
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const card = withId(html, 'k5my');
    expect(card.tag).toBe('bf-card');
    expectTyped(card, 'req', 'card');
    expect(attr(card, 'data-depends')).toBe('a1b2');
    expect(attr(card, 'variant')).toBe('danger');
    expect(card.attrs.has('elevated')).toBe(true);
    const title = only(
      childTag(card, 'span').filter((element) => attr(element, 'class') === 't'),
      'span.t',
    );
    expect(textOf(title)).toBe('Export the spec');
  });

  it('004-S01-T10.2 «Quote inside a value»', async () => {
    // Test 004-S01-T10.2 «Quote inside a value»: Build exits 0 with no warnings; in beautifact/docs/docs/spec.html, <bf-req> has data-label whose decoded value is Say "hi" (quotes escaped in raw HTML) and <span> whose text content is Say "hi".
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req data-label="{{$label}}"><span>{{$label}}</span>{{body}}</bf-req>\n',
      [SPEC]: '<!-- bf:req $label:"Say \\"hi\\"" -->\nBody.\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expect(attr(block, 'data-label')).toBe('Say "hi"');
    expect(html).toContain('data-label="Say &quot;hi&quot;"');
    expect(textOf(only(childTag(block, 'span'), 'span'))).toBe('Say "hi"');
  });

  it('004-S01-T10.3 «Bad variable token»', async () => {
    // Test 004-S01-T10.3 «Bad variable token»: Build exits 0; stdout prints one report line naming $:x and one naming $1bad:v; beautifact/docs/docs/spec.html renders <bf-card id="k5my" data-type="req" data-variant="card" variant="warn" ...> and <bf-card id="m2n3" data-type="req" data-variant="card" variant="neutral" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html': '<bf-card variant="{{$tone = neutral}}">{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/card $:x k5my $tone:warn -->
First.

<!-- bf:req/card $1bad:v m2n3 -->
Second.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'W-', ['$:x']);
    oneReport(result.report, 'W-', ['$1bad:v']);
    expect(result.report.filter((line) => line.startsWith('W-') && (line.includes('$:x') || line.includes('$1bad:v')))).toHaveLength(2);
    const first = withId(html, 'k5my');
    expect(first.tag).toBe('bf-card');
    expectTyped(first, 'req', 'card');
    expect(attr(first, 'variant')).toBe('warn');
    expect(textOf(only(childTag(first, 'p'), 'p'))).toBe('First.');
    const second = withId(html, 'm2n3');
    expect(second.tag).toBe('bf-card');
    expectTyped(second, 'req', 'card');
    expect(attr(second, 'variant')).toBe('neutral');
    expect(textOf(only(childTag(second, 'p'), 'p'))).toBe('Second.');
  });
});
