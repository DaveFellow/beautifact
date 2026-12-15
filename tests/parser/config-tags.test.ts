import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { main } from '../../src/cli.js';
import { build, type Config } from '../../src/index.js';
import { attr, classes } from '../support/html.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project, SHARED_CONFIG } from '../support/project.js';
import { namesWord, runSplit } from '../support/split-run.js';

const CONFIG_PATH = 'beautifact/config.json';
const PAGE = pagePathFor('docs/login.md');

/** The §7 source plus a diagram block. */
const DIAGRAM_SOURCE = `${LOGIN_SOURCE}
<!-- bf:diagram d3k8 -->
<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>
`;

/** The shared config with the `diagram` type set to `tag` and `class: ["diagram"]`. */
function diagramConfig(tag: string): Config {
  return { ...SHARED_CONFIG, types: { ...SHARED_CONFIG.types, diagram: { tag, class: ['diagram'] } } };
}

/** The 1-based line number in `beautifact/config.json` of the line that sets `"tag"` to `tag`. */
function tagLine(project: Project, tag: string): number {
  const lines = (project.text(CONFIG_PATH) ?? '').split('\n');
  const index = lines.findIndex((line) => line.includes(`"tag": ${JSON.stringify(tag)}`));
  expect(index, `config line with "tag": ${JSON.stringify(tag)}`).toBeGreaterThanOrEqual(0);
  return index + 1;
}

/** True when the report line names the config file and that line number. */
function namesConfigLine(line: string, lineNumber: number): boolean {
  return line.includes(CONFIG_PATH) && new RegExp(`(^|\\D)${lineNumber}(\\D|$)`).test(line);
}

/** Runs `bf <argv…>` from the project root and resolves to the exit code. */
function runCli(project: Project, argv: string[]): Promise<number> {
  const ignore = (): void => undefined;
  return main(argv, { cwd: project.root, out: ignore, err: ignore });
}

type Target = 'sec' | 'steps' | 'diagram' | 'req' | 'button';

/** The id of the one block each type has in the diagram source. */
const BLOCK_OF: Record<Exclude<Target, 'button'>, string> = { sec: 'm4q1', steps: 't2n8', diagram: 'd3k8', req: 'k7m2' };

/** The shared config with one type tag, or the `req/card` child `button` tag, set to `tag`. */
function configWithTag(target: Target, tag: string): Config {
  const config = structuredClone(SHARED_CONFIG);
  if (target === 'button') {
    const button = config.types['req']?.variants?.['card']?.children?.['button'];
    if (button) button.tag = tag;
  } else {
    const type = config.types[target];
    if (type) type.tag = tag;
  }
  return config;
}

const invalidTag = fc.oneof(
  fc.constantFrom('Div', '1x', '-a', 'my tag', 'img onerror=x'),
  fc.string({ maxLength: 8 }).filter((tag) => !/^[a-z][a-z0-9-]*$/.test(tag)),
);

describe('Config tags', () => {
  it('T18.1 a type with the tag script is accepted and renders as a script element', async () => {
    // Test T18.1 «Any matching tag is accepted»: when the page is parsed, block `d3k8` is a `script` element with the class `diagram`; no report line names `beautifact/config.json` or the type `diagram`; `beautifact/docs/docs/login.html` is written; the build reports success and exits with code 0
    const project = makeProject({ 'docs/login.md': DIAGRAM_SOURCE }, diagramConfig('script'));

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    expect(
      result.report.filter((line) => line.includes(CONFIG_PATH) || namesWord(line, 'diagram')),
      `report lines naming ${CONFIG_PATH} or diagram`,
    ).toEqual([]);
    expect(project.bytes(PAGE), 'page is written').toBeDefined();
    const block = project.page().get('d3k8');
    expect(block.tag).toBe('script');
    expect(classes(block)).toContain('diagram');
    expect(result.ok).toBe(true);
    expect(await runCli(project, ['build', 'docs/login.md'])).toBe(0);
  });

  it('T18.2 any invalid type or child tag is reported, and its elements render as plain divs', async () => {
    // Test T18.2 «Invalid tag is refused»: the report names that config line; the page is written, and a normal build succeeds; each element from that type or child is a plain `div`, and a type's blocks keep that type's `class` values
    await fc.assert(
      fc.asyncProperty(fc.constantFrom<Target>('sec', 'steps', 'diagram', 'req', 'button'), invalidTag, async (target, tag) => {
        const config = configWithTag(target, tag);
        const project = makeProject({ 'docs/login.md': DIAGRAM_SOURCE }, config);
        const lineNumber = tagLine(project, tag);

        const result = await build({ root: project.root, files: ['docs/login.md'] });

        expect(result.report.some((line) => namesConfigLine(line, lineNumber)), `report names config line ${lineNumber}`).toBe(
          true,
        );
        expect(result.ok).toBe(true);
        const page = project.page();
        if (target === 'button') {
          const buttons = page.withAttr('data-part', 'button');
          expect(buttons, 'the button child of k7m2').toHaveLength(1);
          expect(buttons.map((element) => element.tag)).toEqual(['div']);
        } else {
          const block = page.get(BLOCK_OF[target]);
          expect(block.tag).toBe('div');
          expect(classes(block)).toEqual(expect.arrayContaining(config.types[target]?.class ?? []));
        }
      }),
      { numRuns: 30 },
    );
  }, 60_000);

  it('T18.3 a rebuild after the tag changes to script replaces the page and renders the diagram as a script element', async () => {
    // Test T18.3 «Any matching tag is accepted»: the command exits with code 0; `beautifact/docs/docs/login.html` no longer equals page P; block `d3k8` in it is a `script` element with the class `diagram`; the new page has exactly two `script` elements: block `d3k8` and the parser's JSON index with `type="application/json"`; no output line names `beautifact/config.json`
    const project = makeProject({ 'docs/login.md': DIAGRAM_SOURCE }, diagramConfig('figure'));
    await runCli(project, ['build', 'docs/login.md']);
    const pageP = project.bytes(PAGE);
    project.writeConfig(diagramConfig('script'));

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(pageP, 'page P is written').toBeDefined();
    expect(run.code).toBe(0);
    expect(project.bytes(PAGE)).not.toEqual(pageP);
    const page = project.page();
    const block = page.get('d3k8');
    expect(block.tag).toBe('script');
    expect(classes(block)).toContain('diagram');
    const scripts = page.elements().filter((element) => element.tag === 'script');
    expect(scripts, 'script elements on the new page').toHaveLength(2);
    expect(scripts.filter((element) => element === block), 'block d3k8 among the scripts').toHaveLength(1);
    const others = scripts.filter((element) => element !== block);
    expect(others.map((element) => attr(element, 'type')), 'the other script is the JSON index').toEqual(['application/json']);
    page.jsonIndex();
    expect(run.lines.filter((line) => line.includes(CONFIG_PATH)), `output lines naming ${CONFIG_PATH}`).toEqual([]);
  });
});
