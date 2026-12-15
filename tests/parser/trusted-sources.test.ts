import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  assetProject,
  buildAll,
  buildLogin,
  expectMoreLines,
  expectSameLines,
  label,
  LOGIN_PAGE,
  linksWithHref,
  pageAssetTags,
  policiesIn,
  scriptsWithSrc,
  urlsHolding,
} from '../support/page-assets.js';

const UNPKG_LIB = 'https://unpkg.com/x/lib.js';
const MERMAID = 'https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs';

/** The T5.4 items: each is an asset whose origin is not `https://unpkg.com`, with the URL a warning names. */
const UNTRUSTED_ITEMS: { item: unknown; url: string }[] = [
  'http://unpkg.com/lib.js',
  'https://unpkg.com:8443/lib.js',
  'https://cdn.unpkg.com/lib.js',
  'https://unpkg.com.evil.example/lib.js',
  'https://evil.example/unpkg.com/lib.js',
  'https://unpkg.com@evil.example/lib.js',
].map((url): { item: unknown; url: string } => ({ item: url, url }));
UNTRUSTED_ITEMS.push(
  { item: { src: 'https://evil.example/x.js' }, url: 'https://evil.example/x.js' },
  { item: { href: 'https://evil.example/x.css' }, url: 'https://evil.example/x.css' },
);

/** The T5.7 values that are not a list. */
const NOT_LISTS: unknown[] = [{}, { '0': 'https://unpkg.com' }, 42, true, null];

describe('Trusted sources', () => {
  it('003-S02-T5.1 «Default trusts every source»', async () => {
    // Test 003-S02-T5.1 «Default trusts every source»: when the page is parsed, it holds the `script` for `https://cdn.example/lib.js`; the page has no policy; the output has the same lines as the fresh copy's output
    const { project } = assetProject({ assets: ['https://cdn.example/lib.js'] });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    expect(scriptsWithSrc(page, 'https://cdn.example/lib.js'), 'the script for lib.js').toHaveLength(1);
    expect(policiesIn(page.doc)).toEqual([]);
    expectSameLines(run, freshRun);
  });

  it('003-S02-T5.2 «Default trusts every source»', async () => {
    // Test 003-S02-T5.2 «Default trusts every source»: both pages hold both asset tags, and neither page has a policy; the output has the same lines as the fresh copy's output
    const assets = ['https://cdn.example/lib.js', 'https://unpkg.com/x/theme.css'];
    const { project: fresh } = assetProject({ assets });
    const freshRun = await buildAll(fresh);
    for (const trustedSources of [['*'], ['https://unpkg.com', '*']]) {
      const { project } = assetProject({ assets, trustedSources });

      const run = await buildAll(project);

      for (const source of ['docs/login.md', 'docs/signup.md']) {
        const page = project.page(source);
        expect(pageAssetTags(page).map(label), `${source} with ${JSON.stringify(trustedSources)}`).toEqual([
          'script https://cdn.example/lib.js',
          'link https://unpkg.com/x/theme.css',
        ]);
        expect(policiesIn(page.doc)).toEqual([]);
      }
      expectSameLines(run, freshRun);
    }
  });

  it('003-S02-T5.3 «Untrusted asset is skipped»', async () => {
    // Test 003-S02-T5.3 «Untrusted asset is skipped»: when the page is parsed, it holds the `script` for `https://unpkg.com/x/lib.js`; no element has an `href` or `src` that holds `cdn.jsdelivr.net`; the output has exactly one more line than the fresh copy's output, and that line names `https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs`; the page is written, and the command exits with code 0
    const trustedSources = ['https://unpkg.com'];
    const { project } = assetProject({ trustedSources, assets: [UNPKG_LIB, MERMAID] });
    const { project: fresh } = assetProject({ trustedSources, assets: [UNPKG_LIB] });

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    const page = project.page();
    expect(scriptsWithSrc(page, UNPKG_LIB), 'the script for unpkg.com/x/lib.js').toHaveLength(1);
    expect(urlsHolding(page, 'cdn.jsdelivr.net')).toEqual([]);
    const added = expectMoreLines(run, freshRun, 1);
    expect(added[0]).toContain(MERMAID);
    expect(run.code).toBe(0);
  });

  it('003-S02-T5.4 «Untrusted asset is skipped»', async () => {
    // Test 003-S02-T5.4 «Untrusted asset is skipped»: when the page is parsed, it has no asset tag; the output has exactly one more line than the fresh copy's output, and that line names the item's URL; the command exits with code 0
    const trustedSources = ['https://unpkg.com'];
    const { project: fresh } = assetProject({ trustedSources });
    const freshRun = await buildLogin(fresh);
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...UNTRUSTED_ITEMS), async ({ item, url }) => {
        const { project } = assetProject({ trustedSources, assets: [item] });

        const run = await buildLogin(project);

        expect(pageAssetTags(project.page()).map(label), `asset tags for ${JSON.stringify(item)}`).toEqual([]);
        const added = expectMoreLines(run, freshRun, 1);
        expect(added[0]).toContain(url);
        expect(run.code).toBe(0);
      }),
      { numRuns: 16, examples: UNTRUSTED_ITEMS.map((entry): [{ item: unknown; url: string }] => [entry]) },
    );
  }, 60_000);

  it('003-S02-T5.5 «Relative asset is always trusted»', async () => {
    // Test 003-S02-T5.5 «Relative asset is always trusted»: when the page is parsed, it holds a `script` with `src="../../assets/start.js"` and a `link` with `href="../../assets/theme.css"`; no output line names `assets/start.js` or `assets/theme.css`
    const { project } = assetProject({
      trustedSources: ['https://cdn.jsdelivr.net'],
      assets: ['assets/start.js', { href: 'assets/theme.css' }],
    });

    const run = await buildLogin(project);

    const page = project.page();
    expect(scriptsWithSrc(page, '../../assets/start.js'), 'script with src="../../assets/start.js"').toHaveLength(1);
    expect(linksWithHref(page, '../../assets/theme.css'), 'link with href="../../assets/theme.css"').toHaveLength(1);
    expect(run.lines.filter((line) => line.includes('assets/start.js') || line.includes('assets/theme.css'))).toEqual([]);
  });

  it('003-S02-T5.6 «Trusted sources that is not a list»', async () => {
    // Test 003-S02-T5.6 «Trusted sources that is not a list»: the output has exactly one more line than the fresh copy's output, and that line names `https://cdn.jsdelivr.net`; when the page is parsed, it holds both asset tags and has no policy; the command exits with code 0
    const assets = ['https://unpkg.com/x/lib.js', 'https://cdn.jsdelivr.net/x/theme.css'];
    const { project } = assetProject({ trustedSources: 'https://cdn.jsdelivr.net', assets });
    const { project: fresh } = assetProject({ assets });

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const added = expectMoreLines(run, freshRun, 1);
    expect(added[0]).toContain('https://cdn.jsdelivr.net');
    const page = project.page();
    expect(pageAssetTags(page).map(label)).toEqual([
      'script https://unpkg.com/x/lib.js',
      'link https://cdn.jsdelivr.net/x/theme.css',
    ]);
    expect(policiesIn(page.doc)).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('003-S02-T5.7 «Trusted sources that is not a list»', async () => {
    // Test 003-S02-T5.7 «Trusted sources that is not a list»: the output has exactly one more line than the fresh copy's output; when the page is parsed, it holds the `script` for `https://cdn.example/lib.js` and has no policy; the command exits with code 0
    const assets = ['https://cdn.example/lib.js'];
    const { project: fresh } = assetProject({ assets });
    const freshRun = await buildLogin(fresh);
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...NOT_LISTS), async (trustedSources) => {
        const { project } = assetProject({ trustedSources, assets });

        const run = await buildLogin(project);

        expectMoreLines(run, freshRun, 1);
        const page = project.page();
        expect(scriptsWithSrc(page, 'https://cdn.example/lib.js'), 'the script for lib.js').toHaveLength(1);
        expect(policiesIn(page.doc)).toEqual([]);
        expect(run.code).toBe(0);
      }),
      { numRuns: 10, examples: NOT_LISTS.map((value): [unknown] => [value]) },
    );
  }, 60_000);
});
