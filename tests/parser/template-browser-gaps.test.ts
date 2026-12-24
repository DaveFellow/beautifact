import { describe, expect, it } from 'vitest';
import { SPEC, buildSpec, expectClean, makeThemeProject, manualConfig, pageHtml } from './themes-fixture.js';

/** A project whose `req` block is written by `template`, and whose `docs/spec.md` is `source`. */
function reqProject(template: string, source: string) {
  return makeThemeProject(manualConfig('default'), { 'beautifact/themes/default/req/default.html': template, [SPEC]: source });
}

/** Builds one block that sets `$<name>` to `value`, written by `template`. */
async function buildBlock(template: string, name: string, value: string) {
  const project = reqProject(template, `<!-- bf:req $${name}:"${value}" -->\nText of the block.\n`);
  const result = await buildSpec(project);
  const templateIssues = result.report.filter((line) => line.startsWith('E-template'));
  return { html: pageHtml(project), templateIssues };
}

describe('Templates read as a browser reads them', () => {
  it('008-S01-T1.8 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.8 «Unusual spelling is still checked»: for both, the page does not hold `javascript:alert(1)` (the value is dropped or the template is refused).
    const templates = {
      'a paragraph in a branch that is not taken': '<svg>{{#if $wide}}<p>x</p>{{/if}}<style><p><a href="{{$url}}">x</a></p></style></svg>\n',
      'a paragraph in math inside desc': '<svg><desc><math><p></p></math></desc><style><p><a href="{{$url}}">x</a></p></style></svg>\n',
    };

    for (const [label, template] of Object.entries(templates)) {
      const { html, templateIssues } = await buildBlock(template, 'url', 'javascript:alert(1)');

      expect(html, label).not.toContain('javascript:alert(1)');
      expect(templateIssues.length > 0 || html.includes('<a href="">'), `${label}: value dropped or template refused`).toBe(true);
    }
  });

  it('008-S01-T1.9 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.9 «Unusual spelling is still checked»: a template error; the page does not hold `alert(1)`.
    const { html, templateIssues } = await buildBlock(
      '<svg>{{#if $a}}<p></p>{{/if}}<style><img src="x" onerror="{{$code}}"></style></svg>\n',
      'code',
      'alert(1)',
    );

    expect(templateIssues).toHaveLength(1);
    expect(templateIssues[0]).toContain('req/default.html');
    expect(html).not.toContain('alert(1)');
  });

  it('008-S01-T1.10 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.10 «Unusual spelling is still checked»: an empty `href`; a template error for the unquoted value; a template error for markup that passes the closing tag.
    const link = await buildBlock('<div><noscript><a href="{{$url}}">x</a></noscript>{{body}}</div>\n', 'url', 'javascript:alert(1)');

    expect(link.templateIssues).toEqual([]);
    expect(link.html).toContain('<noscript><a href="">x</a></noscript>');
    expect(link.html).not.toContain('javascript:alert(1)');

    const refused = {
      'unquoted value': '<div><noscript><a title={{$x}}>y</a></noscript>{{body}}</div>\n',
      'markup past the closing tag': '<div><noscript><a title="</noscript><img src=x onerror={{$x}}>">y</a></noscript>{{body}}</div>\n',
    };
    for (const [label, template] of Object.entries(refused)) {
      const { html, templateIssues } = await buildBlock(template, 'x', 'alert(1)');

      expect(templateIssues, label).toHaveLength(1);
      expect(templateIssues[0], label).toContain('req/default.html');
      expect(html, label).not.toContain('alert(1)');
    }
  });

  it('008-S01-T1.11 «Shipped themes are unchanged»', async () => {
    // Test 008-S01-T1.11 «Shipped themes are unchanged»: the same block bytes as the code at commit `1a1c34b` writes.
    const project = reqProject(
      '<div><noscript><a href="#top" on:click="copyLink">Top</a><img src="{{$src}}" alt="{{title}}"/></noscript>{{body}}</div>\n',
      '### Say "hi" to *all*\n<!-- bf:req $src:"https://x.example/chart.png" -->\n\nText of the block.\n',
    );

    const result = await buildSpec(project);
    const blocks = /<main[^>]*>\n([\s\S]*?)\n<\/main>/.exec(pageHtml(project))?.[1];

    expectClean(result.report);
    // Written by the code at commit 1a1c34b.
    expect(blocks).toBe(
      '<div data-type="req" data-variant="default" data-route="line-2"><noscript><a href="#top" data-on-click="copyLink">Top</a><img src="https://x.example/chart.png" alt="Say &quot;hi&quot; to all"></noscript><p>Text of the block.</p></div>',
    );
  });
});
