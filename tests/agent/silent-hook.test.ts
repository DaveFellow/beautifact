import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { changedPaths, link, logLines, makeNestedProject, tree } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { realOrSelf, traceReads } from '../support/read-trace.js';
import { claudeCall, expectNoAgentOutput, HOOK_CONFIG, NOTES_TAIL, runHook } from '../support/hook.js';

const PAGE = pagePathFor('docs/login.md');

describe('Hook after an agent write', () => {
  it('001-S03-T1.2 «Watched write rebuilds with no agent output»', async () => {
    // Test 001-S03-T1.2 «Watched write rebuilds with no agent output»: the page is written; no agent output; `beautifact/build.log` holds a missing-hint line that names «Notes»
    const project = makeProject({ 'docs/login.md': `${LOGIN_SOURCE}${NOTES_TAIL}` }, HOOK_CONFIG);

    const run = await runHook(project, claudeCall(project.path('docs/login.md')));

    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    expectNoAgentOutput(run);
    const missing = logLines(project).filter((line) => /missing-hint/i.test(line) && line.includes('Notes'));
    expect(missing.length, 'missing-hint lines naming Notes in build.log').toBeGreaterThan(0);
  });

  it('001-S03-T1.3 «Unwatched write builds nothing»', async () => {
    // Test 001-S03-T1.3 «Unwatched write builds nothing»: no file under `beautifact/` is created or changed; `notes/todo.md` and `docs/login.md` are never read; no agent output
    const project = makeProject(
      { 'docs/login.md': LOGIN_SOURCE, 'notes/todo.md': '## Session timeout\n<!-- bf:sec x8r5 -->\n' },
      HOOK_CONFIG,
    );
    const before = tree(project, 'beautifact');

    const trace = traceReads(project.root);
    const run = await runHook(project, claudeCall(project.path('notes/todo.md')));
    trace.stop();

    expect(changedPaths(before, tree(project, 'beautifact')), 'files created or changed under beautifact/').toEqual([]);
    for (const source of ['notes/todo.md', 'docs/login.md']) {
      const targets = [project.path(source), realOrSelf(project.path(source))];
      expect(trace.paths.filter((path) => targets.includes(path)), `reads of ${source}`).toEqual([]);
    }
    expectNoAgentOutput(run);
  });

  it('001-S03-T1.4 «Hook input that is not a tool call builds nothing»', async () => {
    // Test 001-S03-T1.4 «Hook input that is not a tool call builds nothing»: each run creates or changes no file under `beautifact/`, and gives no agent output
    const inputs: [string, string][] = [
      ['empty', ''],
      ['not json', 'not json'],
      ['cut off', '{"tool_name":"Write"'],
      ['no tool call', '{"hello":1}'],
    ];
    for (const [label, input] of inputs) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
      const before = tree(project, 'beautifact');

      const run = await runHook(project, input);

      expect(changedPaths(before, tree(project, 'beautifact')), `files created or changed under beautifact/ (${label})`).toEqual([]);
      expectNoAgentOutput(run, label);
    }
  });

  it('001-S03-T1.5 «Hook input that is not a tool call builds nothing»', async () => {
    // Test 001-S03-T1.5 «Hook input that is not a tool call builds nothing»: each run writes no page, and creates or changes no file under `beautifact/` except `beautifact/build.log`; leaves the bytes of `outside.md` unchanged; gives no agent output
    const config = { ...HOOK_CONFIG, watch: ['**/*.md'] };
    const cases: [string, (root: string) => string][] = [
      ['absolute path with ..', (root) => `${root}/../outside.md`],
      ['relative ../', () => '../outside.md'],
      ['backslash segments', () => 'docs\\..\\..\\outside.md'],
      ['symlink to outside', (root) => `${root}/docs/outside.md`],
    ];
    for (const [label, pathFor] of cases) {
      const { parent, project } = makeNestedProject({}, { 'outside.md': LOGIN_SOURCE }, config);
      link(project, 'docs/outside.md', parent.path('outside.md'));
      const outsideBefore = parent.bytes('outside.md');
      const before = tree(project, 'beautifact');

      const run = await runHook(project, claudeCall(pathFor(project.root)));

      const changed = changedPaths(before, tree(project, 'beautifact')).filter((path) => path !== 'beautifact/build.log');
      expect(changed, `files created or changed under beautifact/ other than build.log (${label})`).toEqual([]);
      expect(project.bytes(pagePathFor('docs/outside.md')), `page for docs/outside.md (${label})`).toBeUndefined();
      expect(parent.bytes('outside.md'), `bytes of outside.md (${label})`).toEqual(outsideBefore);
      expectNoAgentOutput(run, label);
    }
  });

  it('001-S03-T1.6 «Hook input that is not a tool call builds nothing»', async () => {
    // Test 001-S03-T1.6 «Hook input that is not a tool call builds nothing»: the hook never throws, always exits with code 0, and prints nothing to stderr
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);
    const filePath = fc.oneof(
      fc.string(),
      fc.double(),
      fc.integer(),
      fc.constant(null),
      fc.array(fc.string(), { maxLength: 3 }),
      fc.dictionary(fc.string({ maxLength: 4 }), fc.string({ maxLength: 4 }), { maxKeys: 3 }),
    );
    const input = fc.oneof(fc.string(), filePath.map((path) => claudeCall(path)));

    await fc.assert(
      fc.asyncProperty(input, async (stdin) => {
        const run = await runHook(project, stdin);
        expect(run.code, 'exit code').toBe(0);
        expect(run.err, 'stderr').toEqual([]);
      }),
      { numRuns: 60 },
    );
  }, 60_000);

  it('001-S03-T1.7 «Hook input that is not a tool call builds nothing»', async () => {
    // Test 001-S03-T1.7 «Hook input that is not a tool call builds nothing»: no page is written, and no agent output
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, HOOK_CONFIG);

    const run = await runHook(project, claudeCall(project.path('docs/login.md'), 'Read'));

    expect(project.bytes(PAGE), `${PAGE}`).toBeUndefined();
    expectNoAgentOutput(run);
  });
});
