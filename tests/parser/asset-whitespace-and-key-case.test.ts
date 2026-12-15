import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attr, type HtmlElement } from '../support/html.js';
import type { Project } from '../support/project.js';
import {
  assetProject,
  BASE_SOURCES,
  buildLogin,
  configLineReports,
  CONFIG_PATH,
  defaultSrcSources,
  expectSameLines,
  label,
  linksWithHref,
  LOGIN_PAGE,
  pageAssetTags,
  scriptsWithSrc,
  sourceSet,
  urlsHolding,
  type AssetConfig,
  type AssetFields,
} from '../support/page-assets.js';

const THEME = 'https://cdn.example/theme.css';
const APP = 'https://cdn.example/app.js';
const LIB = 'https://cdn.example/lib.js';

/** Raw characters that a config line writes as a `\u` escape: controls from U+007F and spaces other than U+0020. */
const RAW_TO_ESCAPE = '\\u007f-\\u009f\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff';
const ESCAPE_OR_RAW = new RegExp(`\\\\(?:u[0-9a-fA-F]{4}|.)|[${RAW_TO_ESCAPE}]`, 'g');
const SHORT_ESCAPES: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };

function unicodeEscape(char: string): string {
  return `\\u${char.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase()}`;
}

/**
 * The config text with every control character and every space other than U+0020 written as a JSON `\u` escape,
 * so each item stays on one line. The parsed value and the line numbers do not change.
 */
function withUnicodeEscapes(text: string): string {
  const escaped = text.replace(ESCAPE_OR_RAW, (match) => {
    if (!match.startsWith('\\')) return unicodeEscape(match);
    const short = SHORT_ESCAPES[match.slice(1)];
    return short === undefined ? match : unicodeEscape(short);
  });
  expect(JSON.parse(escaped)).toEqual(JSON.parse(text));
  expect(escaped.split('\n')).toHaveLength(text.split('\n').length);
  return escaped;
}

/** A project like `assetProject`, whose config writes controls and odd spaces as `\u` escapes. */
function escapedAssetProject(fields: AssetFields): { project: Project; config: AssetConfig } {
  const { project, config } = assetProject(fields);
  const text = withUnicodeEscapes(config.text);
  project.write(CONFIG_PATH, text);
  return { project, config: { ...config, text } };
}

/** The `\u` characters that T8.2 places inside `assets/a<c>b.js`. */
const INSIDE_CHARS = ['\u0009', '\u000A', '\u000C', '\u000D', '\u0000', '\u001F', '\u007F', '\u0085', ' ', ' ', '　'];

/** Every bad item that T8.2 places between `theme.css` and `app.js`. */
const BAD_PATHS: unknown[] = [
  ' https://cdn.example/x.js',
  'https://cdn.example/x.js ',
  'https://cdn.example/my lib.js',
  ...INSIDE_CHARS.map((char) => `assets/a${char}b.js`),
  { src: ' https://cdn.example/x.js' },
  { src: 'https://cdn.example/my lib.js' },
  { href: 'assets/a b.css' },
];

/** Every object item that T8.6 places between `theme.css` and `app.js`. */
const CASE_TWINS: Record<string, unknown>[] = [
  { src: 'https://cdn.example/x.js', Src: 'https://cdn.example/y.js' },
  { href: 'https://cdn.example/x.css', HREF: 'assets/x.css' },
  { src: 'https://cdn.example/x.js', defer: true, DEFER: true },
  { src: 'https://cdn.example/x.js', type: 'module', Type: 'text/javascript' },
  { src: 'https://cdn.example/x.js', 'data-x': 'a', 'DATA-X': 'b' },
];

const THEME_AND_APP = [`link ${THEME}`, `script ${APP}`];

describe('Paths with spaces and keys in two cases', () => {
  it('003-S02-T8.1 «Path with whitespace or a control character is skipped»', async () => {
    // Test 003-S02-T8.1 «Path with whitespace or a control character is skipped»: two report lines: one names `beautifact/config.json` and the line number of `assets/my theme.css`, the other the line number of the tab item; when the page is parsed, the asset tags are exactly the `link` for `https://cdn.example/theme.css` and the `script` for `https://cdn.example/app.js`; no element has an `href` or `src` that holds `theme.css` other than that `link`, or that starts with `//` or with a space or tab; the page is written, and the command exits with code 0
    const { project, config } = escapedAssetProject({
      assets: [THEME, 'assets/my theme.css', '\u0009//cdn.example/lib.js', APP],
    });
    const spaceLine = config.assetLines[1] as number;
    const tabLine = config.assetLines[2] as number;

    const run = await buildLogin(project);

    const spaceReports = configLineReports(run, spaceLine);
    const tabReports = configLineReports(run, tabLine);
    expect(spaceReports, `report lines naming ${CONFIG_PATH}, line ${spaceLine}`).toHaveLength(1);
    expect(tabReports, `report lines naming ${CONFIG_PATH}, line ${tabLine}`).toHaveLength(1);
    expect(spaceReports[0], 'the two report lines are different lines').not.toBe(tabReports[0]);
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    const page = project.page();
    expect(pageAssetTags(page).map(label)).toEqual(THEME_AND_APP);
    const stray = page.elements().flatMap((element) =>
      ['href', 'src']
        .map((name) => ({ name, value: attr(element, name) }))
        .filter(({ value }) => value !== undefined)
        .filter(
          ({ name, value = '' }) =>
            (value.includes('theme.css') && !(element.tag === 'link' && name === 'href' && value === THEME)) ||
            value.startsWith('//') ||
            /^[ \t]/.test(value),
        )
        .map(({ name, value }) => `${element.tag} ${name}=${JSON.stringify(value)}`),
    );
    expect(stray).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('003-S02-T8.2 «Path with whitespace or a control character is skipped»', async () => {
    // Test 003-S02-T8.2 «Path with whitespace or a control character is skipped»: one report line names `beautifact/config.json` and the line number of the bad item; when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`; the page is written, and the command exits with code 0
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...BAD_PATHS), async (item) => {
        const { project, config } = escapedAssetProject({ assets: [THEME, item, APP] });
        const badLine = config.assetLines[1] as number;

        const run = await buildLogin(project);

        expect(configLineReports(run, badLine), `report lines naming ${CONFIG_PATH}, line ${badLine}`).toHaveLength(1);
        expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
        expect(pageAssetTags(project.page()).map(label)).toEqual(THEME_AND_APP);
        expect(run.code).toBe(0);
      }),
      { numRuns: 30, examples: BAD_PATHS.map((item): [unknown] => [item]) },
    );
  }, 60_000);

  it('003-S02-T8.3 «Path with whitespace or a control character is skipped»', async () => {
    // Test 003-S02-T8.3 «Path with whitespace or a control character is skipped»: when the page is parsed, the `script` for `lib.js` has `integrity="sha384-abc sha512-def"` and `class="a b"`; the output has the same lines as the fresh copy's output
    const { project } = assetProject({ assets: [{ src: LIB, integrity: 'sha384-abc sha512-def', class: 'a b' }] });
    const { project: fresh } = assetProject({ assets: [{ src: LIB }] });

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const scripts = scriptsWithSrc(project.page(), LIB);
    expect(scripts, 'the script for lib.js').toHaveLength(1);
    expect(attr(scripts[0] as HtmlElement, 'integrity')).toBe('sha384-abc sha512-def');
    expect(attr(scripts[0] as HtmlElement, 'class')).toBe('a b');
    expectSameLines(run, freshRun);
  });

  it('003-S02-T8.4 «Path with whitespace or a control character is skipped»', async () => {
    // Test 003-S02-T8.4 «Path with whitespace or a control character is skipped»: when the page is parsed, it holds a `link` with `rel="stylesheet"` and `href="../../assets/my%20theme.css"`; no `href` on the page holds `%2520`; the output has the same lines as the fresh copy's output, and the command exits with code 0
    const { project } = assetProject({ assets: ['assets/my%20theme.css'] });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    const links = linksWithHref(page, '../../assets/my%20theme.css');
    expect(links, 'link with href="../../assets/my%20theme.css"').toHaveLength(1);
    expect(attr(links[0] as HtmlElement, 'rel')).toBe('stylesheet');
    const doubled = page.elements().filter((element) => (attr(element, 'href') ?? '').includes('%2520'));
    expect(doubled.map(label)).toEqual([]);
    expectSameLines(run, freshRun);
    expect(run.code).toBe(0);
  });

  it('003-S02-T8.5 «Keys that differ only in case are skipped»', async () => {
    // Test 003-S02-T8.5 «Keys that differ only in case are skipped»: one report line names `beautifact/config.json` and the line number of the object item; when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`; no element has an `href` or `src` that holds `start.js` or `lib.js`; the page is written, and the command exits with code 0
    const { project, config } = assetProject({ assets: [THEME, { src: 'assets/start.js', SRC: LIB }, APP] });
    const objectLine = config.assetLines[1] as number;

    const run = await buildLogin(project);

    expect(configLineReports(run, objectLine), `report lines naming ${CONFIG_PATH}, line ${objectLine}`).toHaveLength(1);
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    const page = project.page();
    expect(pageAssetTags(page).map(label)).toEqual(THEME_AND_APP);
    expect([...urlsHolding(page, 'start.js'), ...urlsHolding(page, 'lib.js')]).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('003-S02-T8.6 «Keys that differ only in case are skipped»', async () => {
    // Test 003-S02-T8.6 «Keys that differ only in case are skipped»: one report line names `beautifact/config.json` and the line number of the object item; when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`; the page is written, and the command exits with code 0
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...CASE_TWINS), async (item) => {
        const { project, config } = assetProject({ assets: [THEME, item, APP] });
        const objectLine = config.assetLines[1] as number;

        const run = await buildLogin(project);

        expect(configLineReports(run, objectLine), `report lines naming ${CONFIG_PATH}, line ${objectLine}`).toHaveLength(1);
        expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
        expect(pageAssetTags(project.page()).map(label)).toEqual(THEME_AND_APP);
        expect(run.code).toBe(0);
      }),
      { numRuns: 10, examples: CASE_TWINS.map((item): [Record<string, unknown>] => [item]) },
    );
  }, 60_000);

  it('003-S02-T8.7 «Keys that differ only in case are skipped»', async () => {
    // Test 003-S02-T8.7 «Keys that differ only in case are skipped»: one report line names `beautifact/config.json` and the line number of the item; when the page is parsed, it has no asset tag, and no attribute value on the page holds `evil.example`; the page has one policy whose sources, as a set, are exactly the base sources plus `https://cdn.example`; the command exits with code 0
    const cases: Record<string, string>[] = [
      { src: 'https://cdn.example/x.js', SRC: 'https://evil.example/x.js' },
      { SRC: 'https://evil.example/x.js', src: 'https://cdn.example/x.js' },
    ];
    for (const item of cases) {
      const { project, config } = assetProject({ trustedSources: ['https://cdn.example'], assets: [item] });
      const itemLine = config.assetLines[0] as number;

      const run = await buildLogin(project);

      expect(configLineReports(run, itemLine), `report lines naming ${CONFIG_PATH}, line ${itemLine}, for ${JSON.stringify(item)}`).toHaveLength(1);
      const page = project.page();
      expect(pageAssetTags(page).map(label), `asset tags for ${JSON.stringify(item)}`).toEqual([]);
      const evil = page.elements().flatMap((element) =>
        [...element.attrs].filter(([, value]) => value.includes('evil.example')).map(([name, value]) => `${element.tag} ${name}=${value}`),
      );
      expect(evil, `attribute values holding evil.example for ${JSON.stringify(item)}`).toEqual([]);
      expect(defaultSrcSources(page)).toEqual(sourceSet([...BASE_SOURCES, 'https://cdn.example']));
      expect(run.code).toBe(0);
    }
  });
});
