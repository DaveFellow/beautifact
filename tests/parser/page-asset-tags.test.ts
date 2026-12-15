import { describe, expect, it } from 'vitest';
import { attr, type HtmlElement } from '../support/html.js';
import {
  assetProject,
  attributesOf,
  buildAll,
  buildLogin,
  expectSameLines,
  headAssetTags,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  SIGNUP_PAGE,
} from '../support/page-assets.js';
import { namesWord } from '../support/split-run.js';

describe('Page asset tags', () => {
  it('003-S02-T1.1 «String entries load a library»', async () => {
    // Test 003-S02-T1.1 «String entries load a library»: on both pages, when parsed: the `head` holds exactly two asset tags; the first is a `link` whose only attributes are `rel="stylesheet"` and `href="https://cdn.example/theme.css"`; the second is a `script` whose only attributes are `type="module"` and `src="https://cdn.example/lib.js"`, with no text; the output has the same lines as the fresh copy's output, and the command exits with code 0
    const { project } = assetProject({ assets: ['https://cdn.example/theme.css', 'https://cdn.example/lib.js'] });
    const { project: fresh } = assetProject({});

    const run = await buildAll(project);
    const freshRun = await buildAll(fresh);

    for (const source of ['docs/login.md', 'docs/signup.md']) {
      const tags = headAssetTags(project.page(source));
      expect(tags.map(label), `asset tags in the head of ${source}`).toEqual([
        'link https://cdn.example/theme.css',
        'script https://cdn.example/lib.js',
      ]);
      const [link, script] = tags as [HtmlElement, HtmlElement];
      expect(attributesOf(link)).toEqual({ rel: 'stylesheet', href: 'https://cdn.example/theme.css' });
      expect(attributesOf(script)).toEqual({ type: 'module', src: 'https://cdn.example/lib.js' });
      expect(script.children, 'the script has no text').toEqual([]);
    }
    expectSameLines(run, freshRun);
    expect(run.code).toBe(0);
  });

  it('003-S02-T1.2 «String entries load a library»', async () => {
    // Test 003-S02-T1.2 «String entries load a library»: when the page is parsed: the asset tags in the `head`, in document order, are: the `script` for `lib.js`, the `link` for `theme.css`, then the `script` for `extra.mjs`; both scripts have `type="module"`, and the `link` has `rel="stylesheet"`; the output has the same lines as the fresh copy's output
    const { project } = assetProject({
      assets: ['https://cdn.example/lib.js', 'https://cdn.example/theme.css', 'https://cdn.example/extra.mjs'],
    });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const tags = headAssetTags(project.page());
    expect(tags.map(label)).toEqual([
      'script https://cdn.example/lib.js',
      'link https://cdn.example/theme.css',
      'script https://cdn.example/extra.mjs',
    ]);
    const [first, link, last] = tags as [HtmlElement, HtmlElement, HtmlElement];
    expect(attr(first, 'type')).toBe('module');
    expect(attr(last, 'type')).toBe('module');
    expect(attr(link, 'rel')).toBe('stylesheet');
    expectSameLines(run, freshRun);
  });

  it('003-S02-T1.3 «String entries load a library»', async () => {
    // Test 003-S02-T1.3 «String entries load a library»: when the page is parsed, the page has no `link` element and no `script` element with a `src`; no output line names `assets`; the page is written, and the command exits with code 0
    for (const fields of [{}, { assets: [] }]) {
      const { project } = assetProject(fields);

      const run = await buildLogin(project);

      expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written (${JSON.stringify(fields)})`).toBeDefined();
      expect(pageAssetTags(project.page()).map(label), `asset tags (${JSON.stringify(fields)})`).toEqual([]);
      expect(run.lines.filter((line) => namesWord(line, 'assets'))).toEqual([]);
      expect(run.code).toBe(0);
    }
  });

  it('003-S02-T1.4 «String entries load a library»', async () => {
    // Test 003-S02-T1.4 «String entries load a library»: both pages hold the same three asset tags, in that order; `a.css` is a `link` with `rel="stylesheet"`, and `b.js` and `c.mjs` are each a `script` with `type="module"`; the output has the same lines as the fresh copy's output
    const { project } = assetProject({
      assets: ['https://cdn.example/a.css', 'https://cdn.example/b.js', 'https://cdn.example/c.mjs'],
    });
    const { project: fresh } = assetProject({});

    const run = await buildAll(project);
    const freshRun = await buildAll(fresh);

    expect(project.bytes(SIGNUP_PAGE), `${SIGNUP_PAGE} is written`).toBeDefined();
    for (const source of ['docs/login.md', 'docs/signup.md']) {
      const tags = headAssetTags(project.page(source));
      expect(tags.map(label), `asset tags of ${source}`).toEqual([
        'link https://cdn.example/a.css',
        'script https://cdn.example/b.js',
        'script https://cdn.example/c.mjs',
      ]);
      const [css, js, mjs] = tags as [HtmlElement, HtmlElement, HtmlElement];
      expect(attr(css, 'rel')).toBe('stylesheet');
      expect(attr(js, 'type')).toBe('module');
      expect(attr(mjs, 'type')).toBe('module');
    }
    expectSameLines(run, freshRun);
  });
});

describe('Object asset entries', () => {
  it('003-S02-T2.1 «Object entry keeps its keys»', async () => {
    // Test 003-S02-T2.1 «Object entry keeps its keys»: when the page is parsed: the `head` holds one `script` whose only attributes are `src="https://cdn.example/legacy.js"`, `type="text/javascript"`, and `defer`; `defer` has an empty value; the page has no element with `type="module"`; the output has the same lines as the fresh copy's output
    const { project } = assetProject({
      assets: [{ src: 'https://cdn.example/legacy.js', type: 'text/javascript', defer: true }],
    });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    const tags = headAssetTags(page);
    expect(tags.map(label)).toEqual(['script https://cdn.example/legacy.js']);
    expect(attributesOf(tags[0] as HtmlElement)).toEqual({
      src: 'https://cdn.example/legacy.js',
      type: 'text/javascript',
      defer: '',
    });
    expect(page.withAttr('type', 'module').map(label)).toEqual([]);
    expectSameLines(run, freshRun);
  });

  it('003-S02-T2.2 «Object entry keeps its keys»', async () => {
    // Test 003-S02-T2.2 «Object entry keeps its keys»: when the page is parsed, the `head` holds one `link` with exactly those 7 attributes and values; that `link` has `rel="preload"`, and the page has no element with `rel="stylesheet"`; the output has the same lines as the fresh copy's output
    const entry = {
      href: 'https://cdn.example/inter.woff2',
      rel: 'preload',
      as: 'font',
      crossorigin: 'anonymous',
      integrity: 'sha384-abc',
      'data-theme': 'dark',
      'aria-hidden': 'true',
    };
    const { project } = assetProject({ assets: [entry] });
    const { project: fresh } = assetProject({});

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    const tags = headAssetTags(page);
    expect(tags.map(label)).toEqual(['link https://cdn.example/inter.woff2']);
    const link = tags[0] as HtmlElement;
    expect(attributesOf(link)).toEqual(entry);
    expect(attr(link, 'rel')).toBe('preload');
    expect(page.withAttr('rel', 'stylesheet').map(label)).toEqual([]);
    expectSameLines(run, freshRun);
  });

  it('003-S02-T2.3 «Object entry fills a missing default»', async () => {
    // Test 003-S02-T2.3 «Object entry fills a missing default»: when the page is parsed: the first asset tag is a `script` whose only attributes are `src="https://cdn.example/lib.js"` and `type="module"`; the second asset tag is a `link` whose only attributes are `href="https://cdn.example/theme.css"` and `rel="stylesheet"`
    const { project } = assetProject({
      assets: [{ src: 'https://cdn.example/lib.js' }, { href: 'https://cdn.example/theme.css' }],
    });

    await buildLogin(project);

    const tags = pageAssetTags(project.page());
    expect(tags.map(label)).toEqual(['script https://cdn.example/lib.js', 'link https://cdn.example/theme.css']);
    const [script, link] = tags as [HtmlElement, HtmlElement];
    expect(attributesOf(script)).toEqual({ src: 'https://cdn.example/lib.js', type: 'module' });
    expect(attributesOf(link)).toEqual({ href: 'https://cdn.example/theme.css', rel: 'stylesheet' });
  });

  it('003-S02-T2.4 «Object entry keeps its keys»', async () => {
    // Test 003-S02-T2.4 «Object entry keeps its keys»: when the page is parsed: the `script` for `lib.js` has the attribute `nomodule` with an empty value; it has no `async` attribute; it has `type="module"`
    const { project } = assetProject({
      assets: [{ src: 'https://cdn.example/lib.js', async: false, nomodule: true }],
    });

    await buildLogin(project);

    const scripts = pageAssetTags(project.page()).filter((element) => element.tag === 'script');
    expect(scripts.map(label)).toEqual(['script https://cdn.example/lib.js']);
    const script = scripts[0] as HtmlElement;
    expect(attr(script, 'nomodule')).toBe('');
    expect(script.attrs.has('async'), 'the script has no async attribute').toBe(false);
    expect(attr(script, 'type')).toBe('module');
  });

  it('003-S02-T2.5 «Object entry keeps its keys»', async () => {
    // Test 003-S02-T2.5 «Object entry keeps its keys»: when the page is parsed: the `script` for `lib.js` has `data-x` equal to `a"><script>go()</script>` exactly; it has `title` equal to `Tom & 'Jerry' <b>` exactly; the page has as many `script` elements as the fresh copy's page, and no `b` element
    const { project } = assetProject({
      assets: [{ src: 'https://cdn.example/lib.js', 'data-x': 'a"><script>go()</script>', title: "Tom & 'Jerry' <b>" }],
    });
    const { project: fresh } = assetProject({ assets: [{ src: 'https://cdn.example/lib.js' }] });

    await buildLogin(project);
    await buildLogin(fresh);

    const page = project.page();
    const scripts = page
      .elements()
      .filter((element) => element.tag === 'script' && attr(element, 'src') === 'https://cdn.example/lib.js');
    expect(scripts, 'the script for lib.js').toHaveLength(1);
    const script = scripts[0] as HtmlElement;
    expect(attr(script, 'data-x')).toBe('a"><script>go()</script>');
    expect(attr(script, 'title')).toBe("Tom & 'Jerry' <b>");
    const scriptCount = (elements: HtmlElement[]): number => elements.filter((element) => element.tag === 'script').length;
    expect(scriptCount(page.elements())).toBe(scriptCount(fresh.page().elements()));
    expect(page.elements().filter((element) => element.tag === 'b')).toEqual([]);
  });
});
