import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import { pagePathFor } from '../support/project.js';
import {
  byTag,
  childTag,
  expectRouted,
  expectTyped,
  makeThemeProject,
  oneReport,
  only,
  withId,
} from '../parser/themes-fixture.js';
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
  shellConfig,
  single,
} from '../parser/themes-shell-support.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const REQ_WITH_TITLE = '<bf-req><h3>{{title}}</h3>{{body}}</bf-req>\n';

const A_MD = '# Top\n\n### First\n<!-- bf:req a1b2 -->\nOne.\n';
const SPEC_MD = '# Auth\n\n### Login\n<!-- bf:req k5my -->\nTwo.\n';

function lines(stdout: string): string[] {
  return stdout.split(/\r?\n/).filter((line) => line !== '');
}

describe('Page shell through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('004-S02-T3.3 «Build head items come first»', () => {
    // Test 004-S02-T3.3 «Build head items come first»: Exit code 0, stdout clean (no E-/W-/fixed: lines), stderr empty, both source files byte-identical; in beautifact/docs/a.html and beautifact/docs/specs/auth/spec.html, <wa-page> wraps <main> (with a non-empty data-route) holding the rendered <bf-req>, <title> holds Top and Auth respectively, the charset, CSP <meta>, and https://cdn.example/lib.js <script> come before the shell's stylesheet <link>, and the shell links resolve to beautifact/themes/docs/assets/theme.css (../themes/docs/assets/theme.css vs ../../../themes/docs/assets/theme.css) and beautifact/node_modules/pkg/index.js (../node_modules/pkg/index.js vs ../../../node_modules/pkg/index.js).
    const project = makeThemeProject(
      shellConfig('docs', { trustedSources: ['https://cdn.example'], assets: ['https://cdn.example/lib.js'] }, ['**/*.md']),
      {
        'beautifact/themes/docs/theme.html':
          '<!doctype html><html><head><link rel="stylesheet" href="{{theme.path}}/assets/theme.css"><script type="module" src="{{root}}/node_modules/pkg/index.js"></script><title>{{page.title}}</title></head><body><wa-page>{{page.content}}</wa-page></body></html>',
        'beautifact/themes/docs/req/default.html': REQ_WITH_TITLE,
        'a.md': A_MD,
        'specs/auth/spec.md': SPEC_MD,
      },
    );
    const before = { a: project.bytes('a.md'), spec: project.bytes('specs/auth/spec.md') };

    const run = runBf(command, project.root, ['build', 'a.md', 'specs/auth/spec.md']);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expectCleanBesidesHeading(lines(run.stdout), 'Top', 'Auth');
    expect(project.bytes('a.md')).toEqual(before.a);
    expect(project.bytes('specs/auth/spec.md')).toEqual(before.spec);
    const cases = [
      { source: 'a.md', id: 'a1b2', title: 'Top', heading: 'First', text: 'One.', up: '..' },
      { source: 'specs/auth/spec.md', id: 'k5my', title: 'Auth', heading: 'Login', text: 'Two.', up: '../../..' },
    ];
    for (const { source, id, title, heading, text, up } of cases) {
      const page = pagePathFor(source);
      const html = project.text(page);
      expect(html, `${page} is written`).toBeTypeOf('string');
      const doc = parseHtml(html ?? '');
      const waPage = single(doc, 'wa-page');
      const main = only(childTag(waPage, 'main'), `main in wa-page of ${page}`);
      expectRouted(main);
      const req = withId(main, id);
      expect(req.tag).toBe('bf-req');
      expectTyped(req, 'req', 'default');
      expect(textOf(only(childTag(req, 'h3'), 'h3'))).toBe(heading);
      expect(textOf(only(childTag(req, 'p'), 'p'))).toBe(text);
      expect(textOf(single(doc, 'title'))).toBe(title);
      expect(html ?? '').not.toContain('{{page.content}}');
      const items = elementChildren(single(doc, 'head'));
      const charset = indexOfElement(items, isCharset, `${page} charset meta`);
      const policy = indexOfElement(items, isPolicy, `${page} policy meta`);
      const library = indexOfElement(
        items,
        (element: HtmlElement) => element.tag === 'script' && attr(element, 'src') === 'https://cdn.example/lib.js',
        `${page} config script`,
      );
      const stylesheet = indexOfElement(
        items,
        (element: HtmlElement) => element.tag === 'link' && (attr(element, 'href') ?? '').endsWith('/assets/theme.css'),
        `${page} shell stylesheet`,
      );
      const shellScript = indexOfElement(
        items,
        (element: HtmlElement) => element.tag === 'script' && (attr(element, 'src') ?? '').endsWith('/node_modules/pkg/index.js'),
        `${page} shell script`,
      );
      expect(policySources(items[policy] as HtmlElement)).toEqual(restrictiveSources(['https://cdn.example']));
      expect(charset).toBeLessThan(policy);
      expect(policy).toBeLessThan(library);
      expect(library).toBeLessThan(stylesheet);
      expect(library).toBeLessThan(shellScript);
      const link = items[stylesheet] as HtmlElement;
      const script = items[shellScript] as HtmlElement;
      expect(attr(link, 'href')).toBe(`${up}/themes/docs/assets/theme.css`);
      expect(attr(script, 'src')).toBe(`${up}/node_modules/pkg/index.js`);
      expect(reached(page, attr(link, 'href'))).toBe('beautifact/themes/docs/assets/theme.css');
      expect(reached(page, attr(script, 'src'))).toBe('beautifact/node_modules/pkg/index.js');
      expect(byTag(doc, 'wa-page')).toHaveLength(1);
    }
  });

  it('004-S02-T4.1 «Missing shell»', () => {
    // Test 004-S02-T4.1 «Missing shell»: Exit code 0, stderr empty, both source files byte-identical; stdout prints exactly one E- report line naming docs (not repeated per file); both beautifact/docs/a.html and beautifact/docs/b.html are written with the built-in shell (<!doctype html>, <meta charset="utf-8">, <main> with a non-empty data-route) holding <bf-req data-type="req" data-variant="default" ...> with <p>Alpha.</p> and <p>Beta.</p>.
    const project = makeThemeProject(
      shellConfig('docs', {}, ['*.md']),
      {
        'beautifact/themes/docs/req/default.html': '<bf-req>{{body}}</bf-req>\n',
        'a.md': '<!-- bf:req -->\nAlpha.\n',
        'b.md': '<!-- bf:req -->\nBeta.\n',
      },
      { seedShell: false },
    );
    const before = { a: project.bytes('a.md'), b: project.bytes('b.md') };

    const run = runBf(command, project.root, ['build', 'a.md', 'b.md']);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(project.bytes('a.md')).toEqual(before.a);
    expect(project.bytes('b.md')).toEqual(before.b);
    const printed = lines(run.stdout);
    expect(printed.filter((line) => line.startsWith('E-')), 'E- lines').toHaveLength(1);
    oneReport(printed, 'E-', ['docs']);
    expectBuiltInShell(project, 'beautifact/docs/a.html', 'Alpha.');
    expectBuiltInShell(project, 'beautifact/docs/b.html', 'Beta.');
  });
});
