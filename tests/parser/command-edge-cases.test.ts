import { describe, expect, it } from 'vitest';
import { identify } from '../../src/index.js';
import { runCli } from '../support/outside-root.js';
import { idSource, makeProject, OPENSPEC_WATCH, pagePathFor, SHARED_CONFIG } from '../support/project.js';

function namesWord(text: string, word: string): boolean {
  return new RegExp(`\\b${word}\\b`).test(text);
}

const MUST_SOURCE = `### Requirement: Login lockout
<!-- bf:req.must k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;

describe('Command edge cases', () => {
  it('T35.7 bf legend through the CLI names every type and states the hint rule', async () => {
    // Test T35.7 «Legend lists every configured type»: exit code 0. The output names `req`, `ac`, `sec`, `steps`, and `diagram`, and includes the line telling the agent to write a type hint on every block and an id only on a block it cites.
    const project = makeProject();

    const run = await runCli(project, ['legend']);

    const output = run.lines.join('\n');
    expect(run.code).toBe(0);
    expect(['req', 'ac', 'sec', 'steps', 'diagram'].filter((name) => !namesWord(output, name)), 'types not named').toEqual([]);
    expect(output).toMatch(/type hint on every block/i);
    expect(output).toMatch(/\bid only on a block\b[^\n]*\bcite/i);
  });

  it('T35.13 two scenarios export as an exact feature file', async () => {
    // Test T35.13 «Acceptance blocks become a feature file»: `beautyfact/features/docs-login.feature` is exactly: `Feature: docs-login`; a blank line, then `  Scenario: Fifth failure` and its 3 step lines, each indented 4 spaces; a blank line, then `  Scenario: Second try` and its 3 step lines; there are only 2 `Scenario:` lines
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked

#### Scenario: Second try
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass
- **Then** login is allowed
`,
    });

    await runCli(project, ['export', '--feature', 'docs/login.md']);

    const feature = project.text('beautyfact/features/docs-login.feature');
    expect(feature, 'feature file').toBeTypeOf('string');
    expect((feature ?? '').replace(/\n$/, '').split('\n')).toEqual([
      'Feature: docs-login',
      '',
      '  Scenario: Fifth failure',
      '    Given 4 failed attempts',
      '    When the user fails once more',
      '    Then login is blocked',
      '',
      '  Scenario: Second try',
      '    Given the account is locked',
      '    When 15 min pass',
      '    Then login is allowed',
    ]);
  });

  it('T35.17 the OpenSpec watch list builds exactly the proposal, design, tasks, and spec.md files', async () => {
    // Test T35.17 «OpenSpec adapter watch list»: pages exist for exactly the proposal, design, tasks, and the three `spec.md` files. There is none for `notes.md` or `spec.txt`.
    const change = 'openspec/changes/001-demo';
    const files = ['proposal.md', 'design.md', 'tasks.md', 'notes.md', 'specs/spec.md', 'specs/auth/spec.md', 'specs/auth/deep/spec.md', 'specs/auth/spec.txt'];
    const project = makeProject(
      Object.fromEntries(files.map((file, n) => [`${change}/${file}`, `## Part ${n}\n\nText ${n}.\n`])),
      { ...SHARED_CONFIG, watch: OPENSPEC_WATCH },
    );

    await runCli(project, ['build', '--all']);

    const pages = [...project.snapshot('beautyfact/docs').keys()].sort();
    const expected = ['proposal.md', 'design.md', 'tasks.md', 'specs/spec.md', 'specs/auth/spec.md', 'specs/auth/deep/spec.md'];
    expect(pages).toEqual(expected.map((file) => pagePathFor(`${change}/${file}`)).sort());
  });

  it('T35.18 a must requirement needs a steps citation from any watched file, and the rule runs by default', async () => {
    // Test T35.18 «Must requirement without a task»: cases 1 and 4 each print one `must-task` line naming `k7m2`. Cases 2 and 3 print none. Exit code 0 in all four.
    const { practice: _practice, ...noPractice } = SHARED_CONFIG;
    const cases: { label: string; files: Record<string, string>; config?: string; expected: number }[] = [
      {
        label: 'cited only by a req',
        files: { 'docs/login.md': `${MUST_SOURCE}\n### Requirement: Session timeout\n<!-- bf:req x8r5 ^k7m2 -->\nWHEN 30 min pass THE SYSTEM SHALL end the session\n` },
        expected: 1,
      },
      {
        label: 'cited by steps in the same file',
        files: { 'docs/login.md': `${MUST_SOURCE}\n<!-- bf:steps t2n8 >k7m2 -->\n1. Add lockout counter\n` },
        expected: 0,
      },
      {
        label: 'cited by steps in docs/tasks.md',
        files: { 'docs/login.md': MUST_SOURCE, 'docs/tasks.md': '<!-- bf:steps t2n8 >k7m2 -->\n1. Add lockout counter\n' },
        expected: 0,
      },
      {
        label: 'no practice key',
        files: { 'docs/login.md': MUST_SOURCE },
        config: `${JSON.stringify(noPractice, null, 2)}\n`,
        expected: 1,
      },
    ];
    for (const { label, files, config, expected } of cases) {
      const project = makeProject(files);
      if (config !== undefined) project.write('beautyfact/config.json', config);

      const run = await runCli(project, ['build', 'docs/login.md']);

      const mustTask = run.lines.filter((line) => /must-task/.test(line) && line.includes('k7m2'));
      expect(mustTask, `must-task lines naming k7m2 (${label})`).toHaveLength(expected);
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  });

  it('T35.19 the task-done-when rule runs only when listed and accepts a done-when sentence', async () => {
    // Test T35.19 «A rule left out of the list does not run»: the first build prints one `task-done-when` line naming `t2n8`. The second build and the control print none.
    const plain = '<!-- bf:steps t2n8 -->\n1. Write the lock rule\n2. Show the timer\n';
    const done = '<!-- bf:steps t2n8 -->\n1. Write the lock rule. Done when: the lock rule ships\n2. Show the timer\n';
    const cases: [string, string, string[], number][] = [
      ['no done-when, task-done-when listed', plain, ['task-done-when'], 1],
      ['no done-when, only must-task listed', plain, ['must-task'], 0],
      ['done-when given, task-done-when listed', done, ['task-done-when'], 0],
    ];
    for (const [label, source, practice, expected] of cases) {
      const project = makeProject({ 'docs/login.md': source }, { ...SHARED_CONFIG, practice: practice as typeof SHARED_CONFIG.practice });

      const run = await runCli(project, ['build', 'docs/login.md']);

      const lines = run.lines.filter((line) => /task-done-when/.test(line) && line.includes('t2n8'));
      expect(lines, `task-done-when lines naming t2n8 (${label})`).toHaveLength(expected);
    }
  });

  it('T35.37 identify adds ids to hints inside list items at their own indent and changes nothing else', async () => {
    // Test T35.37 «Only hints change»: each of those hints becomes `<!-- bf:sec <id> -->` at its original indent. Every other byte is identical.
    const source = '- text\n  <!-- bf:sec -->\n  para\n\n10. text\n    <!-- bf:sec -->\n    para\n';
    const project = makeProject({ 'docs/login.md': source });

    await identify({ root: project.root, files: ['docs/login.md'], newId: idSource(['h6c4', 'q1w2']) });

    const after = (project.text('docs/login.md') ?? '').split('\n');
    const before = source.split('\n');
    expect(after, 'line count').toHaveLength(before.length);
    const bullet = /^ {2}<!-- bf:sec (\S+) -->$/.exec(after[1] ?? '')?.[1];
    const ordered = /^ {4}<!-- bf:sec (\S+) -->$/.exec(after[5] ?? '')?.[1];
    expect([bullet, ordered].sort(), 'ids written into the two hints').toEqual(['h6c4', 'q1w2']);
    const restored = after.map((line) => line.replace(/^( *<!-- bf:sec) \S+ -->$/, '$1 -->'));
    expect(restored.join('\n'), 'the file without the new ids').toBe(source);
  });
});
