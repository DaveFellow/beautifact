import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import {
  browserPage,
  isCharsetMeta,
  isEventScript,
  isPolicyMeta,
  type BrowserElement,
  type BrowserPage,
} from '../support/browser-page.js';
import { expectBuildItemsBefore } from '../support/page-head.js';
import { runPage } from '../support/page-run.js';
import { pagePathFor } from '../support/project.js';
import { BUTTON_REQ, called, onlyElement, register } from './themes-events-support.js';
import { SPEC, buildSpec, makeThemeProject, oneReport, only, pageHtml } from './themes-fixture.js';
import { reached, shellConfig } from './themes-shell-support.js';

const LIBRARY = 'https://cdn.example/lib.js';
const CONFIG = shellConfig('default', { trustedSources: ['https://cdn.example'], assets: [LIBRARY] });
const TITLE = '<title>{{page.title}}</title>';
const HEAD = `<head>${TITLE}</head>`;
const BODY = '<body>{{page.content}}</body>';
const HANDLER = `<script>\n${register('copyLink')}\n</script>`;

const isHandlerScript = (element: BrowserElement): boolean => element.tag === 'script' && element.text.includes('beautifact.on(');

/** Builds `docs/spec.md`, one `req` block with a button, through `shell`. */
async function builtWith(shell: string): Promise<{ report: string[]; html: string }> {
  const project = makeThemeProject(CONFIG, {
    'beautifact/themes/default/theme.html': shell,
    'beautifact/themes/default/req/default.html': BUTTON_REQ,
    [SPEC]: '<!-- bf:req -->\nBody.\n',
  });
  const result = await buildSpec(project);
  return { report: result.report, html: pageHtml(project) };
}

function expectOneClickRunsCopyLink(html: string, label: string): void {
  const page = runPage(html);
  page.click(onlyElement(page, 'button'));
  expect(page.errors, `${label}: page errors`).toEqual([]);
  expect(called(page), label).toEqual(['copyLink']);
}

function count(page: BrowserPage, test: (element: BrowserElement) => boolean): number {
  return page.all.filter(test).length;
}

describe('Build head items before an early shell element', () => {
  it('008-S03-T3.2 «Script before the head»', async () => {
    // Test 008-S03-T3.2 «Script before the head»: the same order in the browser head; `copyLink` runs once per click; the page starts with the doctype; `parse5` reads mode `no-quirks`.
    const shells = [
      { name: 'before body with no head', shell: `<!doctype html><html>${HANDLER}${BODY}</html>` },
      { name: 'before html', shell: `<!doctype html>${HANDLER}<html>${HEAD}${BODY}</html>` },
    ];
    for (const { name, shell } of shells) {
      const { html } = await builtWith(shell);
      const page = browserPage(html);

      expectBuildItemsBefore(page, LIBRARY, isHandlerScript, name);
      expectOneClickRunsCopyLink(html, name);
      expect(html.startsWith('<!doctype html>'), `${name}: the doctype stays first`).toBe(true);
      expect(page.mode, name).toBe('no-quirks');
    }
  });

  it('008-S03-T3.3 «Build head items come first»', async () => {
    // Test 008-S03-T3.3 «Build head items come first»: all build head items come before that element, in the browser head; the element and the shell's `<title>` are on the page once.
    const isStylesheet = (element: BrowserElement): boolean => element.tag === 'link' && element.attrs.get('href') === 'early.css';
    const elements: { markup: string; test: (element: BrowserElement) => boolean }[] = [
      { markup: '<style>.early {}</style>', test: (element) => element.tag === 'style' && element.text === '.early {}' },
      { markup: '<link rel="stylesheet" href="early.css">', test: isStylesheet },
      { markup: "<LINK REL='StyleSheet' HREF='early.css'>", test: isStylesheet },
      { markup: '<SCRIPT src="early.js"></SCRIPT>', test: (element) => element.tag === 'script' && element.attrs.get('src') === 'early.js' },
    ];
    for (const { markup, test } of elements) {
      const shells = [
        { name: `${markup} before head`, shell: `<!doctype html><html>${markup}${HEAD}${BODY}</html>` },
        { name: `${markup} with no head`, shell: `<!doctype html><html>${markup}${TITLE}${BODY}</html>` },
      ];
      for (const { name, shell } of shells) {
        const { html } = await builtWith(shell);
        const page = browserPage(html);

        expectBuildItemsBefore(page, LIBRARY, test, name);
        expect(count(page, test), `${name}: the element is on the page once`).toBe(1);
        expect(count(page, (element) => element.tag === 'title'), `${name}: the title is on the page once`).toBe(1);
      }
    }
  });

  it('008-S03-T3.4 «Script before the head»', async () => {
    // Test 008-S03-T3.4 «Script before the head»: the policy and the other build head items are in the browser head, before `wa-bar` and the script.
    const early = '<wa-bar></wa-bar><script>window.early = 1;</script>';
    const shells = [
      { name: 'with a head', shell: `<!doctype html><html>${early}${HEAD}${BODY}</html>` },
      { name: 'with no head', shell: `<!doctype html><html>${early}${BODY}</html>` },
    ];
    for (const { name, shell } of shells) {
      const { html } = await builtWith(shell);
      const page = browserPage(html);

      expectBuildItemsBefore(page, LIBRARY, (element) => element.tag === 'wa-bar', `${name}, wa-bar`);
      expectBuildItemsBefore(
        page,
        LIBRARY,
        (element) => element.tag === 'script' && element.text === 'window.early = 1;',
        `${name}, script`,
      );
    }
  });

  it('008-S03-T3.5 «Build head items come first»', async () => {
    // Test 008-S03-T3.5 «Build head items come first»: the build head items are right after `<head data-shell="1">`, and everything before it is unchanged.
    const before = '<!-- <script></script> --><html data-note="<script>"><head data-shell="1">';

    const { html } = await builtWith(`${before}${TITLE}</head>${BODY}</html>`);
    const head = browserPage(html).head.children;

    expect(html.startsWith(`${before}<meta charset="utf-8">`), html.slice(0, 200)).toBe(true);
    expect(head[0] !== undefined && isCharsetMeta(head[0]), 'charset first').toBe(true);
    expect(head[1] !== undefined && isPolicyMeta(head[1]), 'policy second').toBe(true);
    expect(head[2] !== undefined && isEventScript(head[2]), 'event script third').toBe(true);
    expect(head[3]?.attrs.get('src'), 'config asset fourth').toBe(LIBRARY);
  });

  it('008-S03-T3.6 «Shell wraps every page»', async () => {
    // Test 008-S03-T3.6 «Shell wraps every page»: the browser body holds `wa-page`, which holds one `main` with the block; the policy, the charset, and the event script are on the page once each.
    const { html } = await builtWith(
      `<!doctype html><html>${HANDLER}${HEAD}<body><wa-page>{{page.content}}</wa-page></body></html>`,
    );
    const page = browserPage(html);

    const waPage = only(page.body.children.filter((child) => child.tag === 'wa-page'), 'wa-page in the body');
    const main = only(waPage.children.filter((child) => child.tag === 'main'), 'main in wa-page');
    expect(main.children.filter((child) => child.attrs.get('data-type') === 'req')).toHaveLength(1);
    expect(count(page, isPolicyMeta), 'policy').toBe(1);
    expect(count(page, isCharsetMeta), 'charset').toBe(1);
    expect(count(page, isEventScript), 'event script').toBe(1);
  });

  it('008-S03-T3.7 «Paths per page»', async () => {
    // Test 008-S03-T3.7 «Paths per page»: on both pages, all three addresses resolve to the same files under `beautifact/`, and the asset comes before `early.js`.
    const sources = ['a.md', 'specs/auth/spec.md'];
    const project = makeThemeProject(shellConfig('default', { assets: ['assets/start.js'] }, ['**/*.md']), {
      'beautifact/themes/default/theme.html': `<!doctype html><html><script src="{{root}}/early.js"></script><head><link rel="stylesheet" href="{{theme.path}}/assets/theme.css">${TITLE}</head>${BODY}</html>`,
      'beautifact/themes/default/req/default.html': BUTTON_REQ,
      'a.md': '<!-- bf:req -->\nOne.\n',
      'specs/auth/spec.md': '<!-- bf:req -->\nTwo.\n',
    });

    const result = await build({ root: project.root, files: sources });

    expect(result.ok).toBe(true);
    for (const source of sources) {
      const path = pagePathFor(source);
      const all = browserPage(project.text(path) ?? '').all;
      const asset = all.findIndex((element) => (element.attrs.get('src') ?? '').endsWith('start.js'));
      const early = all.findIndex((element) => (element.attrs.get('src') ?? '').endsWith('early.js'));
      const sheet = all.find((element) => (element.attrs.get('href') ?? '').endsWith('theme.css'));

      expect(reached(path, all[asset]?.attrs.get('src'))).toBe('beautifact/assets/start.js');
      expect(reached(path, all[early]?.attrs.get('src'))).toBe('beautifact/early.js');
      expect(reached(path, sheet?.attrs.get('href'))).toBe('beautifact/themes/default/assets/theme.css');
      expect(asset, `${path}: the asset comes before early.js`).toBeLessThan(early);
    }
  });

  it('008-S03-T3.8 «Missing shell»', async () => {
    // Test 008-S03-T3.8 «Missing shell»: one `E-` line names the theme; the page uses the built-in shell, without that script, and its head holds the policy and the event script.
    const { report, html } = await builtWith(
      '<!doctype html><html><script>window.shellMarker = 1;</script><head></head><body></body></html>',
    );
    const page = browserPage(html);

    oneReport(report, 'E-', ['default']);
    expect(html).not.toContain('shellMarker');
    expect(page.body.children.filter((child) => child.tag === 'main')).toHaveLength(1);
    expect(page.head.children.filter(isPolicyMeta)).toHaveLength(1);
    expect(page.head.children.filter(isEventScript)).toHaveLength(1);
  });
});
