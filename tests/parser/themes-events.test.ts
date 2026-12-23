import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { attr, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import { eventScripts, runPage } from '../support/page-run.js';
import {
  BUTTON_REQ,
  called,
  calls,
  eventShell,
  expectOneWarning,
  handler,
  onlyElement,
  register,
} from './themes-events-support.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectClean,
  makeThemeProject,
  manualConfig,
  oneIssue,
  only,
  pageHtml,
  rawText,
  withId,
  type ThemeProject,
} from './themes-fixture.js';
import {
  elementChildren,
  indexOfElement,
  isCharset,
  isPolicy,
  shellConfig,
  single,
} from './themes-shell-support.js';

const THEME = 'beautifact/themes/default';
const SHELL = `${THEME}/theme.html`;
const REQ = `${THEME}/req/default.html`;
const ONE_BLOCK = '<!-- bf:req -->\nBody text.\n';
const HISTORY = 'beautifact/history/docs/spec.md/v0001.html';

/** A manual project on the default theme with one `req` template and the shell scripts. */
function eventProject(template: string, scripts: string[], source = ONE_BLOCK): ThemeProject {
  return makeThemeProject(manualConfig('default'), {
    [SHELL]: eventShell(...scripts),
    [REQ]: template,
    [SPEC]: source,
  });
}

/** Builds `docs/spec.md`, asserts a clean report, and returns the written page. */
async function builtPage(project: ThemeProject): Promise<string> {
  const result = await buildSpec(project);
  expectClean(result.report);
  return pageHtml(project);
}

/** `count` hinted paragraphs, `Block 1.` onward. */
function blocks(count: number): string {
  return Array.from({ length: count }, (_value, index) => `<!-- bf:req -->\nBlock ${String(index + 1)}.\n`).join('\n');
}

function valuesOf(html: string, tag: string, name: string): (string | undefined)[] {
  return byTag(html, tag).map((element) => attr(element, name));
}

/** Every element of the page that has the attribute `name`. */
function holding(html: string, name: string): HtmlElement[] {
  return descendants(parseHtml(html)).filter((element) => element.attrs.has(name));
}

describe('Theme events: handler calls', () => {
  it('004-S06-T1.1 «Handler runs once per click»', async () => {
    // Test 004-S06-T1.1 «Handler runs once per click»: The button has data-on-click="copyLink" and no on:click. copyLink runs once, with that same event object and that button. No console call.
    const html = await builtPage(eventProject(BUTTON_REQ, [register('copyLink')]));

    const written = only(byTag(html, 'button'), 'button');
    expect(attr(written, 'data-on-click')).toBe('copyLink');
    expect(written.attrs.has('on:click')).toBe(false);

    const page = runPage(html);
    const button = onlyElement(page, 'button');
    const event = page.click(button);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink']);
    expect(calls(page)[0]?.event).toBe(event);
    expect(calls(page)[0]?.element).toBe(button);
    expect(page.console).toEqual([]);
  });

  it('004-S06-T1.2 «Handler runs once per click»', async () => {
    // Test 004-S06-T1.2 «Handler runs once per click»: The first click runs only copyLink, once, with the button. The second runs only openCard, once, with the root element.
    const template = '<div on:click="openCard"><button on:click="copyLink"><span><i></i></span></button>{{body}}</div>\n';
    const html = await builtPage(eventProject(template, [register('copyLink', 'openCard')]));

    expect(valuesOf(html, 'div', 'data-on-click')).toEqual(['openCard']);
    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(['copyLink']);

    const page = runPage(html);
    const root = onlyElement(page, 'div');
    const button = onlyElement(page, 'button');
    page.click(onlyElement(page, 'i'));

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink']);
    expect(calls(page)[0]?.element).toBe(button);

    const paragraph = only(
      page.byTag('p').filter((element) => element.textContent === 'Body text.'),
      'block paragraph',
    );
    page.click(paragraph);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink', 'openCard']);
    expect(calls(page)[1]?.element).toBe(root);
  });

  it('004-S06-T1.3 «Handler runs once per click»', async () => {
    // Test 004-S06-T1.3 «Handler runs once per click»: The click runs only openCard, with the root. The change runs only saveValue, with the input.
    const template = '<div on:click="openCard"><input on:change="saveValue">{{body}}</div>\n';
    const html = await builtPage(eventProject(template, [register('openCard', 'saveValue')]));

    expect(valuesOf(html, 'div', 'data-on-click')).toEqual(['openCard']);
    expect(valuesOf(html, 'input', 'data-on-change')).toEqual(['saveValue']);

    const page = runPage(html);
    const root = onlyElement(page, 'div');
    const input = onlyElement(page, 'input');
    page.click(input);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['openCard']);
    expect(calls(page)[0]?.element).toBe(root);

    const change = page.fire(input, 'change', { bubbles: true });

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['openCard', 'saveValue']);
    expect(calls(page)[1]?.event).toBe(change);
    expect(calls(page)[1]?.element).toBe(input);
  });

  it('004-S06-T1.4 «Handler runs once per click»', async () => {
    // Test 004-S06-T1.4 «Handler runs once per click»: showHelp runs once, with that event and the input.
    const html = await builtPage(eventProject('<div><input on:focus="showHelp">{{body}}</div>\n', [register('showHelp')]));

    expect(valuesOf(html, 'input', 'data-on-focus')).toEqual(['showHelp']);

    const page = runPage(html);
    const input = onlyElement(page, 'input');
    const event = page.fire(input, 'focus', { bubbles: false });

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['showHelp']);
    expect(calls(page)[0]?.event).toBe(event);
    expect(calls(page)[0]?.element).toBe(input);
  });

  it('004-S06-T1.5 «Handler runs once per click»', async () => {
    // Test 004-S06-T1.5 «Handler runs once per click»: The page source holds data-on-wa-show="opened" and data-on-bfOpen="opened". opened runs once for each event, with the matching element.
    const template =
      '<div><wa-details on:wa-show="opened">A</wa-details><wa-dialog on:bfOpen="opened">B</wa-dialog>{{body}}</div>\n';
    const html = await builtPage(eventProject(template, [register('opened')]));

    expect(html).toContain('data-on-wa-show="opened"');
    expect(html).toContain('data-on-bfOpen="opened"');

    const page = runPage(html);
    const details = onlyElement(page, 'wa-details');
    const dialog = onlyElement(page, 'wa-dialog');
    const shown = page.fire(details, 'wa-show', { bubbles: true, composed: true });

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['opened']);
    expect(calls(page)[0]?.event).toBe(shown);
    expect(calls(page)[0]?.element).toBe(details);

    const opened = page.fire(dialog, 'bfOpen', { bubbles: true, composed: true });

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['opened', 'opened']);
    expect(calls(page)[1]?.event).toBe(opened);
    expect(calls(page)[1]?.element).toBe(dialog);
  });

  it('004-S06-T1.6 «Handler runs once per click»', async () => {
    // Test 004-S06-T1.6 «Handler runs once per click»: No handler runs, no listener throws, and there is no console call.
    const template = '<div on:click="openCard"><div on:scroll="trackScroll">{{body}}</div></div>\n';
    const html = await builtPage(eventProject(template, [register('openCard', 'trackScroll')]));

    expect(eventScripts(parseHtml(html)), 'event scripts').toHaveLength(1);
    expect(holding(html, 'data-on-click'), 'elements with data-on-click').toHaveLength(1);
    expect(holding(html, 'data-on-scroll'), 'elements with data-on-scroll').toHaveLength(1);

    const page = runPage(html);
    const outside = only(
      page.byTag('p').filter((element) => element.textContent === 'Foot.'),
      'shell paragraph',
    );
    page.click(outside);
    page.fire(page.document, 'scroll', { bubbles: true });

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual([]);
    expect(page.console).toEqual([]);

    // The listeners are there: the same event on an element inside the block runs its handler.
    page.click(
      only(
        page.byTag('p').filter((element) => element.textContent === 'Body text.'),
        'block paragraph',
      ),
    );

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['openCard']);
  });

  it('004-S06-T1.7 «Handler runs once per click»', async () => {
    // Test 004-S06-T1.7 «Handler runs once per click»: Each handler runs once, with its own button. The second call did not remove copyLink.
    const template = '<div><button on:click="copyLink">Copy</button><button on:click="openMenu">Menu</button>{{body}}</div>\n';
    const html = await builtPage(eventProject(template, [register('copyLink'), register('openMenu')]));

    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(['copyLink', 'openMenu']);

    const page = runPage(html);
    const [copy, menu] = page.byTag('button');
    page.click(copy!);
    page.click(menu!);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink', 'openMenu']);
    expect(calls(page)[0]?.element).toBe(copy);
    expect(calls(page)[1]?.element).toBe(menu);
    expect(page.console).toEqual([]);
  });
});

describe('Theme events: the on: attribute in templates', () => {
  it('004-S06-T2.1 «Handler runs once per click»', async () => {
    // Test 004-S06-T2.1 «Handler runs once per click»: The text, the title value, and the script string still read on:click="go". Every loop button has data-on-click="go". Only the $live block's link has it. No element has an on:click attribute.
    const template = [
      '<article>',
      '<p>on:click="go"</p>',
      `<span title='on:click="go"'>Hint</span>`,
      `<script>window.sample = 'on:click="go"';</script>`,
      '{{#each items}}<button on:click="go">{{item}}</button>{{/each}}',
      '<a href="#" {{#if $live}}on:click="go"{{/if}}>Live</a>',
      '{{body}}',
      '</article>',
      '',
    ].join('\n');
    const source = '<!-- bf:req a1b2 $live -->\n- One\n- Two\n\n<!-- bf:req c3d4 -->\n- Three\n- Four\n';
    const project = makeThemeProject(manualConfig('default'), { [REQ]: template, [SPEC]: source });

    const html = await builtPage(project);

    expect(valuesOf(html, 'button', 'data-on-click'), 'loop buttons').toEqual(['go', 'go', 'go', 'go']);
    for (const id of ['a1b2', 'c3d4']) {
      const block = withId(html, id);
      expect(textOf(only(childTag(block, 'p'), 'template paragraph'))).toBe('on:click="go"');
      expect(attr(only(childTag(block, 'span'), 'span'), 'title')).toBe('on:click="go"');
      expect(rawText(only(childTag(block, 'script'), 'script'))).toBe(`window.sample = 'on:click="go"';`);
    }
    expect(attr(only(childTag(withId(html, 'a1b2'), 'a'), 'link'), 'data-on-click')).toBe('go');
    expect(attr(only(childTag(withId(html, 'c3d4'), 'a'), 'link'), 'data-on-click')).toBeUndefined();
    expect(holding(html, 'on:click'), 'elements with on:click').toEqual([]);
  });

  it('004-S06-T2.2 «Handler runs once per click»', async () => {
    // Test 004-S06-T2.2 «Handler runs once per click»: Build exits 0. Exactly one E- line per variation names its file and line 2. All five blocks render through default.html.
    const variations = {
      spaced: 'on:click="do it"',
      blank: 'on:click=""',
      novalue: 'on:click',
      digit: 'on:1x="go"',
      unnamed: 'on:="go"',
    };
    const files: Record<string, string> = { [REQ]: '<section>{{body}}</section>\n' };
    for (const [name, attribute] of Object.entries(variations)) {
      files[`${THEME}/req/${name}.html`] = `<article>\n<button ${attribute}>Go</button>\n{{body}}\n</article>\n`;
    }
    files[SPEC] = Object.keys(variations)
      .map((name) => `<!-- bf:req/${name} -->\nText ${name}.\n`)
      .join('\n');
    const project = makeThemeProject(manualConfig('default'), files);

    const result = await build({ root: project.root, files: [SPEC] });

    expect(result.ok, 'build exits 0').toBe(true);
    for (const name of Object.keys(variations)) oneIssue(result.report, `${name}.html`, 2);
    expect(result.report.filter((line) => line.startsWith('E-')), 'E- lines').toHaveLength(5);
    const main = single(pageHtml(project), 'main');
    expect(childTag(main, 'section').map((section) => textOf(section))).toEqual(
      Object.keys(variations).map((name) => `Text ${name}.`),
    );
    expect(byTag(main, 'button')).toEqual([]);
  });

  it('004-S06-T2.3 «Unknown handler»', async () => {
    // Test 004-S06-T2.3 «Unknown handler»: The first two buttons run copyLink and openMenu. The third value stays inside data-on-click, adds no onclick attribute, runs no handler, and its click gives one console.warn.
    const template = '<article><button on:click="{{$action = copyLink}}">Go</button>{{body}}</article>\n';
    const source = [
      '<!-- bf:req a1b2 -->',
      'First.',
      '',
      '<!-- bf:req c3d4 $action:openMenu -->',
      'Second.',
      '',
      String.raw`<!-- bf:req e5f6 $action:"x\" onclick=\"evil()" -->`,
      'Third.',
      '',
    ].join('\n');
    const html = await builtPage(eventProject(template, [register('copyLink', 'openMenu')], source));

    const hostile = 'x" onclick="evil()';
    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(['copyLink', 'openMenu', hostile]);
    expect(holding(html, 'onclick'), 'elements with onclick').toEqual([]);
    expect(html).not.toContain('onclick="evil');

    const page = runPage(html);
    const [first, second, third] = page.byTag('button');
    page.click(first!);
    page.click(second!);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink', 'openMenu']);
    expect(calls(page)[0]?.element).toBe(first);
    expect(calls(page)[1]?.element).toBe(second);
    expect(page.console).toEqual([]);

    page.click(third!);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink', 'openMenu']);
    expect(page.console.map((call) => call.method)).toEqual(['warn']);
    expect(page.console[0]?.text).toContain(hostile);
  });

  it('004-S06-T2.4 «Unknown handler»', async () => {
    // Test 004-S06-T2.4 «Unknown handler»: Build exits 0 with no report line about missing or theme.js. The bytes of theme.js are unchanged.
    const themeScript = `${THEME}/assets/theme.js`;
    const project = makeThemeProject(manualConfig('default'), {
      [SHELL]:
        '<!doctype html><html><head><script src="{{theme.path}}/assets/theme.js"></script></head><body>{{page.content}}</body></html>',
      [REQ]: '<article><button on:click="missing">Go</button>{{body}}</article>\n',
      [themeScript]: 'function ( {{ this is not JavaScript\n',
      [SPEC]: ONE_BLOCK,
    });
    const before = project.bytes(themeScript);

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expect(eventScripts(parseHtml(html)), 'event scripts').toHaveLength(1);
    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(['missing']);
    expect(result.report.filter((line) => line.includes('missing') || line.includes('theme.js'))).toEqual([]);
    expectClean(result.report);
    expect(project.bytes(themeScript)).toEqual(before);
  });
});

describe('Theme events: the event script on the page', () => {
  it('004-S06-T3.1 «Handler runs once per click»', async () => {
    // Test 004-S06-T3.1 «Handler runs once per click»: The page has exactly one event script. It is inline, with no src, async, defer, or type="module". Head order: charset, policy, event script, lib.js, extra.css, shell link, shell script.
    const project = makeThemeProject(
      shellConfig('default', {
        trustedSources: ['https://cdn.example'],
        assets: ['https://cdn.example/lib.js', 'assets/extra.css'],
      }),
      {
        [SHELL]:
          '<!doctype html><html><head><link rel="stylesheet" href="{{theme.path}}/assets/theme.css"><script>window.shellRan = true;</script></head><body>{{page.content}}</body></html>',
        [REQ]: BUTTON_REQ,
        [SPEC]: ONE_BLOCK,
      },
    );

    const doc = parseHtml(await builtPage(project));

    const found = eventScripts(doc);
    expect(found, 'event scripts').toHaveLength(1);
    const eventScript = found[0]!;
    for (const name of ['src', 'async', 'defer']) expect(eventScript.attrs.has(name), name).toBe(false);
    expect((attr(eventScript, 'type') ?? '').toLowerCase()).not.toBe('module');

    const items = elementChildren(single(doc, 'head'));
    const order = [
      indexOfElement(items, isCharset, 'charset meta'),
      indexOfElement(items, isPolicy, 'policy meta'),
      indexOfElement(items, (element) => element === eventScript, 'event script in head'),
      indexOfElement(items, (element) => attr(element, 'src') === 'https://cdn.example/lib.js', 'lib.js'),
      indexOfElement(items, (element) => attr(element, 'href') === '../../assets/extra.css', 'extra.css'),
      indexOfElement(items, (element) => (attr(element, 'href') ?? '').endsWith('/assets/theme.css'), 'shell link'),
      indexOfElement(
        items,
        (element) => element.tag === 'script' && rawText(element) === 'window.shellRan = true;',
        'shell script',
      ),
    ];
    expect(order, 'head order').toEqual([...order].sort((a, b) => a - b));
  });

  it('004-S06-T3.2 «Handler runs once per click»', async () => {
    // Test 004-S06-T3.2 «Handler runs once per click»: In every case, the page under beautifact/docs/ and its history page each hold exactly one event script, in head, before any other script. Existing report lines about the missing shell or theme are allowed.
    const template = '<article>{{body}}</article>\n';
    const assets = { assets: ['assets/start.js'] };
    const cases = [
      {
        name: 'normal shell',
        theme: 'default',
        files: { [SHELL]: eventShell('window.shellRan = true;'), [REQ]: template },
        seedShell: true,
      },
      {
        name: 'shell with no head',
        theme: 'default',
        files: {
          [SHELL]: '<!doctype html><html><body>{{page.content}}<script>window.shellRan = true;</script></body></html>',
          [REQ]: template,
        },
        seedShell: true,
      },
      { name: 'no theme.html', theme: 'default', files: { [REQ]: template }, seedShell: false },
      { name: 'no theme folder', theme: 'ghost', files: {}, seedShell: false },
    ];

    for (const { name, theme, files, seedShell } of cases) {
      const project = makeThemeProject(shellConfig(theme, assets), { ...files, [SPEC]: ONE_BLOCK }, { seedShell });

      await buildSpec(project);

      for (const path of [`beautifact/docs/${SPEC.replace(/\.md$/, '.html')}`, HISTORY]) {
        const html = project.text(path);
        expect(html, `${name}: ${path} is written`).toBeTypeOf('string');
        const doc = parseHtml(html ?? '');
        const found = eventScripts(doc);
        expect(found, `${name}: event scripts in ${path}`).toHaveLength(1);
        expect(elementChildren(single(doc, 'head')), `${name}: event script in head of ${path}`).toContain(found[0]);
        expect(byTag(doc, 'script')[0], `${name}: first script of ${path}`).toBe(found[0]);
      }
    }
  });
});

describe('Theme events: shared handlers', () => {
  it('004-S06-T4.1 «Many blocks share one handler»', async () => {
    // Test 004-S06-T4.1 «Many blocks share one handler»: The page source holds the text of the copyLink function once. It runs ten times, each time with the button that was clicked.
    const html = await builtPage(eventProject(BUTTON_REQ, [register('copyLink')], blocks(10)));

    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(Array<string>(10).fill('copyLink'));
    expect(html.split(handler('copyLink')), 'copies of copyLink').toHaveLength(2);

    const page = runPage(html);
    const buttons = page.byTag('button');
    expect(buttons).toHaveLength(10);
    for (const button of buttons) page.click(button);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(Array<string>(10).fill('copyLink'));
    calls(page).forEach((call, index) => {
      expect(call.element, `call ${String(index + 1)}`).toBe(buttons[index]);
    });
  });

  it('004-S06-T4.2 «Many blocks share one handler»', async () => {
    // Test 004-S06-T4.2 «Many blocks share one handler»: The document has exactly one click listener and one change listener. No element and no window has a click or change listener.
    const template = '<article><button on:click="copyLink">Copy</button><input on:change="saveValue">{{body}}</article>\n';
    const html = await builtPage(eventProject(template, [`${register('copyLink')}\n${register('saveValue')}`], blocks(10)));

    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(Array<string>(10).fill('copyLink'));
    expect(valuesOf(html, 'input', 'data-on-change')).toEqual(Array<string>(10).fill('saveValue'));

    const page = runPage(html);
    page.click(page.byTag('button')[9]!);
    page.fire(page.byTag('input')[9]!, 'change', { bubbles: true });

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink', 'saveValue']);
    expect(page.documentListeners('click'), 'document click listeners').toBe(1);
    expect(page.documentListeners('change'), 'document change listeners').toBe(1);
    expect(
      page.added.filter((entry) => entry.target !== 'document' && (entry.type === 'click' || entry.type === 'change')),
      'listeners on elements or the window',
    ).toEqual([]);
    for (const element of [...page.byTag('button'), ...page.byTag('input'), ...page.byTag('article')]) {
      expect(element.count('click') + element.count('change'), `${element.localName} listeners`).toBe(0);
    }
    expect([page.window.onclick, page.window.onchange], 'window on* properties').toEqual([undefined, undefined]);
  });
});

describe('Theme events: unknown handlers', () => {
  it('004-S06-T5.1 «Unknown handler»', async () => {
    // Test 004-S06-T5.1 «Unknown handler»: The first click gives exactly one console.warn, whose text names missing, and no listener throws. The second click runs copyLink once and adds no console call. The text is beautifact: no handler named "missing".
    const template = '<article><button on:click="missing">Missing</button><button on:click="copyLink">Copy</button>{{body}}</article>\n';
    const html = await builtPage(eventProject(template, [register('copyLink')]));

    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(['missing', 'copyLink']);

    const page = runPage(html);
    const [missing, copy] = page.byTag('button');
    expect(page.console).toEqual([]);
    page.click(missing!);

    expect(page.errors).toEqual([]);
    expectOneWarning(page, 'missing');
    expect(page.console[0]?.text).toBe('beautifact: no handler named "missing"');
    expect(called(page)).toEqual([]);

    page.click(copy!);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink']);
    expect(page.console).toHaveLength(1);
  });

  it('004-S06-T5.2 «Unknown handler»', async () => {
    // Test 004-S06-T5.2 «Unknown handler»: Each click gives exactly one console.warn that names its handler. Nothing else runs, and no listener throws.
    const template = '<article><button on:click="constructor">A</button><button on:click="toString">B</button>{{body}}</article>\n';
    const html = await builtPage(eventProject(template, [register('copyLink')]));

    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(['constructor', 'toString']);

    const page = runPage(html);
    const [first, second] = page.byTag('button');
    page.click(first!);

    expect(page.errors).toEqual([]);
    expectOneWarning(page, 'constructor');

    page.click(second!);

    expect(page.errors).toEqual([]);
    expectOneWarning(page, 'toString', 1);
    expect(called(page)).toEqual([]);
  });

  it('004-S06-T5.3 «Unknown handler»', async () => {
    // Test 004-S06-T5.3 «Unknown handler»: The first click gives one console.warn that names copyLink. The second click runs copyLink once and adds no warning.
    const later = `window.calls = [];\n${handler('copyLink')}`;
    const html = await builtPage(eventProject(BUTTON_REQ, [later]));

    expect(valuesOf(html, 'button', 'data-on-click')).toEqual(['copyLink']);

    const page = runPage(html);
    const button = onlyElement(page, 'button');
    page.click(button);

    expect(page.errors).toEqual([]);
    expectOneWarning(page, 'copyLink');
    expect(called(page)).toEqual([]);

    page.run('beautifact.on({ copyLink });');
    page.click(button);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink']);
    expect(calls(page)[0]?.element).toBe(button);
    expect(page.console).toHaveLength(1);
  });
});
