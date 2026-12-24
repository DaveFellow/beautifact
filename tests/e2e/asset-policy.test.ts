import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assetProject,
  BASE_SOURCES,
  defaultSrcSources,
  expectMoreLines,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  sourceSet,
} from '../support/page-assets.js';
import { Page, type Project } from '../support/project.js';
import { planConfig } from '../support/open-design.js';
import type { SplitRun } from '../support/split-run.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const JSDELIVR = 'https://cdn.jsdelivr.net';
const TRACKER = 'https://tracker.example/b.png';

describe('Asset policy through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  /** Runs the built `bf <args…>` in the project, with the exit code and every printed line. */
  function run(project: Project, args: string[]): SplitRun {
    const result = runBf(command, project.root, args);
    const split = (text: string): string[] => text.split(/\r?\n/).filter((line) => line !== '');
    const out = split(result.stdout);
    const err = split(result.stderr);
    return { code: result.status ?? -1, out, err, lines: [...out, ...err] };
  }

  it('008-S04-T1.1 «Untrusted URL in imagesrcset»', () => {
    // Test 008-S04-T1.1 «Untrusted URL in imagesrcset»: skipped, naming `https://tracker.example/b.png`; the page does not hold `tracker.example`
    const entry = { rel: 'preload', as: 'image', href: 'https://cdn.jsdelivr.net/a.png', imagesrcset: `${TRACKER} 1x` };
    const { project } = assetProject({ trustedSources: [JSDELIVR], assets: [entry] });
    const { project: fresh } = assetProject({ trustedSources: [JSDELIVR] });

    const built = run(project, ['build', 'docs/login.md']);
    const freshRun = run(fresh, ['build', 'docs/login.md']);

    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    const page = project.page();
    expect(pageAssetTags(page).map(label)).toEqual([]);
    expect(page.html).not.toContain('tracker.example');
    const added = expectMoreLines(built, freshRun, 1);
    expect(added[0]).toMatch(/^W-/);
    expect(added[0]).toContain(TRACKER);
    expect(built.code).toBe(0);
  });

  it('008-S04-T2.1 «Policy blocks forms and a foreign base»', () => {
    // Test 008-S04-T2.1 «Policy blocks forms and a foreign base»: exit 0; both pages and both `v0001.html` history pages have one policy with exactly `default-src …`, `form-action 'none'`, and `base-uri 'self'`
    const { project } = assetProject({ trustedSources: [JSDELIVR] });

    const built = run(project, ['build', '--all']);

    expect(built.code).toBe(0);
    const pages = [
      'beautifact/docs/docs/login.html',
      'beautifact/docs/docs/signup.html',
      'beautifact/history/docs/login.md/v0001.html',
      'beautifact/history/docs/signup.md/v0001.html',
    ].map((path) => {
      const html = project.text(path);
      expect(html, `${path} is written`).toBeTypeOf('string');
      return { path, page: new Page(html ?? '', planConfig()) };
    });
    for (const { path, page } of pages) {
      expect(defaultSrcSources(page), `default-src of ${path}`).toEqual(sourceSet([...BASE_SOURCES, JSDELIVR]));
    }
  });
});
