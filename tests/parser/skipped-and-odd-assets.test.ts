import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attr, type HtmlElement } from '../support/html.js';
import { handlerAttributes } from '../support/open-design.js';
import {
  assetProject,
  buildLogin,
  configLineReports,
  CONFIG_PATH,
  expectMoreLines,
  expectSameLines,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  scriptsWithSrc,
  urlsHolding,
} from '../support/page-assets.js';
import { namesWord } from '../support/split-run.js';

const THEME = 'https://cdn.example/theme.css';
const LIB = 'https://cdn.example/lib.js';

/** Every item of the wrong shape that T4.2 places between `theme.css` and `lib.js`. */
const WRONG_SHAPES: unknown[] = [
  { type: 'module' },
  {},
  '//cdn.example/lib.js',
  '/assets/start.js',
  'data:text/javascript,go()',
  'file:///C:/lib.js',
  'javascript:go()',
  'ftp://cdn.example/lib.js',
  42,
  null,
  true,
  ['https://cdn.example/x.js'],
  { src: true },
  { href: 7 },
  { src: '//cdn.example/x.js' },
  { href: '/x.css' },
  { src: 'https://cdn.example/x.js', defer: 1 },
  { src: 'https://cdn.example/x.js', 'data-x': null },
];

/** Attribute names that are not valid HTML attribute names. */
const INVALID_NAMES = ['on load', 'a"b', "a'b", 'x>y', 'a=b', '/x', ''];

describe('Skipped and odd asset entries', () => {
  it('003-S02-T4.1 «Entry with both src and href is skipped»', async () => {
    // Test 003-S02-T4.1 «Entry with both src and href is skipped»: one report line names `beautifact/config.json` and the line number of the object item; when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `lib.js`; no element has an `href` or `src` that holds `a.js` or `a.css`; the page is written, and the command exits with code 0
    const { project, config } = assetProject({
      assets: [THEME, { src: 'https://cdn.example/a.js', href: 'https://cdn.example/a.css' }, LIB],
    });
    const objectLine = config.assetLines[1] as number;

    const run = await buildLogin(project);

    expect(configLineReports(run, objectLine), `report lines naming ${CONFIG_PATH}, line ${objectLine}`).toHaveLength(1);
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    const page = project.page();
    expect(pageAssetTags(page).map(label)).toEqual([`link ${THEME}`, `script ${LIB}`]);
    expect([...urlsHolding(page, 'a.js'), ...urlsHolding(page, 'a.css')]).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('003-S02-T4.2 «Entry with both src and href is skipped»', async () => {
    // Test 003-S02-T4.2 «Entry with both src and href is skipped»: one report line names `beautifact/config.json` and the line number of the bad item; when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `lib.js`; the page is written, and the command exits with code 0
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...WRONG_SHAPES), async (item) => {
        const { project, config } = assetProject({ assets: [THEME, item, LIB] });
        const badLine = config.assetLines[1] as number;

        const run = await buildLogin(project);

        expect(configLineReports(run, badLine), `report lines naming ${CONFIG_PATH}, line ${badLine}`).toHaveLength(1);
        expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
        expect(pageAssetTags(project.page()).map(label)).toEqual([`link ${THEME}`, `script ${LIB}`]);
        expect(run.code).toBe(0);
      }),
      { numRuns: 30, examples: WRONG_SHAPES.map((item): [unknown] => [item]) },
    );
  }, 60_000);

  it('003-S02-T4.3 «Entry with both src and href is skipped»', async () => {
    // Test 003-S02-T4.3 «Entry with both src and href is skipped»: one report line names `beautifact/config.json` and the line number of the object item; when the page is parsed, the page has no `script` with a `src`, and no element has an attribute whose name starts with `on`; the page is written, and the command exits with code 0
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...INVALID_NAMES), async (name) => {
        const { project, config } = assetProject({ assets: [{ src: LIB, [name]: 'v' }] });
        const objectLine = config.assetLines[0] as number;

        const run = await buildLogin(project);

        expect(configLineReports(run, objectLine), `report lines naming ${CONFIG_PATH}, line ${objectLine}`).toHaveLength(1);
        expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
        const page = project.page();
        const scripts = page.elements().filter((element) => element.tag === 'script' && element.attrs.has('src'));
        expect(scripts.map(label)).toEqual([]);
        expect(handlerAttributes(page)).toEqual([]);
        expect(run.code).toBe(0);
      }),
      { numRuns: 14, examples: INVALID_NAMES.map((name): [string] => [name]) },
    );
  }, 60_000);

  it('003-S02-T4.4 «Odd attribute is written with a warning»', async () => {
    // Test 003-S02-T4.4 «Odd attribute is written with a warning»: when the page is parsed, the `script` for `lib.js` has `rel="preload"` and `type="module"`; the output has exactly one more line than the fresh copy's output; that line names `https://cdn.example/lib.js` and `rel`; the command exits with code 0
    const { project } = assetProject({ assets: [{ src: LIB, rel: 'preload' }] });
    const { project: fresh } = assetProject({ assets: [{ src: LIB }] });

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const scripts = scriptsWithSrc(project.page(), LIB);
    expect(scripts, 'the script for lib.js').toHaveLength(1);
    expect(attr(scripts[0] as HtmlElement, 'rel')).toBe('preload');
    expect(attr(scripts[0] as HtmlElement, 'type')).toBe('module');
    const added = expectMoreLines(run, freshRun, 1);
    expect(added[0]).toContain(LIB);
    expect(namesWord(added[0] ?? '', 'rel'), `«${added[0] ?? ''}» names rel`).toBe(true);
    expect(run.code).toBe(0);
  });

  it('003-S02-T4.5 «Odd attribute is written with a warning»', async () => {
    // Test 003-S02-T4.5 «Odd attribute is written with a warning»: every listed attribute is on the tag, with its value; for each odd case, the output has exactly one more line than the fresh copy's output, and that line names the listed attribute; for the case that is not odd, the output has the same lines as the fresh copy's output
    const notOdd = {
      src: LIB,
      id: 'lib',
      nonce: 'n1',
      'data-theme': 'dark',
      'aria-label': 'Library',
      crossorigin: 'anonymous',
      integrity: 'sha384-abc',
      referrerpolicy: 'no-referrer',
      async: true,
    };
    const cases: { item: Record<string, unknown>; listed: string[]; odd: boolean }[] = [
      { item: { href: THEME, async: true }, listed: ['async'], odd: true },
      { item: { src: LIB, as: 'script' }, listed: ['as'], odd: true },
      { item: notOdd, listed: Object.keys(notOdd).filter((key) => key !== 'src'), odd: false },
    ];
    for (const { item, listed, odd } of cases) {
      const freshItem = Object.fromEntries(Object.entries(item).filter(([key]) => !listed.includes(key)));
      const { project } = assetProject({ assets: [item] });
      const { project: fresh } = assetProject({ assets: [freshItem] });

      const run = await buildLogin(project);
      const freshRun = await buildLogin(fresh);

      const path = (item['src'] ?? item['href']) as string;
      const tags = pageAssetTags(project.page()).filter((element) => label(element).endsWith(` ${path}`));
      expect(tags, `the tag for ${JSON.stringify(item)}`).toHaveLength(1);
      const tag = tags[0] as HtmlElement;
      for (const key of listed) {
        const value = item[key];
        expect(attr(tag, key), `attribute ${key} of ${JSON.stringify(item)}`).toBe(value === true ? '' : value);
      }
      if (odd) {
        const added = expectMoreLines(run, freshRun, 1);
        const name = listed[0] as string;
        expect(namesWord(added[0] ?? '', name), `«${added[0] ?? ''}» names ${name}`).toBe(true);
      } else {
        expectSameLines(run, freshRun);
      }
    }
  });

  it('003-S02-T4.6 «Odd file ending is written with a warning»', async () => {
    // Test 003-S02-T4.6 «Odd file ending is written with a warning»: when the page is parsed, it holds a `script` with `type="module"` and `src="https://cdn.example/inter.woff2"`; the output has exactly one more line than the fresh copy's output; that line names `https://cdn.example/inter.woff2` and holds the word `object`; the command exits with code 0
    const font = 'https://cdn.example/inter.woff2';
    const { project } = assetProject({ assets: [font] });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const scripts = scriptsWithSrc(project.page(), font);
    expect(scripts, `script with src="${font}"`).toHaveLength(1);
    expect(attr(scripts[0] as HtmlElement, 'type')).toBe('module');
    const added = expectMoreLines(run, freshRun, 1);
    expect(added[0]).toContain(font);
    expect(namesWord(added[0] ?? '', 'object'), `«${added[0] ?? ''}» holds the word object`).toBe(true);
    expect(run.code).toBe(0);
  });

  it('003-S02-T4.7 «Odd file ending is written with a warning»', async () => {
    // Test 003-S02-T4.7 «Odd file ending is written with a warning»: the page holds a `script` with `type="module"` and `src="../../assets/start.ts"`; it holds a `script` with `type="module"` and `src="https://cdn.example/lib"`; the output has exactly two more lines than the fresh copy's output: one names `assets/start.ts`, and the other names `https://cdn.example/lib`
    const { project } = assetProject({ assets: ['assets/start.ts', 'https://cdn.example/lib'] });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    for (const src of ['../../assets/start.ts', 'https://cdn.example/lib']) {
      const scripts = scriptsWithSrc(page, src);
      expect(scripts, `script with src="${src}"`).toHaveLength(1);
      expect(attr(scripts[0] as HtmlElement, 'type')).toBe('module');
    }
    const added = expectMoreLines(run, freshRun, 2);
    expect(added.filter((line) => line.includes('assets/start.ts')), 'a line naming assets/start.ts').toHaveLength(1);
    expect(
      added.filter((line) => line.includes('https://cdn.example/lib') && !line.includes('assets/start.ts')),
      'the other line names https://cdn.example/lib',
    ).toHaveLength(1);
  });
});
