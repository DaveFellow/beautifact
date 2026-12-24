import { describe, expect, it } from 'vitest';
import { SPEC, buildSpec, makeThemeProject, manualConfig, pageHtml } from './themes-fixture.js';

/** Builds one block that sets `$<name>` to `value`, written by `template` as `req/default.html`. */
async function buildBlock(template: string, name: string, value: string) {
  const project = makeThemeProject(manualConfig('default'), {
    'beautifact/themes/default/req/default.html': template,
    [SPEC]: `<!-- bf:req $${name}:"${value}" -->\nText of the block.\n`,
  });
  const result = await buildSpec(project);
  const templateIssues = result.report.filter((line) => line.startsWith('E-template'));
  return { html: pageHtml(project), templateIssues };
}

/** Asserts exactly one template error that names the template file. */
function expectRefused(templateIssues: readonly string[], label: string): void {
  expect(templateIssues, label).toHaveLength(1);
  expect(templateIssues[0], label).toContain('req/default.html');
}

describe('Templates read as a browser reads them', () => {
  it('008-S01-T1.12 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.12 «Unusual spelling is still checked»: each case gives exactly one template error that names `req/default.html`; the page does not hold `javascript:alert(1)`.
    const s = `<script><a title="</script><g title='" href="{{$url}}">click'></g>`;
    const templates = {
      'in svg': `<svg>${s}</svg>\n`,
      'in annotation-xml whose encoding is not written': `<math><annotation-xml {{#if $html}}encoding="text/html"{{/if}}>${s}</annotation-xml></math>\n`,
      'in mglyph inside mi': `<math><mi><mglyph>${s}</mglyph></mi></math>\n`,
      'in malignmark inside mi': `<math><mi><malignmark>${s}</malignmark></mi></math>\n`,
      'in desc after a nested svg': `<svg><g><svg><desc><svg><p></p></svg>${s}</desc></svg></g></svg>\n`,
    };

    for (const [label, template] of Object.entries(templates)) {
      const { html, templateIssues } = await buildBlock(template, 'url', 'javascript:alert(1)');

      expectRefused(templateIssues, label);
      expect(html, label).not.toContain('javascript:alert(1)');
    }
  });

  it('008-S01-T1.13 «Shipped themes are unchanged»', async () => {
    // Test 008-S01-T1.13 «Shipped themes are unchanged»: no template error; the block holds the bytes that the code at commit `1a1c34b` writes.
    const script = '<script>let x = "<b>";</script>';
    // Each `written` value is the part of the block that the code at commit 1a1c34b writes for the template.
    const cases = [
      { label: 'script in svg', template: '<svg><script>let a = 1 < 2;</script></svg>', value: 'hi', written: '<svg><script>let a = 1 < 2;</script></svg>' },
      { label: 'script', template: script, value: 'hi', written: '<script>let x = "<b>";</script>' },
      { label: 'script after svg', template: `<svg><p></p></svg>${script}`, value: 'hi', written: '<svg><p></p></svg><script>let x = "<b>";</script>' },
      { label: 'script in mi', template: `<math><mi>${script}</mi></math>`, value: 'hi', written: '<math><mi><script>let x = "<b>";</script></mi></math>' },
      {
        label: 'script in annotation-xml with an HTML encoding',
        template: `<math><annotation-xml encoding="text/html">${script}</annotation-xml></math>`,
        value: 'hi',
        written: '<math><annotation-xml encoding="text/html"><script>let x = "<b>";</script></annotation-xml></math>',
      },
      { label: 'closing tag text in an attribute', template: '<a title="</di{{$x}}">y</a>', value: 'hi', written: '<a title="</dihi">y</a>' },
      {
        label: 'markup characters in an attribute inside noscript',
        template: '<noscript><a title="1 < 2 </b {{$x}}">y</a></noscript>',
        value: 'hi',
        written: '<noscript><a title="1 < 2 </b hi">y</a></noscript>',
      },
      { label: 'doctype in textarea', template: '<textarea><!doctype html></textarea>', value: 'hi', written: '<textarea><!doctype html></textarea>' },
      {
        label: 'escaped braces in an attribute',
        template: '<a title="\\{{" href="{{$x}}">y</a>',
        value: 'https://x.example/a',
        written: '<a title="{{" href="https://x.example/a">y</a>',
      },
    ];

    for (const { label, template, value, written } of cases) {
      const { html, templateIssues } = await buildBlock(`<div>${template}{{body}}</div>\n`, 'x', value);
      const blocks = /<main[^>]*>\n([\s\S]*?)\n<\/main>/.exec(html)?.[1];

      expect(templateIssues, label).toEqual([]);
      expect(blocks, label).toBe(
        `<div data-type="req" data-variant="default" data-route="line-1">${written}<p>Text of the block.</p></div>`,
      );
    }
  });

  it('008-S01-T1.14 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.14 «Unusual spelling is still checked»: each case gives exactly one template error that names `req/default.html`; the page does not hold `<a title="`.
    const cases = [
      { before: '</nos', value: 'cript>' },
      { before: '<', value: '/noscript>' },
      { before: '</noscript', value: '>' },
    ];

    for (const { before, value } of cases) {
      const label = `${before} then ${value}`;
      const { html, templateIssues } = await buildBlock(
        `<div><noscript><a title="${before}{{$x}}">y</a></noscript>{{body}}</div>\n`,
        'x',
        value,
      );

      expectRefused(templateIssues, label);
      expect(html, label).not.toContain('<a title="');
    }
  });

  it('008-S01-T1.15 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.15 «Unusual spelling is still checked»: exactly one template error that names `req/default.html`; the page does not hold `javascript:alert(1)`.
    const { html, templateIssues } = await buildBlock(
      `<div><noscript><a title="</noscript><b title='" href="{{$url}}">click'></b>{{body}}</div>\n`,
      'url',
      'javascript:alert(1)',
    );

    expectRefused(templateIssues, 'markup past the closing tag of noscript');
    expect(html).not.toContain('javascript:alert(1)');
  });
});
