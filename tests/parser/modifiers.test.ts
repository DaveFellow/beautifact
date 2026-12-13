import { existsSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { main } from '../../src/cli.js';
import { build, type Config } from '../../src/index.js';
import { classes, descendants, textOf } from '../support/html.js';
import { makeProject, pagePathFor, type Project, SHARED_CONFIG } from '../support/project.js';

const LOCKOUT_BODY = 'WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min';

/** «Login lockout» with `hint` as the first line under its heading. */
function lockoutWithHint(hint: string): string {
  return `### Requirement: Login lockout
${hint}
${LOCKOUT_BODY}
`;
}

const PRIORITIES = ['must', 'should', 'could', 'wont'];

const NO_PRACTICE: Config = { ...SHARED_CONFIG, practice: [] };

const OUTSIDE_SOURCE = `<!-- bf:.warn -->
Open items

## Login
<!-- bf:sec m4q1 -->

Users sign in with email.
`;

/** Runs `bf <argv…>` from the project root and resolves to the exit code. */
function runCli(project: Project, argv: string[]): Promise<number> {
  const ignore = (): void => undefined;
  return main(argv, { cwd: project.root, out: ignore, err: ignore });
}

describe('Modifiers', () => {
  it('T2.1 allowed modifier in a hint under the heading becomes a class next to the base class', async () => {
    // Test T2.1 «Allowed modifier becomes a class»: element `k7m2` has the class `wide` and the base class `card`
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req.wide k7m2 -->') });

    await build({ root: project.root, files: ['docs/login.md'] });

    const names = classes(project.page().get('k7m2'));
    expect(names).toContain('wide');
    expect(names).toContain('card');
  });

  it('T2.2 modifier-only hint inside a block styles the paragraph and keeps it a p', async () => {
    // Test T2.2 «Modifier-only hint keeps the type»: the paragraph is still a `p` element and has the class `warn`
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->

<!-- bf:.warn -->
${LOCKOUT_BODY}
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const block = project.page().get('k7m2');
    const paragraph = descendants(block).filter((element) => textOf(element) === LOCKOUT_BODY).at(-1);
    expect(paragraph?.tag).toBe('p');
    expect(classes(paragraph ?? block)).toContain('warn');
  });

  it('T2.3 an allowed modifier becomes a class and a far unknown one does not', async () => {
    // Test T2.3 «Config drives the page»: element `k7m2` has the class `wide` and no class `purple`
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req.wide.purple k7m2 -->') });

    await build({ root: project.root, files: ['docs/login.md'] });

    const names = classes(project.page().get('k7m2'));
    expect(names).toContain('wide');
    expect(names).not.toContain('purple');
  });

  it('T2.4 a modifier the config does not allow adds no class', async () => {
    // Test T2.4 «Config drives the page»: element `k7m2` has no class `wide`
    const req = SHARED_CONFIG.types['req'];
    const config = { ...SHARED_CONFIG, types: { ...SHARED_CONFIG.types, req: { tag: 'article', class: req?.class ?? [], mods: ['warn'] } } };
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req.wide.purple k7m2 -->') }, config);

    await build({ root: project.root, files: ['docs/login.md'] });

    expect(classes(project.page().get('k7m2'))).not.toContain('wide');
  });

  it('T2.5 near modifier is fixed in the page only and reported once', async () => {
    // Test T2.5 «Near modifier is fixed in the page»: element `k7m2` has the class `wide`; the report has exactly one `fixed:` line, and it names `wde` and `wide`; the source still says `.wde`
    const source = lockoutWithHint('<!-- bf:req.wde k7m2 -->');
    const project = makeProject({ 'docs/login.md': source });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    expect(classes(project.page().get('k7m2'))).toContain('wide');
    const fixed = result.report.filter((line) => line.startsWith('fixed:'));
    expect(fixed).toHaveLength(1);
    expect(fixed[0]).toContain('wde');
    expect(fixed[0]).toContain('wide');
    expect(project.text('docs/login.md')).toBe(source);
  });

  it('T2.6 modifier equally close to two allowed ones builds unstyled and lists both', async () => {
    // Test T2.6 «Two equally close modifiers»: the page is written; element `k7m2` has neither the class `should` nor the class `could`; the report lists both `should` and `could` as candidates
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req.hould k7m2 -->') });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const names = classes(project.page().get('k7m2'));
    expect(names).not.toContain('should');
    expect(names).not.toContain('could');
    expect(result.report.some((line) => line.includes('should') && line.includes('could'))).toBe(true);
  });

  it('T2.7 modifier-only hint before the first typed block warns, applies nothing, and still builds', async () => {
    // Test T2.7 «Modifier-only hint outside a block»: the build succeeds and writes the page; the report has a warning that names the `.warn` hint as outside a typed block; the «Open items» paragraph has no class `warn` and no type from `beautifact/config.json`; the source bytes are unchanged
    const project = makeProject({ 'docs/login.md': OUTSIDE_SOURCE });
    const before = project.bytes('docs/login.md');

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    expect(result.ok).toBe(true);
    const page = project.page();
    expect(result.report.some((line) => line.includes('.warn') && /outside/i.test(line))).toBe(true);
    const openItems = page.elements().filter((element) => textOf(element) === 'Open items').at(-1);
    expect(openItems).toBeDefined();
    const paragraph = openItems ?? page.doc;
    expect(classes(paragraph)).not.toContain('warn');
    expect(page.isTyped(paragraph)).toBe(false);
    expect(page.typedAncestors(paragraph)).toEqual([]);
    expect(project.bytes('docs/login.md')).toEqual(before);
  });

  it('T2.8 bf build of a source with a modifier-only hint outside a block exits 0 and writes the page', async () => {
    // Test T2.8 «Modifier-only hint outside a block»: the command exits with code 0, and `beautifact/docs/docs/login.html` is written
    const project = makeProject({ 'docs/login.md': OUTSIDE_SOURCE });

    const code = await runCli(project, ['build', 'docs/login.md']);

    expect(code).toBe(0);
    expect(existsSync(project.path(pagePathFor('docs/login.md')))).toBe(true);
  });

  it('T2.9 with must and should in one hint only must is kept and nothing is reported', async () => {
    // Test T2.9 «Highest priority wins»: element `k7m2` has the class `must` and no class `should`; the report has no line that names `k7m2`, `must`, or `should`
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req.should.must k7m2 -->') }, NO_PRACTICE);

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const names = classes(project.page().get('k7m2'));
    expect(names).toContain('must');
    expect(names).not.toContain('should');
    expect(result.report.filter((line) => ['k7m2', 'must', 'should'].some((word) => line.includes(word)))).toEqual([]);
  });

  it('T2.10 with several priorities in any order only the highest becomes a class', async () => {
    // Test T2.10 «Highest priority wins»: element `k7m2` has exactly one priority class: the first of `must`, `should`, `could`, `wont` that the hint carries. The report has no line that names `k7m2`.
    await fc.assert(
      fc.asyncProperty(fc.shuffledSubarray(PRIORITIES, { minLength: 2, maxLength: 4 }), async (carried) => {
        const project = makeProject(
          { 'docs/login.md': lockoutWithHint(`<!-- bf:req.${carried.join('.')} k7m2 -->`) },
          NO_PRACTICE,
        );

        const result = await build({ root: project.root, files: ['docs/login.md'] });

        const highest = PRIORITIES.find((priority) => carried.includes(priority));
        const priorityClasses = classes(project.page().get('k7m2')).filter((name) => PRIORITIES.includes(name));
        expect(priorityClasses).toEqual([highest]);
        expect(result.report.filter((line) => line.includes('k7m2'))).toEqual([]);
      }),
      { numRuns: 30 },
    );
  }, 60_000);

  it('T2.11 a requirement with no priority is allowed and reported for nothing', async () => {
    // Test T2.11 «Highest priority wins»: element `k7m2` has the class `card` and none of `must`, `should`, `could`, or `wont`. The report has no line that names `k7m2`.
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req k7m2 -->') }, NO_PRACTICE);

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const names = classes(project.page().get('k7m2'));
    expect(names).toContain('card');
    expect(names.filter((name) => PRIORITIES.includes(name))).toEqual([]);
    expect(result.report.filter((line) => line.includes('k7m2'))).toEqual([]);
  });
});
