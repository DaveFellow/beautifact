import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import { buildSpec, byTag, names, only, pageHtml, withId } from './themes-fixture.js';
import { attributeName, pageElements, reqProject, type PageElement } from './themes-value-support.js';

// ---------------------------------------------------------------------------------------------------------------------
// Random theme templates.
// ---------------------------------------------------------------------------------------------------------------------

/** How many levels of elements, conditions, and loops one template nests below its root. */
const DEPTH = 3;

/** Joins between one and `maxLength` picks of `piece`. */
function joined(piece: fc.Arbitrary<string>, maxLength: number, minLength = 1): fc.Arbitrary<string> {
  return fc.array(piece, { minLength, maxLength }).map((pieces) => pieces.join(''));
}

/** `name` with some of its letters in upper case. */
function oddCase(name: fc.Arbitrary<string>): fc.Arbitrary<string> {
  return fc
    .tuple(name, fc.array(fc.boolean(), { minLength: 8, maxLength: 8 }))
    .map(([text, mask]) => [...text].map((char, i) => (mask[i % mask.length] === true ? char.toUpperCase() : char)).join(''));
}

const VALUE_PLACEHOLDERS = ['{{$x}}', '{{$y}}', '{{$x = d}}', '{{title}}', '{{body}}', '{{slot.s}}', '{{rest}}'];
const ITEM_PLACEHOLDERS = ['{{item}}', '{{item.name}}', '{{item.label}}', '{{item.body}}', '{{index}}'];

function placeholder(inLoop: boolean): fc.Arbitrary<string> {
  return fc.constantFrom(...VALUE_PLACEHOLDERS, ...(inLoop ? ITEM_PLACEHOLDERS : []));
}

const CONDITION = fc.constantFrom('$c', '!$c', '$d', '!$d', 'title', 'body', 'slot.s', 'items');

/** `piece`, sometimes inside a condition, or inside a loop when it is not in one. */
function guarded(piece: (inLoop: boolean) => fc.Arbitrary<string>, inLoop: boolean): fc.Arbitrary<string> {
  const condition = fc
    .tuple(CONDITION, piece(inLoop), fc.option(piece(inLoop), { nil: undefined }))
    .map(([test, then, other]) => `{{#if ${test}}}${then}${other === undefined ? '' : `{{:else}}${other}`}{{/if}}`);
  const options = [
    { weight: 8, arbitrary: piece(inLoop) },
    { weight: 1, arbitrary: condition },
  ];
  if (!inLoop) options.push({ weight: 1, arbitrary: piece(true).map((body) => `{{#each items}}${body}{{/each}}`) });
  return fc.oneof(...options);
}

const URL_LITERALS = [
  'https://x.example/', 'https:', 'mailto:', 'java', 'javascript', 'vbscript', 'data', 'script', '/', '?', '#', ':',
  '&#58;', '&colon;', ' ', 'a', 'docs', ';', ',', ' 2x', ' 1x, ',
];
const CSS_LITERALS = ['color: ', 'width: ', '; ', '10px', 'url(', ')', ' ', 'a'];

function urlValue(inLoop: boolean): fc.Arbitrary<string> {
  const piece = (loop: boolean): fc.Arbitrary<string> =>
    fc.oneof({ weight: 1, arbitrary: fc.constantFrom(...URL_LITERALS) }, { weight: 1, arbitrary: placeholder(loop) });
  return joined(guarded(piece, inLoop), 4);
}

function cssValue(inLoop: boolean): fc.Arbitrary<string> {
  const piece = (loop: boolean): fc.Arbitrary<string> =>
    fc.oneof({ weight: 1, arbitrary: fc.constantFrom(...CSS_LITERALS) }, { weight: 1, arbitrary: placeholder(loop) });
  return joined(guarded(piece, inLoop), 4);
}

/** Text for an element whose content a browser does not read as tags, such as `textarea` and `style`. */
function plainContent(inLoop: boolean): fc.Arbitrary<string> {
  const piece = (loop: boolean): fc.Arbitrary<string> =>
    fc.oneof(
      { weight: 1, arbitrary: fc.constantFrom('text', ' ', '.a { top: ', ' }', ': ') },
      { weight: 2, arbitrary: placeholder(loop) },
    );
  return joined(guarded(piece, inLoop), 3);
}

const SEPARATOR = fc.constantFrom(' ', ' ', '  ', '\n', '\t', '/');
const EQUALS = fc.constantFrom('=', '=', ' = ', '=\n');
const QUOTE = fc.constantFrom('"', "'");

/** One quoted attribute, with odd spacing before it and around its `=`. */
function attribute(name: fc.Arbitrary<string>, value: fc.Arbitrary<string>): fc.Arbitrary<string> {
  return fc
    .tuple(SEPARATOR, oddCase(name), EQUALS, QUOTE, value)
    .map(([space, key, equals, quote, text]) => `${space}${key}${equals}${quote}${text}${quote}`);
}

/** No name here starts with `on`: the generator writes no event handler of its own. */
function attributes(inLoop: boolean): fc.Arbitrary<string> {
  const one = fc.oneof(
    { weight: 6, arbitrary: attribute(fc.constantFrom('href', 'src', 'action', 'formaction', 'xlink:href'), urlValue(inLoop)) },
    { weight: 2, arbitrary: attribute(fc.constantFrom('title', 'data-x', 'alt', 'value'), urlValue(inLoop)) },
    { weight: 2, arbitrary: attribute(fc.constant('style'), cssValue(inLoop)) },
    { weight: 1, arbitrary: fc.constant(' {{#if $c}}hidden{{/if}}') },
  );
  return joined(one, 3, 0);
}

/** `<name attributes>inner</name>`, with the tag in odd case. */
function element(name: string, inner: fc.Arbitrary<string>, inLoop: boolean): fc.Arbitrary<string> {
  return fc
    .tuple(oddCase(fc.constant(name)), attributes(inLoop), inner, oddCase(fc.constant(name)), fc.constantFrom('', ' ', '\n'))
    .map(([open, attrs, content, close, space]) => `<${open}${attrs}>${content}</${close}${space}>`);
}

/** Elements whose URL attributes are special: animations, refreshes, and candidate lists. */
function special(inLoop: boolean): fc.Arbitrary<string> {
  const url = urlValue(inLoop);
  return fc.oneof(
    fc
      .tuple(fc.constantFrom('to', 'from', 'by', 'values'), url)
      .map(([name, value]) => `<svg><a><animate attributeName="href" ${name}="${value}"/></a></svg>`),
    fc.tuple(QUOTE, url).map(([quote, value]) => `<meta http-equiv="refresh" content=${quote}0;url=${value}${quote}>`),
    url.map((value) => `<img srcset="a.png 1x, ${value} 2x">`),
    url.map((value) => `<img srcset = '${value}'>`),
    url.map((value) => `<input value="${value}">`),
  );
}

function makeNodes(depth: number, inLoop: boolean, scope: Map<string, fc.Arbitrary<string>>): fc.Arbitrary<string> {
  const key = `${String(depth)} ${String(inLoop)}`;
  const known = scope.get(key);
  if (known !== undefined) return known;

  const text = fc.oneof(
    { weight: 1, arbitrary: fc.constantFrom('text', ' ', 'java', ': ') },
    { weight: 3, arbitrary: placeholder(inLoop) },
  );
  const options = [
    { weight: 4, arbitrary: text },
    { weight: 2, arbitrary: special(inLoop) },
  ];
  if (depth > 0) {
    const inner = makeNodes(depth - 1, inLoop, scope);
    const raw = plainContent(inLoop);
    options.push(
      { weight: 4, arbitrary: fc.constantFrom('div', 'span', 'p', 'b', 'a').chain((tag) => element(tag, inner, inLoop)) },
      { weight: 1, arbitrary: element('td', inner, inLoop).map((cell) => `<table><tbody><tr>${cell}</tr></tbody></table>`) },
      { weight: 1, arbitrary: element('svg', element('a', inner, inLoop), inLoop) },
      { weight: 1, arbitrary: element('svg', element('style', raw, inLoop), inLoop) },
      { weight: 1, arbitrary: element('math', element('mi', inner, inLoop), inLoop) },
      { weight: 1, arbitrary: element('math', element('style', raw, inLoop), inLoop) },
      { weight: 1, arbitrary: element('noscript', inner, inLoop) },
      { weight: 2, arbitrary: fc.constantFrom('textarea', 'title', 'style').chain((tag) => element(tag, raw, inLoop)) },
      {
        weight: 2,
        arbitrary: fc
          .tuple(CONDITION, inner, fc.option(inner, { nil: undefined }))
          .map(([test, then, other]) => `{{#if ${test}}}${then}${other === undefined ? '' : `{{:else}}${other}`}{{/if}}`),
      },
    );
    if (!inLoop) {
      options.push({
        weight: 1,
        arbitrary: makeNodes(depth - 1, true, scope).map((body) => `{{#each items}}${body}{{/each}}`),
      });
    }
  }
  const nodes = joined(fc.oneof(...options), 3);
  scope.set(key, nodes);
  return nodes;
}

const NODES = makeNodes(DEPTH, false, new Map());

function rootAround(inner: fc.Arbitrary<string>): fc.Arbitrary<string> {
  return fc.constantFrom('div', 'section', 'article').chain((tag) => element(tag, inner, false));
}

const TEMPLATE = rootAround(NODES);

/** A template that writes `{{body}}` between the tags of a random container, among other random nodes. */
const PARENT_TEMPLATE = rootAround(
  fc
    .tuple(
      NODES,
      fc.constantFrom(
        ['', ''],
        ['<div>', '</div>'],
        ['<p>', '</p>'],
        ['<SVG>', '</svg>'],
        ['<svg><a>', '</a></svg>'],
        ['<math><mi>', '</mi></math>'],
        ['<NoScript>', '</noscript>'],
        ['<textarea>', '</textarea>'],
        ['<title>', '</title>'],
        ['<style>', '</style>'],
        ['<table><tbody><tr><td>', '</td></tr></tbody></table>'],
        ['{{#if $c}}<span>', '</span>{{/if}}'],
      ),
      NODES,
    )
    .map(([before, [open, close], after]) => `${before}${open ?? ''}{{body}}${close ?? ''}${after}`),
);

// ---------------------------------------------------------------------------------------------------------------------
// Random values and the block that carries them.
// ---------------------------------------------------------------------------------------------------------------------

/** Pieces a hint value can hold: no `"`, no line break, and nothing that makes `-->`. */
const HOSTILE_PIECES = [
  '<', '>', "'", '&', '</div>', '</svg>', '</style>', '</textarea>', '</title>', '</noscript>', '</script>',
  ' onerror=alert(1) ', ' onload=x ', '<img src=x onerror=alert(1)>', '<b>', 'javascript:', 'data:', 'vbscript:',
  'mailto:', 'script:alert(1)', 'java', 'script', ':', '&#58;', '&colon;', '&quot;', '/', '?', '#', ';', ',', '=', ' ',
  '\t', 'a', 'https://evil.example/',
];

const HINT_VALUE = joined(fc.constantFrom(...HOSTILE_PIECES), 4).filter((value) => value.trim() !== '');
/** The title and the body go through inline code, so they can also hold `"`. */
const CONTENT_VALUE = joined(fc.constantFrom(...HOSTILE_PIECES, '"'), 4).filter((value) => value.trim() !== '');

interface Values {
  x: string;
  y: string;
  /** The heading text. */
  t: string;
  /** The text of the paragraph, the slot, and the list item. */
  b: string;
  /** The two condition variables. Both builds give them the same values. */
  c: boolean;
  d: boolean;
}

const VALUES: fc.Arbitrary<Values> = fc.record({
  x: HINT_VALUE,
  y: HINT_VALUE,
  t: CONTENT_VALUE,
  b: CONTENT_VALUE,
  c: fc.boolean(),
  d: fc.boolean(),
});

/** The same block shape with every value harmless. */
function harmless(values: Values): Values {
  return { ...values, x: 'x1', y: 'x1', t: 'x1', b: 'x1' };
}

function blockSource(level: number, variant: string, id: string, values: Values): string {
  const flags = `${values.c ? '$c' : '$c:false'} ${values.d ? '$d' : '$d:false'}`;
  return [
    `${'#'.repeat(level)} \`${values.t}\``,
    `<!-- bf:req/${variant} ${id} $x:"${values.x}" $y:"${values.y}" ${flags} -->`,
    `\`${values.b}\``,
    '',
    '<!-- bf:#s -->',
    `\`${values.b}\``,
    '',
    `- **\`${values.b}\`** \`${values.b}\``,
    '',
    '',
  ].join('\n');
}

// ---------------------------------------------------------------------------------------------------------------------
// Reading a page.
// ---------------------------------------------------------------------------------------------------------------------

/** The candidate URLs of a `srcset`, split the way a browser splits it. */
function candidates(value: string): string[] {
  const space = /[\t\n\f\r ]/;
  const urls: string[] = [];
  let i = 0;
  while (i < value.length) {
    while (i < value.length && (space.test(value.charAt(i)) || value.charAt(i) === ',')) i += 1;
    let url = '';
    while (i < value.length && !space.test(value.charAt(i))) {
      url += value.charAt(i);
      i += 1;
    }
    if (url.endsWith(',')) url = url.replace(/,+$/, '');
    else while (i < value.length && value.charAt(i) !== ',') i += 1;
    if (url !== '') urls.push(url);
  }
  return urls;
}

const URL_ATTRIBUTES = new Set(['href', 'xlink:href', 'src', 'action', 'formaction', 'poster', 'cite', 'background']);

/** The URLs one attribute of `node` holds, or none when it is not a URL attribute. */
function urlsOf(node: PageElement, name: string, value: string): string[] {
  const plain = (wanted: string): string => node.attrs.find((item) => attributeName(item) === wanted)?.value ?? '';
  if (URL_ATTRIBUTES.has(name) || (name === 'data' && node.tagName === 'object')) return [value];
  if (name === 'srcset') return candidates(value);
  if (name === 'content' && node.tagName === 'meta' && plain('http-equiv').toLowerCase() === 'refresh') {
    const url = /url\s*=\s*["']?([\s\S]*)$/i.exec(value)?.[1];
    return url === undefined ? [] : [url];
  }
  const animates = (node.tagName === 'animate' || node.tagName === 'set') && /href/i.test(plain('attributeName'));
  if (animates && (name === 'to' || name === 'from' || name === 'by')) return [value];
  if (animates && name === 'values') return value.split(';');
  return [];
}

/** The URL scheme as a browser reads it, in lower case. Empty when the URL has none. */
function scheme(url: string): string {
  let start = 0;
  while (start < url.length && url.charCodeAt(start) <= 0x20) start += 1;
  const text = url.slice(start).replace(/[\t\n\r]/g, '');
  return /^([a-z][a-z0-9+.-]*):/i.exec(text)?.[1]?.toLowerCase() ?? '';
}

interface PageShape {
  /** One line per element in tree order: its depth, its name, and its attribute names. */
  elements: string[];
  /** Per element, the schemes of each of its URL attributes. */
  schemes: { name: string; schemes: string[] }[][];
}

function shapeOf(html: string, scriptingEnabled: boolean): PageShape {
  const placed = pageElements(html, scriptingEnabled);
  return {
    elements: placed.map(
      ({ element: node, depth }) =>
        `${String(depth)} ${node.namespaceURI} ${node.tagName} [${node.attrs.map(attributeName).join(' ')}]`,
    ),
    schemes: placed.map(({ element: node }) =>
      node.attrs.map((item) => {
        const name = attributeName(item);
        return { name, schemes: urlsOf(node, name, item.value).map(scheme) };
      }),
    ),
  };
}

/** The URL attributes of `hostile` with a scheme that is not `http`, `https`, or one the harmless page also has there. */
function addedSchemes(hostile: PageShape, safe: PageShape): string[] {
  return hostile.schemes.flatMap((attributeList, i) =>
    attributeList.flatMap((item, j) => {
      const written = safe.schemes[i]?.[j]?.schemes ?? [];
      return item.schemes
        .filter((found) => found !== '' && found !== 'http' && found !== 'https' && !written.includes(found))
        .map((found) => `${hostile.elements[i] ?? ''} ${item.name} ${found}:`);
    }),
  );
}

/** Both pages have the same elements and attribute names, and the hostile one adds no scheme. */
function expectValuesStayValues(hostile: string, safe: string): void {
  for (const scriptingEnabled of [true, false]) {
    const found = shapeOf(hostile, scriptingEnabled);
    const expected = shapeOf(safe, scriptingEnabled);
    const label = `scripting ${String(scriptingEnabled)}`;
    expect(found.elements, label).toEqual(expected.elements);
    expect(addedSchemes(found, expected), label).toEqual([]);
  }
}

async function builtPage(templates: Record<string, string>, source: string): Promise<{ html: string; report: string[] }> {
  const project = reqProject(templates, source);
  const result = await buildSpec(project);
  return { html: pageHtml(project), report: result.report };
}

function refused(report: readonly string[], variant: string): boolean {
  return report.some((line) => line.startsWith('E-') && names(line, `req/${variant}.html`));
}

const FALLBACK = '<article>{{body}}</article>\n';

// ---------------------------------------------------------------------------------------------------------------------
// The templates of T3.1, which the random tests also run first.
// ---------------------------------------------------------------------------------------------------------------------

const HAND_PICKED: { variant: string; template: string; x: string }[] = [
  { variant: 'split', template: '<a href="java{{$x}}">a</a>', x: 'script:alert(1)' },
  {
    variant: 'animate',
    template: '<svg><a><animate attributeName="href" to="{{$x}}"/></a></svg>',
    x: 'javascript:alert(1)',
  },
  {
    variant: 'list',
    template: '<svg><a><animate attributeName="href" values="#;{{$x}}"/></a></svg>',
    x: 'javascript:alert(1)',
  },
  { variant: 'refresh', template: '<meta http-equiv="refresh" content="0;url={{$x}}">', x: 'javascript:alert(1)' },
  { variant: 'candidates', template: '<img srcset="a.png 1x, {{$x}} 2x">', x: 'javascript:alert(1)' },
];

function handPickedValues(x: string): Values {
  return { x, y: 'b', t: 'Title', b: 'Text', c: true, d: false };
}

describe('Values stay values', () => {
  it('008-S02-T3.1 «Random templates and values»', async () => {
    // Test 008-S02-T3.1 «Random templates and values»: for each, no attribute of the page holds `javascript:` (the value is dropped or the template is refused).
    const templates = Object.fromEntries(
      HAND_PICKED.map(({ variant, template }) => [variant, `<div>${template}{{body}}</div>\n`]),
    );
    const source = HAND_PICKED.map(
      ({ variant, x }, i) => `<!-- bf:req/${variant} k00${String(i + 1)} $x:"${x}" -->\nBlock ${variant}.\n`,
    ).join('\n');

    const page = await builtPage({ default: FALLBACK, ...templates }, source);
    const holding = [true, false].flatMap((scriptingEnabled) =>
      pageElements(page.html, scriptingEnabled).flatMap(({ element: node }) =>
        node.attrs
          .filter((item) => item.value.replace(/[\t\n\r]/g, '').toLowerCase().includes('javascript:'))
          .map((item) => `${node.tagName} ${attributeName(item)}="${item.value}"`),
      ),
    );

    expect(holding).toEqual([]);
    for (const { variant } of HAND_PICKED) expect(page.html).toContain(`Block ${variant}.`);
  });

  it('008-S02-T3.2 «Random templates and values»', async () => {
    // Test 008-S02-T3.2 «Random templates and values»: no template error; the values are `docs-a.html`, `a.png 1x, b.png 2x`, and `5`.
    const page = await builtPage(
      {
        default:
          '<div><a href="docs{{$x}}">a</a><img srcset="a.png 1x, {{$y}} 2x"><svg><animate attributeName="r" to="{{$n}}"/></svg>{{body}}</div>\n',
      },
      '<!-- bf:req k001 $x:"-a.html" $y:b.png $n:5 -->\nText.\n',
    );
    const block = withId(page.html, 'k001');

    expect(page.report.filter((line) => line.startsWith('E-'))).toEqual([]);
    expect(attr(only(byTag(block, 'a'), 'a'), 'href')).toBe('docs-a.html');
    expect(attr(only(byTag(block, 'img'), 'img'), 'srcset')).toBe('a.png 1x, b.png 2x');
    expect(attr(only(byTag(block, 'animate'), 'animate'), 'to')).toBe('5');
  });

  it('008-S02-T3.3 «Random templates and values»', { timeout: 600_000 }, async () => {
    // Test 008-S02-T3.3 «Random templates and values»: both pages have the same elements and attribute names in the same order; every URL attribute has no scheme, `http`, `https`, or the one the template writes in full.
    const oneCase = fc.record({ template: TEMPLATE, values: VALUES });
    const examples = HAND_PICKED.map(({ template, x }) => ({
      template: `<div>${template}{{body}}</div>`,
      values: handPickedValues(x),
    }));
    let accepted = 0;

    await fc.assert(
      fc.asyncProperty(fc.array(oneCase, { minLength: 1, maxLength: 6 }), async (cases) => {
        const templates = Object.fromEntries(cases.map(({ template }, i) => [`v${String(i)}`, `${template}\n`]));
        const source = (values: (given: Values) => Values): string =>
          cases.map((item, i) => blockSource(3, `v${String(i)}`, `k00${String(i + 1)}`, values(item.values))).join('');

        const safe = await builtPage({ default: FALLBACK, ...templates }, source(harmless));
        const hostile = await builtPage({ default: FALLBACK, ...templates }, source((given) => given));
        accepted += cases.filter((_, i) => !refused(safe.report, `v${String(i)}`)).length;

        expectValuesStayValues(hostile.html, safe.html);
      }),
      { examples: [[examples]], numRuns: 100 },
    );

    expect(accepted, 'accepted templates').toBeGreaterThan(0);
  });

  it('008-S02-T3.4 «Random templates and values»', { timeout: 600_000 }, async () => {
    // Test 008-S02-T3.4 «Random templates and values»: the same as T3.3, with a random child block inside the `{{body}}` of a random parent template.
    // Known limit, left out (decisions/themes.md D79): a child whose script holds markup and an odd quote, inside a
    // parent's `<svg>`. The generator writes no `script` element.
    const oneCase = fc.record({ parent: PARENT_TEMPLATE, child: TEMPLATE, values: VALUES });
    const examples = HAND_PICKED.map(({ template, x }) => ({
      parent: '<div>{{body}}</div>',
      child: `<div>${template}{{body}}</div>`,
      values: handPickedValues(x),
    }));
    let accepted = 0;

    await fc.assert(
      fc.asyncProperty(fc.array(oneCase, { minLength: 1, maxLength: 4 }), async (cases) => {
        const templates = Object.fromEntries(
          cases.flatMap(({ parent, child }, i) => [
            [`p${String(i)}`, `${parent}\n`],
            [`c${String(i)}`, `${child}\n`],
          ]),
        );
        const source = (values: (given: Values) => Values): string =>
          cases
            .map(
              (item, i) =>
                blockSource(3, `p${String(i)}`, `k00${String(i + 1)}`, values(item.values)) +
                blockSource(4, `c${String(i)}`, `k10${String(i + 1)}`, values(item.values)),
            )
            .join('');

        const safe = await builtPage({ default: FALLBACK, ...templates }, source(harmless));
        const hostile = await builtPage({ default: FALLBACK, ...templates }, source((given) => given));
        accepted += cases.filter(
          (_, i) => !refused(safe.report, `p${String(i)}`) && !refused(safe.report, `c${String(i)}`),
        ).length;

        expectValuesStayValues(hostile.html, safe.html);
      }),
      { examples: [[examples]], numRuns: 50 },
    );

    expect(accepted, 'accepted parent and child pairs').toBeGreaterThan(0);
  });
});
