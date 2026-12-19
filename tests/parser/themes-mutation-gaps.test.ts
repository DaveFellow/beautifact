import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { attr, parseHtml, textOf } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectTyped,
  makeThemeProject,
  manualConfig,
  names,
  oneIssue,
  oneReport,
  only,
  pageHtml,
} from './themes-fixture.js';

const REQ = '<bf-req>{{body}}</bf-req>\n';

const UNSAFE_URLS = [
  'javascript:alert(1)',
  '  \u0001javascript:alert(1)',
  'java\tscript:alert(1)',
  '/\t/evil.example/share',
  '//evil.example',
  '\\\\evil.example',
  'data:text/html,x',
];

const SAFE_URLS = ['#sec', 'https://ok.example/p', 'http://ok.example', 'docs/a.html', ''];

const URL_CARD =
  '<bf-req>' +
  '<a class="direct" href="{{$url}}">direct</a>' +
  '<a class="padded" href="  {{$url}}">padded</a>' +
  '<a class="cond" href="{{#if $prefix}}https://example.com/{{/if}}{{$url}}">cond</a>' +
  '<a class="else" href="{{#if $a}}https://example.com/{{:else}}{{/if}}{{$url}}">else</a>' +
  '<a class="suffix" href="https://example.com/{{$slug}}">suffix</a>' +
  '{{body}}</bf-req>\n';

function linkByClass(block: ReturnType<typeof parseHtml>, name: string): string | undefined {
  const link = only(
    byTag(block, 'a').filter((element) => attr(element, 'class') === name),
    `link ${name}`,
  );
  return attr(link, 'href');
}

describe('Mutation gaps', () => {
  it('004-S01-T11.1 «Content in an attribute becomes plain text»', async () => {
    // Test 004-S01-T11.1 «Content in an attribute becomes plain text»: Build exits 0; every unsafe URL renders as href="" on direct, padded, cond (when $prefix is absent), and else (when $a is absent); every safe URL is preserved as written; suffix keeps href="https://example.com/a:b".
    const values = [...UNSAFE_URLS, ...SAFE_URLS];
    const source = values
      .map((value, index) => `<!-- bf:req $url:"${value}" $slug:a:b -->\nCase ${String(index)}.\n`)
      .join('\n');
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': URL_CARD,
      [SPEC]: source,
    });

    await buildSpec(project);
    const html = pageHtml(project);

    const blocks = byTag(html, 'bf-req');
    expect(blocks).toHaveLength(values.length);
    blocks.forEach((block, index) => {
      const value = values[index] ?? '';
      const unsafe = index < UNSAFE_URLS.length;
      const label = JSON.stringify(value);
      expect(linkByClass(block, 'direct'), `direct ${label}`).toBe(unsafe ? '' : value);
      // The template pads the value with two spaces, so an unsafe URL leaves only that padding.
      expect(linkByClass(block, 'padded'), `padded ${label}`).toBe(unsafe ? '  ' : `  ${value}`);
      expect(linkByClass(block, 'cond'), `cond ${label}`).toBe(unsafe ? '' : value);
      expect(linkByClass(block, 'else'), `else ${label}`).toBe(unsafe ? '' : value);
      expect(linkByClass(block, 'suffix'), `suffix ${label}`).toBe('https://example.com/a:b');
    });
  });

  it('004-S01-T11.2 «Unquoted placeholder is an error»', async () => {
    // Test 004-S01-T11.2 «Unquoted placeholder is an error»: Build exits 0; stdout prints one template error naming req/evt.html line 1 and one naming req/doc.html line 1; req/evt and req/doc fall back to <bf-req>, while req/safe renders <bf-card data-onclick="hi" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/evt.html': '<bf-card onclick="{{$x}}">{{body}}</bf-card>\n',
      'beautifact/themes/default/req/doc.html': "<iframe srcdoc='{{$x}}'></iframe>\n",
      'beautifact/themes/default/req/safe.html': '<bf-card data-onclick="{{$x}}">{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/evt $x:hi -->
Evt.

<!-- bf:req/doc $x:hi -->
Doc.

<!-- bf:req/safe $x:hi -->
Safe.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneIssue(result.report, 'req/evt.html', 1);
    oneIssue(result.report, 'req/doc.html', 1);
    expect(html).not.toContain('<iframe');
    expect(byTag(html, 'bf-card').filter((element) => attr(element, 'onclick') !== undefined)).toEqual([]);
    const fallbacks = byTag(html, 'bf-req');
    expect(fallbacks.map((block) => textOf(only(childTag(block, 'p'), 'p')))).toEqual(['Evt.', 'Doc.']);
    const safe = only(byTag(html, 'bf-card'), 'bf-card');
    expect(attr(safe, 'data-onclick')).toBe('hi');
    expectTyped(safe, 'req', 'safe');
    expect(textOf(only(childTag(safe, 'p'), 'p'))).toBe('Safe.');
  });

  it('004-S01-T11.3 «Type folder and variation file»', async () => {
    // Test 004-S01-T11.3 «Type folder and variation file»: Build exits 0; stdout prints a symlink warning naming beautifact/themes/linked; <bf-outside> does not appear in the page and the block renders as a plain <div data-type="req" data-variant="default" ...> holding <p>Text.</p>.
    const outside = mkdtempSync(join(tmpdir(), 'bf-outside-theme-'));
    onTestFinished(() => {
      rmSync(outside, { recursive: true, force: true });
    });
    mkdirSync(join(outside, 'req'), { recursive: true });
    writeFileSync(join(outside, 'req', 'default.html'), '<bf-outside>{{body}}</bf-outside>\n');
    const project = makeThemeProject(manualConfig('linked'), {
      [SPEC]: '<!-- bf:req -->\nText.\n',
    });
    project.link('beautifact/themes/linked', outside);

    const result = await buildSpec(project);
    const html = pageHtml(project);

    const warnings = result.report.filter((line) => line.startsWith('W-symlink') && names(line, 'beautifact/themes/linked'));
    expect(warnings, 'W-symlink line naming beautifact/themes/linked').toHaveLength(1);
    expect(html).not.toContain('<bf-outside');
    const block = only(
      byTag(html, 'div').filter((element) => attr(element, 'data-type') === 'req'),
      'plain req block',
    );
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Text.');
  });

  it('004-S01-T11.4 «Build attributes on the root»', async () => {
    // Test 004-S01-T11.4 «Build attributes on the root»: Build exits 0; req/ok renders <bf-card data-note="id=1" data-alt='data-type=x' ...><span id="child">...</span></bf-card> with no error; req/condbad prints a template error naming req/condbad.html line 1 and falls back to <bf-req>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/ok.html':
        '<bf-card data-note="id=1" data-alt=\'data-type=x\'><span id="child">{{body}}</span></bf-card>\n',
      'beautifact/themes/default/req/condbad.html': '<bf-card {{#if $x}}data-type="req"{{/if}}>{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/ok -->
Fine.

<!-- bf:req/condbad -->
Bad.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(
      result.report.filter((line) => line.startsWith('E-') && names(line, 'req/ok.html')),
      'errors naming req/ok.html',
    ).toEqual([]);
    oneIssue(result.report, 'req/condbad.html', 1);
    const card = only(byTag(html, 'bf-card'), 'bf-card');
    expectTyped(card, 'req', 'ok');
    expect(attr(card, 'data-note')).toBe('id=1');
    expect(attr(card, 'data-alt')).toBe('data-type=x');
    expect(html).toContain("data-alt='data-type=x'");
    const child = only(byTag(card, 'span'), 'span');
    expect(attr(child, 'id')).toBe('child');
    expect(textOf(child)).toBe('Fine.');
    const fallback = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(fallback, 'req', 'default');
    expect(textOf(only(childTag(fallback, 'p'), 'p'))).toBe('Bad.');
  });

  it('004-S01-T11.5 «Build attributes on the root»', async () => {
    // Test 004-S01-T11.5 «Build attributes on the root»: Build exits 0; in a single parsed HTML tree, <bf-card> has id="k5my", data-route="k5my", data-depends="a1b2 c3d4", data-mentions="m9z0", and data-builds="a1b2"; nested <bf-req id="n1n2"> has no data-route; the un-ided top-level <bf-req> has data-route="line-<N>" matching its 1-based hint line.
    const lines = [
      '### Top',
      '<!-- bf:req/card k5my ^a1b2 ^c3d4 ~m9z0 >a1b2 -->',
      'Top body.',
      '',
      '#### Child',
      '<!-- bf:req n1n2 -->',
      'Inner.',
      '',
      '### Loose',
      '<!-- bf:req -->',
      'Unidentified.',
      '',
    ];
    const hintLine = lines.lastIndexOf('<!-- bf:req -->') + 1;
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html': '<bf-card><h3>{{title}}</h3>{{body}}</bf-card>\n',
      'beautifact/themes/default/req/default.html': '<bf-req><h4>{{title}}</h4>{{body}}</bf-req>\n',
      [SPEC]: lines.join('\n'),
    });

    await buildSpec(project);
    const doc = parseHtml(pageHtml(project));

    const card = only(byTag(doc, 'bf-card'), 'bf-card');
    expect(attr(card, 'id')).toBe('k5my');
    expect(attr(card, 'data-route')).toBe('k5my');
    expect(attr(card, 'data-depends')).toBe('a1b2 c3d4');
    expect(attr(card, 'data-mentions')).toBe('m9z0');
    expect(attr(card, 'data-builds')).toBe('a1b2');
    const requirements = byTag(doc, 'bf-req');
    const nested = only(
      requirements.filter((element) => attr(element, 'id') === 'n1n2'),
      'nested bf-req',
    );
    expect(attr(nested, 'data-route')).toBeUndefined();
    const loose = only(
      requirements.filter((element) => attr(element, 'id') === undefined),
      'un-ided bf-req',
    );
    expect(attr(loose, 'data-route')).toBe(`line-${String(hintLine)}`);
  });

  it('004-S01-T11.6 «Content in an attribute becomes plain text»', async () => {
    // Test 004-S01-T11.6 «Content in an attribute becomes plain text»: Build exits 0; <bf-card> has data-summary whose decoded attribute value is Use a < b & "c" & 'd' > e. (not Heading, and with no <p> or <code> tags).
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html':
        '<bf-card data-summary="{{body}}"><h3>{{title}}</h3>{{body}}</bf-card>\n',
      [SPEC]: `### Heading
<!-- bf:req/card -->
Use \`a < b\` & "c" & 'd' > e.
`,
    });

    await buildSpec(project);
    const html = pageHtml(project);

    const card = only(byTag(html, 'bf-card'), 'bf-card');
    const summary = attr(card, 'data-summary');
    expect(summary).toBe('Use a < b & "c" & \'d\' > e.');
    expect(summary).not.toContain('Heading');
    expect(summary).not.toContain('<p>');
    expect(summary).not.toContain('<code>');
  });

  it('004-S01-T11.7 «Near variation is fixed in the page»', async () => {
    // Test 004-S01-T11.7 «Near variation is fixed in the page»: Build exits 0; req/step renders through <bf-steps data-variant="steps" ...> with one fixed: line naming step and steps; req/stexz is NOT fixed, prints a warning naming stexz, and falls back to <bf-req data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/steps.html': '<bf-steps>{{body}}</bf-steps>\n',
      [SPEC]: `<!-- bf:req/step -->
Deleted char.

<!-- bf:req/stexz -->
Two edits.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'fixed:', ['step', 'steps']);
    expect(result.report.filter((line) => line.startsWith('fixed:'))).toHaveLength(1);
    oneReport(result.report, 'W-', ['stexz']);
    const fixed = only(byTag(html, 'bf-steps'), 'bf-steps');
    expectTyped(fixed, 'req', 'steps');
    expect(textOf(only(childTag(fixed, 'p'), 'p'))).toBe('Deleted char.');
    const fallback = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(fallback, 'req', 'default');
    expect(textOf(only(childTag(fallback, 'p'), 'p'))).toBe('Two edits.');
  });

  it('004-S01-T11.8 «Broken variation falls back»', async () => {
    // Test 004-S01-T11.8 «Broken variation falls back»: Build exits 0; stdout prints one template error each for req/unclosedif.html line 3, req/badcond.html line 2, req/badvar.html line 2, and req/eoftag.html line 1; all four blocks fall back to <bf-req data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/unclosedif.html': '<bf-a>\n\n{{#if title}}hi\n</bf-a>\n',
      'beautifact/themes/default/req/badcond.html': '<bf-b>\n{{#if bogus}}hi{{/if}}\n</bf-b>\n',
      'beautifact/themes/default/req/badvar.html': '<bf-c>\n{{$1bad}}\n</bf-c>\n',
      'beautifact/themes/default/req/eoftag.html': '<img src="a"',
      [SPEC]: `<!-- bf:req/unclosedif -->
One.

<!-- bf:req/badcond -->
Two.

<!-- bf:req/badvar -->
Three.

<!-- bf:req/eoftag -->
Four.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneIssue(result.report, 'req/unclosedif.html', 3);
    oneIssue(result.report, 'req/badcond.html', 2);
    oneIssue(result.report, 'req/badvar.html', 2);
    oneIssue(result.report, 'req/eoftag.html', 1);
    for (const tag of ['<bf-a', '<bf-b', '<bf-c', '<img']) expect(html).not.toContain(tag);
    const blocks = byTag(html, 'bf-req');
    expect(blocks).toHaveLength(4);
    expect(blocks.map((block) => textOf(only(childTag(block, 'p'), 'p')))).toEqual(['One.', 'Two.', 'Three.', 'Four.']);
    for (const block of blocks) expectTyped(block, 'req', 'default');
  });

  it('004-S01-T11.9 «Missing variable with no default»', async () => {
    // Test 004-S01-T11.9 «Missing variable with no default»: Build exits 0; <bf-card> has closed (no open) and <span>ok</span>; stdout prints NO unused-variable warning for $yes and prints one missing-variable warning naming $no.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html':
        '<bf-card {{#if $flag}}open{{:else}}closed{{/if}}>{{#if title}}<span>{{$yes}}</span>{{:else}}<span>{{$no}}</span>{{/if}}{{body}}</bf-card>\n',
      [SPEC]: `### Titled
<!-- bf:req/card $yes:ok -->
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    const card = only(byTag(html, 'bf-card'), 'bf-card');
    expect(card.attrs.has('closed')).toBe(true);
    expect(card.attrs.has('open')).toBe(false);
    expect(textOf(only(childTag(card, 'span'), 'span'))).toBe('ok');
    expect(
      result.report.filter((line) => line.startsWith('W-') && names(line, '$yes')),
      'warnings naming $yes',
    ).toEqual([]);
    oneReport(result.report, 'W-', ['$no']);
    expect(result.report.filter((line) => line.startsWith('W-'))).toHaveLength(1);
  });

  it('004-S01-T11.10 «Bad variable token»', async () => {
    // Test 004-S01-T11.10 «Bad variable token»: Build exits 0; stdout prints one warning naming $bad1:"unclosed and one naming $bad2:"x"y"; the first <bf-req> has data-flag="true" and data-path="a\b".
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html':
        '<bf-req data-flag="{{$flag}}" data-path="{{$path}}">{{body}}</bf-req>\n',
      [SPEC]: `<!-- bf:req $flag $path:"a\\b" $bad1:"unclosed -->
First.

<!-- bf:req $flag $path:"ok" $bad2:"x"y" -->
Second.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'W-', ['$bad1:"unclosed']);
    oneReport(result.report, 'W-', ['$bad2:"x"y"']);
    const [first] = byTag(html, 'bf-req');
    expect(first).toBeDefined();
    expect(attr(first as NonNullable<typeof first>, 'data-flag')).toBe('true');
    expect(attr(first as NonNullable<typeof first>, 'data-path')).toBe('a\\b');
  });
});
