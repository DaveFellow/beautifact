import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import { buildSpec, byTag, names, only, pageHtml, withId } from './themes-fixture.js';
import { attributeName, pageElements, reqProject } from './themes-value-support.js';

// Each variant name holds letters only, so no file name reads as a line number.

const FALLBACK = '<article>{{body}}</article>\n';
const REFRESH = '<meta http-equiv="refresh"';

/** One block and its own template. */
interface Case {
  variant: string;
  /** The markup under test, which sits on line 2 of the template. */
  markup: string;
  /** Hint variables of the block. */
  vars: string;
  /** Markdown that follows the block's paragraph. */
  more?: string;
}

function blockId(index: number): string {
  return `k${String(index + 1).padStart(3, '0')}`;
}

async function builtCases(cases: readonly Case[]): Promise<{ html: string; report: string[] }> {
  const templates = Object.fromEntries(
    cases.map(({ variant, markup }) => [variant, `<div>\n${markup}{{body}}</div>\n`]),
  );
  // A hint with no heading above it covers one paragraph, so a block with more content gets a heading.
  const source = cases
    .map(({ variant, vars, more }, i) => {
      const heading = more === undefined ? '' : `## Case ${variant}\n`;
      const hint = `<!-- bf:req/${variant} ${blockId(i)}${vars === '' ? '' : ` ${vars}`} -->`;
      return `${heading}${hint}\nBlock ${variant}.\n${more ?? ''}`;
    })
    .join('\n');
  const project = reqProject({ default: FALLBACK, ...templates }, source);
  const result = await buildSpec(project);
  return { html: pageHtml(project), report: result.report };
}

function errorLines(report: readonly string[]): string[] {
  return report.filter((line) => line.startsWith('E-'));
}

/** Every case has one `E-` line that names its file and line 2, and its block falls back. */
function expectAllRefused(cases: readonly Case[], page: { html: string; report: string[] }): void {
  const errors = errorLines(page.report);
  const found = cases.map(({ variant }, i) => ({
    variant,
    errors: errors.filter((line) => names(line, `req/${variant}.html`) && /(?:^|\D)2(?:\D|$)/.test(line)).length,
    root: withId(page.html, blockId(i)).tag,
  }));

  expect(found).toEqual(cases.map(({ variant }) => ({ variant, errors: 1, root: 'article' })));
  expect(errors).toHaveLength(cases.length);
}

/** The attribute `name` of the one `tag` element in the block at `index`. */
function written(html: string, index: number, tag: string, name: string): string | undefined {
  return attr(only(byTag(withId(html, blockId(index)), tag), `${blockId(index)} ${tag}`), name);
}

/** Attributes of the page that hold `javascript:` once tabs and line breaks are gone. */
function holdingJavascript(html: string): string[] {
  return [true, false].flatMap((scriptingEnabled) =>
    pageElements(html, scriptingEnabled).flatMap(({ element }) =>
      element.attrs
        .filter((item) => item.value.replace(/[\t\n\r]/g, '').toLowerCase().includes('javascript:'))
        .map((item) => `${element.tagName} ${attributeName(item)}="${item.value}"`),
    ),
  );
}

interface AttributeCase extends Case {
  tag: string;
  name: string;
  /** What the attribute holds in the page. */
  expected: string;
}

function attributesOf(
  cases: readonly AttributeCase[],
  html: string,
): { variant: string; value: string | undefined }[] {
  return cases.map(({ variant, tag, name }, i) => ({ variant, value: written(html, i, tag, name) }));
}

function expectedOf(cases: readonly AttributeCase[]): { variant: string; value: string }[] {
  return cases.map(({ variant, expected }) => ({ variant, value: expected }));
}

describe('Values inside CSS: mutation gaps', () => {
  it('008-S02-T1.9 «Value with CSS syntax is dropped»', async () => {
    // Test 008-S02-T1.9 «Value with CSS syntax is dropped»: each has `style="width: "`, and exactly one `W-` line for the block, naming `slot.s`, `items.k`, `item`, `item.label`, `item.body`.
    const loop = (placeholder: string): string =>
      `{{#each items}}<i style="width: ${placeholder}">x</i>{{/each}}`;
    const list = '\n- **a;b** c;d\n';
    const cases: (Case & { token: string })[] = [
      {
        variant: 'slot',
        markup: '<i style="width: {{slot.s}}">x</i>',
        vars: '',
        more: '\n<!-- bf:#s -->\na;b\n',
        token: 'slot.s',
      },
      { variant: 'lookup', markup: '<i style="width: {{items.k}}">x</i>', vars: '', more: '\n- **k** a;b\n', token: 'items.k' },
      { variant: 'whole', markup: loop('{{item}}'), vars: '', more: list, token: 'item' },
      { variant: 'label', markup: loop('{{item.label}}'), vars: '', more: list, token: 'item.label' },
      { variant: 'rest', markup: loop('{{item.body}}'), vars: '', more: list, token: 'item.body' },
    ];

    const page = await builtCases(cases);
    const found = cases.map(({ variant, token }, i) => {
      const warnings = page.report.filter((line) => line.startsWith('W-') && names(line, blockId(i)));
      return {
        variant,
        style: written(page.html, i, 'i', 'style'),
        warnings: warnings.length,
        // `item` must not pass on a line that names one of its parts.
        named: names(warnings[0] ?? '', token) && !(token === 'item' && /item\.[a-z]/.test(warnings[0] ?? '')),
      };
    });

    expect(found, page.report.join('\n')).toEqual(
      cases.map(({ variant }) => ({ variant, style: 'width: ', warnings: 1, named: true })),
    );
    expect(errorLines(page.report)).toEqual([]);
  });
});

describe('Fixed URL scheme: mutation gaps', () => {
  it('008-S02-T2.8 «Value inside a script URL is refused»', async () => {
    // Test 008-S02-T2.8 «Value inside a script URL is refused»: each is refused.
    const vars = '$x:x $p $t:0';
    const link = (href: string): string => `<a href="${href}">y</a>`;
    const refresh = (content: string): string => `${REFRESH} content="${content}">`;
    const markups: Record<string, string> = {
      statement: link("javascript:a();f('{{$x}}')"),
      linefeed: link('java&#10;script:{{$x}}'),
      carriage: link('java&#13;script:{{$x}}'),
      fallback: link('{{$s = javascript:}}{{$x}}'),
      condition: link('{{#if $p}}javascript:{{:else}}https://x.example/{{/if}}{{$x}}'),
      loop: link('{{#each items}}javascript:{{/each}}{{$x}}'),
      image: '<img src="data:im{{$x}}">',
      ping: '<a ping="https://x.example/p javascript:{{$x}}">y</a>',
      spacedset: '<img srcset="a.png 1x, javascript:{{$x}}">',
      tightset: '<img srcset="a.png 1x,javascript:{{$x}}">',
      semicolon: refresh('0;javascript:{{$x}}'),
      comma: refresh('0,javascript:{{$x}}'),
      space: refresh('0 javascript:{{$x}}'),
      fraction: refresh(' 5.5;url=javascript:{{$x}}'),
      single: refresh("0;url='javascript:{{$x}}'"),
      double: `${REFRESH} content='0;url="javascript:{{$x}}"'>`,
      time: refresh('{{$t}};url=javascript:{{$x}}'),
    };
    const cases: Case[] = Object.entries(markups).map(([variant, markup]) => ({
      variant,
      markup,
      vars,
      more: '\n- **a** b\n',
    }));

    const page = await builtCases(cases);

    expectAllRefused(cases, page);
  });

  it('008-S02-T2.9 «Scheme from a value is refused»', async () => {
    // Test 008-S02-T2.9 «Scheme from a value is refused»: each is refused.
    const markups: Record<string, string> = {
      condition: '<a href="{{$s}}{{#if $p}}/{{:else}}x{{/if}}:y">y</a>',
      names: '<a href="{{#each items}}{{item.name}}{{/each}}:x">y</a>',
      repeat: '<a href="{{#each items}}{{#if $p}}:{{/if}}{{item.name}}{{/each}}">y</a>',
      empty: '<a href="{{$s}}{{#each items}}/{{/each}}:x">y</a>',
    };
    const cases: Case[] = Object.entries(markups).map(([variant, markup]) => ({
      variant,
      markup,
      vars: '$s:x $p',
      more: '\n- **a** b\n- **c** d\n',
    }));

    const page = await builtCases(cases);

    expectAllRefused(cases, page);
  });

  it('008-S02-T2.10 «Written scheme is allowed»', async () => {
    // Test 008-S02-T2.10 «Written scheme is allowed»: no template error; `docs.html`, `https://x.example/`, `#a:end`, `/docs/a:b`, `a:b;c:d`.
    const more = '\n- **a** b\n';
    const cases: AttributeCase[] = [
      {
        variant: 'file',
        markup: '<a href="{{$p}}.html">y</a>',
        vars: '$p:docs',
        more,
        tag: 'a',
        name: 'href',
        expected: 'docs.html',
      },
      {
        variant: 'secure',
        markup: '<a href="http{{#if $q}}s{{/if}}://{{$h}}/">y</a>',
        vars: '$q $h:x.example',
        more,
        tag: 'a',
        name: 'href',
        expected: 'https://x.example/',
      },
      {
        variant: 'fragment',
        markup: '<a href="#{{#each items}}{{item.name}}{{/each}}:end">y</a>',
        vars: '',
        more,
        tag: 'a',
        name: 'href',
        expected: '#a:end',
      },
      {
        variant: 'path',
        markup: '<a href="{{$p}}">y</a>',
        vars: '$p:"/docs/a:b"',
        more,
        tag: 'a',
        name: 'href',
        expected: '/docs/a:b',
      },
      {
        variant: 'chart',
        markup: '<x-chart values="{{$v}}">y</x-chart>',
        vars: '$v:"a:b;c:d"',
        more,
        tag: 'x-chart',
        name: 'values',
        expected: 'a:b;c:d',
      },
    ];

    const page = await builtCases(cases);

    expect(errorLines(page.report)).toEqual([]);
    expect(attributesOf(cases, page.html)).toEqual(expectedOf(cases));
  });
});

describe('Values stay values: mutation gaps', () => {
  it('008-S02-T3.5 «Random templates and values»', async () => {
    // Test 008-S02-T3.5 «Random templates and values»: no template error; the named attribute is exactly empty; no attribute holds `javascript:` after removing tabs and line breaks.
    const hostile = '$x:"javascript:alert(1)"';
    const empty = (variant: string, markup: string, tag: string, name: string, vars = hostile): AttributeCase => ({
      variant,
      markup,
      vars,
      tag,
      name,
      expected: '',
    });
    const animate = (attribute: string): string =>
      `<svg><a><animate attributeName="href" ${attribute}/></a></svg>`;
    const refresh = (variant: string, content: string, quote = '"'): AttributeCase =>
      empty(variant, `${REFRESH} content=${quote}${content}${quote}>`, 'meta', 'content');
    const cases: AttributeCase[] = [
      empty('object', '<object data="{{$x}}"></object>', 'object', 'data'),
      empty('poster', '<video poster="{{$x}}"></video>', 'video', 'poster'),
      empty('cite', '<blockquote cite="{{$x}}">y</blockquote>', 'blockquote', 'cite'),
      empty('background', '<table background="{{$x}}"></table>', 'table', 'background'),
      empty('set', '<svg><a><set attributeName="href" to="{{$x}}"/></a></svg>', 'set', 'to'),
      empty('from', animate('from="{{$x}}"'), 'animate', 'from'),
      empty('by', animate('by="{{$x}}"'), 'animate', 'by'),
      empty('values', animate('values="#;  {{$x}}"'), 'animate', 'values'),
      empty('ping', '<a ping="https://x.example/p {{$x}}">y</a>', 'a', 'ping'),
      empty('srcset', '<img srcset="a.png, {{$x}}">', 'img', 'srcset'),
      empty('imagesrcset', '<link imagesrcset="a.png 1x, {{$x}} 2x">', 'link', 'imagesrcset'),
      refresh('later', '10;url={{$x}}'),
      refresh('leading', ' 0;url={{$x}}'),
      refresh('space', '0 url={{$x}}'),
      refresh('spaced', '0;url = {{$x}}'),
      refresh('single', "0;url='{{$x}}'"),
      refresh('double', '0;url="{{$x}}"', "'"),
      empty('tab', animate('values="#;java&#9;{{$x}}"'), 'animate', 'values', '$x:"script:alert(1)"'),
    ];

    const page = await builtCases(cases);

    expect(errorLines(page.report)).toEqual([]);
    expect(attributesOf(cases, page.html)).toEqual(expectedOf(cases));
    expect(holdingJavascript(page.html)).toEqual([]);
  });

  it('008-S02-T3.6 «Random templates and values»', async () => {
    // Test 008-S02-T3.6 «Random templates and values»: no template error; each attribute is exactly empty, except the `#b` one: `javascript:void(0);#b`.
    const values = (variant: string, list: string, x: string, expected = ''): AttributeCase => ({
      variant,
      markup: `<svg><a><animate attributeName="href" values="${list}"/></a></svg>`,
      vars: `$x:"${x}"`,
      tag: 'animate',
      name: 'values',
      expected,
    });
    const cases: AttributeCase[] = [
      values('script', 'javascript:void(0);{{$x}}', 'javascript:alert(1)'),
      values('anchor', 'javascript:void(0);{{$x}}', '#b', 'javascript:void(0);#b'),
      {
        variant: 'split',
        markup: '<a href="mail{{$x}}">y</a>',
        vars: '$x:"to:a"',
        tag: 'a',
        name: 'href',
        expected: '',
      },
      values('added', 'mailto:a;{{$x}}', 'tel:1'),
      values('leading', '{{$x}}mailto:a', 'mailto:b;'),
    ];

    const page = await builtCases(cases);

    expect(errorLines(page.report)).toEqual([]);
    expect(attributesOf(cases, page.html)).toEqual(expectedOf(cases));
  });
});
