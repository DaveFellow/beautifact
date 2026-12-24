import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import { buildSpec, byTag, names, oneIssue, pageHtml, withId } from './themes-fixture.js';
import { reqProject } from './themes-value-support.js';

function errorLines(report: readonly string[]): string[] {
  return report.filter((line) => line.startsWith('E-'));
}

describe('Fixed URL scheme', () => {
  it('008-S02-T2.2 «Host and port need a scheme»', async () => {
    // Test 008-S02-T2.2 «Host and port need a scheme»: refused at line 3.
    const project = reqProject(
      { default: '<div>\n<p>Link</p>\n<a href="{{$host}}:8080">go</a>\n{{body}}\n</div>\n' },
      '<!-- bf:req $host:x.example -->\nText of the block.\n',
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneIssue(result.report, 'req/default.html', 3);
    expect(errorLines(result.report)).toHaveLength(1);
    expect(html).not.toContain(':8080');
    expect(html).toContain('Text of the block.');
  });

  it('008-S02-T2.3 «Scheme from a value is refused»', async () => {
    // Test 008-S02-T2.3 «Scheme from a value is refused»: each template is refused.
    const links: Record<string, string> = {
      upper: "<a HREF='{{$s}}:x'>y</a>",
      spaces: '<a href="  {{$s}}:x">y</a>',
      reference: '<a href="{{$s}}&#58;x">y</a>',
      fallback: '<a href="{{$s = https}}://x">y</a>',
      two: '<a href="{{$a}}{{$b}}:x">y</a>',
      suffix: '<a href="{{$s}}script:x">y</a>',
      condition: '<a href="{{$s}}{{#if $p}}:{{$p}}{{/if}}">y</a>',
      image: '<img src="{{$s}}:x">',
      form: '<form action="{{$s}}:x"></form>',
      button: '<button formaction="{{$s}}:x">y</button>',
      xlink: '<svg><a xlink:href="{{$s}}:x">y</a></svg>',
    };
    const variants = Object.keys(links);
    const templates = Object.fromEntries(variants.map((variant) => [variant, `<div>\n${links[variant] ?? ''}{{body}}</div>\n`]));
    const source = variants
      .map((variant) => `<!-- bf:req/${variant} $s:x $a:x $b:x $p:x -->\nBlock ${variant}.\n`)
      .join('\n');
    const project = reqProject({ default: '<article>{{body}}</article>\n', ...templates }, source);

    const result = await buildSpec(project);
    const errors = errorLines(result.report);
    const refused = variants.filter(
      (variant) => errors.filter((line) => names(line, `req/${variant}.html`) && /(?:^|\D)2(?:\D|$)/.test(line)).length === 1,
    );

    expect(refused).toEqual(variants);
    expect(errors).toHaveLength(variants.length);
    expect(byTag(pageHtml(project), 'article')).toHaveLength(variants.length);
  });

  it('008-S02-T2.4 «Written scheme is allowed»', async () => {
    // Test 008-S02-T2.4 «Written scheme is allowed»: no template error; `href` is `https://x.example:8080` and `https://x.example/a`.
    const project = reqProject(
      {
        host: '<a href="https://{{$host}}:8080">{{body}}</a>\n',
        whole: '<a href="{{$url}}">{{body}}</a>\n',
      },
      '<!-- bf:req/host k001 $host:x.example -->\nFirst.\n\n<!-- bf:req/whole k002 $url:"https://x.example/a" -->\nSecond.\n',
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(errorLines(result.report)).toEqual([]);
    expect(attr(withId(html, 'k001'), 'href')).toBe('https://x.example:8080');
    expect(attr(withId(html, 'k002'), 'href')).toBe('https://x.example/a');
  });

  it('008-S02-T2.5 «Written scheme is allowed»', async () => {
    // Test 008-S02-T2.5 «Written scheme is allowed»: no template error, and each value is written in full.
    const template =
      '<div><a href="{{$p}}/a:b">1</a><a href="{{$p}}?t=1:2">2</a><a href="{{$p}}#a:b">3</a>' +
      '<a href="{{#if $q}}{{$p}}{{:else}}https://x.example/{{/if}}">4</a>' +
      '<b title="{{$p}}: b" style="{{$p}}: red">5</b>{{body}}</div>\n';
    const project = reqProject(
      { default: template },
      '<!-- bf:req k001 $p:docs $q -->\nFirst.\n\n<!-- bf:req k002 $p:docs -->\nSecond.\n',
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const written = ['k001', 'k002'].map((id) => {
      const block = withId(html, id);
      return {
        hrefs: byTag(block, 'a').map((link) => attr(link, 'href')),
        title: byTag(block, 'b').map((element) => attr(element, 'title')),
        style: byTag(block, 'b').map((element) => attr(element, 'style')),
      };
    });
    const plain = ['docs/a:b', 'docs?t=1:2', 'docs#a:b'];

    expect(errorLines(result.report)).toEqual([]);
    expect(written).toEqual([
      { hrefs: [...plain, 'docs'], title: ['docs: b'], style: ['docs: red'] },
      { hrefs: [...plain, 'https://x.example/'], title: ['docs: b'], style: ['docs: red'] },
    ]);
  });
});
