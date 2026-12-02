import { mkdirSync, realpathSync, renameSync, symlinkSync } from 'node:fs';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { build, identify, status, type Config } from '../../src/index.js';
import { accessesInside, traceListingsAndReads } from '../support/fs-trace.js';
import { attr, descendants, textOf } from '../support/html.js';
import { changedPaths, logLines, makeNestedProject, runCli, terminalLines, tree } from '../support/outside-root.js';
import { idSource, LOGIN_SOURCE, makeProject, pagePathFor, SHARED_CONFIG, type Project } from '../support/project.js';
import { isInside, traceReads } from '../support/read-trace.js';
import { isErrorLine, isWarningLine, namesWord, runSplit } from '../support/split-run.js';

const IDS = 'beautyfact/ids.json';
const MANUAL: Config = { ...SHARED_CONFIG, mode: 'manual' };
const LOGIN_PAGE = pagePathFor('docs/login.md');
const ESC = '\u001b';

const PLAN_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

interface StoredRegistry {
  ids?: Record<string, unknown>;
  replacements?: Record<string, unknown>;
}

function registryOf(project: Project): StoredRegistry {
  return JSON.parse(project.text(IDS) ?? '{}') as StoredRegistry;
}

/** The T1.7 source, with `heading` as the text of the untyped top-level heading. */
function notesSource(heading: string): string {
  return `## Login
<!-- bf:sec m4q1 -->

## ${heading}

Open items
`;
}

/** The text of the first heading inside the block with that id. */
function headingTextOf(project: Project, id: string): string | undefined {
  const heading = descendants(project.page().get(id)).find((element) => /^h[1-6]$/.test(element.tag));
  return heading === undefined ? undefined : textOf(heading);
}

const FIFTH_FAILURE = `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`;

const LOCK_EXPIRES = `#### Scenario: Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass
- **Then** login is allowed
`;

const FEATURE = 'beautyfact/features/docs-a-b.feature';

describe('Audit gaps', () => {
  it('T37.1 identify keeps bytes that are not valid UTF-8 and changes only the hint', async () => {
    // Test T37.1 «Only hints change»: the file bytes equal the original, with the hint line replaced by `<!-- bf:sec h6c4 -->`; `FF FE` is still there, and the file holds no `EF BF BD` (the replacement character); the output is exactly one `wrote:` line, and the command exits with code 0
    const bad = Buffer.from([0xff, 0xfe]);
    const project = makeProject({
      'docs/a.md': Buffer.concat([Buffer.from('<!-- bf:sec -->\nx'), bad, Buffer.from('\n')]),
    });

    const result = await identify({ root: project.root, files: ['docs/a.md'], newId: idSource(['h6c4']) });

    const bytes = project.bytes('docs/a.md') ?? Buffer.alloc(0);
    expect(bytes).toEqual(Buffer.concat([Buffer.from('<!-- bf:sec h6c4 -->\nx'), bad, Buffer.from('\n')]));
    expect(bytes.includes(bad), 'FF FE kept').toBe(true);
    expect(bytes.includes(Buffer.from([0xef, 0xbf, 0xbd])), 'replacement character').toBe(false);
    expect(result.lines, 'output').toHaveLength(1);
    expect(result.lines[0]?.startsWith('wrote:'), `«${result.lines[0] ?? ''}» is a wrote: line`).toBe(true);
    expect(result.ok, 'result ok').not.toBe(false);
  });

  it('T37.2 status does not read a symlinked page, whether it points outside or inside the root', async () => {
    // Test T37.2 «Symlinked page is not read by status»: no read of `victim.html` or `notes/login.html` is attempted; the output is exactly one line, a warning that names `beautyfact/docs/docs/login.html`; it does not list the `docs/login.md` page as stale, and the command exits with code 0
    const cases: [string, (parent: Project, project: Project) => string][] = [
      ['outside the root', (parent) => parent.path('victim.html')],
      ['inside the root', (_parent, project) => project.path('notes/login.html')],
    ];
    for (const [label, targetOf] of cases) {
      const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, {}, MANUAL);
      await build({ root: project.root, files: ['docs/login.md'] });
      project.write('docs/login.md', `${LOGIN_SOURCE}\nA note added by hand.\n`);
      const target = targetOf(parent, project);
      mkdirSync(dirname(target), { recursive: true });
      renameSync(project.path(LOGIN_PAGE), target);
      symlinkSync(target, project.path(LOGIN_PAGE));
      const targetReal = realpathSync(target);
      const trace = traceReads(project.root);

      const run = await runCli(project, ['status']);

      trace.stop();
      expect(trace.paths.filter((path) => path === target || path === targetReal), `reads of the moved page (${label})`).toEqual([]);
      expect(run.lines, `printed lines (${label})`).toHaveLength(1);
      expect(isWarningLine(run.lines[0] ?? ''), `«${run.lines[0] ?? ''}» is a warning (${label})`).toBe(true);
      expect(run.lines[0], `the warning (${label})`).toContain(LOGIN_PAGE);
      expect((await status({ root: project.root })).stale.map((page) => page.source), `stale sources (${label})`).not.toContain('docs/login.md');
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  });

  it('T37.3 status does not list or read a symlinked page folder when no other page exists', async () => {
    // Test T37.3 «Symlinked page is not read by status»: no listing or read of `victim-dir/` or a file in it is attempted; the output is exactly one line, a warning that names `beautyfact/docs/docs`; the command exits with code 0
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, {}, MANUAL);
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write('docs/login.md', `${LOGIN_SOURCE}\nA note added by hand.\n`);
    const victim = parent.path('victim-dir');
    renameSync(project.path('beautyfact/docs/docs'), victim);
    symlinkSync(victim, project.path('beautyfact/docs/docs'));
    const trace = traceListingsAndReads(project.root);

    const run = await runCli(project, ['status']);

    trace.stop();
    expect(accessesInside(trace, victim), 'listings and reads of victim-dir/').toEqual([]);
    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(isWarningLine(run.lines[0] ?? ''), `«${run.lines[0] ?? ''}» is a warning`).toBe(true);
    expect(run.lines[0]).toContain('beautyfact/docs/docs');
    expect(run.code).toBe(0);
  });

  it('T37.4 diff refuses a from value that is not exactly a version, before reading any history', async () => {
    // Test T37.4 «Path outside the root is refused»: for each run: the error stream is exactly one line, an error, and the standard output is empty; there is no added, changed, removed, or style-only result; no file under `beautyfact/history/` or outside `<root>` is read; no file is created or changed, and the command exits with code 1
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE });
    await runCli(project, ['build', 'docs/login.md']);
    await runCli(project, ['build', 'docs/login.md']);
    expect(project.bytes('beautyfact/history/docs/login.md/v0001.md'), 'saved version v0001').toBeDefined();
    const history = project.path('beautyfact/history');
    const historyReal = realpathSync(history);
    const root = project.root;
    const rootReal = realpathSync(root);

    for (const from of ['v0001/../../x', 'v00012', 'xv0001']) {
      const label = `--from ${from}`;
      const before = tree(parent);
      const trace = traceReads(project.root);

      const run = await runSplit(project, ['diff', 'docs/login.md', '--from', from]);

      trace.stop();
      expect(run.err, `error stream (${label})`).toHaveLength(1);
      expect(isErrorLine(run.err[0] ?? ''), `«${run.err[0] ?? ''}» is an error line (${label})`).toBe(true);
      expect(run.out, `standard output (${label})`).toEqual([]);
      expect(run.lines.filter((line) => /\b(added|changed|removed|style-only)\b/.test(line)), `classifications (${label})`).toEqual([]);
      const historyReads = trace.paths.filter((path) => isInside(path, history) || isInside(path, historyReal));
      expect(historyReads, `reads under beautyfact/history/ (${label})`).toEqual([]);
      const outsideReads = trace.paths.filter(
        (path) => (isInside(path, parent.root) || isInside(path, realpathSync(parent.root))) && !isInside(path, root) && !isInside(path, rootReal),
      );
      expect(outsideReads, `reads outside <root> (${label})`).toEqual([]);
      expect(changedPaths(before, tree(parent)), `files created or changed (${label})`).toEqual([]);
      expect(run.code, `exit code (${label})`).toBe(1);
    }
  });

  it('T37.5 diff with no from compares with the version before the one that equals the source', async () => {
    // Test T37.5 «Edit keeps the hint id»: the output has the line `k7m2 changed` and no line that names `x8r5`, so the diff compared with `v0002`. Exit code 0.
    const v1 = `${LOGIN_SOURCE}\n## Session timeout\n<!-- bf:sec x8r5 -->\n\nSessions end after 30 min idle.\n`;
    const v2 = LOGIN_SOURCE;
    const v3 = LOGIN_SOURCE.replace('15 min', '30 min');
    const project = makeProject({ 'docs/login.md': v1 });
    for (const source of [v1, v2, v3]) {
      project.write('docs/login.md', source);
      await runCli(project, ['build', 'docs/login.md']);
    }
    expect(project.text('beautyfact/history/docs/login.md/v0003.md'), 'v0003 equals the source').toBe(v3);

    const run = await runSplit(project, ['diff', 'docs/login.md']);

    expect(run.out, 'standard output').toContain('k7m2 changed');
    expect(run.lines.filter((line) => line.includes('x8r5')), 'lines naming x8r5').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T37.6 a variant the type does not have is reported once and adds no event', async () => {
    // Test T37.6 «Half pair is not guessed»: for each case: exactly one report line names both `tile` and `req`; block `k7m2` has no `data-on` and no `data-call`; `beautyfact/docs/docs/login.html` is written, and the command exits with code 0
    for (const hint of ['<!-- bf:req/tile k7m2 -->', '<!-- bf:req/tile k7m2|openModal -->']) {
      const project = makeProject({
        'docs/login.md': `### Requirement: Login lockout\n${hint}\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n`,
      });

      const run = await runCli(project, ['build', 'docs/login.md']);

      expect(run.lines.filter((line) => namesWord(line, 'tile') && namesWord(line, 'req')), `lines naming tile and req (${hint})`).toHaveLength(1);
      const block = project.page().get('k7m2');
      expect(attr(block, 'data-on'), `data-on (${hint})`).toBeUndefined();
      expect(attr(block, 'data-call'), `data-call (${hint})`).toBeUndefined();
      expect(project.bytes(LOGIN_PAGE), `page (${hint})`).toBeDefined();
      expect(run.code, `exit code (${hint})`).toBe(0);
    }
  });

  it('T37.7 identify skips a proposal the file already uses even when the registry does not list it', async () => {
    // Test T37.7 «Typed blocks get ids»: the second hint becomes `<!-- bf:sec p9w3 -->`, and the first is unchanged; the output is exactly one `wrote:` line, and it names `p9w3`; `beautyfact/ids.json` lists `k7m2` and `p9w3`
    const project = makeProject({
      'docs/login.md': '## Login\n<!-- bf:sec k7m2 -->\n\nUsers sign in.\n\n## Session timeout\n<!-- bf:sec -->\n\nSessions end.\n',
    });
    expect(project.text(IDS), 'beautyfact/ids.json before identify').toBeUndefined();

    const result = await identify({ root: project.root, files: ['docs/login.md'], newId: idSource(['k7m2', 'p9w3']) });

    expect(project.text('docs/login.md')).toBe('## Login\n<!-- bf:sec k7m2 -->\n\nUsers sign in.\n\n## Session timeout\n<!-- bf:sec p9w3 -->\n\nSessions end.\n');
    expect(result.lines, 'output').toHaveLength(1);
    expect(result.lines[0]?.startsWith('wrote:'), `«${result.lines[0] ?? ''}» is a wrote: line`).toBe(true);
    expect(result.lines[0]).toContain('p9w3');
    expect(Object.keys(registryOf(project).ids ?? {}), 'registry ids').toEqual(expect.arrayContaining(['k7m2', 'p9w3']));
  });

  it('T37.8 a fixed duplicate drops its replacement and leaves another file’s replacement alone', async () => {
    // Test T37.8 «Duplicate id is replaced only on the page»: the `docs/a.md` page gives «Session timeout» the id `x8r5`, and the last build prints no `fixed:` line; `beautyfact/ids.json` holds no replacement for `docs/a.md`; a rebuild of `docs/b.md` still gives «Sign up» the id R
    const project = makeProject({
      'docs/b.md': '## Login\n<!-- bf:sec m4q1 -->\n\nUsers sign in.\n\n## Sign up\n<!-- bf:sec m4q1 -->\n\nNew users register.\n',
    });
    await runCli(project, ['build', 'docs/b.md']);
    const signUpId = (): string | undefined => attr(project.page('docs/b.md').blockByHeading('Sign up', 'section'), 'id');
    const replacementInB = signUpId();
    expect(replacementInB, 'page id R of «Sign up»').toBeTypeOf('string');
    const lockout = '### Requirement: Login lockout\n<!-- bf:req k7m2 -->\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n';
    const session = (id: string): string => `### Requirement: Session timeout\n<!-- bf:req ${id} -->\nSessions end after 30 min idle.\n`;
    project.write('docs/a.md', `${lockout}\n${session('k7m2')}`);
    await runCli(project, ['build', 'docs/a.md']);
    const sessionId = (): string | undefined => attr(project.page('docs/a.md').blockByHeading('Requirement: Session timeout', 'article'), 'id');
    const replacementInA = sessionId();
    expect(replacementInA, 'replacement of «Session timeout»').toBeTypeOf('string');
    project.write('docs/a.md', `${lockout}\n${session('x8r5')}`);

    const run = await runCli(project, ['build', 'docs/a.md']);

    expect(sessionId()).toBe('x8r5');
    expect(run.lines.filter((line) => line.startsWith('fixed:')), 'fixed: lines').toEqual([]);
    const replacements = Object.entries(registryOf(project).replacements ?? {});
    expect(
      replacements.filter(([key, value]) => key.includes('docs/a.md') || value === replacementInA),
      'replacements for docs/a.md',
    ).toEqual([]);
    await runCli(project, ['build', 'docs/b.md']);
    expect(signUpId(), 'page id of «Sign up» after a rebuild').toBe(replacementInB);
  });

  it('T37.9 OSC, CSI with a space, and an unended CSI are removed from the missing-hint line', async () => {
    // Test T37.9 «Escape sequence in a heading is removed»: for each case: the missing-hint line in the output and in `beautyfact/build.log` holds no ESC; it still holds `after` in cases 1 and 2, and `before` in case 3; in case 1 it holds no `]0;`, and in case 2 no `[0 q`
    const cases: [string, string, string, string | undefined][] = [
      ['OSC closed by ESC \\', `Notes${ESC}]0;x${ESC}\\ after`, 'after', ']0;'],
      ['CSI with a space', `Notes${ESC}[0 q after`, 'after', '[0 q'],
      ['CSI that never ends', `before${ESC}[31`, 'before', undefined],
    ];
    for (const [label, heading, kept, gone] of cases) {
      const project = makeProject({ 'docs/login.md': notesSource(heading) });

      const run = await runCli(project, ['build', 'docs/login.md']);

      for (const [where, lines] of [['output', terminalLines(run.lines)], ['build.log', logLines(project)]] as const) {
        const missing = lines.filter((line) => /missing-hint/i.test(line));
        expect(missing, `missing-hint lines in the ${where} (${label})`).toHaveLength(1);
        const line = missing[0] ?? '';
        expect(line, `${where} line (${label})`).not.toContain(ESC);
        expect(line, `${where} line (${label})`).toContain(kept);
        if (gone !== undefined) expect(line, `${where} line (${label})`).not.toContain(gone);
      }
    }
  });

  it('T37.10 closing hashes of a heading are not part of its text', async () => {
    // Test T37.10 «Hint under a heading includes the heading»: the heading in block `m4q1` reads exactly «Login», and the heading in block `x8r5` reads exactly «C#».
    const project = makeProject({
      'docs/login.md': '## Login ##\n<!-- bf:sec m4q1 -->\n\nUsers sign in.\n\n## C# ##\n<!-- bf:sec x8r5 -->\n\nA client in C#.\n',
    });

    await runCli(project, ['build', 'docs/login.md']);

    expect(headingTextOf(project, 'm4q1')).toBe('Login');
    expect(headingTextOf(project, 'x8r5')).toBe('C#');
  });

  it('T37.17 status prints one orphan line for a page whose source was deleted', async () => {
    // Test T37.17 «Page whose source was deleted is listed»: the output is exactly one line. It starts with `orphan:` and names `beautyfact/docs/docs/plan.html`. That line is on the standard output, and the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE, 'docs/plan.md': PLAN_SOURCE }, MANUAL);
    await build({ root: project.root, files: ['docs/login.md', 'docs/plan.md'] });
    project.remove('docs/plan.md');

    const run = await runSplit(project, ['status']);

    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.out, 'standard output').toHaveLength(1);
    expect(run.out[0]?.startsWith('orphan:'), `«${run.out[0] ?? ''}» starts with orphan:`).toBe(true);
    expect(run.out[0]).toContain(pagePathFor('docs/plan.md'));
    expect(run.code).toBe(0);
  });

  it('T37.18 a second source with the same feature file name does not overwrite it and is named in one line', async () => {
    // Test T37.18 «Two sources with the same feature file name»: `beautyfact/features/docs-a-b.feature` keeps the bytes of the first export. It holds «Fifth failure» and not «Lock expires». The second export prints exactly one line, on the standard output, and it names both `docs/a-b.md` and `docs/a/b.md`. The command exits with code 0
    const project = makeProject(
      { 'docs/a-b.md': FIFTH_FAILURE, 'docs/a/b.md': LOCK_EXPIRES },
      { ...SHARED_CONFIG, watch: ['docs/*.md', 'docs/a/*.md'] },
    );
    await runSplit(project, ['export', '--feature', 'docs/a-b.md']);
    const first = project.bytes(FEATURE);
    expect(first, 'feature file after the first export').toBeDefined();

    const run = await runSplit(project, ['export', '--feature', 'docs/a/b.md']);

    expect(project.bytes(FEATURE), 'feature file bytes').toEqual(first);
    expect(project.text(FEATURE)).toContain('Fifth failure');
    expect(project.text(FEATURE)).not.toContain('Lock expires');
    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.out, 'standard output').toHaveLength(1);
    expect(run.out[0]).toContain('docs/a-b.md');
    expect(run.out[0]).toContain('docs/a/b.md');
    expect(run.code).toBe(0);
  });

  it('T37.19 a second export of the same source rewrites its feature file', async () => {
    // Test T37.19 «Two sources with the same feature file name»: `beautyfact/features/docs-a-b.feature` now holds `the user fails twice more`. Exit code 0.
    const project = makeProject({ 'docs/a-b.md': FIFTH_FAILURE }, { ...SHARED_CONFIG, watch: ['docs/*.md', 'docs/a/*.md'] });
    await runSplit(project, ['export', '--feature', 'docs/a-b.md']);
    project.write('docs/a-b.md', FIFTH_FAILURE.replace('**When** the user fails once more', '**When** the user fails twice more'));

    const run = await runSplit(project, ['export', '--feature', 'docs/a-b.md']);

    expect(project.text(FEATURE)).toContain('the user fails twice more');
    expect(run.code).toBe(0);
  });

  it('T37.20 the legend names each type’s modifiers, variants, and fields on that type’s line', async () => {
    // Test T37.20 «Legend lists what each type accepts»: the line that names `note` also names `pinned`, `boxed`, and `owner`; the line that names `tip` names none of them; the command exits with code 0
    const config: Config = {
      ...SHARED_CONFIG,
      types: {
        ...SHARED_CONFIG.types,
        note: { tag: 'aside', mods: ['pinned'], variants: { boxed: {} }, fields: ['owner'] },
        tip: { tag: 'aside' },
      },
    };
    const project = makeProject({}, config);

    const run = await runSplit(project, ['legend']);

    const accepted = ['pinned', 'boxed', 'owner'];
    const noteLines = run.lines.filter((line) => namesWord(line, 'note'));
    expect(noteLines, 'lines naming note').toHaveLength(1);
    expect(accepted.filter((word) => !namesWord(noteLines[0] ?? '', word)), `missing from «${noteLines[0] ?? ''}»`).toEqual([]);
    const tipLines = run.lines.filter((line) => namesWord(line, 'tip'));
    expect(tipLines, 'lines naming tip').toHaveLength(1);
    expect(accepted.filter((word) => namesWord(tipLines[0] ?? '', word)), `named in «${tipLines[0] ?? ''}»`).toEqual([]);
    expect(run.code).toBe(0);
  });
});
