// Mutation and audit gaps of change 008, slice 3 «Page output». They pin behavior that already exists.
import { describe, expect, it } from 'vitest';
import { browserPage, type BrowserElement } from '../support/browser-page.js';
import { expectBuildItemsBefore } from '../support/page-head.js';
import { expectLimitLine, historyFiles, limitLines } from '../support/page-size.js';
import { BUTTON_REQ, register } from './themes-events-support.js';
import { PAGE, SPEC, buildSpec, makeThemeProject, manualConfig, pageHtml, type ThemeProject } from './themes-fixture.js';
import { shellConfig } from './themes-shell-support.js';

const LIBRARY = 'https://cdn.example/lib.js';
const CONFIG = shellConfig('default', { trustedSources: ['https://cdn.example'], assets: [LIBRARY] });
const TITLE = '<title>{{page.title}}</title>';
const HEAD = `<head>${TITLE}</head>`;
const MARKED_HEAD = `<head data-shell="1">${TITLE}</head>`;
const BODY = '<body>{{page.content}}</body>';
const HANDLER = `<script>\n${register('copyLink')}\n</script>`;
const CHARSET = '<meta charset="utf-8">';

const isHandlerScript = (element: BrowserElement): boolean => element.tag === 'script' && element.text.includes('beautifact.on(');
const isTitle = (element: BrowserElement): boolean => element.tag === 'title';
const isLink =
  (rel: string) =>
  (element: BrowserElement): boolean =>
    element.tag === 'link' && element.attrs.get('rel') === rel;

/** Builds `docs/spec.md`, one `req` block with a button, through `shell`. */
async function builtWith(shell: string): Promise<string> {
  const project = makeThemeProject(CONFIG, {
    'beautifact/themes/default/theme.html': shell,
    'beautifact/themes/default/req/default.html': BUTTON_REQ,
    [SPEC]: '<!-- bf:req -->\nBody.\n',
  });
  await buildSpec(project);
  return pageHtml(project);
}

/** 1,000,000 bytes of text. */
const MEGABYTE = `${'x'.repeat(99)}\n`.repeat(10_000);

/** `notes` closed `note` blocks, then a `req` block whose `$size` is not a plain CSS value. */
function heavyProject(notes: number): ThemeProject {
  const note = `<!-- bf:note -->\n${MEGABYTE}\n<!-- /bf -->\n\n`;
  return makeThemeProject(manualConfig('default'), {
    'beautifact/themes/default/note/default.html': `<div>${'{{body}}'.repeat(30)}</div>\n`,
    'beautifact/themes/default/req/default.html': '<div style="width: {{$size}}">{{body}}</div>\n',
    [SPEC]: `${note.repeat(notes)}<!-- bf:req $size:"1px; color: red" -->\nShort.\n`,
  });
}

const sizeLines = (report: readonly string[]): string[] => report.filter((line) => line.includes('$size'));

describe('Page output mutation gaps', () => {
  it('008-S03-T1.8 «Theme that multiplies content»', async () => {
    // Test 008-S03-T1.8 «Theme that multiplies content»: control: the page is written, no limit line, one warning line names `$size`. Two notes: exactly one limit line for the source, no page, no history file, and no line names `$size` (the third block was never rendered).
    const control = heavyProject(1);
    const written = await buildSpec(control);

    expect(control.bytes(PAGE) !== undefined, 'control: the page is written').toBe(true);
    expect(limitLines(written.report), 'control: limit lines').toEqual([]);
    expect(sizeLines(written.report), 'control: lines that name $size').toHaveLength(1);
    expect(sizeLines(written.report)[0]?.startsWith('W-'), 'control: it is a warning line').toBe(true);

    const project = heavyProject(2);
    const refused = await buildSpec(project);

    expectLimitLine(refused.report, SPEC);
    expect(project.bytes(PAGE) === undefined, 'no page is written').toBe(true);
    expect(historyFiles(project.root, SPEC), 'no history file').toEqual([]);
    expect(sizeLines(refused.report), 'lines that name $size').toEqual([]);
  }, 120_000);

  it('008-S03-T3.9 «Script before the head»', async () => {
    // Test 008-S03-T3.9 «Script before the head»: in all four, the browser head holds the build head items in order. In (a) and (b) they come before the script. In (c) and (d) `<meta charset="utf-8">` directly follows `<head data-shell="1">` and the comment is unchanged.
    const early = [
      { name: '(a)', comment: '<!-->' },
      { name: '(b)', comment: '<!--->' },
    ];
    for (const { name, comment } of early) {
      const html = await builtWith(`<!doctype html>${comment}${HANDLER}<!-- x -->${HEAD}${BODY}`);

      expectBuildItemsBefore(browserPage(html), LIBRARY, isHandlerScript, name);
    }

    const commented = [
      { name: '(c)', comment: '<!--!><head>-->' },
      { name: '(d)', comment: '<!---!><head>-->' },
    ];
    for (const { name, comment } of commented) {
      const html = await builtWith(`<!doctype html>${comment}${MARKED_HEAD}${BODY}`);

      expectBuildItemsBefore(browserPage(html), LIBRARY, isTitle, name);
      expect(html.startsWith(`<!doctype html>${comment}<head data-shell="1">${CHARSET}`), `${name}: ${html.slice(0, 200)}`).toBe(true);
    }
  });

  it('008-S03-T3.10 «Script before the head»', async () => {
    // Test 008-S03-T3.10 «Script before the head»: every build ends and the browser head holds the build head items in order. In (a) and (g) the meta directly follows `<head data-shell="1">`. In (b) the items come before the `br`, in (c) and (d) before the script, in (e) before the `p`, and for each link before that `link`.
    const cases: {
      name: string;
      before: string;
      head: string;
      target: (element: BrowserElement) => boolean;
    }[] = [
      { name: '(a)', before: '</p title="><head>">', head: MARKED_HEAD, target: isTitle },
      { name: '(b)', before: '</br>', head: HEAD, target: (element) => element.tag === 'br' },
      { name: '(c)', before: `</ x>${HANDLER}`, head: HEAD, target: isHandlerScript },
      { name: '(d)', before: `</>${HANDLER}`, head: HEAD, target: isHandlerScript },
      { name: '(e)', before: '<p></p>', head: HEAD, target: (element) => element.tag === 'p' && element.text === '' },
      { name: '(f)', before: '<3', head: HEAD, target: isTitle },
      { name: '(g)', before: '<noframes><head></noframes>', head: MARKED_HEAD, target: isTitle },
      { name: 'preload link', before: '<link rel="preload" href="early.js" as="script">', head: HEAD, target: isLink('preload') },
      { name: 'modulepreload link', before: '<link rel="modulepreload" href="early.js">', head: HEAD, target: isLink('modulepreload') },
      { name: 'icon link', before: '<link rel="icon" href="early.png">', head: HEAD, target: isLink('icon') },
    ];
    for (const { name, before, head, target } of cases) {
      const html = await builtWith(`<!doctype html>${before}${head}${BODY}`);

      expectBuildItemsBefore(browserPage(html), LIBRARY, target, name);
      if (head === MARKED_HEAD) {
        expect(html.startsWith(`<!doctype html>${before}<head data-shell="1">${CHARSET}`), `${name}: ${html.slice(0, 200)}`).toBe(true);
      }
    }
  });

  it('008-S03-T3.11 «Build head items come first»', async () => {
    // Test 008-S03-T3.11 «Build head items come first»: both builds end; the raw page holds the shell's own text up to and including `<head data-shell="1">` unchanged, and the charset meta follows directly. For the XML shell, parse5 reads mode `no-quirks`.
    const shells = [
      { name: 'byte order mark', before: '\uFEFF<!doctype html><html><head data-shell="1">' },
      { name: 'XML declaration', before: '<?xml version="1.0"?><!doctype html><html><head data-shell="1">' },
    ];
    for (const { name, before } of shells) {
      const html = await builtWith(`${before}${TITLE}</head>${BODY}</html>`);

      expect(html.startsWith(`${before}${CHARSET}`), `${name}: ${JSON.stringify(html.slice(0, 200))}`).toBe(true);
      if (name === 'XML declaration') expect(browserPage(html).mode, name).toBe('no-quirks');
    }
  });

  it('008-S03-T3.12 «Build attributes on the root»', async () => {
    // Test 008-S03-T3.12 «Build attributes on the root»: exactly one `br` element as parse5 reads it, with `class="mark"`, `id="k5my"`, `data-type="req"`; no `</br>` in the raw page.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<br class="mark">\n',
      [SPEC]: '<!-- bf:req k5my -->\nBody.\n',
    });
    await buildSpec(project);
    const html = pageHtml(project);

    const breaks = browserPage(html).all.filter((element) => element.tag === 'br');
    expect(breaks).toHaveLength(1);
    expect(breaks[0]?.attrs.get('class')).toBe('mark');
    expect(breaks[0]?.attrs.get('id')).toBe('k5my');
    expect(breaks[0]?.attrs.get('data-type')).toBe('req');
    expect(html.toLowerCase().includes('</br>'), 'no </br> in the page').toBe(false);
  });
});
