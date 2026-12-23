import { describe, expect, it } from 'vitest';
import { build, status } from '../../src/index.js';
import { attr, contains, decodeEntities, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import { definesBeautifactOn } from '../support/page-run.js';
import { pagePathFor } from '../support/project.js';
import {
  PAGE,
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectClean,
  expectRouted,
  expectTyped,
  makeThemeProject,
  manualConfig,
  oneReport,
  only,
  pageHtml,
  rawText,
  withId,
} from './themes-fixture.js';
import {
  elementChildren,
  expectBuiltInShell,
  expectCleanBesidesHeading,
  indexOfElement,
  isCharset,
  isPolicy,
  policySources,
  reached,
  restrictiveSources,
  shellConfig as config,
  single,
  themeLink,
} from './themes-shell-support.js';

const REQ = '<bf-req>{{body}}</bf-req>\n';
const SHELL_RAN = '__bfShellRan';

function noBackslashInUrls(html: string): void {
  const doc = parseHtml(html);
  for (const element of descendants(doc)) {
    for (const name of ['href', 'src']) expect(attr(element, name) ?? '', `${element.tag} ${name}`).not.toContain('\\');
  }
}

function embeddedIndex(html: string): Record<string, unknown> {
  const scripts = byTag(html, 'script').filter((script) => attr(script, 'type') === 'application/json');
  const indexes = scripts.map((script) => JSON.parse(rawText(script)) as Record<string, unknown>);
  const holding = indexes.filter((index) => Object.hasOwn(index, 'k5my'));
  expect(holding, 'JSON index scripts listing k5my').toHaveLength(1);
  return holding[0] ?? {};
}

describe('Page shell', () => {
  it('004-S02-T1.1 «Shell wraps every page»', async () => {
    // Test 004-S02-T1.1 «Shell wraps every page»: Build exits 0 with no warnings or errors; in the parsed HTML of beautifact/docs/docs/spec.html, <body> holds <wa-page> containing <main> with a non-empty data-route attribute, and <main> holds <bf-req id="k5my" data-type="req" data-variant="default" data-route="k5my"><h3>Login</h3><p>Users sign in with $&amp; and $' tokens.</p></bf-req> (literal $& and $' preserved, no {{page.content}} left in the HTML); <title> text is Auth Spec; the page embeds a <script type="application/json"> index listing k5my; bf status reports no stale pages right after build and lists beautifact/docs/docs/spec.html as stale after docs/spec.md is edited.
    const project = makeThemeProject(config('docs'), {
      'beautifact/themes/docs/theme.html':
        '<!doctype html><html><head><title>{{page.title}}</title></head><body><wa-page>{{page.content}}</wa-page></body></html>',
      'beautifact/themes/docs/req/default.html': '<bf-req><h3>{{title}}</h3>{{body}}</bf-req>',
      [SPEC]: `# Auth Spec

### Login
<!-- bf:req k5my -->
Users sign in with $& and $' tokens.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectCleanBesidesHeading(result.report, 'Auth Spec');
    const doc = parseHtml(html);
    const body = single(doc, 'body');
    const waPage = only(childTag(body, 'wa-page'), 'wa-page in body');
    const main = single(waPage, 'main');
    expect(contains(waPage, main)).toBe(true);
    expectRouted(main);
    const req = withId(main, 'k5my');
    expect(req.tag).toBe('bf-req');
    expectTyped(req, 'req', 'default');
    expect(attr(req, 'data-route')).toBe('k5my');
    expect(textOf(only(childTag(req, 'h3'), 'h3'))).toBe('Login');
    expect(textOf(only(childTag(req, 'p'), 'p'))).toBe("Users sign in with $& and $' tokens.");
    expect(html).toMatch(/Users sign in with \$&amp; and \$(?:'|&#39;) tokens\./);
    expect(html).not.toContain('{{page.content}}');
    expect(html).not.toContain('{{page.title}}');
    expect(textOf(single(doc, 'title'))).toBe('Auth Spec');
    expect(Object.keys(embeddedIndex(html))).toContain('k5my');
    expect((await status({ root: project.root })).stale, 'stale pages right after build').toEqual([]);
    project.write(SPEC, `${project.text(SPEC) ?? ''}\nAn edit after the build.\n`);
    expect((await status({ root: project.root })).stale, 'stale pages after the edit').toEqual([{ source: SPEC, page: PAGE }]);
  });

  it('004-S02-T1.2 «Shell wraps every page»', async () => {
    // Test 004-S02-T1.2 «Shell wraps every page»: Build exits 0 with no warnings or errors; in the parsed HTML of beautifact/docs/docs/spec.html, a <head> element holds <meta charset="utf-8">, <wa-page> holds <header>docs/spec.md</header> (fallback artifact title) and <main> with a non-empty data-route containing <bf-req data-type="req" data-variant="default" ...><p>No H1 heading.</p></bf-req>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html':
        '<body><wa-page><header>{{page.title}}</header>{{page.content}}</wa-page></body>',
      'beautifact/themes/default/req/default.html': '<bf-req>{{body}}</bf-req>',
      [SPEC]: `<!-- bf:req -->
No H1 heading.
`,
    });

    const result = await buildSpec(project);
    const doc = parseHtml(pageHtml(project));

    expectClean(result.report);
    const head = single(doc, 'head');
    expect(elementChildren(head).some(isCharset), 'head holds <meta charset="utf-8">').toBe(true);
    const waPage = single(doc, 'wa-page');
    expect(textOf(only(childTag(waPage, 'header'), 'header'))).toBe('docs/spec.md');
    const main = only(childTag(waPage, 'main'), 'main in wa-page');
    expectRouted(main);
    const req = single(main, 'bf-req');
    expectTyped(req, 'req', 'default');
    expect(textOf(only(childTag(req, 'p'), 'p'))).toBe('No H1 heading.');
  });

  it('004-S02-T1.3 «Shell wraps every page»', async () => {
    // Test 004-S02-T1.3 «Shell wraps every page»: Build exits 0; in beautifact/docs/docs/spec.html, <title> and <h1> contain the escaped title text (Auth & <script>alert(1)</script> "v1") with no <script> injected inside <head> or <header>, <header> has decoded data-title equal to Auth & <script>alert(1)</script> "v1" with quotes escaped in raw HTML and no injected attribute, the only programs in the page are the event script and then the shell's own <script>globalThis.__bfShellRan = true</script>, and in the build process globalThis.__bfShellRan stays undefined.
    const title = 'Auth & <script>alert(1)</script> "v1"';
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/theme.html':
        '<!doctype html><html><head><title>{{page.title}}</title></head><body><header data-title="{{page.title}}"><h1>{{page.title}}</h1></header><wa-page>{{page.content}}</wa-page><script>globalThis.__bfShellRan = true</script></body></html>',
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: `# ${title}

<!-- bf:req -->
Safe body.
`,
    });
    Reflect.deleteProperty(globalThis, SHELL_RAN);

    await buildSpec(project);
    const html = pageHtml(project);

    expect(Object.hasOwn(globalThis, SHELL_RAN), 'build ran the shell script').toBe(false);
    const doc = parseHtml(html);
    const head = single(doc, 'head');
    const header = single(doc, 'header');
    expect(textOf(single(head, 'title'))).toBe(title);
    expect(textOf(only(childTag(header, 'h1'), 'h1 in header'))).toBe(title);
    expect(byTag(head, 'script').filter((script) => rawText(script).includes('alert(1)')), 'injected scripts in head').toEqual([]);
    expect(byTag(header, 'script'), 'scripts in header').toEqual([]);
    expect(attr(header, 'data-title')).toBe(title);
    expect([...header.attrs.keys()], 'header attributes').toEqual(['data-title']);
    const rawAttribute = /<header\b[^>]*\bdata-title="([^"]*)"/i.exec(html)?.[1];
    expect(rawAttribute, 'raw data-title value').toBeTypeOf('string');
    expect(rawAttribute ?? '').not.toMatch(/[<>"]/);
    expect(decodeEntities(rawAttribute ?? '')).toBe(title);
    const programs = byTag(doc, 'script').filter((script) => attr(script, 'type') !== 'application/json');
    expect(
      programs.map((script) => (definesBeautifactOn(doc, script) ? 'event script' : rawText(script))),
      'scripts in the page',
    ).toEqual(['event script', 'globalThis.__bfShellRan = true']);
  });

  it('004-S02-T2.1 «Paths per page»', async () => {
    // Test 004-S02-T2.1 «Paths per page»: Build exits 0 with no warnings; in beautifact/docs/a.html, the stylesheet href is ../themes/default/assets/theme.css, the script src is ../node_modules/pkg/index.js, and the image src is ../themes/default/assets/logo.svg; in beautifact/docs/specs/auth/spec.html, the stylesheet href is ../../../themes/default/assets/theme.css, the script src is ../../../node_modules/pkg/index.js, and the image src is ../../../themes/default/assets/logo.svg; resolved from each page's folder, both pages reach beautifact/themes/default/assets/theme.css, beautifact/node_modules/pkg/index.js, and beautifact/themes/default/assets/logo.svg, and no href or src contains a backslash.
    const project = makeThemeProject(config('default', {}, ['**/*.md']), {
      'beautifact/themes/default/theme.html':
        '<!doctype html><html><head><title>{{page.title}}</title><link rel="stylesheet" href="{{theme.path}}/assets/theme.css"><script type="module" src="{{root}}/node_modules/pkg/index.js"></script></head><body><img src="{{theme.path}}/assets/logo.svg">{{page.content}}</body></html>',
      'beautifact/themes/default/req/default.html': REQ,
      'a.md': '<!-- bf:req -->\nRoot doc.\n',
      'specs/auth/spec.md': '<!-- bf:req -->\nNested doc.\n',
    });

    const result = await build({ root: project.root, files: ['a.md', 'specs/auth/spec.md'] });

    expect(result.ok).toBe(true);
    expectClean(result.report);
    const cases = [
      { source: 'a.md', up: '..' },
      { source: 'specs/auth/spec.md', up: '../../..' },
    ];
    for (const { source, up } of cases) {
      const page = pagePathFor(source);
      const html = project.text(page);
      expect(html, `${page} is written`).toBeTypeOf('string');
      const doc = parseHtml(html ?? '');
      const link = themeLink(single(doc, 'head'));
      const script = only(byTag(doc, 'script').filter((element) => attr(element, 'type') === 'module'), 'module script');
      const image = single(doc, 'img');
      expect(attr(link, 'href'), `${source} stylesheet href`).toBe(`${up}/themes/default/assets/theme.css`);
      expect(attr(script, 'src'), `${source} script src`).toBe(`${up}/node_modules/pkg/index.js`);
      expect(attr(image, 'src'), `${source} image src`).toBe(`${up}/themes/default/assets/logo.svg`);
      expect(reached(page, attr(link, 'href'))).toBe('beautifact/themes/default/assets/theme.css');
      expect(reached(page, attr(script, 'src'))).toBe('beautifact/node_modules/pkg/index.js');
      expect(reached(page, attr(image, 'src'))).toBe('beautifact/themes/default/assets/logo.svg');
      noBackslashInUrls(html ?? '');
    }
  });

  it('004-S02-T2.2 «Paths per page»', async () => {
    // Test 004-S02-T2.2 «Paths per page»: Build exits 0 with no warnings; beautifact/docs/a.html links ../themes/docs/assets/theme.css and ../node_modules/pkg/index.js, and its history snapshot beautifact/history/a.md/v0001.html links ../../themes/docs/assets/theme.css and ../../node_modules/pkg/index.js, so both pages resolve to beautifact/themes/docs/assets/theme.css and beautifact/node_modules/pkg/index.js.
    const project = makeThemeProject(config('docs', {}, ['**/*.md']), {
      'beautifact/themes/docs/theme.html':
        '<!doctype html><html><head><link rel="stylesheet" href="{{theme.path}}/assets/theme.css"><script type="module" src="{{root}}/node_modules/pkg/index.js"></script></head><body>{{page.content}}</body></html>',
      'beautifact/themes/docs/req/default.html': REQ,
      'a.md': '<!-- bf:req -->\nFirst.\n',
    });

    const result = await build({ root: project.root, files: ['a.md'] });

    expect(result.ok).toBe(true);
    expectClean(result.report);
    const cases = [
      { page: 'beautifact/docs/a.html', up: '..' },
      { page: 'beautifact/history/a.md/v0001.html', up: '../..' },
    ];
    for (const { page, up } of cases) {
      const html = project.text(page);
      expect(html, `${page} is written`).toBeTypeOf('string');
      const doc = parseHtml(html ?? '');
      const link = themeLink(single(doc, 'head'));
      const script = only(byTag(doc, 'script').filter((element) => attr(element, 'type') === 'module'), 'module script');
      expect(attr(link, 'href'), `${page} stylesheet href`).toBe(`${up}/themes/docs/assets/theme.css`);
      expect(attr(script, 'src'), `${page} script src`).toBe(`${up}/node_modules/pkg/index.js`);
      expect(reached(page, attr(link, 'href'))).toBe('beautifact/themes/docs/assets/theme.css');
      expect(reached(page, attr(script, 'src'))).toBe('beautifact/node_modules/pkg/index.js');
    }
  });

  it('004-S02-T3.1 «Build head items come first»', async () => {
    // Test 004-S02-T3.1 «Build head items come first»: Build exits 0 with no warnings; in the parsed <head> of beautifact/docs/docs/spec.html, <meta charset="utf-8">, the Content-Security-Policy <meta> (with base sources plus https://cdn.example), <script type="module" src="https://cdn.example/lib.js"></script>, and <link rel="stylesheet" href="../../assets/extra.css"> appear in document order BEFORE the shell's <link rel="stylesheet" href="../../themes/default/assets/theme.css"> and <title>, and the policy comes before every asset tag.
    const project = makeThemeProject(
      config('default', { trustedSources: ['https://cdn.example'], assets: ['https://cdn.example/lib.js', 'assets/extra.css'] }),
      {
        'beautifact/themes/default/theme.html':
          '<!doctype html><html><head data-shell="1"><link rel="stylesheet" href="{{theme.path}}/assets/theme.css"><title>{{page.title}}</title></head><body>{{page.content}}</body></html>',
        'beautifact/themes/default/req/default.html': REQ,
        [SPEC]: '<!-- bf:req -->\nHead order.\n',
      },
    );

    const result = await buildSpec(project);
    const head = single(pageHtml(project), 'head');

    expectClean(result.report);
    const items = elementChildren(head);
    const charset = indexOfElement(items, isCharset, 'charset meta');
    const policy = indexOfElement(items, isPolicy, 'policy meta');
    const library = indexOfElement(
      items,
      (element) => element.tag === 'script' && attr(element, 'type') === 'module' && attr(element, 'src') === 'https://cdn.example/lib.js',
      'config script',
    );
    const extra = indexOfElement(
      items,
      (element) => element.tag === 'link' && attr(element, 'rel') === 'stylesheet' && attr(element, 'href') === '../../assets/extra.css',
      'config stylesheet',
    );
    const shell = indexOfElement(
      items,
      (element) => element.tag === 'link' && attr(element, 'href') === '../../themes/default/assets/theme.css',
      'shell stylesheet',
    );
    const title = indexOfElement(items, (element) => element.tag === 'title', 'title');
    const policyElement = items[policy] as HtmlElement;
    expect(policySources(policyElement)).toEqual(restrictiveSources(['https://cdn.example']));
    const firstAsset = items.findIndex(
      (element) => element.tag === 'script' || (element.tag === 'link' && (attr(element, 'rel') ?? '').toLowerCase() === 'stylesheet'),
    );
    expect(firstAsset, 'an asset tag follows the policy').toBeGreaterThanOrEqual(0);
    expect(policy).toBeLessThan(firstAsset);
    expect(charset).toBeLessThan(policy);
    expect(policy).toBeLessThan(library);
    expect(policy).toBeLessThan(extra);
    expect(library).toBeLessThan(extra);
    expect(extra).toBeLessThan(shell);
    expect(extra).toBeLessThan(title);
    expect(shell).toBeLessThan(title);
  });

  it('004-S02-T3.2 «Build head items come first»', async () => {
    // Test 004-S02-T3.2 «Build head items come first»: Build exits 0 with no warnings; in the parsed <head> of beautifact/docs/docs/spec.html, there is no Content-Security-Policy <meta> tag, and <meta charset="utf-8"> and <script type="module" src="../../assets/start.js"></script> appear before the shell's <link rel="stylesheet" href="../../themes/default/assets/theme.css">.
    const project = makeThemeProject(config('default', { assets: ['assets/start.js'] }), {
      'beautifact/themes/default/theme.html':
        '<!doctype html><html><HEAD><link rel="stylesheet" href="{{theme.path}}/assets/theme.css"></HEAD><body>{{page.content}}</body></html>',
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: '<!-- bf:req -->\nNo CSP.\n',
    });

    const result = await buildSpec(project);
    const doc = parseHtml(pageHtml(project));

    expectClean(result.report);
    const head = single(doc, 'head');
    const items = elementChildren(head);
    expect(descendants(doc).filter(isPolicy), 'policy meta tags').toEqual([]);
    const charset = indexOfElement(items, isCharset, 'charset meta');
    const start = indexOfElement(
      items,
      (element) => element.tag === 'script' && attr(element, 'type') === 'module' && attr(element, 'src') === '../../assets/start.js',
      'config script',
    );
    const shell = indexOfElement(
      items,
      (element) => element.tag === 'link' && attr(element, 'href') === '../../themes/default/assets/theme.css',
      'shell stylesheet',
    );
    expect(charset).toBeLessThan(start);
    expect(start).toBeLessThan(shell);
  });

  it('004-S02-T4.2 «Missing shell»', async () => {
    // Test 004-S02-T4.2 «Missing shell»: Both builds exit 0; each prints exactly one E- report line naming docs and theme.html; in both cases the broken shell is not used (<wa-empty> and <wa-double> absent), and beautifact/docs/docs/spec.html is written with the built-in shell holding <main> with a non-empty data-route and <bf-req data-type="req" data-variant="default" ...><p>Body.</p></bf-req>.
    const shells = [
      { name: 'no placeholder', html: '<!doctype html><html><head></head><body><wa-empty>No slot</wa-empty></body></html>', tag: 'wa-empty' },
      {
        name: 'two placeholders',
        html: '<!doctype html><html><head></head><body><wa-double>{{page.content}}{{page.content}}</wa-double></body></html>',
        tag: 'wa-double',
      },
    ];
    for (const shell of shells) {
      const project = makeThemeProject(config('docs'), {
        'beautifact/themes/docs/theme.html': shell.html,
        'beautifact/themes/docs/req/default.html': REQ,
        [SPEC]: '<!-- bf:req -->\nBody.\n',
      });

      const result = await build({ root: project.root, files: [SPEC] });

      expect(result.ok, `${shell.name}: build exits 0`).toBe(true);
      const errors = result.report.filter((line) => line.startsWith('E-'));
      expect(errors, `${shell.name}: E- lines`).toHaveLength(1);
      oneReport(result.report, 'E-', ['docs', 'theme.html']);
      const html = pageHtml(project);
      expect(html, `${shell.name}: broken shell used`).not.toContain(`<${shell.tag}`);
      expectBuiltInShell(project, PAGE, 'Body.');
    }
  });

  it('004-S02-T4.3 «Missing shell»', async () => {
    // Test 004-S02-T4.3 «Missing shell»: Build exits 0; stdout prints one W-symlink warning line naming theme.html and one E- report line naming default; <wa-evil> does not appear in beautifact/docs/docs/spec.html, and the page is written with the built-in shell holding <main> with a non-empty data-route and <bf-req data-type="req" data-variant="default" ...><p>Safe.</p></bf-req>.
    const project = makeThemeProject(
      manualConfig('default'),
      {
        'beautifact/themes/default/req/default.html': REQ,
        'outside/evil.html': '<!doctype html><html><head></head><body><wa-evil>{{page.content}}</wa-evil></body></html>',
        [SPEC]: '<!-- bf:req -->\nSafe.\n',
      },
      { seedShell: false },
    );
    project.link('beautifact/themes/default/theme.html', project.path('outside/evil.html'));

    const result = await build({ root: project.root, files: [SPEC] });

    expect(result.ok).toBe(true);
    oneReport(result.report, 'W-symlink', ['theme.html']);
    expect(result.report.filter((line) => line.startsWith('E-')), 'E- lines').toHaveLength(1);
    oneReport(result.report, 'E-', ['default']);
    expect(pageHtml(project)).not.toContain('<wa-evil');
    expectBuiltInShell(project, PAGE, 'Safe.');
  });
});
