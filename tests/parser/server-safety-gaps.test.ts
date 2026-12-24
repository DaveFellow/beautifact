import { mkdirSync, unlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { denyLinkChecks } from '../support/denied-check.js';
import { historyFiles, historyNames, pairs, seedVersions, writeHistoryConfig } from '../support/history.js';
import { link, runCli } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { send, startServe } from '../support/serve.js';
import { swapBeforeRead } from '../support/swap.js';

const SOURCE = 'docs/login.md';
const SHELL = 'beautifact/themes/default/theme.html';
const TEMPLATE = 'beautifact/themes/default/req/default.html';

const REQUIREMENT = `## Login
<!-- bf:req k7m2 -->
Users sign in with email.
`;

/** The warning lines that name `name`. */
const warningsNaming = (lines: string[], name: string): string[] =>
  lines.filter((line) => line.startsWith('W-') && line.includes(name));

describe('Server safety: mutation gaps', { timeout: 20_000 }, () => {
  it('008-S06-T1.9 «Opening a page still works»', async () => {
    // Test 008-S06-T1.9 «Opening a page still works»: every reply gives 200 with `cross-origin-opener-policy: noopener-allow-popups`; `cache-control` is `no-store` with dest `document`, and `no-cache` without the header
    const project = makeProject({
      'beautifact/docs/a.html': '<p>page</p>\n',
      'beautifact/history/a.md/v0001.html': '<p>version page</p>\n',
      'beautifact/history/a.md/v0001.md': '## Version\n',
      'beautifact/features/a.feature': 'Feature: A\n',
    });
    const { port } = await startServe(project);
    const targets = ['/docs/a.html', '/history/a.md/v0001.html', '/history/a.md/v0001.md', '/features/a.feature', '/config.json'];
    const cases = [
      { label: 'dest document', headers: { 'Sec-Fetch-Dest': 'document' }, cache: 'no-store' },
      { label: 'no Sec-Fetch-Dest', headers: {}, cache: 'no-cache' },
    ];

    for (const { label, headers, cache } of cases) {
      for (const target of targets) {
        const reply = await send(port, { target, headers });

        expect(reply.status, `${target} (${label})`).toBe(200);
        expect(reply.headers['cross-origin-opener-policy'], `${target} (${label})`).toBe('noopener-allow-popups');
        expect(reply.headers['cache-control'], `${target} (${label})`).toBe(cache);
      }
    }
  });

  it('008-S06-T1.10 «Opening a page still works»', async () => {
    // Test 008-S06-T1.10 «Opening a page still works»: status 200 with the exact bytes of the file
    const project = makeProject({ [TEMPLATE]: '<article>{{body}}</article>\n' });
    const { port } = await startServe(project);

    const reply = await send(port, { target: '/themes/default/req/default.html', headers: { 'Sec-Fetch-Dest': 'empty' } });

    expect(reply.status).toBe(200);
    expect(reply.body).toEqual(project.bytes(TEMPLATE));
  });

  it('008-S06-T2.8 «File swapped after the check»', async () => {
    // Test 008-S06-T2.8 «File swapped after the check»: the swap ran; the first reply gives 404; the second gives 200
    const page = 'beautifact/docs/a.html';
    const project = makeProject({ [page]: '<p>first page</p>\n', 'beautifact/docs/b.html': '<p>second page</p>\n' });
    const { port } = await startServe(project);
    const trap = swapBeforeRead(project.root, page, () => {
      unlinkSync(project.path(page));
      mkdirSync(project.path(page));
    });

    const reply = await send(port, { method: 'HEAD', target: '/docs/a.html' });
    const second = await send(port, { target: '/docs/b.html' });

    expect(trap.ran(), 'the swap ran').toBe(true);
    expect(reply.status).toBe(404);
    expect(second.status).toBe(200);
  });

  it('008-S06-T3.7 «Link check is denied»', async () => {
    // Test 008-S06-T3.7 «Link check is denied»: both exit 0; in both, exactly one `W-` line names `beautifact/themes/default/theme.html`; its bytes are unchanged; the page is written with the source text and without `SHELL-MARK`
    const cases = [
      { label: '(a) no other theme issue', linkedTemplate: false },
      { label: '(b) another template is a symlink', linkedTemplate: true },
    ];

    for (const { label, linkedTemplate } of cases) {
      const project = makeProject({ 'docs/a.md': REQUIREMENT, 'elsewhere.html': '<article>{{body}}</article>\n' });
      const shell = (project.text(SHELL) ?? '').replace('<body>', '<body>\n<p>SHELL-MARK</p>');
      project.write(SHELL, shell);
      if (linkedTemplate) {
        project.remove(TEMPLATE);
        link(project, TEMPLATE, project.path('elsewhere.html'));
      }
      const restore = denyLinkChecks(project.root, SHELL, 'EIO');

      const run = await runCli(project, ['build', 'docs/a.md']);
      restore();

      expect(run.code, label).toBe(0);
      expect(warningsNaming(run.lines, SHELL), `W- lines naming ${SHELL} ${label}`).toHaveLength(1);
      expect(project.text(SHELL), `bytes of the shell ${label}`).toBe(shell);
      const page = project.text(pagePathFor('docs/a.md'));
      expect(page, `the page is written ${label}`).toContain('Users sign in with email.');
      expect(page, `the shell is not used ${label}`).not.toContain('SHELL-MARK');
    }
  });

  it('008-S06-T3.8 «Link check is denied»', async () => {
    // Test 008-S06-T3.8 «Link check is denied»: exit 0; `v0001.md` and `v0001.html` stay with their bytes; the pairs `v0002` and `v0003` exist; exactly one `W-` line names `v0001.md`; the page shows the edit
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    writeHistoryConfig(project, 2);
    await seedVersions(project, [1, 2]);
    const before = historyFiles(project);
    project.write(SOURCE, LOGIN_SOURCE.replace('15 min', '30 min'));
    const restore = denyLinkChecks(project.root, 'beautifact/history/docs/login.md/v0001.md', 'EACCES');

    const run = await runCli(project, ['build', SOURCE]);
    restore();

    expect(run.code).toBe(0);
    const after = historyFiles(project);
    expect(after.get('v0001.md'), 'v0001.md').toEqual(before.get('v0001.md'));
    expect(after.get('v0001.html'), 'v0001.html').toEqual(before.get('v0001.html'));
    expect(historyNames(project)).toEqual(pairs(1, 2, 3));
    expect(warningsNaming(run.lines, 'v0001.md'), 'W- lines naming v0001.md').toHaveLength(1);
    expect(project.text(pagePathFor(SOURCE))).toContain('30 min');
  });

  it('008-S06-T3.9 «Link check is denied»', async () => {
    // Test 008-S06-T3.9 «Link check is denied»: exit 0; one `W-` line names the source; no line reports it as `orphan:`
    const project = makeProject({ [SOURCE]: LOGIN_SOURCE });
    const built = await runCli(project, ['build', SOURCE]);
    expect(built.code, 'the first build').toBe(0);
    const restore = denyLinkChecks(project.root, SOURCE, 'EACCES');

    const run = await runCli(project, ['status']);
    restore();

    expect(run.code).toBe(0);
    expect(warningsNaming(run.lines, SOURCE), `W- lines naming ${SOURCE}`).toHaveLength(1);
    expect(run.lines.filter((line) => line.includes('orphan:') && line.includes('login'))).toEqual([]);
  });
});
