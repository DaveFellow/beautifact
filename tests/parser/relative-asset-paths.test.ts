import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import {
  assetProject,
  buildLogin,
  expectMoreLines,
  expectSameLines,
  LOGIN_PAGE,
  linksWithHref,
  reachedFrom,
  scriptsWithSrc,
} from '../support/page-assets.js';
import { pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';

describe('Relative asset paths', () => {
  it('003-S02-T3.1 «Relative path is adjusted per page»', async () => {
    // Test 003-S02-T3.1 «Relative path is adjusted per page»: `beautifact/docs/a.html` holds a `script` with `src="../assets/start.js"` and `type="module"`; `beautifact/docs/specs/auth/spec.html` holds a `script` with `src="../../../assets/start.js"` and `type="module"`; each `src`, read from its page's folder, reaches `beautifact/assets/start.js`; no output line names `start.js`, and the command exits with code 0
    const { project } = assetProject(
      { assets: ['assets/start.js'] },
      {
        'a.md': '## A\n<!-- bf:sec a1b2 -->\n',
        'specs/auth/spec.md': '## Auth\n<!-- bf:sec c3d4 -->\n',
      },
    );
    expect(project.bytes('beautifact/assets/start.js'), 'beautifact/assets/start.js does not exist').toBeUndefined();

    const run = await runSplit(project, ['build', 'a.md', 'specs/auth/spec.md']);

    const expected: [string, string][] = [
      ['a.md', '../assets/start.js'],
      ['specs/auth/spec.md', '../../../assets/start.js'],
    ];
    for (const [source, src] of expected) {
      const scripts = scriptsWithSrc(project.page(source), src);
      expect(scripts, `${pagePathFor(source)} holds a script with src="${src}"`).toHaveLength(1);
      expect(attr(scripts[0]!, 'type')).toBe('module');
      expect(reachedFrom(pagePathFor(source), src)).toBe('beautifact/assets/start.js');
    }
    expect(run.lines.filter((line) => line.includes('start.js'))).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('003-S02-T3.2 «Relative path is adjusted per page»', async () => {
    // Test 003-S02-T3.2 «Relative path is adjusted per page»: when `beautifact/docs/docs/login.html` is parsed: it holds a `link` with `href="../../assets/theme.css"`, `media="print"`, and `rel="stylesheet"`; it holds a `script` with `src="../../assets/start.js"`; no `href` or `src` on the page holds `\`
    const { project } = assetProject({
      assets: [{ href: 'assets/theme.css', media: 'print' }, './assets/start.js'],
    });

    await buildLogin(project);

    const page = project.page();
    const links = linksWithHref(page, '../../assets/theme.css');
    expect(links, 'link with href="../../assets/theme.css"').toHaveLength(1);
    expect(attr(links[0]!, 'media')).toBe('print');
    expect(attr(links[0]!, 'rel')).toBe('stylesheet');
    expect(scriptsWithSrc(page, '../../assets/start.js'), 'script with src="../../assets/start.js"').toHaveLength(1);
    const backslashes = page.elements().flatMap((element) =>
      ['href', 'src'].map((name) => attr(element, name) ?? '').filter((value) => value.includes('\\')),
    );
    expect(backslashes).toEqual([]);
  });

  it('003-S02-T3.3 «Path outside the project is written with a warning»', async () => {
    // Test 003-S02-T3.3 «Path outside the project is written with a warning»: when the page is parsed, it holds a `link` with `rel="stylesheet"` and `href="../../../../shared/theme.css"`; the output has exactly one more line than the fresh copy's output, and that line names `../../shared/theme.css`; the page is written, and the command exits with code 0
    const { project } = assetProject({ assets: ['../../shared/theme.css'] });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    const links = linksWithHref(project.page(), '../../../../shared/theme.css');
    expect(links, 'link with href="../../../../shared/theme.css"').toHaveLength(1);
    expect(attr(links[0]!, 'rel')).toBe('stylesheet');
    const added = expectMoreLines(run, freshRun, 1);
    expect(added[0]).toContain('../../shared/theme.css');
    expect(run.code).toBe(0);
  });

  it('003-S02-T3.4 «Path outside the project is written with a warning»', async () => {
    // Test 003-S02-T3.4 «Path outside the project is written with a warning»: when the page is parsed, it holds a `link` with `rel="stylesheet"` and `href="../../../theme.css"`; the output has the same lines as the fresh copy's output
    const { project: fresh } = assetProject({});
    const freshRun = await buildLogin(fresh);
    for (const path of ['../theme.css', 'assets/../../theme.css']) {
      const { project } = assetProject({ assets: [path] });

      const run = await buildLogin(project);

      const links = linksWithHref(project.page(), '../../../theme.css');
      expect(links, `link with href="../../../theme.css" for ${path}`).toHaveLength(1);
      expect(attr(links[0]!, 'rel')).toBe('stylesheet');
      expectSameLines(run, freshRun);
    }
  });

  it('003-S02-T3.5 «Path outside the project is written with a warning»', async () => {
    // Test 003-S02-T3.5 «Path outside the project is written with a warning»: the page holds a `link` with `href="../../../../x.css"` and a `script` with `src="../../../../../a/b.js"`; the output has exactly two more lines than the fresh copy's output; one of those lines names `assets/../../../x.css`, and the other names `../../../a/b.js`
    const { project } = assetProject({ assets: ['assets/../../../x.css', '../../../a/b.js'] });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    expect(linksWithHref(page, '../../../../x.css'), 'link with href="../../../../x.css"').toHaveLength(1);
    expect(scriptsWithSrc(page, '../../../../../a/b.js'), 'script with src="../../../../../a/b.js"').toHaveLength(1);
    const added = expectMoreLines(run, freshRun, 2);
    expect(added.filter((line) => line.includes('assets/../../../x.css')), 'a line naming assets/../../../x.css').toHaveLength(1);
    expect(
      added.filter((line) => line.includes('../../../a/b.js') && !line.includes('assets/../../../x.css')),
      'the other line names ../../../a/b.js',
    ).toHaveLength(1);
  });
});
