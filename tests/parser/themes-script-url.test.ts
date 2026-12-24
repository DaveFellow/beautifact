import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import { buildSpec, byTag, names, only, pageHtml, withId } from './themes-fixture.js';
import { reqProject } from './themes-value-support.js';

function errorLines(report: readonly string[]): string[] {
  return report.filter((line) => line.startsWith('E-'));
}

describe('Fixed URL scheme: script URLs', () => {
  it('008-S02-T2.6 «Value inside a script URL is refused»', async () => {
    // Test 008-S02-T2.6 «Value inside a script URL is refused»: each template is refused.
    const links: Record<string, string> = {
      quoted: `<a href="javascript:f('{{$x}}')">y</a>`,
      spaced: '<a href="  JaVaScRiPt:{{$x}}">y</a>',
      tab: '<a href="java&#9;script:{{$x}}">y</a>',
      reference: '<a href="javascript&#58;{{$x}}">y</a>',
      vb: '<a href="vbscript:{{$x}}">y</a>',
      source: '<script src="data:text/javascript,{{$x}}"></script>',
      heading: '<a href="data:text/html,{{title}}">y</a>',
      animate: `<svg><animate attributeName="href" values="#;javascript:f('{{$x}}')"/></svg>`,
    };
    const variants = Object.keys(links);
    const templates = Object.fromEntries(variants.map((variant) => [variant, `<div>\n${links[variant] ?? ''}{{body}}</div>\n`]));
    const source = variants.map((variant) => `<!-- bf:req/${variant} $x:x -->\nBlock ${variant}.\n`).join('\n');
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

  it('008-S02-T2.7 «Value inside a script URL is refused»', async () => {
    // Test 008-S02-T2.7 «Value inside a script URL is refused»: no template error, and each value is written.
    const project = reqProject(
      {
        image: '<div><img src="data:image/png;base64,{{$x}}">{{body}}</div>\n',
        query: '<div><a href="https://x.example/?q=javascript:{{$x}}">y</a>{{body}}</div>\n',
        label: '<div><a title="javascript:{{$x}}">y</a>{{body}}</div>\n',
        data: '<div><a href="javascript:void(0)" data-id="{{$x}}">y</a>{{body}}</div>\n',
      },
      '<!-- bf:req/image k001 $x:abc123 -->\nFirst.\n\n<!-- bf:req/query k002 $x:abc123 -->\nSecond.\n\n' +
        '<!-- bf:req/label k003 $x:abc123 -->\nThird.\n\n<!-- bf:req/data k004 $x:abc123 -->\nFourth.\n',
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const element = (id: string, tag: string) => only(byTag(withId(html, id), tag), `${id} ${tag}`);

    expect(errorLines(result.report)).toEqual([]);
    expect(attr(element('k001', 'img'), 'src')).toBe('data:image/png;base64,abc123');
    expect(attr(element('k002', 'a'), 'href')).toBe('https://x.example/?q=javascript:abc123');
    expect(attr(element('k003', 'a'), 'title')).toBe('javascript:abc123');
    expect(attr(element('k004', 'a'), 'href')).toBe('javascript:void(0)');
    expect(attr(element('k004', 'a'), 'data-id')).toBe('abc123');
  });
});
