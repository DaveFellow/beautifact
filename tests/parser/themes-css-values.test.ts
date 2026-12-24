import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import { buildSpec, byTag, expectClean, only, pageHtml, rawText, withId } from './themes-fixture.js';
import { reqProject, warningsNaming } from './themes-value-support.js';

/** A block id for the block at `index`. */
function blockId(index: number): string {
  return `k${String(index + 1).padStart(3, '0')}`;
}

describe('Values inside CSS', () => {
  it('008-S02-T1.1 «Simple value is written»', async () => {
    // Test 008-S02-T1.1 «Simple value is written»: `style="width: 40%"`, and each other value written as it is; no warning.
    const values = ['40%', '#0af', '1.5rem', '-2px', 'a_b', '0 4px 8px'];
    const source = values
      .map((value, i) => `<!-- bf:req ${blockId(i)} $size:"${value}" -->\nBlock ${String(i)}.\n`)
      .join('\n');
    const project = reqProject({ default: '<div style="width: {{$size}}">{{body}}</div>\n' }, source);

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    expect(values.map((_, i) => attr(withId(html, blockId(i)), 'style'))).toEqual(
      values.map((value) => `width: ${value}`),
    );
  });

  it('008-S02-T1.3 «Value with CSS syntax is dropped»', async () => {
    // Test 008-S02-T1.3 «Value with CSS syntax is dropped»: each block has `style="width: "`, and exactly one `W-` line for that block names the placeholder.
    const characters = [';', ':', '(', ')', '/', ',', '!', "'", '\\', '{', '}', '*', '<', '&', '+', '@', '=', '\t', 'é'];
    const source = characters
      .map((character, i) => `<!-- bf:req ${blockId(i)} $size:"a${character}b" -->\nBlock ${String(i)}.\n`)
      .join('\n');
    const project = reqProject({ default: '<div style="width: {{$size}}">{{body}}</div>\n' }, source);

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const blocks = characters.map((character, i) => ({
      character,
      style: attr(withId(html, blockId(i)), 'style'),
      warnings: warningsNaming(result.report, blockId(i), '$size').length,
    }));

    expect(blocks).toEqual(characters.map((character) => ({ character, style: 'width: ', warnings: 1 })));
  });

  it('008-S02-T1.4 «Value with CSS syntax is dropped»', async () => {
    // Test 008-S02-T1.4 «Value with CSS syntax is dropped»: in each position the value is written as empty with one `W-` line that names `$c`; the page does not hold `red;x:y`.
    const cases = [
      {
        variant: 'element',
        template: '<div><style>.a { color: {{$c}}; }</style>{{body}}</div>\n',
        written: '<style>.a { color: ; }</style>',
      },
      {
        variant: 'shouting',
        template: '<div><STYLE>.b { color: {{$c}}; }</STYLE>{{body}}</div>\n',
        written: '<STYLE>.b { color: ; }</STYLE>',
      },
      {
        variant: 'vector',
        template: '<div><svg><style>.c { fill: {{$c}}; }</style></svg>{{body}}</div>\n',
        written: '<style>.c { fill: ; }</style>',
      },
      { variant: 'single', template: "<div Style='top: {{$c}}'>{{body}}</div>\n", written: "Style='top: '" },
      {
        variant: 'hidden',
        template: '<div><noscript><b style="left: {{$c}}">n</b></noscript>{{body}}</div>\n',
        written: '<b style="left: ">',
      },
      {
        variant: 'choice',
        template: '<div style="{{#if $on}}color: {{$c}}{{/if}}">{{body}}</div>\n',
        written: 'style="color: "',
      },
    ];
    const source = cases
      .map(({ variant }, i) => {
        const flag = variant === 'choice' ? ' $on' : '';
        return `<!-- bf:req/${variant} ${blockId(i)}${flag} $c:"red;x:y" -->\nBlock ${variant}.\n`;
      })
      .join('\n');
    const project = reqProject(
      Object.fromEntries(cases.map(({ variant, template }) => [variant, template])),
      source,
    );

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const found = cases.map(({ variant, written }, i) => ({
      variant,
      written: html.includes(written),
      warnings: warningsNaming(result.report, blockId(i), '$c').length,
    }));

    expect(found).toEqual(cases.map(({ variant }) => ({ variant, written: true, warnings: 1 })));
    expect(html).not.toContain('red;x:y');
  });

  it('008-S02-T1.5 «Simple value is written»', async () => {
    // Test 008-S02-T1.5 «Simple value is written»: `rgb(1, 2, 3)` is written in both, with no warning.
    const project = reqProject(
      {
        default:
          '<div style="color: {{$c = rgb(1, 2, 3)}}"><style>.a { color: {{$c = rgb(1, 2, 3)}}; }</style>{{body}}</div>\n',
      },
      '<!-- bf:req k001 -->\nText.\n',
    );

    const result = await buildSpec(project);
    const block = withId(pageHtml(project), 'k001');

    expectClean(result.report);
    expect(attr(block, 'style')).toBe('color: rgb(1, 2, 3)');
    expect(rawText(only(byTag(block, 'style'), 'style'))).toBe('.a { color: rgb(1, 2, 3); }');
  });

  it('008-S02-T1.6 «Simple value is written»', async () => {
    // Test 008-S02-T1.6 «Simple value is written»: the value is written in all four, with no warning, because none of them is CSS.
    const project = reqProject(
      {
        default:
          '<div data-style="{{$v}}" title="{{$v}}"><style media="{{$v}}">.a { top: 0 }</style><span>{{$v}}</span>{{body}}</div>\n',
      },
      '<!-- bf:req k001 $v:"a;b:c(d)" -->\nText.\n',
    );

    const result = await buildSpec(project);
    const block = withId(pageHtml(project), 'k001');

    expectClean(result.report);
    expect(attr(block, 'data-style')).toBe('a;b:c(d)');
    expect(attr(block, 'title')).toBe('a;b:c(d)');
    expect(attr(only(byTag(block, 'style'), 'style'), 'media')).toBe('a;b:c(d)');
    expect(rawText(only(byTag(block, 'span'), 'span'))).toBe('a;b:c(d)');
  });

  it('008-S02-T1.7 «Value with CSS syntax is dropped»', async () => {
    // Test 008-S02-T1.7 «Value with CSS syntax is dropped»: `style="color: ; fill: "`, so the default does not come back; exactly one `W-` line names `$c`.
    const project = reqProject(
      { default: '<div style="color: {{$c = blue}}; fill: {{$c = blue}}">{{body}}</div>\n' },
      '<!-- bf:req k001 $c:"rgb(1,2,3)" -->\nText.\n',
    );

    const result = await buildSpec(project);

    expect(attr(withId(pageHtml(project), 'k001'), 'style')).toBe('color: ; fill: ');
    expect(warningsNaming(result.report, '$c')).toHaveLength(1);
  });

  it('008-S02-T1.8 «Value with CSS syntax is dropped»', async () => {
    // Test 008-S02-T1.8 «Value with CSS syntax is dropped»: each value is written as empty; one `W-` line names `title`, and one names `item.name`.
    const project = reqProject(
      {
        default:
          '<div style="font-family: {{title}}"><style>.a { content: {{title}}; }</style>{{#each items}}<i style="width: {{item.name}}">x</i>{{/each}}</div>\n',
      },
      '### red; x: y\n<!-- bf:req k001 -->\n- **a;b** c\n',
    );

    const result = await buildSpec(project);
    const block = withId(pageHtml(project), 'k001');

    expect(attr(block, 'style')).toBe('font-family: ');
    expect(rawText(only(byTag(block, 'style'), 'style'))).toBe('.a { content: ; }');
    expect(attr(only(byTag(block, 'i'), 'i'), 'style')).toBe('width: ');
    expect(warningsNaming(result.report, 'title')).toHaveLength(1);
    expect(warningsNaming(result.report, 'item.name')).toHaveLength(1);
  });
});
