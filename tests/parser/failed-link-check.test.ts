import { chmodSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { denyLinkChecks } from '../support/denied-check.js';
import { runCli, type CliRun } from '../support/outside-root.js';
import { makeProject, pagePathFor, SHARED_CONFIG, type Project } from '../support/project.js';
import { send, startServe } from '../support/serve.js';

const NESTED_CONFIG = { ...SHARED_CONFIG, watch: ['docs/**/*.md'] };
const LOCKED_SOURCE = 'docs/locked/a.md';
const OPEN_SOURCE = 'docs/b.md';
const LOCKED_PAGE = pagePathFor(LOCKED_SOURCE);
const IDS = 'beautifact/ids.json';
const TEMPLATE = 'beautifact/themes/default/req/default.html';

const REQUIREMENT = `## Login
<!-- bf:req k7m2 -->
Users sign in with email.
`;

const lockedText = (word: string): string => `## Locked\n<!-- bf:sec l0ck -->\nLocked ${word} text.\n`;
const openText = (word: string): string => `## Open\n<!-- bf:sec 0p3n -->\nOpen ${word} text.\n`;

/** A project with a built page for both sources, whose sources are then edited. */
async function builtThenEdited(): Promise<Project> {
  const project = makeProject({ [LOCKED_SOURCE]: lockedText('first'), [OPEN_SOURCE]: openText('first') }, NESTED_CONFIG);
  const first = await runCli(project, ['build', '--all']);
  expect(first.code, 'the first build').toBe(0);
  project.write(LOCKED_SOURCE, lockedText('second'));
  project.write(OPEN_SOURCE, openText('second'));
  return project;
}

/** The warning lines that name `name`. */
const warningsNaming = (lines: string[], name: string): string[] =>
  lines.filter((line) => line.startsWith('W-') && line.includes(name));

describe('Failed link check', { timeout: 20_000 }, () => {
  it('008-S06-T3.1 «Link check is denied»', async () => {
    // Test 008-S06-T3.1 «Link check is denied»: exit 0; exactly one `W-` line names `docs/locked`; `a.md` gets no page and no history; the page of `b.md` is written
    const project = makeProject({ [LOCKED_SOURCE]: lockedText('first'), [OPEN_SOURCE]: openText('first') }, NESTED_CONFIG);
    const restore = denyLinkChecks(project.root, 'docs/locked', 'EACCES');

    const run = await runCli(project, ['build', '--all']);
    restore();

    expect(run.code).toBe(0);
    const warnings = warningsNaming(run.lines, 'docs/locked');
    expect(warnings, 'W- lines naming docs/locked').toHaveLength(1);
    // The file is there, so a warning that calls it missing did not treat it as blocked.
    expect(warnings[0]).not.toContain('does not exist');
    expect(project.bytes(LOCKED_PAGE), 'page of a.md').toBeUndefined();
    expect([...project.snapshot(`beautifact/history/${LOCKED_SOURCE}`).keys()], 'history of a.md').toEqual([]);
    expect(project.bytes(pagePathFor(OPEN_SOURCE)), 'page of b.md').toBeDefined();
  });

  it('008-S06-T3.2 «Link check is denied»', async () => {
    // Test 008-S06-T3.2 «Link check is denied»: exit 0; the old page of `a.md` keeps its bytes; exactly one `W-` line names `docs/locked`; the page of `b.md` shows its edit
    const project = await builtThenEdited();
    const oldPage = project.bytes(LOCKED_PAGE);
    const restore = denyLinkChecks(project.root, 'beautifact/docs/docs/locked', 'EPERM');

    const run = await runCli(project, ['build', '--all']);
    restore();

    expect(run.code).toBe(0);
    expect(project.bytes(LOCKED_PAGE), 'page of a.md').toEqual(oldPage);
    expect(warningsNaming(run.lines, 'docs/locked'), 'W- lines naming docs/locked').toHaveLength(1);
    expect(project.text(pagePathFor(OPEN_SOURCE)), 'page of b.md').toContain('Open second text.');
  });

  it('008-S06-T3.3 «Link check is denied»', async () => {
    // Test 008-S06-T3.3 «Link check is denied»: exit 0; exactly one `W-` line names that file; its bytes are unchanged; its content is not used; the page is written
    const cases = [
      {
        file: IDS,
        content: `${JSON.stringify({ ids: { zz99: { title: 'REGISTRY-MARK', file: 'docs/old.md', status: 'active' } }, replacements: {} })}\n`,
        mark: 'REGISTRY-MARK',
      },
      {
        file: TEMPLATE,
        content: '<article data-mark="TEMPLATE-MARK">{{#if title}}<h3>{{title}}</h3>{{/if}}{{body}}</article>\n',
        mark: 'TEMPLATE-MARK',
      },
    ];

    for (const { file, content, mark } of cases) {
      const project = makeProject({ 'docs/a.md': REQUIREMENT, [file]: content });
      const restore = denyLinkChecks(project.root, file, 'EIO');

      const run = await runCli(project, ['build', 'docs/a.md']);
      restore();

      expect(run.code, file).toBe(0);
      expect(warningsNaming(run.lines, file), `W- lines naming ${file}`).toHaveLength(1);
      expect(project.text(file), `bytes of ${file}`).toBe(content);
      const page = project.text(pagePathFor('docs/a.md'));
      expect(page, `the page is written (${file})`).toContain('Users sign in with email.');
      expect(page, `the content of ${file} is not used`).not.toContain(mark);
    }
  });

  it('008-S06-T3.4 «Link check is denied»', async () => {
    // Test 008-S06-T3.4 «Link check is denied»: the first is refused, and the second gives 200
    const project = makeProject({
      'beautifact/docs/locked/a.html': 'SECRET-PAGE\n',
      'beautifact/docs/b.html': '<p>open page</p>\n',
    });
    const { port } = await startServe(project);
    denyLinkChecks(project.root, 'beautifact/docs/locked', 'EACCES');

    const locked = await send(port, { target: '/docs/locked/a.html' });
    const open = await send(port, { target: '/docs/b.html' });

    expect(locked.status).toBe(404);
    expect(locked.body.toString('utf8')).not.toContain('SECRET-PAGE');
    expect(open.status).toBe(200);
  });

  // Windows cannot deny a check with `chmod`, and root passes every mode.
  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)('008-S06-T3.5 «Link check is denied»', async () => {
    // Test 008-S06-T3.5 «Link check is denied»: exit 0; the old page of `a.md` keeps its bytes; exactly one `W-` line names `docs/locked`; the page of `b.md` shows its edit
    const project = await builtThenEdited();
    const oldPage = project.bytes(LOCKED_PAGE);
    const folder = project.path('beautifact/docs/docs/locked');
    chmodSync(folder, 0o000);
    let run: CliRun;
    try {
      run = await runCli(project, ['build', '--all']);
    } finally {
      chmodSync(folder, 0o755);
    }

    expect(run.code).toBe(0);
    expect(project.bytes(LOCKED_PAGE), 'page of a.md').toEqual(oldPage);
    expect(warningsNaming(run.lines, 'docs/locked'), 'W- lines naming docs/locked').toHaveLength(1);
    expect(project.text(pagePathFor(OPEN_SOURCE)), 'page of b.md').toContain('Open second text.');
  });

  it('008-S06-T3.6 «Missing path is not blocked»', async () => {
    // Test 008-S06-T3.6 «Missing path is not blocked»: exit 0; the page is written; no `W-` line is printed
    const project = makeProject({ 'docs/new/a.md': REQUIREMENT });
    const tool = [...project.snapshot('beautifact').keys()];
    expect(tool.filter((file) => /^beautifact\/(docs\/|history\/|ids\.json$)/.test(file)), 'no page, history, or registry yet').toEqual([]);

    const run = await runCli(project, ['build', 'docs/new/a.md']);

    expect(run.code).toBe(0);
    expect(project.bytes(pagePathFor('docs/new/a.md')), 'the page is written').toBeDefined();
    expect(run.lines.filter((line) => line.startsWith('W-'))).toEqual([]);
  });
});
