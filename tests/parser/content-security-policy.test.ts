import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  assetProject,
  BASE_SOURCES,
  buildAll,
  buildLogin,
  configLineReports,
  CONFIG_PATH,
  defaultSrcSources,
  expectMoreLines,
  expectSameLines,
  headOf,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  policiesIn,
  scriptsWithSrc,
  sourceSet,
} from '../support/page-assets.js';
import { contains } from '../support/html.js';

const JSDELIVR = 'https://cdn.jsdelivr.net';
const MERMAID = 'https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs';

/** The T6.5 items of the wrong shape, placed after `https://cdn.jsdelivr.net`. */
const WRONG_SOURCES: unknown[] = [
  'cdn.jsdelivr.net',
  'https://unpkg.com/npm',
  'https://*.example.com',
  'ftp://files.example',
  '**',
  'https://a.example; script-src *',
  "https://a.example 'unsafe-hashes'",
  'https://a.example,https://b.example',
  42,
  null,
  ['https://unpkg.com'],
];

describe('Content-Security-Policy', () => {
  it('003-S02-T6.1 «Restrictive list becomes a policy»', async () => {
    // Test 003-S02-T6.1 «Restrictive list becomes a policy»: on both pages, when parsed: the `head` holds exactly one policy, and the page has no other policy; its `content`, split at `;` with empty parts dropped, is three directives: `form-action 'none'`, `base-uri 'self'`, and one whose first word is `default-src`; that directive's other words, as a set, are exactly the base sources plus `https://cdn.jsdelivr.net`; the page holds the `script` for the Mermaid asset
    const { project } = assetProject({ trustedSources: [JSDELIVR], assets: [MERMAID] });

    await buildAll(project);

    for (const source of ['docs/login.md', 'docs/signup.md']) {
      const page = project.page(source);
      expect(defaultSrcSources(page), `policy sources of ${source}`).toEqual(sourceSet([...BASE_SOURCES, JSDELIVR]));
      expect(scriptsWithSrc(page, MERMAID), `the Mermaid script on ${source}`).toHaveLength(1);
    }
  });

  it('003-S02-T6.2 «Restrictive list becomes a policy»', async () => {
    // Test 003-S02-T6.2 «Restrictive list becomes a policy»: on both pages, when parsed: the page has one policy with one `default-src` directive, next to `form-action 'none'` and `base-uri 'self'`; its sources, as a set, are exactly the base sources plus `https://cdn.jsdelivr.net` and `https://unpkg.com`; the page has no asset tag
    const { project } = assetProject({ trustedSources: [JSDELIVR, 'https://unpkg.com'] });

    await buildAll(project);

    for (const source of ['docs/login.md', 'docs/signup.md']) {
      const page = project.page(source);
      expect(defaultSrcSources(page), `policy sources of ${source}`).toEqual(
        sourceSet([...BASE_SOURCES, JSDELIVR, 'https://unpkg.com']),
      );
      expect(pageAssetTags(page).map(label), `asset tags of ${source}`).toEqual([]);
    }
  });

  it('003-S02-T6.3 «Restrictive list becomes a policy»', async () => {
    // Test 003-S02-T6.3 «Restrictive list becomes a policy»: when the page is parsed: the policy is inside the `head`; it comes before every asset tag, in document order
    const { project } = assetProject({
      trustedSources: [JSDELIVR],
      assets: ['https://cdn.jsdelivr.net/x/a.css', 'assets/start.js'],
    });

    await buildLogin(project);

    const page = project.page();
    const policies = policiesIn(page.doc);
    expect(policies, 'policies on the page').toHaveLength(1);
    const policy = policies[0];
    expect(policy !== undefined && contains(headOf(page), policy), 'the policy is inside the head').toBe(true);
    const order = page.elements();
    const assetTags = pageAssetTags(page);
    expect(assetTags.map(label), 'the asset tags the policy must precede').toEqual([
      'link https://cdn.jsdelivr.net/x/a.css',
      'script ../../assets/start.js',
    ]);
    const policyIndex = policy === undefined ? -1 : order.indexOf(policy);
    const after = assetTags.filter((tag) => order.indexOf(tag) < policyIndex).map(label);
    expect(after, 'asset tags that come before the policy').toEqual([]);
  });

  it('003-S02-T6.4 «Untrusted asset is skipped»', async () => {
    // Test 003-S02-T6.4 «Untrusted asset is skipped»: when the page is parsed, it has one policy with one `default-src` directive, next to `form-action 'none'` and `base-uri 'self'`, whose sources, as a set, are exactly the base sources; the page holds the `script` with `src="../../assets/start.js"` and no element whose `src` holds `cdn.jsdelivr.net`; the output has exactly one more line than the fresh copy's output, and that line names `https://cdn.jsdelivr.net/x/lib.js`; the command exits with code 0
    const { project } = assetProject({ trustedSources: [], assets: ['https://cdn.jsdelivr.net/x/lib.js', 'assets/start.js'] });
    const { project: fresh } = assetProject({ trustedSources: [], assets: ['assets/start.js'] });

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    expect(defaultSrcSources(page)).toEqual(sourceSet(BASE_SOURCES));
    expect(scriptsWithSrc(page, '../../assets/start.js'), 'script with src="../../assets/start.js"').toHaveLength(1);
    const jsdelivr = page.elements().filter((element) => (element.attrs.get('src') ?? '').includes('cdn.jsdelivr.net'));
    expect(jsdelivr.map(label)).toEqual([]);
    const added = expectMoreLines(run, freshRun, 1);
    expect(added[0]).toContain('https://cdn.jsdelivr.net/x/lib.js');
    expect(run.code).toBe(0);
  });

  it('003-S02-T6.5 «Restrictive list becomes a policy»', async () => {
    // Test 003-S02-T6.5 «Restrictive list becomes a policy»: one report line names `beautifact/config.json` and the line number of the bad item; when the page is parsed, it has one policy with one `default-src` directive, next to `form-action 'none'` and `base-uri 'self'`; its sources, as a set, are exactly the base sources plus `https://cdn.jsdelivr.net`; the page is written, and the command exits with code 0
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...WRONG_SOURCES), async (item) => {
        const { project, config } = assetProject({ trustedSources: [JSDELIVR, item] });
        const badLine = config.trustLines[1] as number;

        const run = await buildLogin(project);

        expect(configLineReports(run, badLine), `report lines naming ${CONFIG_PATH}, line ${badLine}`).toHaveLength(1);
        expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
        expect(defaultSrcSources(project.page())).toEqual(sourceSet([...BASE_SOURCES, JSDELIVR]));
        expect(run.code).toBe(0);
      }),
      { numRuns: 20, examples: WRONG_SOURCES.map((item): [unknown] => [item]) },
    );
  }, 60_000);

  it('003-S02-T6.6 «Restrictive list becomes a policy»', async () => {
    // Test 003-S02-T6.6 «Restrictive list becomes a policy»: when the page is parsed, it holds the `script` for `http://localhost:8080/lib.js`; the policy's sources, as a set, are exactly the base sources plus `http://localhost:8080`; the output has the same lines as the fresh copy's output
    const trustedSources = ['http://localhost:8080'];
    const { project } = assetProject({ trustedSources, assets: ['http://localhost:8080/lib.js'] });
    const { project: fresh } = assetProject({ trustedSources });

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    expect(scriptsWithSrc(page, 'http://localhost:8080/lib.js'), 'the script for localhost:8080/lib.js').toHaveLength(1);
    expect(defaultSrcSources(page)).toEqual(sourceSet([...BASE_SOURCES, 'http://localhost:8080']));
    expectSameLines(run, freshRun);
  });
});
