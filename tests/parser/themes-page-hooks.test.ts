import { describe, expect, it } from 'vitest';
import { attr, parseHtml, descendants } from '../support/html.js';
import { makeProject, pagePathFor, type Project } from '../support/project.js';
import { namesWord, runSplit, type SplitRun } from '../support/split-run.js';

const SPEC = 'docs/spec.md';
const HISTORY = 'beautifact/history/docs/spec.md/v0001.html';

const CITING_SOURCE = [
  '## Login',
  '<!-- bf:sec s1a2 -->',
  '',
  '### Lockout',
  '<!-- bf:req k7m2 ^x8r5 ~m4q1 -->',
  'Lock the account after five failures.',
  '',
  '### Tasks',
  '<!-- bf:steps t2n8 >k7m2 >x8r5 -->',
  '- Add the counter',
  '',
  '## Why',
  '<!-- bf:sec x8r5 -->',
  'Attackers guess passwords.',
  '',
  '## Notes',
  '<!-- bf:sec m4q1 -->',
  'Ask the security team.',
  '',
].join('\n');

async function buildOnce(project: Project): Promise<SplitRun> {
  const before = project.bytes(SPEC);
  const run = await runSplit(project, ['build', SPEC]);
  expect(run.code, 'exit code').toBe(0);
  expect(project.bytes(SPEC), 'source bytes').toEqual(before);
  return run;
}

function problems(run: SplitRun): string[] {
  return run.lines.filter((line) => /^(E|W)-/.test(line) && !line.startsWith('E-missing-hint'));
}

describe('Page hooks and page-only fixes', () => {
  it('004-S07-T3.1 «Routes ids and references»', async () => {
    // Test 004-S07-T3.1 «Routes ids and references»: All five ids are on elements. `k7m2` has `data-depends="x8r5"` and `data-mentions="m4q1"`. `t2n8` has `data-builds="k7m2 x8r5"`. `s1a2`, `x8r5`, and `m4q1` have a non-empty `data-route`, and the nested blocks have none.
    const project = makeProject({ [SPEC]: CITING_SOURCE });

    const run = await buildOnce(project);

    expect(problems(run)).toEqual([]);
    const page = project.page(SPEC);
    expect(attr(page.get('k7m2'), 'data-depends')).toBe('x8r5');
    expect(attr(page.get('k7m2'), 'data-mentions')).toBe('m4q1');
    expect(attr(page.get('t2n8'), 'data-builds')).toBe('k7m2 x8r5');
    for (const id of ['s1a2', 'x8r5', 'm4q1']) expect(attr(page.get(id), 'data-route') ?? '', `${id} data-route`).not.toBe('');
    for (const id of ['k7m2', 't2n8']) expect(attr(page.get(id), 'data-route'), `${id} data-route`).toBeUndefined();
  });

  it('004-S07-T3.2 «Routes ids and references»', async () => {
    // Test 004-S07-T3.2 «Routes ids and references»: No element has `data-ref`, no `a` element exists, and no element is `hidden`, in either page.
    const project = makeProject({ [SPEC]: CITING_SOURCE });

    await buildOnce(project);

    for (const path of [pagePathFor(SPEC), HISTORY]) {
      const html = project.text(path);
      expect(html, `${path} is written`).toBeTypeOf('string');
      const elements = descendants(parseHtml(html ?? ''));
      expect(elements.some((element) => attr(element, 'id') === 'k7m2'), `${path} holds k7m2`).toBe(true);
      expect(elements.filter((element) => element.attrs.has('data-ref')), `${path} data-ref`).toEqual([]);
      expect(elements.filter((element) => element.tag === 'a'), `${path} a elements`).toEqual([]);
      expect(elements.filter((element) => element.attrs.has('hidden')), `${path} hidden elements`).toEqual([]);
    }
  });

  it('004-S07-T3.3 «Duplicate id is fixed in the page»', async () => {
    // Test 004-S07-T3.3 «Duplicate id is fixed in the page»: `First` keeps `k5my`. `Second` has another valid id. Exactly one `fixed:` line names both ids. The second build gives `Second` the same id, and the source is unchanged.
    const project = makeProject({
      [SPEC]: ['### First', '<!-- bf:req k5my -->', 'One.', '', '### Second', '<!-- bf:req k5my -->', 'Two.', ''].join('\n'),
    });
    const ids = (): (string | undefined)[] => {
      const page = project.page(SPEC);
      return ['First', 'Second'].map((title) => attr(page.blockByHeading(title, 'article'), 'id'));
    };

    const first = await buildOnce(project);
    const [kept, replaced] = ids();
    await buildOnce(project);
    const again = ids();

    expect(kept).toBe('k5my');
    expect(replaced).toMatch(/^[a-z][a-z0-9]{3}$/);
    expect(replaced).not.toBe('k5my');
    const fixed = first.lines.filter((line) => line.startsWith('fixed:'));
    expect(fixed, 'fixed: lines').toHaveLength(1);
    expect(namesWord(fixed[0] ?? '', 'k5my'), fixed[0]).toBe(true);
    expect(fixed[0]).toContain(replaced ?? 'no replacement');
    expect(again).toEqual([kept, replaced]);
  });

  it('004-S07-T3.4 «Dangling hint is reported»', async () => {
    // Test 004-S07-T3.4 «Dangling hint is reported»: Exactly one line holds `z5c2` and `dangling`. The page is written without an element `z5c2`, and the source is unchanged.
    const project = makeProject({
      [SPEC]: ['### Login', '<!-- bf:req k7m2 -->', 'Lock the account.', '', '<!-- bf:sec z5c2 -->'].join('\n'),
    });

    const run = await buildOnce(project);

    const dangling = run.lines.filter((line) => line.includes('z5c2') && line.includes('dangling'));
    expect(dangling, 'dangling lines naming z5c2').toHaveLength(1);
    expect(project.page(SPEC).find('z5c2')).toBeUndefined();
  });

  it('004-S07-T3.5 «Acceptance block shape is not linted»', async () => {
    // Test 004-S07-T3.5 «Acceptance block shape is not linted»: The page holds three `dl` blocks with exactly those `data-field` names in order. No line names any of their ids, `missing-when`, or `missing-then`, and the source is unchanged.
    const scenario = (id: string, title: string, names: string[]): string =>
      [`#### ${title}`, `<!-- bf:ac ${id} -->`, ...names.map((name, at) => `- **${name}** step ${String(at)}`), ''].join('\n');
    const project = makeProject({
      [SPEC]: [
        scenario('p9w3', 'No when', ['Given', 'Then']),
        scenario('r6v1', 'No then', ['Given', 'When']),
        scenario('k2d4', 'Two whens', ['Given', 'When', 'When', 'Then']),
      ].join('\n'),
    });

    const run = await buildOnce(project);

    const page = project.page(SPEC);
    const lists = page.elements().filter((element) => element.tag === 'dl');
    expect(lists.map((list) => attr(list, 'id'))).toEqual(['p9w3', 'r6v1', 'k2d4']);
    expect(
      lists.map((list) =>
        descendants(list)
          .filter((element) => element.attrs.has('data-field'))
          .map((element) => attr(element, 'data-field')),
      ),
    ).toEqual([
      ['given', 'then'],
      ['given', 'when'],
      ['given', 'when', 'when', 'then'],
    ]);
    expect(
      run.lines.filter((line) => /p9w3|r6v1|k2d4|missing-when|missing-then/.test(line)),
      'lines about the acceptance blocks',
    ).toEqual([]);
  });
});
