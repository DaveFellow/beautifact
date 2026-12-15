import { afterEach, describe, expect, it } from 'vitest';
import { attr, descendants, textOf } from '../support/html.js';
import {
  assetProject,
  buildLogin,
  expectMoreLines,
  expectSameLines,
  LOGIN_MD,
  LOGIN_PAGE,
  restoreNetwork,
  scriptsWithSrc,
  trapNetwork,
} from '../support/page-assets.js';

afterEach(() => {
  restoreNetwork();
  delete (globalThis as { bfRan?: unknown }).bfRan;
});

describe('Offline build with assets', () => {
  it('003-S02-T7.1 «Assets are not fetched by the build»', async () => {
    // Test 003-S02-T7.1 «Assets are not fetched by the build»: no connection and no lookup is attempted; when the page is parsed, it holds the `script` for `https://cdn.example/lib.js`; the bytes of `docs/login.md` are unchanged, and the command exits with code 0
    const { project } = assetProject({
      assets: ['https://cdn.example/lib.js', 'https://cdn.example/theme.css', 'assets/start.js'],
    });
    const before = project.bytes('docs/login.md');
    const attempts = trapNetwork();

    const run = await buildLogin(project);

    restoreNetwork();
    expect(attempts).toEqual([]);
    expect(scriptsWithSrc(project.page(), 'https://cdn.example/lib.js'), 'the script for lib.js').toHaveLength(1);
    expect(project.bytes('docs/login.md')).toEqual(before);
    expect(run.code).toBe(0);
  });

  it('003-S02-T7.2 «Assets are not fetched by the build»', async () => {
    // Test 003-S02-T7.2 «Assets are not fetched by the build»: the two pages are byte-identical; the two outputs have the same lines, and no line names `start.js` or `theme.css`; neither page text holds `bfRan` or `color:red`
    const assets = ['assets/start.js', 'assets/theme.css'];
    const { project: bare } = assetProject({ assets });
    const { project: withFiles } = assetProject(
      { assets },
      { 'beautifact/assets/start.js': 'globalThis.bfRan = 1', 'beautifact/assets/theme.css': 'body{color:red}' },
    );
    expect(bare.bytes('beautifact/assets/start.js'), 'the bare copy has no start.js').toBeUndefined();
    expect(bare.bytes('beautifact/assets/theme.css'), 'the bare copy has no theme.css').toBeUndefined();

    const bareRun = await buildLogin(bare);
    const filesRun = await buildLogin(withFiles);

    expect(
      scriptsWithSrc(withFiles.page(), '../../assets/start.js'),
      'the compared page holds the asset tag for start.js',
    ).toHaveLength(1);
    expect(withFiles.bytes(LOGIN_PAGE)).toEqual(bare.bytes(LOGIN_PAGE));
    expectSameLines(filesRun, bareRun);
    expect(
      [...bareRun.lines, ...filesRun.lines].filter((line) => line.includes('start.js') || line.includes('theme.css')),
    ).toEqual([]);
    for (const project of [bare, withFiles]) {
      const html = project.page().html;
      expect(html.includes('bfRan'), 'page text holds bfRan').toBe(false);
      expect(html.includes('color:red'), 'page text holds color:red').toBe(false);
    }
  });

  it('003-S02-T7.3 «A URL inside a diagram is not fetched»', async () => {
    // Test 003-S02-T7.3 «A URL inside a diagram is not fetched»: no connection and no lookup is attempted; when the page is parsed, block `d3k8` holds a live `image` element with `href="https://example.com/x.png"`; the bytes of `docs/login.md` are unchanged
    const { project } = assetProject(
      {},
      {
        'docs/login.md': `${LOGIN_MD}
<!-- bf:diagram d3k8 -->
<svg viewBox="0 0 10 10"><image href="https://example.com/x.png" width="10" height="10"/></svg>
`,
      },
    );
    const before = project.bytes('docs/login.md');
    const attempts = trapNetwork();

    await buildLogin(project);

    restoreNetwork();
    expect(attempts).toEqual([]);
    const images = descendants(project.page().get('d3k8')).filter((element) => element.tag === 'image');
    expect(images.map((image) => attr(image, 'href'))).toEqual(['https://example.com/x.png']);
    expect(project.bytes('docs/login.md')).toEqual(before);
  });

  it('003-S02-T7.4 «A URL inside a diagram is not fetched»', async () => {
    // Test 003-S02-T7.4 «A URL inside a diagram is not fetched»: after the build, `globalThis.bfRan` is undefined; the page HTML holds `<script>globalThis.bfRan = 1</script>`
    delete (globalThis as { bfRan?: unknown }).bfRan;
    const { project } = assetProject(
      {},
      {
        'docs/login.md': `${LOGIN_MD}
<!-- bf:diagram d3k8 -->
<svg viewBox="0 0 10 10"><script>globalThis.bfRan = 1</script></svg>
`,
      },
    );

    await buildLogin(project);

    expect((globalThis as { bfRan?: unknown }).bfRan).toBeUndefined();
    expect(project.page().html).toContain('<script>globalThis.bfRan = 1</script>');
  });

  it('003-S02-T7.5 «Protocol-relative link stays text»', async () => {
    // Test 003-S02-T7.5 «Protocol-relative link stays text»: when the page is parsed, no element has an `href` or `src` that starts with `//`; the text of block `m4q1` holds `See x.`; the output has exactly one more line than the fresh copy's output, and that line names `//host/path`; the command exits with code 0
    const assets = ['https://cdn.example/lib.js'];
    const { project } = assetProject({ assets }, { 'docs/login.md': `${LOGIN_MD}\nSee [x](//host/path).\n` });
    const { project: fresh } = assetProject({ assets });

    const run = await buildLogin(project);
    const freshRun = await buildLogin(fresh);

    const page = project.page();
    const protocolRelative = page.elements().flatMap((element) =>
      ['href', 'src']
        .filter((name) => (attr(element, name) ?? '').startsWith('//'))
        .map((name) => `${element.tag} ${name}=${attr(element, name) ?? ''}`),
    );
    expect(protocolRelative).toEqual([]);
    expect(textOf(page.get('m4q1'))).toContain('See x.');
    const added = expectMoreLines(run, freshRun, 1);
    expect(added[0]).toContain('//host/path');
    expect(run.code).toBe(0);
  });
});
