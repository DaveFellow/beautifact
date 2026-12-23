import { describe, expect, it } from 'vitest';
import { changedPaths, logLines, makeNestedProject, tree } from '../support/outside-root.js';
import { claudeCall, cursorEdit, expectNoAgentOutput, HOOK_CONFIG, NOTES_TAIL, runHook } from '../support/hook.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project } from '../support/project.js';
import { realOrSelf, traceReads } from '../support/read-trace.js';

const SOURCE = 'docs/login.md';
const PAGE = pagePathFor(SOURCE);

function articles(project: Project): number {
  return project
    .page(SOURCE)
    .elements()
    .filter((element) => element.tag === 'article').length;
}

describe('Silent rebuild', () => {
  it('004-S07-T8.1 «Watched write rebuilds with no agent output»', async () => {
    // Test 004-S07-T8.1 «Watched write rebuilds with no agent output»: The page holds `k7m2` as an `article`. The hook prints nothing on either stream and exits 0. `beautifact/build.log` holds the missing-hint line for `Notes`.
    const source = [
      '### Login',
      '<!-- bf:req k7m2 -->',
      'Lock the account after five failures.',
      '',
      '### Tasks',
      '<!-- bf:steps t2n8 -->',
      '- Add the counter',
      NOTES_TAIL,
    ].join('\n');
    const calls: [string, (path: string) => string][] = [
      ['claude', (path) => claudeCall(path)],
      ['cursor', cursorEdit],
    ];
    for (const [label, call] of calls) {
      const project = makeProject({ [SOURCE]: source });
      project.write(
        'beautifact/config.json',
        `${JSON.stringify({ ...HOOK_CONFIG, practice: ['must-task', 'task-done-when', 'removed-reason'] }, null, 2)}\n`,
      );

      const run = await runHook(project, call(project.path(SOURCE)));

      expectNoAgentOutput(run, label);
      expect(project.page(SOURCE).get('k7m2').tag, label).toBe('article');
      const missing = logLines(project).filter((line) => /missing-hint/i.test(line) && line.includes('Notes'));
      expect(missing.length, `missing-hint lines naming Notes (${label})`).toBeGreaterThan(0);
    }
  });

  it('004-S07-T8.2 «Watched write rebuilds with no agent output»', async () => {
    // Test 004-S07-T8.2 «Watched write rebuilds with no agent output»: The hook finishes in at most 1000 ms, and the page holds 100 `article` elements.
    const source = Array.from(
      { length: 100 },
      (_, at) => `### Requirement ${String(at)}\n<!-- bf:req -->\nThe system shall keep rule ${String(at)}.\n`,
    ).join('\n');
    const project = makeProject({ [SOURCE]: source }, HOOK_CONFIG);

    const start = performance.now();
    const run = await runHook(project, claudeCall(project.path(SOURCE)));
    const elapsed = performance.now() - start;

    expectNoAgentOutput(run);
    expect(elapsed).toBeLessThanOrEqual(1000);
    expect(project.bytes(PAGE), `${PAGE} is written`).toBeDefined();
    expect(articles(project)).toBe(100);
  });

  it('004-S07-T8.3 «Unwatched write builds nothing»', async () => {
    // Test 004-S07-T8.3 «Unwatched write builds nothing»: Every file under `beautifact/` keeps its bytes, and none is added. `notes/todo.md` and `docs/login.md` are never read, checked as in 001-S03-T1.3. No output, exit 0.
    const project = makeProject(
      { [SOURCE]: LOGIN_SOURCE, 'notes/todo.md': '## Session timeout\n<!-- bf:sec x8r5 -->\n' },
      HOOK_CONFIG,
    );
    const before = tree(project, 'beautifact');

    const trace = traceReads(project.root);
    const run = await runHook(project, claudeCall(project.path('notes/todo.md')));
    trace.stop();

    const after = tree(project, 'beautifact');
    expect(changedPaths(before, after), 'files created or changed under beautifact/').toEqual([]);
    expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
    for (const source of ['notes/todo.md', SOURCE]) {
      const targets = [project.path(source), realOrSelf(project.path(source))];
      expect(trace.paths.filter((path) => targets.includes(path)), `reads of ${source}`).toEqual([]);
    }
    expectNoAgentOutput(run);
  });

  it('004-S07-T8.4 «Hook input that is not a tool call builds nothing»', async () => {
    // Test 004-S07-T8.4 «Hook input that is not a tool call builds nothing»: No page is written, and `beautifact/themes/` keeps its bytes. Nothing is printed, and each run exits 0.
    const inputs: [string, string][] = [
      ['empty', ''],
      ['cut off', '{'],
      ['list', '[]'],
      ['outside the root', claudeCall('../outside.md')],
    ];
    for (const [label, input] of inputs) {
      const { project } = makeNestedProject(
        { [SOURCE]: LOGIN_SOURCE },
        { 'outside.md': '## Out\n<!-- bf:sec x8r5 -->\n' },
        HOOK_CONFIG,
      );
      const before = tree(project, 'beautifact/themes');

      const run = await runHook(project, input);

      expectNoAgentOutput(run, label);
      expect([...tree(project, 'beautifact/docs').keys()], `pages (${label})`).toEqual([]);
      expect(tree(project, 'beautifact/themes'), `theme files (${label})`).toEqual(before);
    }
  });
});
