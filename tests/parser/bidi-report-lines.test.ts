import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { link, logLines, makeNestedProject, runCli, terminalLines, type Layout } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject } from '../support/project.js';
import { bidiText, hasBidiOrSeparator } from '../support/unsafe-text.js';

const SESSION_SOURCE = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

/** The T1.7 source, with `heading` as the text of the untyped `## Notes` heading. */
function notesSource(heading: string): string {
  return `## Login
<!-- bf:sec m4q1 -->

## ${heading}

Open items
`;
}

/** The T24.5 project: the §7 source, and a symlink in `docs/` named `name` that points to `<root>/../outside.md`. */
function projectWithOutsideLink(name: string): Layout {
  const layout = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE });
  link(layout.project, `docs/${name}`, layout.parent.path('outside.md'));
  return layout;
}

describe('Bidi controls in report lines', () => {
  it('T24.5 a bidi control in a skipped file name is removed from the report and the log', async () => {
    // Test T24.5 «Bidi control in a file name is removed»: no line in the output or in `beautifact/build.log` holds `U+202E`; one output line holds both `docs/a` and `b.md`; the output and `beautifact/build.log` have the same number of lines as the fresh copy's; the command exits with code 0
    const { project } = projectWithOutsideLink('a‮b.md');
    const fresh = projectWithOutsideLink('ab.md').project;

    const run = await runCli(project, ['build', '--all']);
    const freshRun = await runCli(fresh, ['build', '--all']);

    const output = terminalLines(run.lines);
    const log = logLines(project);
    expect(output.filter((line) => line.includes('‮')), 'output lines holding U+202E').toEqual([]);
    expect(log.filter((line) => line.includes('‮')), 'build.log lines holding U+202E').toEqual([]);
    expect(output.filter((line) => line.includes('docs/a') && line.includes('b.md')), 'lines naming the file').toHaveLength(1);
    expect(output, 'output lines').toHaveLength(terminalLines(freshRun.lines).length);
    expect(log, 'build.log lines').toHaveLength(logLines(fresh).length);
    expect(run.code).toBe(0);
  });

  it('T24.6 bidi controls and line separators in a skipped file name never reach a report or log line', async () => {
    // Test T24.6 «Bidi control in a file name is removed»: no line in the output or in `beautifact/build.log` holds any of those characters; the output and `beautifact/build.log` have the same number of lines as the fresh copy's
    await fc.assert(
      fc.asyncProperty(bidiText, async (text) => {
        const { project } = projectWithOutsideLink(`a${text}b.md`);
        const fresh = projectWithOutsideLink('ab.md').project;

        const run = await runCli(project, ['build', '--all']);
        const freshRun = await runCli(fresh, ['build', '--all']);

        const label = JSON.stringify(text);
        const output = terminalLines(run.lines);
        const log = logLines(project);
        expect(output.filter(hasBidiOrSeparator), `output lines with a bidi control or separator (${label})`).toEqual([]);
        expect(log.filter(hasBidiOrSeparator), `build.log lines with a bidi control or separator (${label})`).toEqual([]);
        expect(output, `output lines (${label})`).toHaveLength(terminalLines(freshRun.lines).length);
        expect(log, `build.log lines (${label})`).toHaveLength(logLines(fresh).length);
      }),
      { numRuns: 30 },
    );
  }, 60_000);

  it('T24.7 bidi controls and line separators inside an untyped heading never reach a report or log line', async () => {
    // Test T24.7 «Escape sequence in a heading is removed»: no line in the output or in `beautifact/build.log` holds any of those characters; the missing-hint line holds `Notes`; the output and `beautifact/build.log` have the same number of lines as the fresh copy's
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), bidiText, async (at, text) => {
        const heading = `${'Notes'.slice(0, at)}${text}${'Notes'.slice(at)}`;
        const project = makeProject({ 'docs/login.md': notesSource(heading) });
        const fresh = makeProject({ 'docs/login.md': notesSource('Notes') });

        const run = await runCli(project, ['build', 'docs/login.md']);
        const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

        const label = JSON.stringify(heading);
        const output = terminalLines(run.lines);
        const log = logLines(project);
        expect(output.filter(hasBidiOrSeparator), `output lines with a bidi control or separator (${label})`).toEqual([]);
        expect(log.filter(hasBidiOrSeparator), `build.log lines with a bidi control or separator (${label})`).toEqual([]);
        const missing = output.filter((line) => /missing-hint/i.test(line));
        expect(missing.length, `missing-hint lines (${label})`).toBeGreaterThan(0);
        for (const line of missing) expect(line, `missing-hint line (${label})`).toContain('Notes');
        expect(output, `output lines (${label})`).toHaveLength(terminalLines(freshRun.lines).length);
        expect(log, `build.log lines (${label})`).toHaveLength(logLines(fresh).length);
      }),
      { numRuns: 30 },
    );
  }, 60_000);
});
