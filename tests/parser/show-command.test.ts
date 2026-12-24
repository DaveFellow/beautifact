import { describe, expect, it } from 'vitest';
import { runBfIn, readJson, at } from '../support/install.js';
import { tree } from '../support/outside-root.js';
import { buildSources, builtProject, ended, IDS, LOGIN, NEW_BLOCK, refused, shown, SOURCE } from '../support/show-and-patch.js';

const NOTE_THEME = { 'beautifact/themes/default/note/default.html': '<aside>{{body}}</aside>\n' };

/** `lines` as `bf show` prints them, without the final line ending. */
const block = (lines: readonly string[]): string => lines.join('\n');

describe('Show command', () => {
  it('008-S09-T1.2 «One block is printed»: a paragraph, a list, a code fence, and a list item', async () => {
    // Test 008-S09-T1.2 «One block is printed»: each output is the hint line and that element only, indentation kept; no text of a sibling
    const paragraph = ['<!-- bf:req p1a1 -->', 'A paragraph of two', 'lines.'];
    const list = ['<!-- bf:req l1s1 -->', '- first entry', '- second entry'];
    const fence = ['<!-- bf:req c1d1 -->', '```ts', 'const a = 1;', '', 'const b = 2;', '```'];
    const inItem = ['  <!-- bf:ac i1t1 -->', '  The nested text.'];
    const project = await builtProject({
      [SOURCE]: ended([
        '<!-- bf:req m4q1 -->',
        'The first rule.',
        '',
        ...paragraph,
        '',
        ...list,
        '',
        ...fence,
        '',
        '<!-- bf:req n1a2 -->',
        'The last rule.',
        '',
        '- outer entry',
        '',
        ...inItem,
        '',
        '- next entry',
      ]),
    });

    expect(await shown(project, 'p1a1')).toBe(block(paragraph));
    expect(await shown(project, 'l1s1')).toBe(block(list));
    expect(await shown(project, 'c1d1')).toBe(block(fence));
    expect(await shown(project, 'i1t1')).toBe(block(inItem));
  });

  it('008-S09-T1.3 «One block is printed»: a closed range runs through its own closing hint', async () => {
    // Test 008-S09-T1.3 «One block is printed»: each range runs from its hint through its own closing hint, note included; the unclosed note does not include the outer closing hint
    const note = ['<!-- bf:note w0t1 -->', 'A note inside.', '<!-- /bf -->'];
    const range = (close: string): string[] => ['<!-- bf:req k7m2 -->', 'Range text.', '', ...note, '', 'More range text.', close];
    const around = (body: readonly string[]): string =>
      ended(['<!-- bf:req m4q1 -->', 'The first rule.', '', ...body, '', '<!-- bf:req n1a2 -->', 'The last rule.']);

    for (const close of ['<!-- /bf k7m2 -->', '<!-- /bf -->']) {
      const project = await builtProject({ ...NOTE_THEME, [SOURCE]: around(range(close)) });

      expect(await shown(project, 'k7m2'), `range closed by ${close}`).toBe(block(range(close)));
      expect(await shown(project, 'w0t1'), `note in the range closed by ${close}`).toBe(block(note));
    }

    const unclosed = ['<!-- bf:note w0t1 -->', 'A note at the end.'];
    const outer = ['<!-- bf:req k7m2 -->', 'Range text.', '', ...unclosed, '', '<!-- /bf k7m2 -->'];
    const project = await builtProject({ ...NOTE_THEME, [SOURCE]: around(outer) });

    expect(await shown(project, 'w0t1')).toBe(block(unclosed));
    expect(await shown(project, 'k7m2')).toBe(block(outer));
  });

  it('008-S09-T1.4 «One block is printed»: a hint line in a code fence is not the block', async () => {
    // Test 008-S09-T1.4 «One block is printed»: exit 0; the output is the real block only
    const real = ['<!-- bf:req k7m2 -->', 'The real rule.'];
    const project = await builtProject({
      [SOURCE]: ended([
        '<!-- bf:req m4q1 -->',
        '```markdown',
        '<!-- bf:req k7m2 -->',
        'A fenced example.',
        '```',
        '',
        ...real,
        '',
        '<!-- bf:req n1a2 -->',
        'The last rule.',
      ]),
    });

    expect(await shown(project, 'k7m2')).toBe(block(real));
  });

  it('008-S09-T1.5 «One block is printed»: show writes no file', async () => {
    // Test 008-S09-T1.5 «One block is printed»: exit 0; no file is added, changed, or removed
    const project = await builtProject();
    const before = tree(project);

    const run = await runBfIn(project, ['show', 'k7m2']);

    expect(run.code).toBe(0);
    expect(run.out.join('\n')).toContain('The old rule.');
    expect(tree(project)).toEqual(before);
  });

  it('008-S09-T1.6 «Section block starts at its heading»: it ends before the next heading', async () => {
    // Test 008-S09-T1.6 «Section block starts at its heading»: the output starts with `### Log in`, holds the child, and ends with the last text line before the next heading
    const section = [
      '### Log in',
      '<!-- bf:req k7m2 -->',
      '',
      'The user signs in.',
      '',
      '#### Fifth failure',
      '<!-- bf:ac w0t1 -->',
      '- **Then** login is blocked',
    ];
    const followers = [
      ['### Log out', '<!-- bf:req n1a2 -->', 'The user signs out.'],
      ['## Tasks', '<!-- bf:steps t2n8 -->', '1. Add a counter'],
    ];
    for (const follower of followers) {
      const project = await builtProject({
        [SOURCE]: ended(['## Login', '<!-- bf:sec m4q1 -->', '', 'Login text.', '', ...section, '', ...follower]),
      });

      expect(await shown(project, 'k7m2'), `followed by ${follower[0]}`).toBe(block(section));
    }
  });

  it('008-S09-T1.7 «Section block starts at its heading»: a closed section ends with its closing hint', async () => {
    // Test 008-S09-T1.7 «Section block starts at its heading»: the output starts with `### Log in` and ends with the closing hint
    const section = ['### Log in', '<!-- bf:req k7m2 -->', 'The user signs in.', '', '<!-- /bf k7m2 -->'];
    const project = await builtProject({
      [SOURCE]: ended([
        '## Login',
        '<!-- bf:sec m4q1 -->',
        '',
        ...section,
        '',
        'A last paragraph of the section.',
        '',
        '### Log out',
        '<!-- bf:req n1a2 -->',
        'The user signs out.',
      ]),
    });

    expect(await shown(project, 'k7m2')).toBe(block(section));
  });

  it('008-S09-T1.8 «Unknown id»: an id that no block owns is refused', async () => {
    // Test 008-S09-T1.8 «Unknown id»: each is refused
    const kept = [
      '<!-- bf:req m4q1 ^c1t3 -->',
      'The first rule.',
      '',
      '<!-- bf:req k7m2 -->',
      'The old rule.',
      '',
      '<!-- bf:req d1p1 -->',
      'One copy.',
      '',
      '<!-- bf:req d1p1 -->',
      'Another copy.',
    ];
    const project = await builtProject({ [SOURCE]: ended([...kept, '', '<!-- bf:req g0n3 -->', 'A rule to delete.']) });
    const pageOnly = at(readJson(project, IDS), 'replacements', `${SOURCE}#d1p1#1`);
    expect(pageOnly, 'the page-only id of the duplicate').toBeTypeOf('string');
    project.write(SOURCE, ended(kept));

    for (const id of ['zzzz', 'constructor', 'c1t3', 'g0n3', pageOnly as string]) await refused(project, ['show', id]);
  });

  it('008-S09-T1.9 «Unknown id»: an id on two blocks is refused', async () => {
    // Test 008-S09-T1.9 «Unknown id»: both are refused
    const oneSource = await builtProject({
      [SOURCE]: ended(['<!-- bf:req k7m2 -->', 'One copy.', '', '<!-- bf:req k7m2 -->', 'Another copy.']),
    });

    await refused(oneSource, ['show', 'k7m2']);

    const twoSources = await builtProject({ 'docs/a.md': ended(['<!-- bf:req k7m2 -->', 'One copy.']), 'docs/b.md': NEW_BLOCK });
    await buildSources(twoSources, ['docs/a.md', 'docs/b.md']);

    await refused(twoSources, ['show', 'k7m2']);
  });

  it('008-S09-T1.10 «Unknown verb prints the usage line»: show and patch without exactly one id', async () => {
    // Test 008-S09-T1.10 «Unknown verb prints the usage line»: each prints the same single usage line on the error stream, which holds `show <id>` and `patch <id>`; empty standard output; exit 1; no file changes
    const project = await builtProject({ [SOURCE]: LOGIN });
    const before = tree(project);
    const commands = [['show'], ['show', 'k7m2', 'm4q1'], ['patch'], ['patch', 'k7m2', 'm4q1'], ['nope']];
    const usages = new Set<string>();

    for (const argv of commands) {
      const run = await runBfIn(project, argv, NEW_BLOCK);
      const label = `bf ${argv.join(' ')}`;

      expect(run.code, `exit code of ${label}`).toBe(1);
      expect(run.out, `standard output of ${label}`).toEqual([]);
      expect(run.err, `error stream of ${label}`).toHaveLength(1);
      expect(run.err[0], `usage line of ${label}`).toContain('show <id>');
      expect(run.err[0], `usage line of ${label}`).toContain('patch <id>');
      usages.add(run.err[0] ?? '');
    }

    expect(usages.size, 'one same usage line').toBe(1);
    expect(tree(project)).toEqual(before);
  });
});
