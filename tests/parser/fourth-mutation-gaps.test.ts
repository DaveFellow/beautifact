import { chmodSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build, type Config } from '../../src/index.js';
import { ancestors, attr, classes, contains, descendants, textOf, type HtmlElement, type HtmlText } from '../support/html.js';
import { makeProject, pagePathFor, SHARED_CONFIG } from '../support/project.js';
import { namesWord, runSplit } from '../support/split-run.js';

const CONFIG = 'beautifact/config.json';
const USAGE_DIFF = 'diff <file> [--from <version>]';
const IDS = 'beautifact/ids.json';

const NUMBER_WORDS = [
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
];

/** Every text node under `root`, in page order. */
function textNodes(root: HtmlElement): HtmlText[] {
  const found: HtmlText[] = [];
  const walk = (node: HtmlElement): void => {
    for (const child of node.children) {
      if (child.kind === 'text') found.push(child);
      else walk(child);
    }
  };
  walk(root);
  return found;
}

/** The `data-field` values inside a block, in page order, one per field (a field nested in a field is part of it). */
function fieldsOf(block: HtmlElement): string[] {
  const insideAnotherField = (element: HtmlElement): boolean => {
    let parent = element.parent;
    while (parent && parent !== block) {
      if (parent.attrs.has('data-field')) return true;
      parent = parent.parent;
    }
    return false;
  };
  return descendants(block)
    .filter((element) => element.attrs.has('data-field') && !insideAnotherField(element))
    .map((element) => attr(element, 'data-field') ?? '');
}

describe('Mutation gaps, fourth run', () => {
  it('T41.1 an unknown verb followed by add prints the usage line and leaves the config alone', async () => {
    // Test T41.1 «Unknown verb prints the usage line»: the usage line is on the error stream, the standard output is empty, the exit code is 1, and `beautifact/config.json` is byte-identical.
    const project = makeProject();
    const before = project.bytes(CONFIG);

    const run = await runSplit(project, ['nope', 'add', 'docs/*.md']);

    expect(run.err.filter((line) => line.includes(USAGE_DIFF)), 'usage lines on the error stream').toHaveLength(1);
    expect(run.out, 'standard output').toEqual([]);
    expect(run.code).toBe(1);
    expect(project.bytes(CONFIG), CONFIG).toEqual(before);
  });

  it('T41.2 identify with the default id source gives thirty hints thirty distinct ids', async () => {
    // Test T41.2 «Typed blocks get ids»: 30 `wrote:` lines. The 30 hints hold 30 distinct ids, and `beautifact/ids.json` lists all 30. There is no `E-` line.
    const source = Array.from({ length: 30 }, (_, at) => `<!-- bf:sec -->\nParagraph number ${at + 1}.\n`).join('\n');
    const project = makeProject({ 'docs/many.md': source });

    const run = await runSplit(project, ['identify', 'docs/many.md']);

    expect(run.lines.filter((line) => line.startsWith('wrote:')), 'wrote: lines').toHaveLength(30);
    const hints = (project.text('docs/many.md') ?? '').split('\n').filter((line) => line.startsWith('<!-- bf:sec'));
    expect(hints, 'hint lines').toHaveLength(30);
    const ids = hints.map((line) => /^<!-- bf:sec (\S+) -->$/.exec(line)?.[1] ?? `(no id in «${line}»)`);
    expect(new Set(ids).size, `distinct ids in ${ids.join(', ')}`).toBe(30);
    const registry = project.text(IDS) ?? '';
    expect(ids.filter((id) => !registry.includes(id)), `ids missing from ${IDS}`).toEqual([]);
    expect(run.lines.filter((line) => line.startsWith('E-')), 'E- lines').toEqual([]);
  });

  it('T41.3 the legend line of a type names each modifier, variant, and field as its own word', async () => {
    // Test T41.3 «Legend lists what each type accepts»: the `req` line holds each of `wide`, `warn`, `card`, `row`, `given`, and `when` as a separate word (word boundaries on both sides).
    const config: Config = {
      ...SHARED_CONFIG,
      types: {
        ...SHARED_CONFIG.types,
        req: { tag: 'article', mods: ['wide', 'warn'], variants: { card: {}, row: {} }, fields: ['given', 'when'] },
      },
    };
    const project = makeProject({}, config);

    const run = await runSplit(project, ['legend']);

    const reqLines = run.lines.filter((line) => namesWord(line, 'req'));
    expect(reqLines, 'lines naming req').toHaveLength(1);
    const line = reqLines[0] ?? '';
    const words = ['wide', 'warn', 'card', 'row', 'given', 'when'];
    expect(words.filter((word) => !namesWord(line, word)), `words not named on their own in «${line}»`).toEqual([]);
  });

  it('T41.4 a two-letter modifier one edit from an allowed one is fixed in the page', async () => {
    // Test T41.4 «Near modifier is fixed in the page»: the page element has class `xl`. One fixed line names `xm` and `xl`. There is no unknown-modifier line, and the source still holds `.xm`.
    const config: Config = { ...SHARED_CONFIG, types: { ...SHARED_CONFIG.types, req: { tag: 'article', mods: ['xl', 'wide'] } } };
    const source = '<!-- bf:req.xm -->\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n';
    const project = makeProject({ 'docs/a.md': source }, config);

    const run = await runSplit(project, ['build', 'docs/a.md']);

    const articles = project.page('docs/a.md').elements().filter((element) => element.tag === 'article');
    expect(articles, 'req elements in the page').toHaveLength(1);
    expect(classes(articles[0] as HtmlElement), 'classes of the req element').toContain('xl');
    const fixed = run.lines.filter((line) => /fixed:/.test(line));
    expect(fixed, 'fixed: lines').toHaveLength(1);
    expect(namesWord(fixed[0] ?? '', 'xm'), `«${fixed[0] ?? ''}» names xm`).toBe(true);
    expect(namesWord(fixed[0] ?? '', 'xl'), `«${fixed[0] ?? ''}» names xl`).toBe(true);
    expect(run.lines.filter((line) => /unknown-modifier/i.test(line)), 'unknown-modifier lines').toEqual([]);
    expect(project.text('docs/a.md'), 'source').toBe(source);
    expect(project.text('docs/a.md'), 'source').toContain('<!-- bf:req.xm -->');
  });

  it('T41.5 a hint above a twelve-item ordered list types the whole list', async () => {
    // Test T41.5 «Hint above another element types it»: the page has one `steps` block element that contains all 12 item texts. No item text appears outside it.
    const items = NUMBER_WORDS.map((word) => `task ${word}`);
    const source = `<!-- bf:steps -->\n${items.map((item, at) => `${at + 1}. ${item}`).join('\n')}\n`;
    const project = makeProject({ 'docs/t.md': source });

    await runSplit(project, ['build', 'docs/t.md']);

    const page = project.page('docs/t.md');
    const steps = page.elements().filter((element) => element.tag === 'ol');
    expect(steps, 'steps elements in the page').toHaveLength(1);
    const block = steps[0] as HtmlElement;
    expect(block.attrs.has('data-route'), 'the steps list carries data-route').toBe(true);
    const itemTexts = block.children.flatMap((child) => (child.kind === 'element' && child.tag === 'li' ? [textOf(child).trim()] : []));
    expect(itemTexts, 'item texts of the steps block').toEqual(items);
    const outside = textNodes(page.doc).filter(
      (node) => !ancestors(node).includes(block) && items.some((item) => node.value.includes(item)),
    );
    expect(outside.map((node) => node.value), 'item texts outside the steps block').toEqual([]);
  });

  it('T41.6 Given, When, two Then, and But right after a paragraph line become fields in bullet and numbered lists', async () => {
    // Test T41.6 «Given When two Then and But»: both description lists have fields Given, When, Then, Then, But in that order, and there is no `missing-when` or `missing-then` line.
    const steps = ['**Given** 4 failed attempts', '**When** the user fails once more', '**Then** login is blocked', '**Then** a timer is shown', '**But** the counter is not reset'];
    const source = `#### Scenario: Bullet steps
<!-- bf:ac -->
The user is known.
${steps.map((step) => `- ${step}`).join('\n')}

#### Scenario: Numbered steps
<!-- bf:ac -->
The user is known.
${steps.map((step, at) => `${at + 1}. ${step}`).join('\n')}
`;
    const project = makeProject({ 'docs/s.md': source });

    const run = await runSplit(project, ['build', 'docs/s.md']);

    const lists = project.page('docs/s.md').elements().filter((element) => element.tag === 'dl');
    expect(lists, 'description lists').toHaveLength(2);
    for (const [at, list] of lists.entries()) {
      expect(fieldsOf(list), `fields of description list ${at + 1}`).toEqual(['given', 'when', 'then', 'then', 'but']);
    }
    expect(run.lines.filter((line) => /missing-(when|then)/i.test(line)), 'missing-when and missing-then lines').toEqual([]);
  });

  it('T41.7 a hinted heading right after a list item is a top-level block', async () => {
    // Test T41.7 «Element outside any block is top-level»: B's block carries a route attribute and is not inside A's block element or A's list.
    const source = `## A
<!-- bf:sec -->
- item
## B
<!-- bf:sec -->
text
`;
    const project = makeProject({ 'docs/n.md': source });

    await runSplit(project, ['build', 'docs/n.md']);

    const page = project.page('docs/n.md');
    const blockA = page.blockByHeading('A', 'section');
    const blockB = page.blockByHeading('B', 'section');
    expect(blockB === blockA, 'B has its own block').toBe(false);
    expect(blockB.attrs.has('data-route'), 'B carries data-route').toBe(true);
    expect(contains(blockA, blockB), 'B is inside A').toBe(false);
    const lists = page.elements().filter((element) => element.tag === 'ul' && textOf(element).includes('item'));
    expect(lists.length, 'lists holding «item»').toBeGreaterThan(0);
    for (const list of lists) expect(contains(list, blockB), 'B is inside the list holding «item»').toBe(false);
  });

  it('T41.8 an acceptance block nested in a list item exports once under its scenario', async () => {
    // Test T41.8 «Acceptance blocks become a feature file»: the feature file holds exactly one `Scenario: Login` line, one `When x` line, and one `Then y` line.
    const source = `### Scenario: Login

<!-- bf:sec -->
- item

  <!-- bf:ac -->
  - **When** x
  - **Then** y
`;
    const project = makeProject({ 'docs/f.md': source });

    await runSplit(project, ['export', '--feature', 'docs/f.md']);

    const feature = project.text('beautifact/features/docs-f.feature');
    expect(feature, 'feature file').toBeTypeOf('string');
    const lines = (feature ?? '').split('\n').map((line) => line.trim());
    expect(lines.filter((line) => line === 'Scenario: Login'), 'Scenario: Login lines').toHaveLength(1);
    expect(lines.filter((line) => line === 'When x'), 'When x lines').toHaveLength(1);
    expect(lines.filter((line) => line === 'Then y'), 'Then y lines').toHaveLength(1);
  });

  it('T41.9 a folder named with .mdx keeps that part in the feature file name', async () => {
    // Test T41.9 «Feature file name comes from the path»: `beautifact/features/docs-x.mdx-login.feature` exists and no other `.feature` file does.
    const project = makeProject(
      {
        'docs/x.mdx/login.md': `#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`,
      },
      { ...SHARED_CONFIG, watch: ['docs/*.md', 'docs/x.mdx/*.md'] },
    );

    await runSplit(project, ['export', '--feature', 'docs/x.mdx/login.md']);

    const features = [...project.snapshot().keys()].filter((path) => path.endsWith('.feature'));
    expect(features).toEqual(['beautifact/features/docs-x.mdx-login.feature']);
  });

  // Skipped as root, which reads any file. Skipped on Windows: chmod there cannot make a file unreadable.
  it.skipIf(process.getuid?.() === 0 || process.platform === 'win32')('T41.10 status goes on past a page it cannot read and lists the stale page', async () => {
    // Test T41.10 «Status goes on after an unreadable page source»: one line names the first page, one `stale:` line names the second, and the exit code is 0.
    const plan = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;
    const loginPage = pagePathFor('docs/login.md');
    const project = makeProject(
      {
        'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.
`,
        'docs/plan.md': plan,
      },
      { ...SHARED_CONFIG, mode: 'manual' },
    );
    await build({ root: project.root, files: ['docs/login.md', 'docs/plan.md'] });
    project.write('docs/plan.md', `${plan}\nA note added by hand.\n`);
    chmodSync(project.path(loginPage), 0o000);

    const run = await runSplit(project, ['status']);

    expect(run.lines.filter((line) => line.includes(loginPage)), `lines naming ${loginPage}`).toHaveLength(1);
    expect(
      run.lines.filter((line) => line.startsWith('stale:') && line.includes('docs/plan.md')),
      'stale: lines naming docs/plan.md',
    ).toHaveLength(1);
    expect(run.code).toBe(0);
  });
});
