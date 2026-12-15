import { describe, expect, it } from 'vitest';
import { attr, type HtmlElement } from '../support/html.js';
import {
  assetProject,
  buildLogin,
  configLineReports,
  CONFIG_PATH,
  expectMoreLines,
  expectSameLines,
  headAssetTags,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  scriptsWithSrc,
} from '../support/page-assets.js';
import { namesWord } from '../support/split-run.js';

const THEME = 'https://cdn.example/theme.css';
const APP = 'https://cdn.example/app.js';
const X = 'https://cdn.example/x.js';
const THEME_AND_APP = [`link ${THEME}`, `script ${APP}`];

/** `https://cdn.example/` followed by `a` characters and then `.js`, `length` characters in all. */
function longUrl(length: number): string {
  const url = `https://cdn.example/${'a'.repeat(length - 'https://cdn.example/'.length - '.js'.length)}.js`;
  expect(url).toHaveLength(length);
  return url;
}

/** `sha384-` followed by `a` characters, `length` characters in all. */
function longIntegrity(length: number): string {
  const value = `sha384-${'a'.repeat(length - 'sha384-'.length)}`;
  expect(value).toHaveLength(length);
  return value;
}

/** An object item with `src` set to `x.js` and the keys `data-k1`, `data-k2`, and so on, `keys` keys in all. */
function manyKeys(keys: number): Record<string, string> {
  const item: Record<string, string> = { src: X };
  for (let index = 1; index < keys; index += 1) item[`data-k${index}`] = 'v';
  expect(Object.keys(item)).toHaveLength(keys);
  return item;
}

describe('Asset size limits', () => {
  it('003-S02-T9.1 «Entry with both src and href is skipped»', async () => {
    // Test 003-S02-T9.1 «Entry with both src and href is skipped»: when the page is parsed, the `head` holds exactly 1000 asset tags: the scripts for `a1.js` through `a1000.js`, in that order; no element has `src="https://cdn.example/a1001.js"`; the output has exactly one more line than the first fresh copy's output, and that line names `beautifact/config.json` and `assets`; the first fresh copy's output has the same lines as the second fresh copy's output; the page is written, and the command exits with code 0
    const urls = Array.from({ length: 1001 }, (_unused, index) => `https://cdn.example/a${index + 1}.js`);
    const { project } = assetProject({ assets: urls });
    const { project: firstFresh } = assetProject({ assets: urls.slice(0, 1000) });
    const { project: secondFresh } = assetProject({});

    const run = await buildLogin(project);
    const firstRun = await buildLogin(firstFresh);
    const secondRun = await buildLogin(secondFresh);

    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    const page = project.page();
    expect(headAssetTags(page).map(label)).toEqual(urls.slice(0, 1000).map((url) => `script ${url}`));
    expect(page.elements().filter((element) => attr(element, 'src') === 'https://cdn.example/a1001.js').map(label)).toEqual([]);
    const added = expectMoreLines(run, firstRun, 1);
    expect(added[0]).toContain(CONFIG_PATH);
    expect(namesWord(added[0] ?? '', 'assets'), `«${added[0] ?? ''}» names assets`).toBe(true);
    expectSameLines(firstRun, secondRun);
    expect(run.code).toBe(0);
  }, 60_000);

  it('003-S02-T9.2 «Entry with both src and href is skipped»', async () => {
    // Test 003-S02-T9.2 «Entry with both src and href is skipped»: with 2048 characters, the page holds a `script` with that `src`, and the output has the same lines as the fresh copy's output; with 2049 characters, one report line names `beautifact/config.json` and the line number of the item; with 2049 characters, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`; both builds write the page and exit with code 0
    const { project: fresh } = assetProject({ assets: [THEME, APP] });
    const freshRun = await buildLogin(fresh);

    const fits = longUrl(2048);
    const { project: fitsProject } = assetProject({ assets: [THEME, fits, APP] });
    const fitsRun = await buildLogin(fitsProject);
    expect(fitsProject.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written with 2048 characters`).toBeDefined();
    expect(scriptsWithSrc(fitsProject.page(), fits), 'the script with the 2048-character src').toHaveLength(1);
    expectSameLines(fitsRun, freshRun);
    expect(fitsRun.code).toBe(0);

    const tooLong = longUrl(2049);
    const { project: longProject, config } = assetProject({ assets: [THEME, tooLong, APP] });
    const itemLine = config.assetLines[1] as number;
    const longRun = await buildLogin(longProject);
    expect(configLineReports(longRun, itemLine), `report lines naming ${CONFIG_PATH}, line ${itemLine}`).toHaveLength(1);
    expect(longProject.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written with 2049 characters`).toBeDefined();
    expect(pageAssetTags(longProject.page()).map(label)).toEqual(THEME_AND_APP);
    expect(longRun.code).toBe(0);
  });

  it('003-S02-T9.3 «Entry with both src and href is skipped»', async () => {
    // Test 003-S02-T9.3 «Entry with both src and href is skipped»: with 2048 characters, the `script` for `x.js` has that `integrity` value, and the output has the same lines as the fresh copy's output; with 2049 characters, one report line names `beautifact/config.json` and the line number of the object item; with 2049 characters, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`
    const { project: fresh } = assetProject({ assets: [THEME, APP] });
    const freshRun = await buildLogin(fresh);

    const fits = longIntegrity(2048);
    const { project: fitsProject } = assetProject({ assets: [THEME, { src: X, integrity: fits }, APP] });
    const fitsRun = await buildLogin(fitsProject);
    const scripts = scriptsWithSrc(fitsProject.page(), X);
    expect(scripts, 'the script for x.js').toHaveLength(1);
    expect(attr(scripts[0] as HtmlElement, 'integrity')).toBe(fits);
    expectSameLines(fitsRun, freshRun);

    const tooLong = longIntegrity(2049);
    const { project: longProject, config } = assetProject({ assets: [THEME, { src: X, integrity: tooLong }, APP] });
    const objectLine = config.assetLines[1] as number;
    const longRun = await buildLogin(longProject);
    expect(configLineReports(longRun, objectLine), `report lines naming ${CONFIG_PATH}, line ${objectLine}`).toHaveLength(1);
    expect(pageAssetTags(longProject.page()).map(label)).toEqual(THEME_AND_APP);
  });

  it('003-S02-T9.4 «Entry with both src and href is skipped»', async () => {
    // Test 003-S02-T9.4 «Entry with both src and href is skipped»: with 64 keys, the `script` for `x.js` has all 63 `data-k` attributes and `type="module"`, and the output has the same lines as the fresh copy's output; with 65 keys, one report line names `beautifact/config.json` and the line number of the object item; with 65 keys, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`
    const { project: fresh } = assetProject({ assets: [THEME, APP] });
    const freshRun = await buildLogin(fresh);

    const { project: fitsProject } = assetProject({ assets: [THEME, manyKeys(64), APP] });
    const fitsRun = await buildLogin(fitsProject);
    const scripts = scriptsWithSrc(fitsProject.page(), X);
    expect(scripts, 'the script for x.js').toHaveLength(1);
    const script = scripts[0] as HtmlElement;
    const dataKeys = [...script.attrs].filter(([name]) => name.startsWith('data-k')).sort();
    expect(dataKeys).toEqual(Array.from({ length: 63 }, (_unused, index) => [`data-k${index + 1}`, 'v']).sort());
    expect(attr(script, 'type')).toBe('module');
    expectSameLines(fitsRun, freshRun);

    const { project: longProject, config } = assetProject({ assets: [THEME, manyKeys(65), APP] });
    const objectLine = config.assetLines[1] as number;
    const longRun = await buildLogin(longProject);
    expect(configLineReports(longRun, objectLine), `report lines naming ${CONFIG_PATH}, line ${objectLine}`).toHaveLength(1);
    expect(pageAssetTags(longProject.page()).map(label)).toEqual(THEME_AND_APP);
  });
});
