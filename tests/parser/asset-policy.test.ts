import { describe, expect, it } from 'vitest';
import { attr, type HtmlElement } from '../support/html.js';
import {
  assetProject,
  BASE_SOURCES,
  buildAll,
  buildLogin,
  defaultSrcSources,
  directivesOf,
  expectMoreLines,
  expectSameLines,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  policiesIn,
  scriptsWithSrc,
  sourceSet,
  type AssetFields,
} from '../support/page-assets.js';
import type { Page } from '../support/project.js';
import type { SplitRun } from '../support/split-run.js';

const JSDELIVR = 'https://cdn.jsdelivr.net';
const UNPKG = 'https://unpkg.com';
const LISTED_IMAGE = 'https://cdn.jsdelivr.net/a.png';
const TRACKER = 'https://tracker.example/b.png';
/** «The list» of the plan. */
const THE_LIST: AssetFields = { trustedSources: [JSDELIVR] };

/** «Preload(S)» of the plan. */
function preload(imagesrcset: string): Record<string, string> {
  return { rel: 'preload', as: 'image', href: LISTED_IMAGE, imagesrcset };
}

/** The `link` elements on the page that carry an `imagesrcset` attribute, under any spelling of the name. */
function srcsetLinks(page: Page): HtmlElement[] {
  return page.elements().filter((element) => element.tag === 'link' && element.attrs.has('imagesrcset'));
}

/** The `bf build docs/login.md` run of the same project without the entry. */
async function runWithout(fields: AssetFields): Promise<SplitRun> {
  const { project } = assetProject(fields);
  return buildLogin(project);
}

/** «Skipped, naming U» of the plan, for a project whose only asset is `entry`. Returns the page. */
async function expectSkipped(fields: AssetFields, entry: unknown, named: string, fresh: SplitRun): Promise<Page> {
  const { project } = assetProject({ ...fields, assets: [entry] });

  const run = await buildLogin(project);

  const what = JSON.stringify(entry);
  expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written for ${what}`).toBeDefined();
  const page = project.page();
  expect(pageAssetTags(page).map(label), `asset tags for ${what}`).toEqual([]);
  const added = expectMoreLines(run, fresh, 1);
  expect(added[0], `the line for ${what}`).toMatch(/^W-/);
  expect(added[0], `the line for ${what}`).toContain(named);
  expect(run.code, `exit code for ${what}`).toBe(0);
  return page;
}

/** «Written» of the plan, for a project whose only asset is `Preload(imagesrcset)`. Returns the page. */
async function expectWritten(fields: AssetFields, imagesrcset: string, fresh: SplitRun): Promise<Page> {
  const { project } = assetProject({ ...fields, assets: [preload(imagesrcset)] });

  const run = await buildLogin(project);

  const page = project.page();
  expect(
    srcsetLinks(page).map((link) => attr(link, 'imagesrcset')),
    `imagesrcset values on the page for ${JSON.stringify(imagesrcset)}`,
  ).toEqual([imagesrcset]);
  expectSameLines(run, fresh);
  return page;
}

describe('Untrusted URL in imagesrcset', () => {
  it('008-S04-T1.2 «Untrusted URL in imagesrcset»', async () => {
    // Test 008-S04-T1.2 «Untrusted URL in imagesrcset»: each is skipped, naming `https://tracker.example/b.png`
    const before = [
      `${LISTED_IMAGE} 1x, `,
      `${LISTED_IMAGE} 1x,`,
      `${LISTED_IMAGE}, `,
      ', ',
      `${LISTED_IMAGE} 1x,\n`,
      'data:image/png;base64,AAAA 1x, ',
    ];
    const fresh = await runWithout(THE_LIST);

    for (const start of before) {
      await expectSkipped(THE_LIST, preload(`${start}${TRACKER} 1x`), TRACKER, fresh);
    }
  }, 60_000);

  it('008-S04-T1.3 «Untrusted URL in imagesrcset»', async () => {
    // Test 008-S04-T1.3 «Untrusted URL in imagesrcset»: each is skipped, naming that candidate
    const candidates = [
      'http://cdn.jsdelivr.net/b.png',
      'https://cdn.jsdelivr.net:8443/b.png',
      'https://cdn.jsdelivr.net.evil.example/b.png',
      'https://cdn.jsdelivr.net@evil.example/b.png',
      'HTTPS://EVIL.EXAMPLE/b.png',
    ];
    const fresh = await runWithout(THE_LIST);

    for (const candidate of candidates) {
      await expectSkipped(THE_LIST, preload(`${candidate} 1x`), candidate, fresh);
    }
  }, 60_000);

  it('008-S04-T1.4 «Untrusted URL in imagesrcset»', async () => {
    // Test 008-S04-T1.4 «Untrusted URL in imagesrcset»: each is written
    const values = [
      `${LISTED_IMAGE} 1x, https://cdn.jsdelivr.net/b,c.png 2x`,
      'b.png 1x, data:image/png;base64,AAAA 2x',
    ];
    const fresh = await runWithout(THE_LIST);

    for (const value of values) {
      await expectWritten(THE_LIST, value, fresh);
    }
  });

  it('008-S04-T1.5 «Untrusted URL in imagesrcset»', async () => {
    // Test 008-S04-T1.5 «Untrusted URL in imagesrcset»: each is skipped, with a line that holds `evil.example`; the page does not hold `evil.example`
    const spellings = [
      '//evil.example/b.png',
      '\\\\evil.example\\b.png',
      '/\\evil.example/b.png',
      'https:\\\\evil.example\\b.png',
      'https:/evil.example/b.png',
      'https:evil.example/b.png',
      '\u0001https://evil.example/b.png',
    ];
    const fresh = await runWithout(THE_LIST);

    for (const spelling of spellings) {
      const page = await expectSkipped(THE_LIST, preload(`${spelling} 1x`), 'evil.example', fresh);
      expect(page.html, `the page for ${JSON.stringify(spelling)}`).not.toContain('evil.example');
    }
  }, 60_000);

  it('008-S04-T1.6 «Untrusted URL in imagesrcset»', async () => {
    // Test 008-S04-T1.6 «Untrusted URL in imagesrcset»: each is skipped, naming `https://tracker.example/b.png`
    const value = `${TRACKER} 1x`;
    const entries: Record<string, string>[] = [
      { rel: 'preload', as: 'image', href: LISTED_IMAGE, ImageSrcSet: value },
      { rel: 'preload', as: 'image', href: 'assets/a.png', imagesrcset: value },
      { rel: 'preload', as: 'image', src: 'https://cdn.jsdelivr.net/x.js', imagesrcset: value },
    ];
    const fresh = await runWithout(THE_LIST);

    for (const entry of entries) {
      await expectSkipped(THE_LIST, entry, TRACKER, fresh);
    }
  }, 60_000);

  it('008-S04-T1.7 «Untrusted asset is skipped»', async () => {
    // Test 008-S04-T1.7 «Untrusted asset is skipped»: skipped, naming `https://cdn.jsdelivr.net/a.png`, in one line and not two
    const fields: AssetFields = { trustedSources: [UNPKG] };
    const fresh = await runWithout(fields);

    await expectSkipped(fields, preload(`${TRACKER} 1x`), LISTED_IMAGE, fresh);
  });

  it('008-S04-T1.8 «Default trusts every source»', async () => {
    // Test 008-S04-T1.8 «Default trusts every source»: written in both; the page has no Content-Security-Policy
    for (const fields of [{}, { trustedSources: ['*'] }] as AssetFields[]) {
      const fresh = await runWithout(fields);

      const page = await expectWritten(fields, `${TRACKER} 1x`, fresh);

      expect(policiesIn(page.doc), `policies with ${JSON.stringify(fields)}`).toEqual([]);
    }
  });

  it('008-S04-T1.9 «Trusted sources that is not a list»', async () => {
    // Test 008-S04-T1.9 «Trusted sources that is not a list»: the `link` keeps its `imagesrcset`; one `W-` line names `https://cdn.jsdelivr.net` as the value; no line names `tracker.example`; no Content-Security-Policy
    const value = `${TRACKER} 1x`;
    const { project } = assetProject({ trustedSources: JSDELIVR, assets: [preload(value)] });

    const run = await buildLogin(project);

    const page = project.page();
    expect(srcsetLinks(page).map((link) => attr(link, 'imagesrcset'))).toEqual([value]);
    const warnings = run.lines.filter((line) => line.startsWith('W-'));
    expect(warnings, 'warning lines').toHaveLength(1);
    expect(warnings[0]).toContain(JSDELIVR);
    expect(run.lines.filter((line) => line.includes('tracker.example'))).toEqual([]);
    expect(policiesIn(page.doc)).toEqual([]);
  });

  it('008-S04-T1.10 «Untrusted URL in imagesrcset»', async () => {
    // Test 008-S04-T1.10 «Untrusted URL in imagesrcset»: skipped, in one line that names `https://one.example/a.png`; the script for `../../assets/start.js` is still written
    const entry = preload('https://one.example/a.png 1x, https://two.example/b.png 2x');
    const { project } = assetProject({ ...THE_LIST, assets: [entry, 'assets/start.js'] });
    const { project: fresh } = assetProject({ ...THE_LIST, assets: ['assets/start.js'] });

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    expect(pageAssetTags(page).map(label)).toEqual(['script ../../assets/start.js']);
    const added = expectMoreLines(run, freshRun, 1);
    expect(added[0]).toMatch(/^W-/);
    expect(added[0]).toContain('https://one.example/a.png');
    expect(run.code).toBe(0);
  });
});

describe('Policy blocks forms and a foreign base', () => {
  it('008-S04-T2.2 «Restrictive list becomes a policy»', async () => {
    // Test 008-S04-T2.2 «Restrictive list becomes a policy»: `default-src` holds the base sources plus only the listed origins; `form-action` holds only `'none'` and `base-uri` only `'self'`, with no listed origin in either
    for (const trustedSources of [[], [JSDELIVR, UNPKG]]) {
      const { project } = assetProject({ trustedSources });

      await buildAll(project);

      for (const source of ['docs/login.md', 'docs/signup.md']) {
        const what = `${source} with ${JSON.stringify(trustedSources)}`;
        const page = project.page(source);
        expect(defaultSrcSources(page), `default-src of ${what}`).toEqual(sourceSet([...BASE_SOURCES, ...trustedSources]));
        const others = directivesOf(policiesIn(page.doc)[0] as HtmlElement).filter((part) => !part.startsWith('default-src '));
        expect(others.sort(), `other directives of ${what}`).toEqual(["base-uri 'self'", "form-action 'none'"]);
      }
    }
  });

  it('008-S04-T2.3 «Relative asset is always trusted»', async () => {
    // Test 008-S04-T2.3 «Relative asset is always trusted»: the page holds the script with `src="../../assets/start.js"`, and no line names it
    const { project } = assetProject({ ...THE_LIST, assets: ['assets/start.js'] });

    const run = await buildLogin(project);

    expect(scriptsWithSrc(project.page(), '../../assets/start.js'), 'script with src="../../assets/start.js"').toHaveLength(1);
    expect(run.lines.filter((line) => line.includes('assets/start.js'))).toEqual([]);
    expect(run.code).toBe(0);
  });
});
