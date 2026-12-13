import { describe, expect, it } from 'vitest';
import type { Config } from '../../src/index.js';
import { attr, descendants, textOf, type HtmlElement } from '../support/html.js';
import { makeProject, SHARED_CONFIG, type Project } from '../support/project.js';
import { runSplit, type SplitRun } from '../support/split-run.js';

const LOGIN = 'docs/login.md';
const LOGIN_PAGE = 'beautifact/docs/docs/login.html';
const SHAPE_WORDS = ['missing-when', 'missing-then'];

const GIVEN = '**Given** 4 failed attempts';
const WHEN = '**When** the user fails once more';
const THEN = '**Then** login is blocked';

/** The base block: the Scenario heading, the `ac` hint on the next line, then one list item per entry. */
function baseBlock(items: string[]): string {
  return `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
${items.map((item) => `- ${item}`).join('\n')}
`;
}

/** The T2.3 block: the base heading and hint, then only a paragraph with no step label. */
const NO_STEPS_BLOCK = `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
The lockout rule is still open.
`;

/** The top-level fields of a block, in page order: a field nested inside another field is part of it. */
function fieldsOf(block: HtmlElement): HtmlElement[] {
  const insideAnotherField = (element: HtmlElement): boolean => {
    let parent = element.parent;
    while (parent && parent !== block) {
      if (parent.attrs.has('data-field')) return true;
      parent = parent.parent;
    }
    return false;
  };
  return descendants(block).filter((element) => element.attrs.has('data-field') && !insideAnotherField(element));
}

function fieldNames(block: HtmlElement): string[] {
  return fieldsOf(block).map((element) => attr(element, 'data-field') ?? '');
}

function fieldTexts(block: HtmlElement): string[] {
  return fieldsOf(block).map((element) => textOf(element));
}

/** Every line of `beautifact/build.log`, or none when the build wrote no log. */
function logLines(project: Project): string[] {
  return (project.text('beautifact/build.log') ?? '').split(/\r?\n/).filter((line) => line !== '');
}

/** Lines on the standard output, the error stream, and in `build.log` that hold any of `words`. */
function linesHolding(project: Project, run: SplitRun, words: string[]): string[] {
  return [...run.out, ...run.err, ...logLines(project)].filter((line) => words.some((word) => line.includes(word)));
}

/** «No shape report»: exit code 0, the page is written, and no output or log line holds the id or a shape code. */
function expectNoShapeReport(project: Project, run: SplitRun, id = 'p9w3'): void {
  expect(run.code, 'exit code').toBe(0);
  expect(project.bytes(LOGIN_PAGE), `page ${LOGIN_PAGE} is written`).toBeDefined();
  expect(linesHolding(project, run, [id, ...SHAPE_WORDS]), `lines holding ${id}, missing-when, or missing-then`).toEqual([]);
}

/** The feature file lines, trimmed. Asserts the file exists. */
function featureLines(project: Project, path = 'beautifact/features/docs-login.feature'): string[] {
  const feature = project.text(path);
  expect(feature, `feature file ${path}`).toBeTypeOf('string');
  return (feature ?? '').split(/\r?\n/).map((line) => line.trim());
}

describe('Gherkin shape', () => {
  it('002-S01-T1.1 «Given When two Then and But»', async () => {
    // Test 002-S01-T1.1 «Given When two Then and But»: block `p9w3` is a `dl`; its fields carry `data-field` set to `given`, `when`, `then`, `then`, and `but`, in that order; no shape report
    const project = makeProject({
      [LOGIN]: baseBlock([GIVEN, WHEN, THEN, '**Then** a timer is shown', '**But** the counter is not reset']),
    });

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('p9w3');
    expect(block.tag).toBe('dl');
    expect(fieldNames(block)).toEqual(['given', 'when', 'then', 'then', 'but']);
    expectNoShapeReport(project, run);
  });

  it('002-S01-T1.2 «Missing When or Then is reported»', async () => {
    // Test 002-S01-T1.2 «Missing When or Then is reported»: block `p9w3` is a `dl` with one field, `data-field="given"`, holding «4 failed attempts»; no shape report
    const project = makeProject({ [LOGIN]: baseBlock([GIVEN]) });

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('p9w3');
    expect(block.tag).toBe('dl');
    expect(fieldNames(block)).toEqual(['given']);
    expect(fieldTexts(block)[0]).toContain('4 failed attempts');
    expectNoShapeReport(project, run);
  });

  it('002-S01-T1.3 «Missing When is not reported»', async () => {
    // Test 002-S01-T1.3 «Missing When is not reported»: block `p9w3` is a `dl` whose fields are `given` then `then`; they hold «4 failed attempts» and «login is blocked»; no shape report
    const project = makeProject({ [LOGIN]: baseBlock([GIVEN, THEN]) });

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('p9w3');
    expect(block.tag).toBe('dl');
    expect(fieldNames(block)).toEqual(['given', 'then']);
    const texts = fieldTexts(block);
    expect(texts[0]).toContain('4 failed attempts');
    expect(texts[1]).toContain('login is blocked');
    expectNoShapeReport(project, run);
  });

  it('002-S01-T1.4 «Missing Then is not reported»', async () => {
    // Test 002-S01-T1.4 «Missing Then is not reported»: block `p9w3` is a `dl` whose fields are `given` then `when`; they hold «4 failed attempts» and «the user fails once more»; no shape report
    const project = makeProject({ [LOGIN]: baseBlock([GIVEN, WHEN]) });

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('p9w3');
    expect(block.tag).toBe('dl');
    expect(fieldNames(block)).toEqual(['given', 'when']);
    const texts = fieldTexts(block);
    expect(texts[0]).toContain('4 failed attempts');
    expect(texts[1]).toContain('the user fails once more');
    expectNoShapeReport(project, run);
  });

  it('002-S01-T1.5 «More than one When is not reported»', async () => {
    // Test 002-S01-T1.5 «More than one When is not reported»: the fields of `p9w3` are `given`, `when`, `when`, and `then`, in that order; the first `when` holds «the user fails once more», the second «the user waits 1 min»; no shape report
    const project = makeProject({ [LOGIN]: baseBlock([GIVEN, WHEN, '**When** the user waits 1 min', THEN]) });

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('p9w3');
    expect(fieldNames(block)).toEqual(['given', 'when', 'when', 'then']);
    const texts = fieldTexts(block);
    expect(texts[1]).toContain('the user fails once more');
    expect(texts[2]).toContain('the user waits 1 min');
    expectNoShapeReport(project, run);
  });

  it('002-S01-T1.6 «Unusual order is not reported»', async () => {
    // Test 002-S01-T1.6 «Unusual order is not reported»: the fields of `p9w3` are `then`, `when`, and `and`, in that order; they hold «login is blocked», «the user fails once more», and «a timer is shown»; no shape report
    const project = makeProject({ [LOGIN]: baseBlock([THEN, WHEN, '**And** a timer is shown']) });

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('p9w3');
    expect(fieldNames(block)).toEqual(['then', 'when', 'and']);
    const texts = fieldTexts(block);
    expect(texts[0]).toContain('login is blocked');
    expect(texts[1]).toContain('the user fails once more');
    expect(texts[2]).toContain('a timer is shown');
    expectNoShapeReport(project, run);
  });

  it('002-S01-T2.1 «And or But first is not reported»', async () => {
    // Test 002-S01-T2.1 «And or But first is not reported»: the first field of `p9w3` has `data-field="and"` and holds «4 failed attempts»; the fields are `and`, `when`, and `then`, in that order; no shape report
    const project = makeProject({ [LOGIN]: baseBlock(['**And** 4 failed attempts', WHEN, THEN]) });

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('p9w3');
    expect(fieldNames(block)).toEqual(['and', 'when', 'then']);
    expect(fieldTexts(block)[0]).toContain('4 failed attempts');
    expectNoShapeReport(project, run);
  });

  it('002-S01-T2.2 «And or But first is not reported»', async () => {
    // Test 002-S01-T2.2 «And or But first is not reported»: the first field of `p9w3` has `data-field="but"` and holds «the counter is not reset»; the fields are `but`, `when`, and `then`, in that order; no shape report
    const project = makeProject({ [LOGIN]: baseBlock(['**But** the counter is not reset', WHEN, THEN]) });

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('p9w3');
    expect(fieldNames(block)).toEqual(['but', 'when', 'then']);
    expect(fieldTexts(block)[0]).toContain('the counter is not reset');
    expectNoShapeReport(project, run);
  });

  it('002-S01-T2.3 «No steps is not reported»', async () => {
    // Test 002-S01-T2.3 «No steps is not reported»: the page has an element with id `p9w3`, and its text holds «The lockout rule is still open.»; no shape report
    const project = makeProject({ [LOGIN]: NO_STEPS_BLOCK });

    const run = await runSplit(project, ['build', LOGIN]);

    expect(textOf(project.page().get('p9w3'))).toContain('The lockout rule is still open.');
    expectNoShapeReport(project, run);
  });

  it('002-S01-T2.4 «Custom type with fields is not reported»', async () => {
    // Test 002-S01-T2.4 «Custom type with fields is not reported»: block `c3v7` holds fields `given` then `then`, with «4 failed attempts» and «login is blocked»; no shape report for `c3v7`
    const config: Config = {
      ...SHARED_CONFIG,
      types: { ...SHARED_CONFIG.types, check: { tag: 'section', fields: ['given', 'when', 'then', 'and', 'but'] } },
    };
    const project = makeProject(
      {
        [LOGIN]: `#### Check: Fifth failure
<!-- bf:check c3v7 -->
- ${GIVEN}
- ${THEN}
`,
      },
      config,
    );

    const run = await runSplit(project, ['build', LOGIN]);

    const block = project.page().get('c3v7');
    expect(fieldNames(block)).toEqual(['given', 'then']);
    const texts = fieldTexts(block);
    expect(texts[0]).toContain('4 failed attempts');
    expect(texts[1]).toContain('login is blocked');
    expectNoShapeReport(project, run, 'c3v7');
  });

  it('002-S01-T2.5 «Missing When is not reported»', async () => {
    // Test 002-S01-T2.5 «Missing When is not reported»: when the page is parsed as HTML, the `given` field's text holds `<img src=x onerror="globalThis.bfRan = 1">`; block `p9w3` holds no `img` element; no element on the page has an attribute whose name starts with `on`; no shape report
    const payload = '<img src=x onerror="globalThis.bfRan = 1">';
    const project = makeProject({ [LOGIN]: baseBlock([`**Given** ${payload}`, THEN]) });

    const run = await runSplit(project, ['build', LOGIN]);

    const page = project.page();
    const block = page.get('p9w3');
    const given = fieldsOf(block).find((element) => attr(element, 'data-field') === 'given');
    expect(given, 'the given field').toBeDefined();
    expect(textOf(given as HtmlElement)).toContain(payload);
    expect(descendants(block).filter((element) => element.tag === 'img')).toEqual([]);
    const handlers = page.elements().flatMap((element) => [...element.attrs.keys()].filter((name) => name.startsWith('on')));
    expect(handlers).toEqual([]);
    expectNoShapeReport(project, run);
  });

  it('002-S01-T3.1 «Other lint still reports»', async () => {
    // Test 002-S01-T3.1 «Other lint still reports»: the output has exactly one missing-hint line, and it names «Notes»; no output line holds `p9w3`, `missing-when`, or `missing-then`; the command exits with code 0
    const project = makeProject({
      [LOGIN]: `${baseBlock([GIVEN, THEN])}
## Notes

Open items
`,
    });

    const run = await runSplit(project, ['build', LOGIN]);

    const missingHint = run.lines.filter((line) => line.includes('missing-hint'));
    expect(missingHint, 'missing-hint lines').toHaveLength(1);
    expect(missingHint[0]).toContain('Notes');
    expect(run.lines.filter((line) => ['p9w3', ...SHAPE_WORDS].some((word) => line.includes(word)))).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('002-S01-T3.2 «Fields block shape is not linted»', async () => {
    // Test 002-S01-T3.2 «Fields block shape is not linted»: `bf build docs/login.md` exits with code 0 and writes `beautifact/docs/docs/login.html`; no output line holds `p9w3`, `r6v1`, `k2d4`, `missing-when`, or `missing-then`; `docs/login.md` is byte-identical to its state before the build
    const source = `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- ${GIVEN}
- ${THEN}

#### Scenario: Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass

#### Scenario: Retry
<!-- bf:ac k2d4 -->
- ${GIVEN}
- ${WHEN}
- **When** the user waits 1 min
- ${THEN}
`;
    const project = makeProject({ [LOGIN]: source });
    const before = project.bytes(LOGIN);

    const run = await runSplit(project, ['build', LOGIN]);

    expect(run.code).toBe(0);
    expect(project.bytes(LOGIN_PAGE), `page ${LOGIN_PAGE} is written`).toBeDefined();
    const words = ['p9w3', 'r6v1', 'k2d4', ...SHAPE_WORDS];
    expect(run.lines.filter((line) => words.some((word) => line.includes(word)))).toEqual([]);
    expect(project.bytes(LOGIN)?.equals(before as Buffer), 'source bytes unchanged').toBe(true);
  });

  it('002-S01-T3.3 «Near modifier is fixed in the page»', async () => {
    // Test 002-S01-T3.3 «Near modifier is fixed in the page»: element `k7m2` has the class `wide`; the output has exactly one `fixed:` line, and it names `wde` and `wide`; the source still holds `.wde`; no output line holds `p9w3`, `missing-when`, or `missing-then`
    const project = makeProject({
      [LOGIN]: `### Requirement: Login lockout
<!-- bf:req.wde k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

${baseBlock([GIVEN, THEN])}`,
    });

    const run = await runSplit(project, ['build', LOGIN]);

    const element = project.page().get('k7m2');
    expect((attr(element, 'class') ?? '').split(/\s+/)).toContain('wide');
    const fixed = run.lines.filter((line) => line.startsWith('fixed:'));
    expect(fixed, 'fixed: lines').toHaveLength(1);
    expect(fixed[0]).toContain('wde');
    expect(fixed[0]).toContain('wide');
    expect(project.text(LOGIN)).toContain('.wde');
    expect(run.lines.filter((line) => ['p9w3', ...SHAPE_WORDS].some((word) => line.includes(word)))).toEqual([]);
  });

  it('002-S01-T3.4 «Dangling hint is reported»', async () => {
    // Test 002-S01-T3.4 «Dangling hint is reported»: exactly one output line calls `z5c2` dangling; `docs/login.md` is byte-identical to its state before the build; no output line holds `p9w3`, `missing-when`, or `missing-then`
    const project = makeProject({ [LOGIN]: `${baseBlock([GIVEN, WHEN])}\n<!-- bf:sec z5c2 -->\n` });
    const before = project.bytes(LOGIN);

    const run = await runSplit(project, ['build', LOGIN]);

    expect(run.lines.filter((line) => line.includes('z5c2') && /dangling/i.test(line)), 'lines calling z5c2 dangling').toHaveLength(1);
    expect(project.bytes(LOGIN)?.equals(before as Buffer), 'source bytes unchanged').toBe(true);
    expect(run.lines.filter((line) => ['p9w3', ...SHAPE_WORDS].some((word) => line.includes(word)))).toEqual([]);
  });

  it('002-S01-T4.1 «Acceptance blocks become a feature file»', async () => {
    // Test 002-S01-T4.1 «Acceptance blocks become a feature file»: `beautifact/features/docs-login.feature` holds, after trimming spaces, in this order: `Scenario: Fifth failure`, `Given 4 failed attempts`, `When the user fails once more`, `Then login is blocked`, `Scenario: Lock expires`, `Given the account is locked`, `When 15 min pass`, `Then login is allowed`
    const project = makeProject({
      [LOGIN]: `#### Fifth failure
<!-- bf:ac p9w3 -->
- ${GIVEN}
- ${WHEN}
- ${THEN}

#### Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass
- **Then** login is allowed
`,
    });

    await runSplit(project, ['export', '--feature', LOGIN]);

    const expected = [
      'Scenario: Fifth failure',
      'Given 4 failed attempts',
      'When the user fails once more',
      'Then login is blocked',
      'Scenario: Lock expires',
      'Given the account is locked',
      'When 15 min pass',
      'Then login is allowed',
    ];
    expect(featureLines(project).filter((line) => expected.includes(line))).toEqual(expected);
  });

  it('002-S01-T4.2 «Feature file name comes from the path»', async () => {
    // Test 002-S01-T4.2 «Feature file name comes from the path»: `beautifact/features/openspec-changes-001-demo-specs-auth-spec.feature` exists; it is the only file in `beautifact/features/`; the command exits with code 0
    const delta = 'openspec/changes/001-demo/specs/auth/spec.md';
    const project = makeProject({ [delta]: baseBlock([GIVEN, THEN]) });

    const run = await runSplit(project, ['export', '--feature', delta]);

    expect([...project.snapshot('beautifact/features').keys()]).toEqual([
      'beautifact/features/openspec-changes-001-demo-specs-auth-spec.feature',
    ]);
    expect(run.code).toBe(0);
  });

  it('002-S01-T4.3 «Two sources with the same feature file name»', async () => {
    // Test 002-S01-T4.3 «Two sources with the same feature file name»: `beautifact/features/docs-a-b.feature` keeps the bytes of the first export, holds «Fifth failure», and not «Lock expires»; the second export prints exactly one line naming both `docs/a-b.md` and `docs/a/b.md`; both exports exit with code 0
    const project = makeProject({
      'docs/a-b.md': baseBlock([GIVEN, THEN]),
      'docs/a/b.md': `#### Scenario: Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
`,
    });
    const featurePath = 'beautifact/features/docs-a-b.feature';

    const first = await runSplit(project, ['export', '--feature', 'docs/a-b.md']);
    const afterFirst = project.bytes(featurePath);
    const second = await runSplit(project, ['export', '--feature', 'docs/a/b.md']);

    expect(afterFirst, `${featurePath} after the first export`).toBeDefined();
    expect(project.bytes(featurePath)?.equals(afterFirst as Buffer), 'feature bytes kept').toBe(true);
    const text = project.text(featurePath) ?? '';
    expect(text).toContain('Fifth failure');
    expect(text).not.toContain('Lock expires');
    expect(second.lines.filter((line) => line.includes('docs/a-b.md') && line.includes('docs/a/b.md'))).toHaveLength(1);
    expect(first.code, 'first export exit code').toBe(0);
    expect(second.code, 'second export exit code').toBe(0);
  });

  it('002-S01-T4.4 «Export writes the steps that are present»', async () => {
    // Test 002-S01-T4.4 «Export writes the steps that are present»: `beautifact/features/docs-login.feature` holds `Scenario: Fifth failure`, `Given 4 failed attempts`, and `Then login is blocked`, after trimming spaces, in that order; no line in it starts with `When`, after trimming spaces; the command exits with code 0
    const project = makeProject({ [LOGIN]: baseBlock([GIVEN, THEN]) });

    const run = await runSplit(project, ['export', '--feature', LOGIN]);

    const lines = featureLines(project);
    const expected = ['Scenario: Fifth failure', 'Given 4 failed attempts', 'Then login is blocked'];
    expect(lines.filter((line) => expected.includes(line))).toEqual(expected);
    expect(lines.filter((line) => line.startsWith('When'))).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('002-S01-T4.5 «Export writes the steps that are present»', async () => {
    // Test 002-S01-T4.5 «Export writes the steps that are present»: `beautifact/features/docs-login.feature` holds the line `Scenario: Fifth failure`; no line in it starts with `Given`, `When`, `Then`, `And`, or `But`, after trimming spaces; the command exits with code 0
    const project = makeProject({ [LOGIN]: NO_STEPS_BLOCK });

    const run = await runSplit(project, ['export', '--feature', LOGIN]);

    const lines = featureLines(project);
    expect(lines).toContain('Scenario: Fifth failure');
    expect(lines.filter((line) => /^(Given|When|Then|And|But)/.test(line))).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('002-S01-T4.6 «Export writes an unusual order as written»', async () => {
    // Test 002-S01-T4.6 «Export writes an unusual order as written»: `beautifact/features/docs-login.feature` holds, after trimming spaces, in this order with no step line between them: `Then login is blocked`, `When the user fails once more`, `And a timer is shown`
    const project = makeProject({ [LOGIN]: baseBlock([THEN, WHEN, '**And** a timer is shown']) });

    await runSplit(project, ['export', '--feature', LOGIN]);

    const steps = featureLines(project).filter((line) => /^(Given|When|Then|And|But)\b/.test(line));
    expect(steps).toEqual(['Then login is blocked', 'When the user fails once more', 'And a timer is shown']);
  });
});
