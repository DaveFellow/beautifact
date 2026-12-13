import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasControl, runCli } from '../support/outside-root.js';
import { makeProject, type Project } from '../support/project.js';
import { ESC, hasBidiOrSeparator, unsafeText } from '../support/unsafe-text.js';

const FEATURE = 'beautifact/features/docs-login.feature';
const PHRASE = 'the user fails once more';

/** The T4.5 source, with `when` as the text of the «Fifth failure» `When` step. */
function featureSource(when: string): string {
  return `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** ${when}
- **Then** login is blocked

#### Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass
- **Then** login is allowed
`;
}

/** The lines of the exported feature file. Asserts it exists. */
function featureLines(project: Project): string[] {
  const text = project.text(FEATURE);
  expect(text, `${FEATURE} is written`).toBeTypeOf('string');
  return (text ?? '').split('\n');
}

/** The `When` lines of a feature file that hold «the user fails once more». */
function whenLinesWithPhrase(lines: string[]): string[] {
  return lines.filter((line) => /^\s*When\b/.test(line) && line.includes(PHRASE));
}

describe('Clean feature files', () => {
  it('T28.1 a color escape sequence in a step is kept out of the feature file', async () => {
    // Test T28.1 «Control character stays out of the feature file»: `beautifact/features/docs-login.feature` holds no ESC, no `[31m`, and no `[0m`; one `When` line in it holds `the user fails once more`
    const project = makeProject({ 'docs/login.md': featureSource(`the user ${ESC}[31mfails${ESC}[0m once more`) });

    await runCli(project, ['export', '--feature', 'docs/login.md']);

    const text = featureLines(project).join('\n');
    expect(text).not.toContain(ESC);
    expect(text).not.toContain('[31m');
    expect(text).not.toContain('[0m');
    expect(whenLinesWithPhrase(featureLines(project)), `When lines holding «${PHRASE}»`).toHaveLength(1);
  });

  it('T28.2 control characters, bidi controls, and escape sequences in a step never reach the feature file', async () => {
    // Test T28.2 «Control character stays out of the feature file»: no line of `beautifact/features/docs-login.feature` holds a character from `U+0000` to `U+001F` other than tab; no line of it holds `U+007F`, `U+0080` to `U+009F`, `U+202A` to `U+202E`, `U+2066` to `U+2069`, `U+2028`, or `U+2029`; one `When` line in it holds `the user fails once more`; it has the same number of lines as the fresh copy's feature file
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), unsafeText, async (at, text) => {
        const fails = `${'fails'.slice(0, at)}${text}${'fails'.slice(at)}`;
        const project = makeProject({ 'docs/login.md': featureSource(`the user ${fails} once more`) });
        const fresh = makeProject({ 'docs/login.md': featureSource(PHRASE) });

        await runCli(project, ['export', '--feature', 'docs/login.md']);
        await runCli(fresh, ['export', '--feature', 'docs/login.md']);

        const label = JSON.stringify(fails);
        const lines = featureLines(project);
        expect(lines.filter(hasControl), `feature lines with a control character (${label})`).toEqual([]);
        expect(lines.filter(hasBidiOrSeparator), `feature lines with a bidi control or separator (${label})`).toEqual([]);
        expect(whenLinesWithPhrase(lines), `When lines holding «${PHRASE}» (${label})`).toHaveLength(1);
        expect(lines, `feature lines (${label})`).toHaveLength(featureLines(fresh).length);
      }),
      { numRuns: 40 },
    );
  }, 60_000);
});
