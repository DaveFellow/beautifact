import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import {
  assetProject,
  buildLogin,
  expectMoreLines,
  expectSameLines,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  type AssetFields,
} from '../support/page-assets.js';

const JSDELIVR = 'https://cdn.jsdelivr.net';
const LISTED_IMAGE = 'https://cdn.jsdelivr.net/a.png';
const LISTED_SCRIPT = 'https://cdn.jsdelivr.net/x.js';
/** «The list» of the plan. */
const THE_LIST: AssetFields = { trustedSources: [JSDELIVR] };

/** «Preload(S)» of the plan. */
function preload(imagesrcset: string): Record<string, string> {
  return { rel: 'preload', as: 'image', href: LISTED_IMAGE, imagesrcset };
}

describe('Untrusted URL in imagesrcset', () => {
  it('008-S04-T1.11 «Untrusted URL in imagesrcset»', async () => {
    // Test 008-S04-T1.11 «Untrusted URL in imagesrcset»: each is skipped, with exactly one more line, which starts with `W-` and holds `evil.example`; the page does not hold `evil.example`; the page is written; exit 0
    const spellings = ['\u0001\u0001https://evil.example/b.png', 'file://evil.example/b.png'];
    const fresh = await buildLogin(assetProject(THE_LIST).project);

    for (const spelling of spellings) {
      const what = JSON.stringify(spelling);
      const { project } = assetProject({ ...THE_LIST, assets: [preload(`${spelling} 1x`)] });

      const run = await buildLogin(project);

      expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written for ${what}`).toBeDefined();
      const page = project.page();
      expect(pageAssetTags(page).map(label), `asset tags for ${what}`).toEqual([]);
      const added = expectMoreLines(run, fresh, 1);
      expect(added[0], `the line for ${what}`).toMatch(/^W-/);
      expect(added[0], `the line for ${what}`).toContain('evil.example');
      expect(page.html, `the page for ${what}`).not.toContain('evil.example');
      expect(run.code, `exit code for ${what}`).toBe(0);
    }
  }, 60_000);

  it('008-S04-T1.12 «Untrusted URL in imagesrcset»', async () => {
    // Test 008-S04-T1.12 «Untrusted URL in imagesrcset»: the first is written, with one `link` whose `imagesrcset` is `/images/b.png 1x`; the second is written, with one `script` that keeps its `src` and `data-home`; neither run prints a line more than the project without the entry; exit 0
    const fresh = await buildLogin(assetProject(THE_LIST).project);

    const { project: imageProject } = assetProject({ ...THE_LIST, assets: [preload('/images/b.png 1x')] });
    const imageRun = await buildLogin(imageProject);

    const imageTags = pageAssetTags(imageProject.page());
    expect(imageTags.map(label), 'asset tags of the preload').toEqual([`link ${LISTED_IMAGE}`]);
    expect(imageTags.map((tag) => attr(tag, 'imagesrcset'))).toEqual(['/images/b.png 1x']);
    expectSameLines(imageRun, fresh);
    expect(imageRun.code, 'exit code of the preload').toBe(0);

    const script = { src: LISTED_SCRIPT, 'data-home': 'https://tracker.example/' };
    const { project: scriptProject } = assetProject({ ...THE_LIST, assets: [script] });
    const scriptRun = await buildLogin(scriptProject);

    const scriptTags = pageAssetTags(scriptProject.page());
    expect(scriptTags.map(label), 'asset tags of the script').toEqual([`script ${LISTED_SCRIPT}`]);
    expect(scriptTags.map((tag) => attr(tag, 'data-home'))).toEqual(['https://tracker.example/']);
    expectSameLines(scriptRun, fresh);
    expect(scriptRun.code, 'exit code of the script').toBe(0);
  }, 60_000);
});
