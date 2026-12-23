import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { attr, descendants, parseHtml, textOf } from '../support/html.js';
import { runPage } from '../support/page-run.js';
import { called, calls, eventShell, register } from './themes-events-support.js';
import {
  SPEC,
  byTag,
  childTag,
  expectNoPrefix,
  makeThemeProject,
  manualConfig,
  oneIssue,
  pageHtml,
} from './themes-fixture.js';
import { single } from './themes-shell-support.js';

const THEME = 'beautifact/themes/default';

describe('Theme events: handler values without double quotes', () => {
  it('004-S06-T2.5 «Handler runs once per click»', async () => {
    // Test 004-S06-T2.5 «Handler runs once per click»: One E- line, naming the third file and line 2, and that block uses default.html. The other two have data-on-click="copyLink", the second keeps class="card", and each click runs copyLink once with its own button. No on:click attribute and no console call.
    const source = ['single', 'bare', 'barebad'].map((name) => `<!-- bf:req/${name} -->\nText ${name}.\n`).join('\n');
    const project = makeThemeProject(manualConfig('default'), {
      [`${THEME}/theme.html`]: eventShell(register('copyLink')),
      [`${THEME}/req/default.html`]: '<section>{{body}}</section>\n',
      [`${THEME}/req/single.html`]: "<div><button on:click='copyLink'>Go</button>{{body}}</div>\n",
      [`${THEME}/req/bare.html`]: '<div><button on:click=copyLink class="card">Go</button>{{body}}</div>\n',
      [`${THEME}/req/barebad.html`]: '<article>\n<button on:click=do_it>Go</button>\n{{body}}\n</article>\n',
      [SPEC]: source,
    });

    const result = await build({ root: project.root, files: [SPEC] });

    expect(result.ok, 'build exits 0').toBe(true);
    oneIssue(result.report, 'barebad.html', 2);
    expect(
      result.report.filter((line) => line.startsWith('E-')),
      'E- lines',
    ).toHaveLength(1);
    expectNoPrefix(result.report, 'W-');

    const html = pageHtml(project);
    const main = single(html, 'main');
    expect(
      childTag(main, 'section').map((section) => textOf(section)),
      'blocks through default.html',
    ).toEqual(['Text barebad.']);
    expect(byTag(main, 'article'), 'barebad.html is not used').toEqual([]);

    const written = byTag(main, 'button');
    expect(written.map((button) => attr(button, 'data-on-click'))).toEqual(['copyLink', 'copyLink']);
    expect(attr(written[1]!, 'class')).toBe('card');
    expect(
      descendants(parseHtml(html)).filter((element) => element.attrs.has('on:click')),
      'elements with on:click',
    ).toEqual([]);

    const page = runPage(html);
    const buttons = page.byTag('button');
    expect(buttons).toHaveLength(2);
    for (const button of buttons) page.click(button);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink', 'copyLink']);
    expect(calls(page)[0]?.element).toBe(buttons[0]);
    expect(calls(page)[1]?.element).toBe(buttons[1]);
    expect(page.console).toEqual([]);
  });
});
