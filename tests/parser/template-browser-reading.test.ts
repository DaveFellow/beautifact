import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { pageHashes, pinnedProject } from '../support/pinned-pages.js';
import { SPEC, buildSpec, expectClean, makeThemeProject, manualConfig, oneIssue, pageHtml } from './themes-fixture.js';

/** SHA-256 of each `_examples` page, as built before change 008. */
const PINNED_EXAMPLES = {
  comparisons: '21f828baff0a111685186773e0219145015536d76c2a21704e93478fab592bef',
  decisions: '45cf9a96b2b57ec3fcbbb938f6654e01e1d756b42383c61d870429ab14986365',
  diagrams: 'bad206e0e78dc596de396f4b3ae10de133c30f3420dd14d2d1da2f731d46c91a',
  guide: 'b54604caa511e331d80a6e5433bf145ed6278dd5bbcb92be8164aa8d4c04a83d',
  proposal: 'bc01a9049fd000d7a9bfa3c2033a3fc5a0767980660131c875d85e15ea7d67f9',
  reference: 'be2cbc56bbb82cd792049e9e72abc0a9d8abc28ac058923ca32c6c31a15cb149',
  requirements: '44184223b2a6072c9b7016c359a2c89cf3c8488cf76c86568b2664f9c946fe7d',
};

/** A project whose `req` variations are `templates`, and whose `docs/spec.md` is `source`. */
function reqProject(templates: Record<string, string>, source: string) {
  const files = Object.fromEntries(
    Object.entries(templates).map(([variant, template]) => [`beautifact/themes/default/req/${variant}.html`, template]),
  );
  return makeThemeProject(manualConfig('default'), { ...files, [SPEC]: source });
}

function templateIssues(report: readonly string[]): string[] {
  return report.filter((line) => line.startsWith('E-template'));
}

describe('Templates read as a browser reads them', () => {
  it('008-S01-T1.2 «Shipped themes are unchanged»', { timeout: 60_000 }, async () => {
    // Test 008-S01-T1.2 «Shipped themes are unchanged»: each of the 7 pages has its pinned bytes.
    const names = Object.keys(PINNED_EXAMPLES);
    const root = pinnedProject('webawesome', 'themes/webawesome/_examples', 'docs');

    const result = await build({ root, files: names.map((name) => `docs/${name}.md`) });

    expect(result.ok).toBe(true);
    expect(pageHashes(root, 'docs', names)).toEqual(PINNED_EXAMPLES);
  });

  it('008-S01-T1.3 «Shipped themes are unchanged»', async () => {
    // Test 008-S01-T1.3 «Shipped themes are unchanged»: each block has its pinned bytes; no element is added, moved, or dropped, tag case and quotes are kept, and no template error is printed.
    const templates = {
      row: '<tr><td>{{body}}</td></tr>\n',
      shouting: "<section><DIV CLASS='a'/>{{body}}</section>\n",
      paragraph: '<p><div>{{body}}</div></p>\n',
      anchor: '<a href="#one"><a href="#two">two</a>{{body}}</a>\n',
      vector: '<div><svg viewBox="0 0 1 1"><path/></svg>{{body}}</div>\n',
      closer: '<div><a href="#x">{{body}}</ a></div>\n',
      compare: '<div><span>1 < 2</span>{{body}}</div>\n',
    };
    const source = Object.keys(templates)
      .map((variant) => `<!-- bf:req/${variant} -->\nBlock ${variant}.\n`)
      .join('\n');
    const project = reqProject(templates, source);

    const result = await buildSpec(project);
    const blocks = /<main[^>]*>\n([\s\S]*?)\n<\/main>/.exec(pageHtml(project))?.[1]?.split('\n');

    expectClean(result.report);
    expect(blocks).toEqual([
      '<tr data-type="req" data-variant="row" data-route="line-1"><td><p>Block row.</p></td></tr>',
      '<section data-type="req" data-variant="shouting" data-route="line-4"><DIV CLASS=\'a\'></DIV><p>Block shouting.</p></section>',
      '<p data-type="req" data-variant="paragraph" data-route="line-7"><div><p>Block paragraph.</p></div></p>',
      '<a href="#one" data-type="req" data-variant="anchor" data-route="line-10"><a href="#two">two</a><p>Block anchor.</p></a>',
      '<div data-type="req" data-variant="vector" data-route="line-13"><svg viewBox="0 0 1 1"><path></path></svg><p>Block vector.</p></div>',
      '<div data-type="req" data-variant="closer" data-route="line-16"><a href="#x"><p>Block closer.</p></a></div>',
      '<div data-type="req" data-variant="compare" data-route="line-19"><span>1 &lt; 2</span><p>Block compare.</p></div>',
    ]);
  });

  it('008-S01-T1.4 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.4 «Unusual spelling is still checked»: the first link has an empty `href`; the second has `href` equal to `https://x.example/a`.
    const project = reqProject(
      { default: '<a/HREF = "{{$url}}">{{body}}</a>\n' },
      '<!-- bf:req $url:"javascript:alert(1)" -->\nFirst.\n\n<!-- bf:req $url:"https://x.example/a" -->\nSecond.\n',
    );

    await buildSpec(project);
    const links = [...pageHtml(project).matchAll(/<a\/HREF = "([^"]*)"/g)].map((match) => match[1]);

    expect(links).toEqual(['', 'https://x.example/a']);
  });

  it('008-S01-T1.5 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.5 «Unusual spelling is still checked»: for each `X`, the page does not hold `javascript:alert(1)`, and still holds the block's own text.
    for (const tag of ['textarea', 'title', 'style']) {
      const project = reqProject(
        { default: `<div><${tag}><b title="</${tag}><a href='{{$url}}'>x</a>"></b></${tag}>{{body}}</div>\n` },
        '<!-- bf:req $url:"javascript:alert(1)" -->\nText of the block.\n',
      );

      await buildSpec(project);
      const html = pageHtml(project);

      expect(html, tag).not.toContain('javascript:alert(1)');
      expect(html, tag).toContain('Text of the block.');
    }
  });

  it('008-S01-T1.6 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.6 «Unusual spelling is still checked»: one template error names the file and line, as for any placeholder in an `on…` attribute; the page does not hold `alert(1)`.
    const project = reqProject(
      { default: `<div>\n{{body}}\n<textarea><b title="</textarea><img src='x' onerror='{{$code}}'>"></b></textarea>\n</div>\n` },
      '<!-- bf:req $code:"alert(1)" -->\nText of the block.\n',
    );

    const result = await buildSpec(project);

    expect(templateIssues(result.report)).toHaveLength(1);
    oneIssue(result.report, 'req/default.html', 3);
    expect(templateIssues(result.report)[0]).toMatch(/\bonerror\b/);
    expect(pageHtml(project)).not.toContain('alert(1)');
  });

  it('008-S01-T1.7 «Unusual spelling is still checked»', async () => {
    // Test 008-S01-T1.7 «Unusual spelling is still checked»: one template error names the file, as for any unclosed script; the page does not hold `alert(1)`.
    const project = reqProject(
      { default: '<div><script><!--<script></script>{{$code}}</div>\n' },
      '<!-- bf:req $code:"alert(1)" -->\nText of the block.\n',
    );

    const result = await buildSpec(project);

    expect(templateIssues(result.report)).toHaveLength(1);
    expect(templateIssues(result.report)[0]).toContain('req/default.html');
    expect(templateIssues(result.report)[0]).toContain('unclosed script');
    expect(pageHtml(project)).not.toContain('alert(1)');
  });
});
