import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import {
  assetProject,
  attributesOf,
  expectSameLines,
  headAssetTags,
  label,
  pageAssetTags,
  scriptsWithSrc,
  type AssetFields,
} from '../support/page-assets.js';
import { pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';

const A_MD = '## A\n<!-- bf:sec a1b2 -->\n';
const SPEC_MD = '## Auth\n<!-- bf:sec c3d4 -->\n';

describe('Relative asset paths with a colon', () => {
  it('003-S02-T3.6 «Relative path never becomes a scheme URL»', async () => {
    // Test 003-S02-T3.6 «Relative path never becomes a scheme URL»: in each case: when `beautifact/docs/a.html` is parsed, its `head` holds one `script` whose only attributes are `type="module"` and `src="./https:evil.example/x.js"`; no element on that page has a `src` or `href` that starts with `https:`; that `src`, resolved with `new URL` against the `file:` URL of `beautifact/docs/a.html`, is a `file:` URL whose path ends in `/beautifact/docs/https:evil.example/x.js`; `beautifact/docs/specs/auth/spec.html` holds a `script` with `src="../../https:evil.example/x.js"`; the output has the same lines as the fresh copy's output, and the command exits with code 0
    const files = { 'a.md': A_MD, 'specs/auth/spec.md': SPEC_MD };
    const args = ['build', 'a.md', 'specs/auth/spec.md'];
    const cases: { name: string; trust: AssetFields }[] = [
      { name: 'no trustedSources field', trust: {} },
      { name: 'trustedSources ["https://cdn.example"]', trust: { trustedSources: ['https://cdn.example'] } },
    ];
    for (const { name, trust } of cases) {
      const { project } = assetProject({ ...trust, assets: ['docs/https:evil.example/x.js'] }, files);
      const { project: fresh } = assetProject(trust, files);

      const run = await runSplit(project, args);
      const freshRun = await runSplit(fresh, args);

      const aPage = project.page('a.md');
      const tags = headAssetTags(aPage);
      expect(tags.map(label), `${name}: asset tags in the head of a.html`).toEqual(['script ./https:evil.example/x.js']);
      expect(attributesOf(tags[0]!), `${name}: attributes of the script`).toEqual({
        type: 'module',
        src: './https:evil.example/x.js',
      });
      const schemeUrls = aPage.elements().flatMap((element) =>
        ['src', 'href']
          .map((attrName) => attr(element, attrName))
          .filter((value): value is string => value !== undefined && value.startsWith('https:')),
      );
      expect(schemeUrls, `${name}: src or href values that start with https:`).toEqual([]);

      const base = pathToFileURL(project.path(pagePathFor('a.md')));
      const resolved = new URL(attr(tags[0]!, 'src') ?? '', base);
      expect(resolved.protocol, `${name}: protocol of the resolved src`).toBe('file:');
      expect(
        resolved.pathname.endsWith('/beautifact/docs/https:evil.example/x.js'),
        `${name}: resolved path ${resolved.pathname}`,
      ).toBe(true);

      expect(
        scriptsWithSrc(project.page('specs/auth/spec.md'), '../../https:evil.example/x.js'),
        `${name}: spec.html holds a script with src="../../https:evil.example/x.js"`,
      ).toHaveLength(1);

      expectSameLines(run, freshRun);
      expect(run.code).toBe(0);
    }
  });

  it('003-S02-T3.7 «Relative path never becomes a scheme URL»', async () => {
    // Test 003-S02-T3.7 «Relative path never becomes a scheme URL»: when `beautifact/docs/a.html` is parsed: its asset tags, in document order, are three `script` elements with `type="module"`; their `src` values are `./x:y/z.js`, `sub/c:d.js`, and `../assets/e:f.js`, exactly; the output has the same lines as the fresh copy's output, and the command exits with code 0
    const files = { 'a.md': A_MD };
    const args = ['build', 'a.md'];
    const { project } = assetProject({ assets: ['docs/x:y/z.js', 'docs/sub/c:d.js', 'assets/e:f.js'] }, files);
    const { project: fresh } = assetProject({}, files);

    const run = await runSplit(project, args);
    const freshRun = await runSplit(fresh, args);

    const tags = pageAssetTags(project.page('a.md'));
    expect(tags.map((tag) => tag.tag), 'asset tags of a.html').toEqual(['script', 'script', 'script']);
    expect(tags.map((tag) => attr(tag, 'type'))).toEqual(['module', 'module', 'module']);
    expect(tags.map((tag) => attr(tag, 'src'))).toEqual(['./x:y/z.js', 'sub/c:d.js', '../assets/e:f.js']);
    expectSameLines(run, freshRun);
    expect(run.code).toBe(0);
  });
});
