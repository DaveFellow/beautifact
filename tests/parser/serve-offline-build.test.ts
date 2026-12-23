import { afterEach, describe, expect, it } from 'vitest';
import { attr, textOf } from '../support/html.js';
import { assetProject, buildLogin, LOGIN_MD, restoreNetwork, scriptsWithSrc, trapNetwork } from '../support/page-assets.js';

afterEach(() => {
  restoreNetwork();
});

describe('The offline build beside the server', () => {
  it('004-S08-T7.1 «Protocol-relative link stays text»', async () => {
    // Test 004-S08-T7.1 «Protocol-relative link stays text»: The page shows `See x.` and has no `href` or `src` that starts with `//`. Exactly one stdout line names `//host/path`. The code is 0.
    const { project } = assetProject({}, { 'docs/login.md': `${LOGIN_MD}\n- See [x](//host/path).\n` });

    const run = await buildLogin(project);

    const page = project.page();
    expect(textOf(page.get('m4q1'))).toContain('See x.');
    const protocolRelative = page.elements().flatMap((element) =>
      ['href', 'src']
        .filter((name) => (attr(element, name) ?? '').startsWith('//'))
        .map((name) => `${element.tag} ${name}=${attr(element, name) ?? ''}`),
    );
    expect(protocolRelative).toEqual([]);
    expect(run.out.filter((line) => line.includes('//host/path'))).toHaveLength(1);
    expect(run.code).toBe(0);
  });

  it('004-S08-T7.2 «A URL inside a diagram is not fetched»', async () => {
    // Test 004-S08-T7.2 «A URL inside a diagram is not fetched»: The trap records no attempt. The page holds block `d3k8`, the source bytes are unchanged, and the code is 0.
    const { project } = assetProject(
      {},
      {
        'docs/login.md': `${LOGIN_MD}
<!-- bf:diagram d3k8 -->
<svg viewBox="0 0 10 10"><image xlink:href="https://example.com/x.png" width="10" height="10"/><style>@import url("https://example.com/x.css");</style></svg>
`,
      },
    );
    const before = project.bytes('docs/login.md');
    const attempts = trapNetwork();

    const run = await buildLogin(project);

    restoreNetwork();
    expect(attempts).toEqual([]);
    expect(project.page().find('d3k8'), 'block d3k8').toBeDefined();
    expect(project.bytes('docs/login.md')).toEqual(before);
    expect(run.code).toBe(0);
  });

  it('004-S08-T7.3 «Assets are not fetched by the build»', async () => {
    // Test 004-S08-T7.3 «Assets are not fetched by the build»: The trap records no attempt in either build. After each one, the page holds exactly one `script` with that URL as its `src`.
    const url = 'https://cdn.example/lib.js';
    const { project } = assetProject({ assets: [url] });
    const attempts = trapNetwork();

    await buildLogin(project);

    expect(attempts, 'attempts of the first build').toEqual([]);
    expect(scriptsWithSrc(project.page(), url), 'scripts after the first build').toHaveLength(1);

    project.write('docs/login.md', LOGIN_MD.replace('Users sign in with email.', 'Users sign in with a passkey.'));
    await buildLogin(project);

    expect(attempts, 'attempts of the second build').toEqual([]);
    expect(textOf(project.page().get('m4q1')), 'the page was rebuilt').toContain('Users sign in with a passkey.');
    expect(scriptsWithSrc(project.page(), url), 'scripts after the second build').toHaveLength(1);
  });
});
