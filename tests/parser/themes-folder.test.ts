import { describe, expect, it, onTestFinished } from 'vitest';
import { build } from '../../src/index.js';
import { attr, textOf } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  clearThemeRan,
  expectClean,
  expectRouted,
  expectTyped,
  makeThemeProject,
  manualConfig,
  names,
  oneReport,
  only,
  pageHtml,
  scriptSource,
  themeRan,
  visibleText,
  withId,
} from './themes-fixture.js';

const REQ = '<bf-req>{{body}}</bf-req>\n';

describe('Theme folder', () => {
  it('004-S01-T1.1 «Type folder and variation file»', async () => {
    // Test 004-S01-T1.1 «Type folder and variation file»: Build exits 0 with no warnings; beautifact/docs/docs/spec.html renders the first block as <bf-req data-type="req" data-variant="default" ...> holding <h3>First</h3> and <p>Alpha.</p>, and the second as <bf-steps data-type="req" data-variant="steps" ...> holding <h3>Second</h3> and <p>Beta.</p>; ignored files and folders produce no warning and do not register types or variations.
    const project = makeThemeProject(manualConfig('docs'), {
      'beautifact/themes/docs/req/default.html': '<bf-req><h3>{{title}}</h3>{{body}}</bf-req>\n',
      'beautifact/themes/docs/req/steps.html': '<bf-steps><h3>{{title}}</h3>{{body}}</bf-steps>\n',
      'beautifact/themes/docs/assets/theme.css': 'body { color: black; }\n',
      'beautifact/themes/docs/README.md': '# Docs\n',
      'beautifact/themes/docs/Bad_Type/default.html': '<bf-bad>{{body}}</bf-bad>\n',
      'beautifact/themes/docs/req/Notes.txt': 'notes\n',
      'beautifact/themes/docs/req/Bad_Var.html': '<bf-badvar>{{body}}</bf-badvar>\n',
      [SPEC]: `### First
<!-- bf:req -->
Alpha.

### Second
<!-- bf:req/steps -->
Beta.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const req = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(req, 'req', 'default');
    expect(textOf(only(childTag(req, 'h3'), 'h3'))).toBe('First');
    expect(textOf(only(childTag(req, 'p'), 'p'))).toBe('Alpha.');
    const steps = only(byTag(html, 'bf-steps'), 'bf-steps');
    expectTyped(steps, 'req', 'steps');
    expect(textOf(only(childTag(steps, 'h3'), 'h3'))).toBe('Second');
    expect(textOf(only(childTag(steps, 'p'), 'p'))).toBe('Beta.');

    project.write('docs/ignored.md', `<!-- bf:Bad_Type -->
Bad type text.

<!-- bf:req/Bad_Var -->
Bad var text.
`);
    const ignored = await build({ root: project.root, files: ['docs/ignored.md'] });
    expect(ignored.ok, 'build exits 0').toBe(true);
    const ignoredHtml = project.text('beautifact/docs/docs/ignored.html');
    expect(ignoredHtml, 'beautifact/docs/docs/ignored.html is written').toBeTypeOf('string');
    const ignoredPage = ignoredHtml ?? '';

    expect(byTag(ignoredPage, 'bf-bad')).toEqual([]);
    expect(byTag(ignoredPage, 'bf-badvar')).toEqual([]);
    const unknownType = ignored.report.filter((line) => line.startsWith('E-') && names(line, 'Bad_Type') && /unknown/i.test(line));
    expect(unknownType, 'unknown type Bad_Type').toHaveLength(1);
    expect(ignoredPage).not.toContain('data-type="Bad_Type"');
    expect(visibleText(ignoredPage)).toContain('Bad type text.');
    oneReport(ignored.report, 'W-', ['Bad_Var']);
    const fallback = only(byTag(ignoredPage, 'bf-req'), 'bf-req');
    expectTyped(fallback, 'req', 'default');
    expect(textOf(only(childTag(fallback, 'p'), 'p'))).toBe('Bad var text.');
    expect(textOf(fallback)).not.toContain('Bad type text.');
  });

  it('004-S01-T1.2 «Type folder and variation file»', async () => {
    // Test 004-S01-T1.2 «Type folder and variation file»: Build exits 0; stdout contains one report line naming unknown type callout; beautifact/docs/docs/spec.html renders Known. inside <bf-req data-type="req" data-variant="default" ...> and leaves Unknown. untyped (no data-type="callout" element) while keeping the text Unknown. in the page.
    const project = makeThemeProject(manualConfig(), {
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: `<!-- bf:req -->
Known.

<!-- bf:callout -->
Unknown.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    const unknownType = result.report.filter((line) => line.startsWith('E-') && names(line, 'callout') && /unknown/i.test(line));
    expect(unknownType, 'unknown type callout').toHaveLength(1);
    const req = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(req, 'req', 'default');
    expect(textOf(only(childTag(req, 'p'), 'p'))).toBe('Known.');
    expect(html).not.toContain('data-type="callout"');
    expect(visibleText(html)).toContain('Unknown.');
    expect(textOf(req)).not.toContain('Unknown.');
  });

  it('004-S01-T1.3 «Type folder and variation file»', async () => {
    // Test 004-S01-T1.3 «Type folder and variation file»: Build exits 0; stdout prints one warning line for linked.html and one warning line for ext; neither symlink target is used (<bf-evil> and <bf-ext> do not appear in beautifact/docs/docs/spec.html); A. falls back to <bf-req data-type="req" data-variant="default" ...> and ext is reported as an unknown type.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'outside/evil.html': '<bf-evil>{{body}}</bf-evil>\n',
      'outside/ext/default.html': '<bf-ext>{{body}}</bf-ext>\n',
      [SPEC]: `<!-- bf:req/linked -->
A.

<!-- bf:ext -->
B.
`,
    });
    project.link('beautifact/themes/default/req/linked.html', project.path('outside/evil.html'));
    project.link('beautifact/themes/default/ext', project.path('outside/ext'));

    const result = await buildSpec(project);
    const html = pageHtml(project);

    const symlinkWarnings = result.report.filter((line) => line.startsWith('W-') && (names(line, 'linked.html') || names(line, 'ext')));
    expect(symlinkWarnings.filter((line) => names(line, 'linked.html')), 'warning for linked.html').toHaveLength(1);
    expect(symlinkWarnings.filter((line) => names(line, 'ext')), 'warning for ext').toHaveLength(1);
    expect(new Set(symlinkWarnings).size, 'linked.html and ext are separate warnings').toBe(2);
    const unknownType = result.report.filter((line) => line.startsWith('E-') && names(line, 'ext') && /unknown/i.test(line));
    expect(unknownType, 'unknown type ext').toHaveLength(1);
    expect(html).not.toContain('<bf-evil');
    expect(html).not.toContain('<bf-ext');
    const req = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(req, 'req', 'default');
    expect(textOf(only(childTag(req, 'p'), 'p'))).toBe('A.');
    expect(visibleText(html)).toContain('B.');
    expect(textOf(req)).not.toContain('B.');
  });

  it('004-S01-T1.4 «Missing theme folder»', async () => {
    // Test 004-S01-T1.4 «Missing theme folder»: Build exits 0; stdout prints one report line naming missing (and does not report req as an unknown type); beautifact/docs/docs/spec.html is written with the built-in page shell and renders the block as <div id="k5my" data-type="req" data-variant="default" ...> with a non-empty data-route holding <h3>Export</h3> and <p>Body text.</p>.
    const project = makeThemeProject(manualConfig('missing'), {
      [SPEC]: `### Export
<!-- bf:req k5my -->
Body text.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'E-', ['missing']);
    const unknownReq = result.report.filter((line) => names(line, 'req') && /unknown/i.test(line));
    expect(unknownReq, 'req is not an unknown type').toEqual([]);
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain('<main');
    const block = withId(html, 'k5my');
    expect(block.tag).toBe('div');
    expectTyped(block, 'req', 'default');
    expectRouted(block);
    expect(textOf(only(childTag(block, 'h3'), 'h3'))).toBe('Export');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Body text.');
  });

  it('004-S01-T1.5 «Missing theme folder»', async () => {
    // Test 004-S01-T1.5 «Missing theme folder»: Build exits 0; stdout prints one report line naming config.json, line 4, and ../outside; beautifact/docs/docs/spec.html renders <bf-default data-type="req" data-variant="default" ...> holding <p>Safe.</p> and contains no <bf-outside>.
    const config = `{
  "mode": "manual",
  "watch": ["docs/**/*.md"],
  "theme": "../outside"
}
`;
    const project = makeThemeProject(config, {
      'outside/req/default.html': '<bf-outside>{{body}}</bf-outside>\n',
      'beautifact/themes/default/req/default.html': '<bf-default>{{body}}</bf-default>\n',
      [SPEC]: `<!-- bf:req -->
Safe.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'E-', ['config.json', '../outside', '4']);
    const block = only(byTag(html, 'bf-default'), 'bf-default');
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Safe.');
    expect(html).not.toContain('<bf-outside');
  });

  it('004-S01-T1.6 «Theme files are not run»', async () => {
    // Test 004-S01-T1.6 «Theme files are not run»: Build exits 0; beautifact/docs/docs/spec.html contains <script>alert(1)</script> inside <bf-req> and <script>globalThis.__bfThemeRan = true</script> inside <bf-probe>; in the build process, globalThis.__bfThemeRan stays undefined.
    clearThemeRan();
    onTestFinished(clearThemeRan);
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req>{{body}}<script>alert(1)</script></bf-req>\n',
      'beautifact/themes/default/req/probe.html': '<bf-probe>{{body}}<script>globalThis.__bfThemeRan = true</script></bf-probe>\n',
      [SPEC]: `<!-- bf:req -->
Text.

<!-- bf:req/probe -->
Probe.
`,
    });

    await buildSpec(project);
    const html = pageHtml(project);

    const req = only(byTag(html, 'bf-req'), 'bf-req');
    const probe = only(byTag(html, 'bf-probe'), 'bf-probe');
    expect(textOf(only(childTag(req, 'p'), 'p'))).toBe('Text.');
    expect(scriptSource(req)).toBe('alert(1)');
    expect(textOf(only(childTag(probe, 'p'), 'p'))).toBe('Probe.');
    expect(scriptSource(probe)).toBe('globalThis.__bfThemeRan = true');
    expect(attr(req, 'data-type')).toBe('req');
    expect(themeRan(), 'globalThis.__bfThemeRan stays undefined').toBe(false);
  });
});
