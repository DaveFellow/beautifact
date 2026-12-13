import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasControl, link, logLines, makeNestedProject, runCli, terminalLines } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject } from '../support/project.js';

const ESC = '\u001b';
const BEL = '\u0007';

/** The T1.7 source, with `heading` as the text of the untyped `## Notes` heading. */
function notesSource(heading: string): string {
  return `## Login
<!-- bf:sec m4q1 -->

## ${heading}

Open items
`;
}

const SESSION_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

/** C0 controls from U+0001 to U+001F, except tab, LF, and CR. */
const c0 = fc
  .integer({ min: 0x01, max: 0x1f })
  .filter((code) => code !== 0x09 && code !== 0x0a && code !== 0x0d)
  .map((code) => String.fromCodePoint(code));
const del = fc.constant('\u007f');
const c1 = fc.integer({ min: 0x80, max: 0x9f }).map((code) => String.fromCodePoint(code));
const csi = fc
  .tuple(fc.array(fc.integer({ min: 0, max: 99 }), { maxLength: 3 }), fc.constantFrom('A', 'B', 'K', 'J', 'm', 'H'))
  .map(([params, final]) => `${ESC}[${params.join(';')}${final}`);
const osc = fc.stringMatching(/^[a-z0-9 ]{0,8}$/).map((title) => `${ESC}]0;${title}${BEL}`);

/**
 * Control text for inside the word «Notes». It ends with a full `ESC [0m` sequence, so no lone ESC
 * or C1 introducer in it can take a letter of «Notes» as the end of its sequence.
 */
const headingControls = fc
  .array(fc.oneof(c0, del, c1, csi, osc), { minLength: 1, maxLength: 8 })
  .map((pieces) => `${pieces.join('')}${ESC}[0m`);

/** Control text for a file name: LF, CR, BEL, VT, DEL, C1 controls, and two CSI sequences. */
const nameControls = fc
  .array(fc.oneof(fc.constantFrom('\n', '\r', BEL, '\u000b', '\u007f', `${ESC}[31m`, `${ESC}[2K`), c1), {
    minLength: 1,
    maxLength: 6,
  })
  .map((pieces) => pieces.join(''));

describe('Clean report lines', () => {
  it('T24.1 a color escape sequence in an untyped heading is removed from the report and the log', async () => {
    // Test T24.1 «Escape sequence in a heading is removed»: the missing-hint line in the output holds `Notes`, and holds no ESC, no `[31m`, and no `[0m`; the matching line in `beautifact/build.log` holds `Notes`, and holds no ESC, no `[31m`, and no `[0m`
    const project = makeProject({ 'docs/login.md': notesSource(`${ESC}[31mNotes${ESC}[0m`) });

    const run = await runCli(project, ['build', 'docs/login.md']);

    const missing = terminalLines(run.lines).filter((line) => /missing-hint/i.test(line));
    expect(missing, 'missing-hint lines in the output').toHaveLength(1);
    const logged = logLines(project).filter((line) => /missing-hint/i.test(line));
    expect(logged, 'missing-hint lines in beautifact/build.log').toHaveLength(1);
    for (const [where, line] of [['output', missing[0] ?? ''], ['build.log', logged[0] ?? '']] as const) {
      expect(line, `${where} line`).toContain('Notes');
      expect(line, `${where} line`).not.toContain(ESC);
      expect(line, `${where} line`).not.toContain('[31m');
      expect(line, `${where} line`).not.toContain('[0m');
    }
  });

  it('T24.2 control characters and escape sequences inside an untyped heading never reach a report or log line', async () => {
    // Test T24.2 «Escape sequence in a heading is removed»: no line in the output or in `beautifact/build.log` holds a character from `U+0000` to `U+001F` other than tab; no such line holds `U+007F` or a character from `U+0080` to `U+009F`; the missing-hint line holds `Notes`; the output and `beautifact/build.log` have the same number of lines as the fresh copy's
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), headingControls, async (at, controls) => {
        const heading = `${'Notes'.slice(0, at)}${controls}${'Notes'.slice(at)}`;
        const project = makeProject({ 'docs/login.md': notesSource(heading) });
        const fresh = makeProject({ 'docs/login.md': notesSource('Notes') });

        const run = await runCli(project, ['build', 'docs/login.md']);
        const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

        const label = JSON.stringify(heading);
        const output = terminalLines(run.lines);
        const log = logLines(project);
        expect(output.filter(hasControl), `output lines with a control character (${label})`).toEqual([]);
        expect(log.filter(hasControl), `build.log lines with a control character (${label})`).toEqual([]);
        const missing = output.filter((line) => /missing-hint/i.test(line));
        expect(missing.length, `missing-hint lines (${label})`).toBeGreaterThan(0);
        for (const line of missing) expect(line, `missing-hint line (${label})`).toContain('Notes');
        expect(output, `output lines (${label})`).toHaveLength(terminalLines(freshRun.lines).length);
        expect(log, `build.log lines (${label})`).toHaveLength(logLines(fresh).length);
      }),
      { numRuns: 40 },
    );
  }, 60_000);

  // Skipped on Windows: it cannot create a file name that holds a newline.
  it.skipIf(process.platform === 'win32')('T24.3 a newline in a skipped file name stays on one report and log line', async () => {
    // Test T24.3 «Newline in a file name stays on one line»: the output and `beautifact/build.log` have the same number of lines as the fresh copy's; one output line holds both `docs/a` and `b.md`; the command exits with code 0
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE });
    link(project, 'docs/a\nb.md', parent.path('outside.md'));
    const freshLayout = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE });
    link(freshLayout.project, 'docs/ab.md', freshLayout.parent.path('outside.md'));

    const run = await runCli(project, ['build', '--all']);
    const freshRun = await runCli(freshLayout.project, ['build', '--all']);

    const output = terminalLines(run.lines);
    expect(output, 'output lines').toHaveLength(terminalLines(freshRun.lines).length);
    expect(logLines(project), 'build.log lines').toHaveLength(logLines(freshLayout.project).length);
    expect(output.filter((line) => line.includes('docs/a') && line.includes('b.md')), 'lines naming the file').toHaveLength(1);
    expect(run.code).toBe(0);
  });

  // Skipped on Windows: it cannot create a file name that holds a control character.
  it.skipIf(process.platform === 'win32')('T24.4 control text in a skipped file name never splits or colors a report or log line', async () => {
    // Test T24.4 «Newline in a file name stays on one line»: the output and `beautifact/build.log` have the same number of lines as the fresh copy's; no line in either holds a character from `U+0000` to `U+001F` other than tab; no line in either holds `U+007F` or a character from `U+0080` to `U+009F`
    await fc.assert(
      fc.asyncProperty(nameControls, async (controls) => {
        const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE });
        link(project, `docs/a${controls}b.md`, parent.path('outside.md'));
        const freshLayout = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE });
        link(freshLayout.project, 'docs/ab.md', freshLayout.parent.path('outside.md'));

        const run = await runCli(project, ['build', '--all']);
        const freshRun = await runCli(freshLayout.project, ['build', '--all']);

        const label = JSON.stringify(controls);
        const output = terminalLines(run.lines);
        const log = logLines(project);
        expect(output, `output lines (${label})`).toHaveLength(terminalLines(freshRun.lines).length);
        expect(log, `build.log lines (${label})`).toHaveLength(logLines(freshLayout.project).length);
        expect(output.filter(hasControl), `output lines with a control character (${label})`).toEqual([]);
        expect(log.filter(hasControl), `build.log lines with a control character (${label})`).toEqual([]);
      }),
      { numRuns: 30 },
    );
  }, 60_000);
});
