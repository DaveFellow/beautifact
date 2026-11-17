import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { link, logLines, makeNestedProject, runCli, terminalLines, type CliRun } from '../support/outside-root.js';
import { LOGIN_SOURCE, type Project } from '../support/project.js';

/** U+061C, U+200E, U+200F, U+200B to U+200D, and U+FEFF. */
const INVISIBLE = [0x061c, 0x200e, 0x200f, 0x200b, 0x200c, 0x200d, 0xfeff].map((code) => String.fromCodePoint(code));

const invisibleText = fc
  .array(fc.constantFrom(...INVISIBLE), { minLength: 1, maxLength: 8 })
  .map((chars) => chars.join(''));

function hasInvisible(line: string): boolean {
  return [...line].some((char) => INVISIBLE.includes(char));
}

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
function projectWithOutsideLink(name: string): Project {
  const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': SESSION_SOURCE });
  link(project, `docs/${name}`, parent.path('outside.md'));
  return project;
}

interface Built {
  project: Project;
  run: CliRun;
}

describe('Invisible characters', () => {
  it('T32.1 invisible bidi and zero-width characters in a file name or heading never reach a report or log line', async () => {
    // Test T32.1 «Bidi control in a file name is removed»: no line in the output or in `beautyfact/build.log` holds any of those characters; the output and `beautyfact/build.log` have the same number of lines as the fresh copy's; for the file name, one output line holds both `docs/a` and `b.md`. For the heading, the missing-hint line holds `Notes`.
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('file name', 'heading'),
        fc.integer({ min: 1, max: 4 }),
        invisibleText,
        async (spot, at, text) => {
          const make = async (inserted: string): Promise<Built> => {
            if (spot === 'file name') {
              const project = projectWithOutsideLink(`a${inserted}b.md`);
              return { project, run: await runCli(project, ['build', '--all']) };
            }
            const heading = `${'Notes'.slice(0, at)}${inserted}${'Notes'.slice(at)}`;
            const { project } = makeNestedProject({ 'docs/login.md': notesSource(heading) });
            return { project, run: await runCli(project, ['build', 'docs/login.md']) };
          };
          const built = await make(text);
          const fresh = await make('');

          const label = `${spot}: ${JSON.stringify(text)}`;
          const output = terminalLines(built.run.lines);
          const log = logLines(built.project);
          expect(output.filter(hasInvisible), `output lines with an invisible character (${label})`).toEqual([]);
          expect(log.filter(hasInvisible), `build.log lines with an invisible character (${label})`).toEqual([]);
          expect(output, `output lines (${label})`).toHaveLength(terminalLines(fresh.run.lines).length);
          expect(log, `build.log lines (${label})`).toHaveLength(logLines(fresh.project).length);
          if (spot === 'file name') {
            const naming = output.filter((line) => line.includes('docs/a') && line.includes('b.md'));
            expect(naming, `lines naming the file (${label})`).toHaveLength(1);
          } else {
            const missing = output.filter((line) => /missing-hint/i.test(line));
            expect(missing.length, `missing-hint lines (${label})`).toBeGreaterThan(0);
            for (const line of missing) expect(line, `missing-hint line (${label})`).toContain('Notes');
          }
        },
      ),
      { numRuns: 40 },
    );
  }, 60_000);
});
