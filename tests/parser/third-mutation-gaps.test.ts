import { describe, expect, it } from 'vitest';
import { writeConfig, type Config } from '../../src/index.js';
import { attr, classes } from '../support/html.js';
import { logLines, terminalLines } from '../support/outside-root.js';
import { makeProject, pagePathFor, SHARED_CONFIG } from '../support/project.js';
import { namesWord, runSplit } from '../support/split-run.js';

const ESC = '\u001b';
const BEL = '\u0007';
const CONFIG = 'beautyfact/config.json';
const FEATURE = 'beautyfact/features/docs-a-b.feature';
const OWNERS = 'beautyfact/feature-sources.json';

/** The T1.7 source, with `heading` as the text of the untyped `## Notes` heading. */
function notesSource(heading: string): string {
  return `## Login
<!-- bf:sec m4q1 -->

## ${heading}

Open items
`;
}

/** The missing-hint lines of the output and of `beautyfact/build.log`, by where they were printed. */
function missingHintLines(lines: string[], log: string[]): [string, string[]][] {
  const missing = (from: string[]): string[] => from.filter((line) => /missing-hint/i.test(line));
  return [
    ['output', missing(terminalLines(lines))],
    ['build.log', missing(log)],
  ];
}

const MUST_TWO = `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.

### Requirement: Login lockout
<!-- bf:req.must k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req.must x8r5 -->
WHEN 30 min pass THE SYSTEM SHALL end the session
`;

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
    // Test T40.1 «Escape sequence in a heading is removed»: cases 1–4: the heading in the missing-hint line, in the output and in `beautyfact/build.log`, reads exactly «Notes after»; case 5: that line holds `after`; case 6: the build finishes within the test timeout, exits 0, and the line holds `before`; no line holds ESC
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

  it('T40.2 a modifier one edit from center and two from centre is fixed to center', async () => {
    // Test T40.2 «Near modifier is fixed in the page»: block `k7m2` has the class `center` and not `centre`. One `fixed:` line names `centerr` and `center`. No line names «ambiguous». The source still has `centerr`.
    const config: Config = { ...SHARED_CONFIG, types: { ...SHARED_CONFIG.types, sec: { tag: 'section', mods: ['center', 'centre'] } } };
    const source = '<!-- bf:sec.centerr k7m2 -->\nOpen items.\n';
    const project = makeProject({ 'docs/login.md': source }, config);

    const run = await runSplit(project, ['build', 'docs/login.md']);

    const block = project.page().get('k7m2');
    expect(classes(block)).toContain('center');
    expect(classes(block)).not.toContain('centre');
    const fixed = run.lines.filter((line) => /fixed:/.test(line));
    expect(fixed, 'fixed: lines').toHaveLength(1);
    expect(namesWord(fixed[0] ?? '', 'centerr'), `«${fixed[0] ?? ''}» names centerr`).toBe(true);
    expect(namesWord(fixed[0] ?? '', 'center'), `«${fixed[0] ?? ''}» names center`).toBe(true);
    expect(run.lines.filter((line) => /ambiguous/i.test(line)), 'lines naming «ambiguous»').toEqual([]);
    expect(project.text('docs/login.md')).toBe(source);
  });

  it('T40.3 two events named with their triggers are both copied, and a bare one beside them is not guessed', async () => {
    // Test T40.3 «Half pair is not guessed»: `k7m2`: `data-on` holds `click` and `hover`, `data-call` holds `button.open` and `button.peek`, and no report line names `k7m2`; `x8r5`: one report line names `openModal` for `x8r5`, and its `data-on` does not hold `click`
    const config: Config = {
      ...SHARED_CONFIG,
      types: {
        ...SHARED_CONFIG.types,
        req: {
          tag: 'article',
          class: ['card'],
          mods: ['wide', 'warn', 'must', 'should', 'could', 'wont'],
          variants: {
            card: {
              events: [
                { name: 'openModal', on: 'click', call: 'button.open' },
                { name: 'preview', on: 'hover', call: 'button.peek' },
              ],
              children: { button: { tag: 'button', functions: ['open', 'peek'] } },
            },
          },
        },
      },
    };
    const project = makeProject(
      {
        'docs/login.md': `### Requirement: Login lockout
<!-- bf:req/card k7m2|click:openModal|hover:preview -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req/card x8r5|openModal|hover:preview -->
WHEN 30 min pass THE SYSTEM SHALL end the session
`,
      },
      config,
    );

    const run = await runSplit(project, ['build', 'docs/login.md']);

    const page = project.page();
    const onK = attr(page.get('k7m2'), 'data-on') ?? '';
    const callK = attr(page.get('k7m2'), 'data-call') ?? '';
    expect(namesWord(onK, 'click'), `data-on of k7m2 «${onK}» holds click`).toBe(true);
    expect(namesWord(onK, 'hover'), `data-on of k7m2 «${onK}» holds hover`).toBe(true);
    expect(callK, 'data-call of k7m2').toContain('button.open');
    expect(callK, 'data-call of k7m2').toContain('button.peek');
    expect(run.lines.filter((line) => line.includes('k7m2')), 'lines naming k7m2').toEqual([]);
    expect(
      run.lines.filter((line) => line.includes('openModal') && line.includes('x8r5')),
      'lines naming openModal for x8r5',
    ).toHaveLength(1);
    expect(attr(page.get('x8r5'), 'data-on') ?? '', 'data-on of x8r5').not.toContain('click');
  });

  it('T40.4 a config written for framework none still warns about a must requirement no task cites', async () => {
    // Test T40.4 «Must requirement without a task»: the page is written, the exit code is 0, and one report line names `k7m2` as a must requirement with no task.
    const project = makeProject();
    project.remove(CONFIG);
    await writeConfig(project.root, { framework: 'none', watch: ['docs/*.md'] });
    project.write(
      'docs/login.md',
      '### Requirement: Login lockout\n<!-- bf:req.must k7m2 -->\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n',
    );

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(project.bytes(pagePathFor('docs/login.md')), 'page is written').toBeDefined();
    expect(run.code).toBe(0);
    expect(
      run.lines.filter((line) => line.includes('must-task') && line.includes('k7m2')),
      'must-task lines naming k7m2',
    ).toHaveLength(1);
  });

  it('T40.5 diff with no from after an edit and two builds classifies the edited block as changed', async () => {
    // Test T40.5 «Diff with no --from»: the history holds only v0001 and v0002, so `beautyfact/history/docs/login.md/v0003.md` does not exist. `k7m2` is classified `changed`, and the exit code is 0.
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

    expect(project.bytes('beautyfact/history/docs/login.md/v0001.md'), 'saved version v0001').toBeDefined();
    expect(project.bytes('beautyfact/history/docs/login.md/v0002.md'), 'saved version v0002').toBeDefined();
    expect(project.bytes('beautyfact/history/docs/login.md/v0003.md'), 'no saved version v0003').toBeUndefined();
    expect(run.lines.filter((line) => line.includes('k7m2')), 'lines naming k7m2').toEqual(['k7m2 changed']);
    expect(run.code).toBe(0);
  });

  it('T40.6 each must-task line of a fresh build is copied to the build log as it is printed', async () => {
    // Test T40.6 «Must requirement without a task»: `beautyfact/build.log` holds one line naming `k7m2` and another line naming `x8r5`. Each equals the matching line on the standard output.
    const project = makeProject({ 'docs/login.md': MUST_TWO });

    const run = await runSplit(project, ['build', 'docs/login.md']);

    const log = logLines(project);
    for (const id of ['k7m2', 'x8r5']) {
      const logged = log.filter((line) => line.includes(id));
      expect(logged, `build.log lines naming ${id}`).toHaveLength(1);
      expect(run.out.filter((line) => line.includes(id)), `standard output lines naming ${id}`).toEqual(logged);
    }
    const lockout = log.find((line) => line.includes('k7m2'));
    const timeout = log.find((line) => line.includes('x8r5'));
    expect(lockout, 'the k7m2 line is not the x8r5 line').not.toBe(timeout);
  });

  it('T40.7 a second source with the same feature name keeps the first file when the owner record was not JSON', async () => {
    // Test T40.7 «Two sources with the same feature file name»: after the second export, `beautyfact/features/docs-a-b.feature` is byte-identical to its state after the first. One line names both sources. Both exports exit 0.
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
