import { describe, expect, it } from 'vitest';
import { attr, contains, descendants, textOf, type HtmlElement } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectClean,
  expectTyped,
  makeThemeProject,
  manualConfig,
  oneIssue,
  only,
  pageHtml,
  rawText,
} from './themes-fixture.js';

const REQ = '<bf-req>{{body}}</bf-req>\n';

function at(items: readonly HtmlElement[], index: number, label: string): HtmlElement {
  const item = items[index];
  expect(item, `${label} ${String(index)}`).toBeDefined();
  return item as HtmlElement;
}

describe('Template placeholders', () => {
  it('004-S01-T4.1 «Variable and default»', async () => {
    // Test 004-S01-T4.1 «Variable and default»: Build exits 0 with no warnings; in beautifact/docs/docs/spec.html, the first <bf-card> has variant="danger" and --accent: red, and the second <bf-card> has variant="neutral" and --accent: blue.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html':
        '<bf-card variant="{{$tone =   neutral  }}"><style>:host { --accent: {{$accent = blue}}; }</style>{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/card $tone:danger $accent:red -->
First.

<!-- bf:req/card -->
Second.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const cards = byTag(html, 'bf-card');
    expect(cards).toHaveLength(2);
    const first = at(cards, 0, 'bf-card');
    const second = at(cards, 1, 'bf-card');
    expect(attr(first, 'variant')).toBe('danger');
    expect(rawText(only(childTag(first, 'style'), 'style'))).toContain('--accent: red');
    expect(rawText(only(childTag(first, 'style'), 'style'))).not.toContain('blue');
    expect(attr(second, 'variant')).toBe('neutral');
    expect(rawText(only(childTag(second, 'style'), 'style'))).toContain('--accent: blue');
    expect(rawText(only(childTag(second, 'style'), 'style'))).not.toContain('red');
    expect(textOf(only(childTag(first, 'p'), 'p'))).toBe('First.');
    expect(textOf(only(childTag(second, 'p'), 'p'))).toBe('Second.');
  });

  it('004-S01-T4.2 «Title and body»', async () => {
    // Test 004-S01-T4.2 «Title and body»: Build exits 0; <section data-type="sec" data-variant="default" ...> holds <h2>Export</h2> and nests <article data-type="req" data-variant="default" ...> holding <h3>Export the spec</h3> and <p>The user runs bf export.</p>; the standalone <article> holds an empty <h3></h3> and <p>No heading.</p>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/sec/default.html': '<section><h2>{{title}}</h2>{{body}}</section>\n',
      'beautifact/themes/default/req/default.html': '<article><h3>{{title}}</h3>{{body}}</article>\n',
      [SPEC]: `<!-- bf:req -->
No heading.

## Export
<!-- bf:sec -->

### Export the spec
<!-- bf:req -->
The user runs bf export.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    const section = only(byTag(html, 'section'), 'section');
    expectTyped(section, 'sec', 'default');
    expect(textOf(only(childTag(section, 'h2'), 'h2'))).toBe('Export');
    const nested = only(childTag(section, 'article'), 'nested article');
    expectTyped(nested, 'req', 'default');
    expect(textOf(only(childTag(nested, 'h3'), 'h3'))).toBe('Export the spec');
    expect(textOf(only(childTag(nested, 'p'), 'p'))).toBe('The user runs bf export.');
    let document = section;
    while (document.parent) document = document.parent;
    const standalone = only(
      descendants(document).filter((element) => element.tag === 'article' && element !== nested),
      'standalone article',
    );
    expect(contains(section, standalone)).toBe(false);
    expectTyped(standalone, 'req', 'default');
    expect(html).toContain('<h3></h3>');
    expect(textOf(only(childTag(standalone, 'h3'), 'h3'))).toBe('');
    expect(textOf(only(childTag(standalone, 'p'), 'p'))).toBe('No heading.');
  });

  it('004-S01-T4.3 «Literal braces»', async () => {
    // Test 004-S01-T4.3 «Literal braces»: Build exits 0 with no warnings or template errors; beautifact/docs/docs/spec.html renders <bf-req data-type="req" data-variant="default" ...> containing <span>{{ count }}</span> without the leading backslash.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req><span>\\{{ count }}</span>{{body}}</bf-req>\n',
      [SPEC]: `<!-- bf:req -->
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    expect(html).toContain('<span>{{ count }}</span>');
    expect(html).not.toContain('\\{{');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Body.');
  });

  it('004-S01-T4.4 «Script content is raw»', async () => {
    // Test 004-S01-T4.4 «Script content is raw»: Build exits 0 with no missing-variable warning for $tone and no template error; beautifact/docs/docs/spec.html holds <script>let a = "{{$tone}}"; if ("{{#if title}}") {}</script> unchanged inside <bf-req>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html':
        '<bf-req>{{body}}<script>let a = "{{$tone}}"; if ("{{#if title}}") {}</script></bf-req>\n',
      [SPEC]: `<!-- bf:req -->
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    expect(result.report.some((line) => line.includes('$tone'))).toBe(false);
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    expect(rawText(only(childTag(block, 'script'), 'script'))).toBe('let a = "{{$tone}}"; if ("{{#if title}}") {}');
  });
});

describe('Template conditions', () => {
  it('004-S01-T5.1 «Boolean attribute»', async () => {
    // Test 004-S01-T5.1 «Boolean attribute»: Build exits 0 with no unused-variable or missing-variable warnings; in beautifact/docs/docs/spec.html, block 1 has elevated and spacious, block 2 has neither elevated nor spacious, block 3 has no elevated and has spacious, and block 4 has no elevated and has spacious.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html':
        '<bf-card {{#if $elevated}}elevated{{/if}} {{#if !$compact}}spacious{{/if}}>{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/card $elevated -->
One.

<!-- bf:req/card $elevated:false $compact -->
Two.

<!-- bf:req/card $elevated:"" -->
Three.

<!-- bf:req/card -->
Four.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const cards = byTag(html, 'bf-card');
    expect(cards).toHaveLength(4);
    const flags = cards.map((card) => ({
      elevated: card.attrs.has('elevated'),
      spacious: card.attrs.has('spacious'),
      text: textOf(only(childTag(card, 'p'), 'p')),
    }));
    expect(flags).toEqual([
      { elevated: true, spacious: true, text: 'One.' },
      { elevated: false, spacious: false, text: 'Two.' },
      { elevated: false, spacious: true, text: 'Three.' },
      { elevated: false, spacious: true, text: 'Four.' },
    ]);
  });

  it('004-S01-T5.2 «Else branch»', async () => {
    // Test 004-S01-T5.2 «Else branch»: Build exits 0; block 1 holds <hr>, no <h3>, and <div class="has-body"><p>Just body.</p></div>; block 2 holds <h3>Heading only</h3>, no <hr>, and <p class="empty">none</p>; block 3 holds <h3>Next</h3> and <div class="has-body"><p>With both.</p></div>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html':
        '<bf-req>{{#if title}}<h3>{{title}}</h3>{{:else}}<hr>{{/if}}{{#if body}}<div class="has-body">{{body}}</div>{{:else}}<p class="empty">none</p>{{/if}}</bf-req>\n',
      [SPEC]: `<!-- bf:req -->
Just body.

### Heading only
<!-- bf:req -->

### Next
<!-- bf:req -->
With both.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    const blocks = byTag(html, 'bf-req');
    expect(blocks).toHaveLength(3);
    const first = at(blocks, 0, 'bf-req');
    const second = at(blocks, 1, 'bf-req');
    const third = at(blocks, 2, 'bf-req');
    expect(childTag(first, 'hr')).toHaveLength(1);
    expect(childTag(first, 'h3')).toEqual([]);
    const firstBody = only(
      childTag(first, 'div').filter((element) => attr(element, 'class') === 'has-body'),
      'block 1 body',
    );
    expect(textOf(only(childTag(firstBody, 'p'), 'p'))).toBe('Just body.');
    expect(textOf(only(childTag(second, 'h3'), 'h3'))).toBe('Heading only');
    expect(childTag(second, 'hr')).toEqual([]);
    const empty = only(childTag(second, 'p'), 'empty');
    expect(attr(empty, 'class')).toBe('empty');
    expect(textOf(empty)).toBe('none');
    expect(textOf(only(childTag(third, 'h3'), 'h3'))).toBe('Next');
    const thirdBody = only(
      childTag(third, 'div').filter((element) => attr(element, 'class') === 'has-body'),
      'block 3 body',
    );
    expect(textOf(only(childTag(thirdBody, 'p'), 'p'))).toBe('With both.');
    expect(childTag(third, 'hr')).toEqual([]);
    expect(byTag(html, 'h3').map((heading) => textOf(heading))).toEqual(['Heading only', 'Next']);
  });
});

describe('Placeholder escaping', () => {
  it('004-S01-T6.1 «Variable between tags is escaped»', async () => {
    // Test 004-S01-T6.1 «Variable between tags is escaped»: Build exits 0; in beautifact/docs/docs/spec.html, <span> holds &lt;b&gt;x&lt;/b&gt; (visible text <b>x</b>), and the page has no <b> element from $label.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req><span>{{$label}}</span>{{body}}</bf-req>\n',
      [SPEC]: `<!-- bf:req $label:"<b>x</b>" -->
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    const span = only(childTag(block, 'span'), 'span');
    expect(html).toContain('<span>&lt;b&gt;x&lt;/b&gt;</span>');
    expect(textOf(span)).toBe('<b>x</b>');
    expect(byTag(html, 'b')).toEqual([]);
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Body.');
  });

  it('004-S01-T6.2 «Content in an attribute becomes plain text»', async () => {
    // Test 004-S01-T6.2 «Content in an attribute becomes plain text»: Build exits 0; in beautifact/docs/docs/spec.html, <bf-card> has label="Export the spec" (inline code converted to plain text inside the attribute), <h3>Export the <code>spec</code></h3> between tags, and its variant attribute has quotes escaped so <bf-card> has no onclick attribute.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html':
        '<bf-card label="{{title}}" variant="{{$tone = plain}}"><h3>{{title}}</h3>{{body}}</bf-card>\n',
      [SPEC]: [
        '### Export the `spec`',
        '<!-- bf:req/card $tone:"a\\" onclick=\\"alert(1)" -->',
        'Body.',
        '',
      ].join('\n'),
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(result.ok).toBe(true);
    const card = only(byTag(html, 'bf-card'), 'bf-card');
    expect(attr(card, 'label')).toBe('Export the spec');
    expect(html).toContain('label="Export the spec"');
    expect(html).toContain('<h3>Export the <code>spec</code></h3>');
    expect(textOf(only(childTag(card, 'h3'), 'h3'))).toBe('Export the spec');
    expect(attr(card, 'variant')).toBe('a" onclick="alert(1)');
    expect(card.attrs.has('onclick')).toBe(false);
    expect(html).toContain('variant="a&quot; onclick=&quot;alert(1)"');
  });

  it('004-S01-T6.3 «Unquoted placeholder is an error»', async () => {
    // Test 004-S01-T6.3 «Unquoted placeholder is an error»: Build exits 0; stdout prints one report line naming req/bad.html and line 1; req/bad.html is not used (<bf-card absent) and the block falls back to <bf-req data-type="req" data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/bad.html': '<bf-card variant={{$tone}}>{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/bad $tone:info -->
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneIssue(result.report, 'req/bad.html', 1);
    expect(html).not.toContain('<bf-card');
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Body.');
  });

  it('004-S01-T6.4 «Unquoted placeholder is an error»', async () => {
    // Test 004-S01-T6.4 «Unquoted placeholder is an error»: Build exits 0; stdout prints one report line naming req/tagph.html and line 1; req/tagph.html is not used (<bf-card absent) and the block falls back to <bf-req data-type="req" data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/tagph.html': '<bf-card {{$attr}}>{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/tagph $attr:open -->
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneIssue(result.report, 'req/tagph.html', 1);
    expect(html).not.toContain('<bf-card');
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Body.');
  });
});
