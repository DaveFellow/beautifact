import { describe, expect, it } from 'vitest';
import { attr, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectClean,
  expectTyped,
  makeThemeProject,
  only,
  pageHtml,
  rawText,
} from './themes-fixture.js';
import {
  elementChildren,
  expectCleanBesidesHeading,
  indexOfElement,
  isCharset,
  isPolicy,
  policySources,
  restrictiveSources,
  shellConfig,
  single,
} from './themes-shell-support.js';

const REQ = '<bf-req>{{body}}</bf-req>\n';
const LIBRARY = 'https://cdn.example/lib.js';
const PAYLOAD = '</script><script>alert(1)</script>';
const THEME_CSS = '../../themes/default/assets/theme.css';

const HEAD_CONFIG = { trustedSources: ['https://cdn.example'], assets: [LIBRARY] };

/** The raw slice from `open` to the next `close`. Asserts both markers exist. */
function sliceBetween(html: string, open: string, close: string): string {
  const start = html.indexOf(open);
  expect(start, open).toBeGreaterThanOrEqual(0);
  const from = start + open.length;
  const end = html.indexOf(close, from);
  expect(end, close).toBeGreaterThanOrEqual(from);
  return html.slice(from, end);
}

/** Charset, the Content-Security-Policy meta, and the config script, in that order. */
function expectBuildHead(items: HtmlElement[]): void {
  const charset = indexOfElement(items, isCharset, 'charset meta');
  const policy = indexOfElement(items, isPolicy, 'policy meta');
  const library = indexOfElement(
    items,
    (element) => element.tag === 'script' && attr(element, 'type') === 'module' && attr(element, 'src') === LIBRARY,
    'config script',
  );
  const policyElement = items[policy];
  expect(policyElement, 'policy meta').toBeDefined();
  expect(policySources(policyElement as HtmlElement)).toEqual(restrictiveSources(['https://cdn.example']));
  expect(charset).toBeLessThan(policy);
  expect(policy).toBeLessThan(library);
}

describe('Page shell mutation gaps', () => {
  it('004-S02-T1.4 «Shell wraps every page»', async () => {
    // Test 004-S02-T1.4 «Shell wraps every page»: Build exits 0 with no warnings or errors; beautifact/docs/docs/spec.html uses the shell, holds <head> with <meta charset="utf-8">, <main> with <bf-req><p>Leading slot.</p></bf-req>, and <footer>tail</footer>.
    const project = makeThemeProject(shellConfig('default'), {
      'beautifact/themes/default/theme.html': '{{page.content}}<footer>tail</footer>',
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: '<!-- bf:req -->\nLeading slot.\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const doc = parseHtml(html);

    expectClean(result.report);
    expect(html.startsWith('<head>'), 'shell starting at offset 0 still gets a head first').toBe(true);
    expect(elementChildren(doc).map((element) => element.tag)).toEqual(['head', 'main', 'script', 'footer']);
    expect(elementChildren(single(doc, 'head')).some(isCharset), 'head holds <meta charset="utf-8">').toBe(true);
    const req = single(single(doc, 'main'), 'bf-req');
    expectTyped(req, 'req', 'default');
    expect(textOf(only(childTag(req, 'p'), 'p'))).toBe('Leading slot.');
    expect(textOf(single(doc, 'footer'))).toBe('tail');
    expect(html).not.toContain('{{page.content}}');
  });

  it('004-S02-T1.5 «Shell wraps every page»', async () => {
    // Test 004-S02-T1.5 «Shell wraps every page»: Build exits 0 with no theme warnings or errors; <title> text in beautifact/docs/docs/spec.html is docs/spec.md (not Overview or Login).
    const project = makeThemeProject(shellConfig('default'), {
      'beautifact/themes/default/theme.html':
        '<!doctype html><html><head><title>{{page.title}}</title></head><body>{{page.content}}</body></html>',
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: `## Overview

### Login
<!-- bf:req -->
No H1.
`,
    });

    const result = await buildSpec(project);
    const doc = parseHtml(pageHtml(project));

    expectCleanBesidesHeading(result.report, 'Overview');
    expect(textOf(single(doc, 'title'))).toBe('docs/spec.md');
  });

  it('004-S02-T1.6 «Shell wraps every page»', async () => {
    // Test 004-S02-T1.6 «Shell wraps every page»: Build exits 0; raw HTML escapes < in <script type="application/json" id="bf-index"> as \u003c with no extra <script> element injected (the page holds two, the event script and the JSON index), and parsing that JSON script preserves the exact </script><script>alert(1)</script> text for k5my.
    const project = makeThemeProject(shellConfig('default'), {
      'beautifact/themes/default/theme.html':
        '<!doctype html><html><head><title>{{page.title}}</title></head><body>{{page.content}}</body></html>',
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: `### Check ${PAYLOAD}
<!-- bf:req k5my -->
Body.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    expect(byTag(html, 'script'), 'script elements').toHaveLength(2);
    const body = sliceBetween(html, '<script type="application/json" id="bf-index">', '</script>');
    expect(body).toContain('\\u003c');
    expect(body).not.toContain('<');
    const parsed = JSON.parse(body) as Record<string, { title?: string }>;
    expect(parsed.k5my?.title).toContain(PAYLOAD);
  });

  it('004-S02-T3.4 «Build head items come first»', async () => {
    // Test 004-S02-T3.4 «Build head items come first»: Build exits 0 with no warnings; <meta charset="utf-8">, the Content-Security-Policy <meta>, and the config <script src="https://cdn.example/lib.js"> appear before the shell's <style>, before the decoy <script>, and before the shell's stylesheet <link>, and none of them are injected into the comment, <style>, <script>, <head-bar>, <head_bar>, or data-shell attribute.
    const project = makeThemeProject(shellConfig('default', HEAD_CONFIG), {
      'beautifact/themes/default/theme.html':
        '<!doctype html>\n<!-- <head> -->\n<html data-note="a>b">\n<style>/* <head> */</style>\n<script>const decoy = "<head>";</script>\n<head-bar></head-bar>\n<head_bar></head_bar>\n</head>\n<head\n  data-shell="a>b"><link rel="stylesheet" href="{{theme.path}}/assets/theme.css"></head><body>{{page.content}}</body></html>',
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: '<!-- bf:req -->\nSafe head.\n',
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);
    const doc = parseHtml(html);
    const items = descendants(doc);

    expectClean(result.report);
    expect(sliceBetween(html, '<!--', '-->')).toBe(' <head> ');
    expect(sliceBetween(html, '<style>', '</style>')).toBe('/* <head> */');
    expect(html).toContain('<script>const decoy = "<head>";</script>');
    expect(sliceBetween(html, '<head-bar>', '</head-bar>')).toBe('');
    expect(sliceBetween(html, '<head_bar>', '</head_bar>')).toBe('');
    expect(html).toContain('data-note="a>b">');
    expect(html).toContain('data-shell="a>b">');
    expect(attr(single(doc, 'html'), 'data-note')).toBe('a>b');
    expectBuildHead(items);
    const library = indexOfElement(
      items,
      (element) => element.tag === 'script' && attr(element, 'src') === LIBRARY,
      'config script',
    );
    const shell = indexOfElement(
      items,
      (element) => element.tag === 'link' && attr(element, 'rel') === 'stylesheet' && attr(element, 'href') === THEME_CSS,
      'shell stylesheet',
    );
    const style = indexOfElement(items, (element) => element.tag === 'style', 'shell style');
    const decoy = indexOfElement(
      items,
      (element) => element.tag === 'script' && rawText(element) === 'const decoy = "<head>";',
      'decoy script',
    );
    expect(library).toBeLessThan(style);
    expect(library).toBeLessThan(decoy);
    expect(library).toBeLessThan(shell);
  });

  it('004-S02-T3.5 «Build head items come first»', async () => {
    // Test 004-S02-T3.5 «Build head items come first»: Both builds exit 0 with no warnings; in both outputs <!doctype html> remains first, followed by a <head> element containing <meta charset="utf-8">, the Content-Security-Policy <meta>, and the config <script> (placed inside <html> before <body> in case 1, and before <wa-page> in case 2).
    const shells = [
      {
        name: 'before body',
        html: '<!doctype html><html><body><wa-page>{{page.content}}</wa-page></body></html>',
      },
      {
        name: 'before wa-page',
        html: '<!doctype html><wa-page>{{page.content}}</wa-page>',
      },
    ];
    for (const shell of shells) {
      const project = makeThemeProject(shellConfig('default', HEAD_CONFIG), {
        'beautifact/themes/default/theme.html': shell.html,
        'beautifact/themes/default/req/default.html': REQ,
        [SPEC]: '<!-- bf:req -->\nNo head.\n',
      });

      const result = await buildSpec(project);
      const html = pageHtml(project);
      const doc = parseHtml(html);
      const head = single(doc, 'head');

      expect(result.ok, `${shell.name}: build exits 0`).toBe(true);
      expectClean(result.report);
      expectBuildHead(elementChildren(head));
      if (shell.name === 'before body') {
        expect(html.startsWith('<!doctype html><html><head>'), `${shell.name}: doctype stays first`).toBe(true);
        const htmlEl = single(doc, 'html');
        expect(elementChildren(htmlEl).map((element) => element.tag), `${shell.name}: head before body`).toEqual(['head', 'body']);
        expect(elementChildren(single(htmlEl, 'body')).map((element) => element.tag)).toEqual(['wa-page']);
      } else {
        expect(html.startsWith('<!doctype html><head>'), `${shell.name}: doctype stays first`).toBe(true);
        expect(elementChildren(doc).map((element) => element.tag), `${shell.name}: head before wa-page`).toEqual(['head', 'wa-page']);
      }
    }
  });
});
