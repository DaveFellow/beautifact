import { existsSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { attr, textOf, type HtmlElement } from '../support/html.js';
import {
  assetProject,
  attributesOf,
  buildLogin,
  headAssetTags,
  label,
  LOGIN_PAGE,
  pageAssetTags,
  scriptsWithSrc,
  type AssetFields,
} from '../support/page-assets.js';
import { Page, pagePathFor, type Project } from '../support/project.js';
import { planConfig } from '../support/open-design.js';
import { runSplit } from '../support/split-run.js';

const A_MD = '## A\n<!-- bf:sec a1b2 -->\n';
const A_MD_SECOND = '## A\n<!-- bf:sec a1b2 -->\nSecond version.\n';
const A_HISTORY = 'beautifact/history/a.md';
const LOGIN_HISTORY_PAGE = 'beautifact/history/docs/login.md/v0001.html';

/** The page written at `path`, relative to the project root. Asserts it exists. */
function pageAt(project: Project, path: string): Page {
  const html = project.text(path);
  expect(html, `page ${path} is written`).toBeTypeOf('string');
  return new Page(html ?? '', planConfig());
}

/** The `file:` URL that `value` reaches, resolved with `new URL` against the `file:` URL of the page at `pagePath`. */
function resolvedFrom(project: Project, pagePath: string, value: string): string {
  return new URL(value, pathToFileURL(project.path(pagePath))).href;
}

/** The history pages (`.html` files) under `folder`, relative to the project root, sorted. */
function historyPages(project: Project, folder: string): string[] {
  const full = project.path(folder);
  if (!existsSync(full)) return [];
  return readdirSync(full)
    .filter((name) => name.endsWith('.html'))
    .sort()
    .map((name) => `${folder}/${name}`);
}

/** The `src` or `href` of an asset tag. */
function pathOf(tag: HtmlElement): string {
  return attr(tag, 'src') ?? attr(tag, 'href') ?? '';
}

describe('History pages reach the same asset', () => {
  it('003-S02-T10.1 «History page reaches the same asset»', async () => {
    // Test 003-S02-T10.1 «History page reaches the same asset»: `beautifact/history/a.md/v0001.html` exists; when that history page is parsed, its `head` holds one `script` whose only attributes are `type="module"` and `src="../../assets/start.js"`; when `beautifact/docs/a.html` is parsed, its `head` holds one `script` whose only attributes are `type="module"` and `src="../assets/start.js"`; each `src`, resolved with `new URL` against the `file:` URL of its own page, is the `file:` URL of `beautifact/assets/start.js`; the command exits with code 0
    const { project } = assetProject({ assets: ['assets/start.js'] }, { 'a.md': A_MD });
    expect(existsSync(project.path('beautifact/history')), 'no history folder before the build').toBe(false);

    const run = await runSplit(project, ['build', 'a.md']);

    expect(existsSync(project.path('beautifact/assets/start.js')), 'beautifact/assets/start.js does not exist').toBe(false);
    const historyPath = `${A_HISTORY}/v0001.html`;
    expect(existsSync(project.path(historyPath)), `${historyPath} exists`).toBe(true);
    const target = pathToFileURL(project.path('beautifact/assets/start.js')).href;

    const historyTags = headAssetTags(pageAt(project, historyPath));
    expect(historyTags.map(label), 'asset tags in the head of the history page').toEqual(['script ../../assets/start.js']);
    expect(attributesOf(historyTags[0]!), 'attributes of the history page script').toEqual({
      type: 'module',
      src: '../../assets/start.js',
    });
    expect(resolvedFrom(project, historyPath, attr(historyTags[0]!, 'src') ?? ''), 'history page src resolved').toBe(target);

    const docsPath = pagePathFor('a.md');
    const docsTags = headAssetTags(project.page('a.md'));
    expect(docsTags.map(label), 'asset tags in the head of beautifact/docs/a.html').toEqual(['script ../assets/start.js']);
    expect(attributesOf(docsTags[0]!), 'attributes of the docs page script').toEqual({
      type: 'module',
      src: '../assets/start.js',
    });
    expect(resolvedFrom(project, docsPath, attr(docsTags[0]!, 'src') ?? ''), 'docs page src resolved').toBe(target);

    expect(run.code).toBe(0);
  });

  it('003-S02-T10.2 «History page reaches the same asset»', async () => {
    // Test 003-S02-T10.2 «History page reaches the same asset»: `beautifact/history/a.md/` holds at least one history page; when each history page there is parsed, it holds exactly one `script` with a `src`, and that `src` is `../../assets/start.js`; no history page there holds `src="../assets/start.js"`; `beautifact/docs/a.html` holds a `script` with `src="../assets/start.js"`, and its text holds «Second version.»
    const { project } = assetProject({ assets: ['assets/start.js'] }, { 'a.md': A_MD });

    await runSplit(project, ['build', 'a.md']);
    project.write('a.md', A_MD_SECOND);
    await runSplit(project, ['build', 'a.md']);

    const pages = historyPages(project, A_HISTORY);
    expect(pages.length, `history pages under ${A_HISTORY}`).toBeGreaterThanOrEqual(1);
    for (const path of pages) {
      const scripts = pageAt(project, path)
        .elements()
        .filter((element) => element.tag === 'script' && element.attrs.has('src'));
      expect(scripts.map((script) => attr(script, 'src')), `scripts with a src on ${path}`).toEqual(['../../assets/start.js']);
      expect(project.text(path)?.includes('src="../assets/start.js"'), `${path} holds src="../assets/start.js"`).toBe(false);
    }

    const docsPage = project.page('a.md');
    expect(scriptsWithSrc(docsPage, '../assets/start.js'), 'docs page script with src="../assets/start.js"').toHaveLength(1);
    expect(textOf(docsPage.doc), 'docs page text').toContain('Second version.');
  });

  it('003-S02-T10.3 «History page reaches the same asset»', async () => {
    // Test 003-S02-T10.3 «History page reaches the same asset»: when `beautifact/history/docs/login.md/v0001.html` is parsed, its asset tags, in document order, have these paths: `src="../../../assets/start.js"`; `href="../../../assets/theme.css"`, with `media="print"` and `rel="stylesheet"`; `href="../../../../../shared/theme.css"`; `src="./c:d.js"`; `src="https://cdn.example/lib.js"`; no element on that history page has a `src` or `href` that starts with `c:`; when `beautifact/docs/docs/login.html` is parsed, its asset tags, in document order, have these paths: `src="../../assets/start.js"`; `href="../../assets/theme.css"`; `href="../../../../shared/theme.css"`; `src="../../history/docs/login.md/c:d.js"`; `src="https://cdn.example/lib.js"`; each relative path, resolved with `new URL` against the `file:` URL of its own page, reaches the same file from both pages
    const { project } = assetProject({
      assets: [
        'assets/start.js',
        { href: 'assets/theme.css', media: 'print' },
        '../../shared/theme.css',
        'history/docs/login.md/c:d.js',
        'https://cdn.example/lib.js',
      ],
    });

    await buildLogin(project);

    const historyTags = pageAssetTags(pageAt(project, LOGIN_HISTORY_PAGE));
    expect(historyTags.map(label), 'asset tags of the history page').toEqual([
      'script ../../../assets/start.js',
      'link ../../../assets/theme.css',
      'link ../../../../../shared/theme.css',
      'script ./c:d.js',
      'script https://cdn.example/lib.js',
    ]);
    expect(attr(historyTags[1]!, 'media'), 'media of the theme.css link').toBe('print');
    expect(attr(historyTags[1]!, 'rel'), 'rel of the theme.css link').toBe('stylesheet');
    const colonStarts = pageAt(project, LOGIN_HISTORY_PAGE)
      .elements()
      .flatMap((element) =>
        ['src', 'href']
          .map((name) => attr(element, name))
          .filter((value): value is string => value !== undefined && value.startsWith('c:')),
      );
    expect(colonStarts, 'src or href values on the history page that start with c:').toEqual([]);

    const docsTags = pageAssetTags(project.page('docs/login.md'));
    expect(docsTags.map(label), 'asset tags of the docs page').toEqual([
      'script ../../assets/start.js',
      'link ../../assets/theme.css',
      'link ../../../../shared/theme.css',
      'script ../../history/docs/login.md/c:d.js',
      'script https://cdn.example/lib.js',
    ]);

    for (const index of [0, 1, 2, 3]) {
      const fromHistory = resolvedFrom(project, LOGIN_HISTORY_PAGE, pathOf(historyTags[index]!));
      const fromDocs = resolvedFrom(project, LOGIN_PAGE, pathOf(docsTags[index]!));
      expect(fromHistory, `asset ${index + 1} reaches the same file from both pages`).toBe(fromDocs);
    }
  });

  it('003-S02-T10.4 «History page reaches the same asset»', async () => {
    // Test 003-S02-T10.4 «History page reaches the same asset»: with `assets`, replace each `"../../../assets/` in `beautifact/history/docs/login.md/v0001.html` with `"../../assets/`. The result is byte-identical to `beautifact/docs/docs/login.html`. With no `assets` field, `beautifact/history/docs/login.md/v0001.html` is byte-identical to `beautifact/docs/docs/login.html`
    const cases: { name: string; fields: AssetFields; replaced: number }[] = [
      {
        name: 'with assets',
        fields: { assets: ['assets/start.js', { href: 'assets/theme.css' }, 'https://cdn.example/lib.js'] },
        replaced: 2,
      },
      { name: 'no assets field', fields: {}, replaced: 0 },
    ];
    for (const { name, fields, replaced } of cases) {
      const { project } = assetProject(fields);

      await buildLogin(project);

      const history = project.bytes(LOGIN_HISTORY_PAGE);
      const docs = project.bytes(LOGIN_PAGE);
      expect(history, `${name}: ${LOGIN_HISTORY_PAGE} is written`).toBeDefined();
      expect(docs, `${name}: ${LOGIN_PAGE} is written`).toBeDefined();
      const historyText = history?.toString('utf8') ?? '';
      expect(historyText.split('"../../../assets/').length - 1, `${name}: each "../../../assets/ to replace`).toBe(replaced);
      const result = Buffer.from(historyText.split('"../../../assets/').join('"../../assets/'), 'utf8');
      expect(result.equals(docs ?? Buffer.alloc(0)), `${name}: the history page, after the replacement, is byte-identical to the docs page`).toBe(true);
    }
  });
});
