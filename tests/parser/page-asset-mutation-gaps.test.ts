import { describe, expect, it } from 'vitest';
import {
  assetProject,
  buildLogin,
  configLineReports,
  CONFIG_PATH,
  expectMoreLines,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  policiesIn,
  scriptsWithSrc,
  type AssetFields,
} from '../support/page-assets.js';
import type { SplitRun } from '../support/split-run.js';

const LIB = 'https://cdn.example/lib.js';
const WOFF = 'https://cdn.example/inter.woff2';
const OUTSIDE = '../../shared/theme.css';

/** Builds `docs/login.md` in a project with these fields, and in a fresh copy with the fresh fields. */
async function buildBoth(fields: AssetFields, freshFields: AssetFields): Promise<{ run: SplitRun; fresh: SplitRun; page: string | undefined; project: ReturnType<typeof assetProject>['project'] }> {
  const { project } = assetProject(fields);
  const run = await buildLogin(project);
  const { project: freshProject } = assetProject(freshFields);
  const fresh = await buildLogin(freshProject);
  return { run, fresh, page: project.text(LOGIN_PAGE), project };
}

/** Every opening tag in the raw page text whose name is `tag` and whose text holds `part`. */
function openingTags(html: string, tag: string, part: string): string[] {
  return [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>`, 'g'))].map((match) => match[0]).filter((text) => text.includes(part));
}

/** How many times `part` appears in `text`. */
function count(text: string, part: string): number {
  return text.split(part).length - 1;
}

describe('Page asset mutation gaps', () => {
  it('003-S02-T11.1 «Object entry keeps its keys»', async () => {
    // Test 003-S02-T11.1 «Object entry keeps its keys»: the raw page text holds `type=` exactly once inside the `script` tag and `rel=` exactly once inside the `link` tag. The raw page text holds no `type="module"` and no `rel="stylesheet"`.
    const { project } = assetProject({
      assets: [
        { src: 'https://cdn.example/legacy.js', type: 'text/javascript', defer: true },
        { href: WOFF, rel: 'preload' },
      ],
    });

    await buildLogin(project);

    const html = project.text(LOGIN_PAGE) ?? '';
    const scripts = openingTags(html, 'script', 'https://cdn.example/legacy.js');
    const links = openingTags(html, 'link', WOFF);
    expect(scripts, 'script tags for legacy.js').toHaveLength(1);
    expect(links, 'link tags for inter.woff2').toHaveLength(1);
    expect(count(scripts[0] ?? '', 'type='), `type= inside ${scripts[0] ?? ''}`).toBe(1);
    expect(count(links[0] ?? '', 'rel='), `rel= inside ${links[0] ?? ''}`).toBe(1);
    expect(html.includes('type="module"'), 'the raw page holds type="module"').toBe(false);
    expect(html.includes('rel="stylesheet"'), 'the raw page holds rel="stylesheet"').toBe(false);
  });

  it('003-S02-T11.2 «Path outside the project is written with a warning»', async () => {
    // Test 003-S02-T11.2 «Path outside the project is written with a warning»: the one extra output line holds `../../shared/theme.css` and the words `leaves the project root`.
    const { run, fresh } = await buildBoth({ assets: [OUTSIDE] }, {});

    const [line] = expectMoreLines(run, fresh, 1);
    expect(line, 'the extra line').toContain(OUTSIDE);
    expect(line, 'the extra line').toContain('leaves the project root');
  });

  it('003-S02-T11.3 «Untrusted asset is skipped»', async () => {
    // Test 003-S02-T11.3 «Untrusted asset is skipped»: the one extra output line starts with `W-` and names `https://cdn.jsdelivr.net/x/lib.js`. The command exits with code 0.
    const untrusted = 'https://cdn.jsdelivr.net/x/lib.js';
    const { run, fresh } = await buildBoth(
      { trustedSources: ['https://unpkg.com'], assets: [untrusted] },
      { trustedSources: ['https://unpkg.com'] },
    );

    const [line] = expectMoreLines(run, fresh, 1);
    expect(line?.startsWith('W-'), `the extra line starts with W-: ${line ?? ''}`).toBe(true);
    expect(line, 'the extra line').toContain(untrusted);
    expect(run.code, 'exit code').toBe(0);
  });

  it('003-S02-T11.4 «Odd attribute is written with a warning»', async () => {
    // Test 003-S02-T11.4 «Odd attribute is written with a warning»: for each build, the one extra output line starts with `W-`.
    const items: unknown[] = [{ src: LIB, rel: 'preload' }, WOFF, OUTSIDE];
    for (const item of items) {
      const { run, fresh } = await buildBoth({ assets: [item] }, {});

      const [line] = expectMoreLines(run, fresh, 1);
      expect(line?.startsWith('W-'), `the extra line for ${JSON.stringify(item)} starts with W-: ${line ?? ''}`).toBe(true);
    }
  });

  it('003-S02-T11.5 «Trusted sources that is not a list»', async () => {
    // Test 003-S02-T11.5 «Trusted sources that is not a list»: the one extra output line starts with `W-` and names `https://cdn.jsdelivr.net`. The page holds the script and has no policy.
    const { run, fresh, project } = await buildBoth(
      { trustedSources: 'https://cdn.jsdelivr.net', assets: [LIB] },
      { assets: [LIB] },
    );

    const [line] = expectMoreLines(run, fresh, 1);
    expect(line?.startsWith('W-'), `the extra line starts with W-: ${line ?? ''}`).toBe(true);
    expect(line, 'the extra line').toContain('https://cdn.jsdelivr.net');
    const page = project.page();
    expect(scriptsWithSrc(page, LIB), `script for ${LIB}`).toHaveLength(1);
    expect(policiesIn(page.doc), 'policies on the page').toHaveLength(0);
  });

  it('003-S02-T11.6 «Entry with both src and href is skipped»', async () => {
    // Test 003-S02-T11.6 «Entry with both src and href is skipped»: the page has no asset tag. One report line names the entry's config line. The page is written, and the command exits with code 0.
    const items: unknown[] = ['ftp://cdn.example/https://x.js', '', { src: 'ftp://cdn.example/https://x.js' }];
    for (const item of items) {
      const { project, config } = assetProject({ assets: [item] });
      const itemLine = config.assetLines[0] as number;

      const run = await buildLogin(project);

      expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written for ${JSON.stringify(item)}`).toBeDefined();
      expect(pageAssetTags(project.page()).map(label), `asset tags for ${JSON.stringify(item)}`).toEqual([]);
      expect(configLineReports(run, itemLine), `report lines naming ${CONFIG_PATH}, line ${itemLine}, for ${JSON.stringify(item)}`).toHaveLength(1);
      expect(run.code, `exit code for ${JSON.stringify(item)}`).toBe(0);
    }
  });
});
