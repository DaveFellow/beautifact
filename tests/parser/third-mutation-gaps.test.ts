import { describe, expect, it } from 'vitest';
import { logLines, terminalLines } from '../support/outside-root.js';
import { makeProject, SHARED_CONFIG } from '../support/project.js';
import { runSplit } from '../support/split-run.js';

const ESC = '\u001b';
const BEL = '\u0007';
const FEATURE = 'beautifact/features/docs-a-b.feature';
const OWNERS = 'beautifact/feature-sources.json';

/** The T1.7 source, with `heading` as the text of the untyped `## Notes` heading. */
function notesSource(heading: string): string {
  return `## Login
<!-- bf:sec m4q1 -->

## ${heading}

Open items
`;
}

/** The missing-hint lines of the output and of `beautifact/build.log`, by where they were printed. */
function missingHintLines(lines: string[], log: string[]): [string, string[]][] {
  const missing = (from: string[]): string[] => from.filter((line) => /missing-hint/i.test(line));
  return [
    ['output', missing(terminalLines(lines))],
    ['build.log', missing(log)],
  ];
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

describe('Mutation gaps, third run', () => {
  it('T40.1 OSC and CSI sequences in an untyped heading leave exactly its visible text', async () => {
    // Test T40.1 «Escape sequence in a heading is removed»: cases 1–4: the heading in the missing-hint line, in the output and in `beautifact/build.log`, reads exactly «Notes after»; case 5: that line holds `after`; case 6: the build finishes within the test timeout, exits 0, and the line holds `before`; no line holds ESC
    const fresh = makeProject({ 'docs/login.md': notesSource('Notes after') });
    const freshRun = await runSplit(fresh, ['build', 'docs/login.md']);
    const freshLines = new Map(missingHintLines(freshRun.lines, logLines(fresh)));

    const exact: [string, string][] = [
      ['OSC closed by ESC \\', `Notes${ESC}]0;x${ESC}\\ after`],
      ['OSC closed by BEL', `Notes${ESC}]0;x${BEL} after`],
      ['CSI with a space', `Notes${ESC}[0 q after`],
      ['OSC cut by a CSI', `Notes${ESC}]0;x${ESC}[31m after`],
    ];
    const holding: [string, string, string][] = [
      ['two-byte escape', `Notes${ESC}7 after`, 'after'],
      ['OSC that never ends', `before${ESC}]0;x`, 'before'],
    ];

    for (const [label, heading] of exact) {
      const project = makeProject({ 'docs/login.md': notesSource(heading) });

      const run = await runSplit(project, ['build', 'docs/login.md']);

      for (const [where, missing] of missingHintLines(run.lines, logLines(project))) {
        expect(missing, `missing-hint lines in the ${where} (${label})`).toHaveLength(1);
        expect(missing[0], `${where} line (${label})`).toContain('Notes after');
        expect(missing[0], `${where} line (${label}) equals the line for the heading «Notes after»`).toBe(freshLines.get(where)?.[0]);
      }
      for (const line of [...terminalLines(run.lines), ...logLines(project)]) expect(line, `line (${label})`).not.toContain(ESC);
    }

    for (const [label, heading, kept] of holding) {
      const project = makeProject({ 'docs/login.md': notesSource(heading) });

      const run = await runSplit(project, ['build', 'docs/login.md']);

      expect(run.code, `exit code (${label})`).toBe(0);
      for (const [where, missing] of missingHintLines(run.lines, logLines(project))) {
        expect(missing, `missing-hint lines in the ${where} (${label})`).toHaveLength(1);
        expect(missing[0], `${where} line (${label})`).toContain(kept);
      }
      for (const line of [...terminalLines(run.lines), ...logLines(project)]) expect(line, `line (${label})`).not.toContain(ESC);
    }
  }, 20_000);

  it('T40.5 diff with no from after an edit and two builds classifies the edited block as changed', async () => {
    // Test T40.5 «Diff with no --from»: the history holds only v0001 and v0002, so `beautifact/history/docs/login.md/v0003.md` does not exist. `k7m2` is classified `changed`, and the exit code is 0.
    const source = `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;
    const project = makeProject({ 'docs/login.md': source });
    await runSplit(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', source.replace('15 min', '30 min'));
    await runSplit(project, ['build', 'docs/login.md']);
    await runSplit(project, ['build', 'docs/login.md']);

    const run = await runSplit(project, ['diff', 'docs/login.md']);

    expect(project.bytes('beautifact/history/docs/login.md/v0001.md'), 'saved version v0001').toBeDefined();
    expect(project.bytes('beautifact/history/docs/login.md/v0002.md'), 'saved version v0002').toBeDefined();
    expect(project.bytes('beautifact/history/docs/login.md/v0003.md'), 'no saved version v0003').toBeUndefined();
    expect(run.lines.filter((line) => line.includes('k7m2')), 'lines naming k7m2').toEqual(['k7m2 changed']);
    expect(run.code).toBe(0);
  });

  it('T40.7 a second source with the same feature name keeps the first file when the owner record was not JSON', async () => {
    // Test T40.7 «Two sources with the same feature file name»: after the second export, `beautifact/features/docs-a-b.feature` is byte-identical to its state after the first. One line names both sources. Both exports exit 0.
    const project = makeProject(
      { 'docs/a-b.md': FIFTH_FAILURE, 'docs/a/b.md': LOCK_EXPIRES, [OWNERS]: 'not json' },
      { ...SHARED_CONFIG, watch: ['docs/*.md', 'docs/a/*.md'] },
    );

    const first = await runSplit(project, ['export', '--feature', 'docs/a-b.md']);
    const afterFirst = project.bytes(FEATURE);
    const second = await runSplit(project, ['export', '--feature', 'docs/a/b.md']);

    expect(afterFirst, `${FEATURE} after the first export`).toBeDefined();
    expect(project.bytes(FEATURE), `${FEATURE} after the second export`).toEqual(afterFirst);
    expect(
      second.lines.filter((line) => line.includes('docs/a-b.md') && line.includes('docs/a/b.md')),
      'lines naming both sources',
    ).toHaveLength(1);
    expect(first.code, 'exit code of the first export').toBe(0);
    expect(second.code, 'exit code of the second export').toBe(0);
  });
});
