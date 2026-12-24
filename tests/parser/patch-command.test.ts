import fc from 'fast-check';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contains } from '../support/html.js';
import { at, readJson } from '../support/install.js';
import { hintedMarkdown } from '../support/markdown.js';
import { makeNestedProject, tree } from '../support/outside-root.js';
import { SHARED_CONFIG, type Project } from '../support/project.js';
import {
  AFTER,
  BEFORE,
  buildSources,
  builtProject,
  ended,
  IDS,
  LOGIN,
  NEW_BLOCK,
  patched,
  refused,
  shown,
  SOURCE,
} from '../support/show-and-patch.js';

/** The source as latin1 text, one character per byte, so a comparison sees every byte. */
const bytesOf = (project: Project, path = SOURCE): string => (project.bytes(path) ?? Buffer.alloc(0)).toString('latin1');

/** The ids of the real hints that occur exactly once. */
function idsUsedOnce(bytes: Buffer, hintLines: number[]): string[] {
  const lines = bytes.toString('utf8').split('\n');
  const ids = hintLines.flatMap((index) => /<!-- bf:[a-z]+ ([a-z][a-z0-9]{3})\b/.exec(lines[index] ?? '')?.[1] ?? []);
  return ids.filter((id) => ids.indexOf(id) === ids.lastIndexOf(id));
}

describe('Patch command', () => {
  it('008-S09-T2.2 «One block is replaced»: patching a block with its own text keeps every byte', async () => {
    // Test 008-S09-T2.2 «One block is replaced»: exit 0, and the source keeps every byte
    await fc.assert(
      fc.asyncProperty(hintedMarkdown(true), async ({ bytes, hintLines }) => {
        const ids = idsUsedOnce(bytes, hintLines);
        fc.pre(ids.length > 0);
        const project = await builtProject({ [SOURCE]: bytes });

        for (const id of ids) {
          const text = await shown(project, id);
          expect(text, `bf show ${id}`).toContain(id);
          await patched(project, id, text);
          expect(project.bytes(SOURCE), `source after patching ${id}`).toEqual(bytes);
        }
      }),
      { numRuns: 30 },
    );
  }, 120_000);

  it('008-S09-T2.3 «One block is replaced»: the final line endings of the new text do not move the next block', async () => {
    // Test 008-S09-T2.3 «One block is replaced»: outside bytes are unchanged in all six cases, so the next hint keeps its own line
    const oldBlock = ['<!-- bf:req k7m2 -->', 'The old rule.'].join('\n');
    const newBlock = ['<!-- bf:req k7m2 -->', 'The new rule.'].join('\n');
    const next = ended(['<!-- bf:req n1a2 -->', 'The last rule.']);
    const places = [
      { name: 'directly above the next hint', before: BEFORE, after: `\n${next}` },
      { name: 'before a blank line', before: BEFORE, after: `\n\n${next}` },
      { name: 'at the end with no final line ending', before: `${BEFORE}${next}\n`, after: '' },
    ];
    for (const place of places) {
      for (const text of [newBlock, `${newBlock}\n\n\n`]) {
        const project = await builtProject({ [SOURCE]: `${place.before}${oldBlock}${place.after}` });

        await patched(project, 'k7m2', text);

        expect(bytesOf(project), `${place.name}, text ${JSON.stringify(text)}`).toBe(`${place.before}${newBlock}${place.after}`);
      }
    }
  });

  it('008-S09-T2.4 «One block is replaced»: a section that gains a child block, in manual mode', async () => {
    // Test 008-S09-T2.4 «One block is replaced»: exit 0; the page shows `n1a2` inside `k7m2`; `beautifact/ids.json` lists `n1a2`
    const project = await builtProject(
      {
        [SOURCE]: ended([
          '## Login',
          '<!-- bf:sec m4q1 -->',
          '',
          'Login text.',
          '',
          '### Log in',
          '<!-- bf:req k7m2 -->',
          'The old rule.',
          '',
          '### Log out',
          '<!-- bf:req t2n8 -->',
          'The user signs out.',
        ]),
      },
      { ...SHARED_CONFIG, mode: 'manual' },
    );
    const text = ended([
      '### Log in',
      '<!-- bf:req k7m2 -->',
      'The new rule.',
      '',
      '#### Fifth failure',
      '<!-- bf:ac n1a2 -->',
      'The account locks.',
    ]);

    await patched(project, 'k7m2', text);

    const page = project.page(SOURCE);
    const child = page.get('n1a2');
    expect(contains(page.get('k7m2'), child), 'n1a2 sits inside k7m2 on the page').toBe(true);
    expect(at(readJson(project, IDS), 'ids', 'n1a2', 'status')).toBe('active');
  });

  it('008-S09-T2.6 «Changed id is refused»: the new text must keep the id on its first block, once', async () => {
    // Test 008-S09-T2.6 «Changed id is refused»: each is refused, and the line says that the id must stay `k7m2`
    const project = await builtProject();
    const texts = [
      ended(['<!-- bf:req k7m3 -->', 'The new rule.']),
      ended(['<!-- bf:req -->', 'The new rule.']),
      ended(['The new rule.']),
      ended(['<!-- bf:req -->', '```markdown', '<!-- bf:req k7m2 -->', '```']),
      ended(['<!-- bf:req k7m3 -->', 'One rule.', '', '<!-- bf:req k7m2 -->', 'Another rule.']),
      ended(['<!-- bf:req k7m2 -->', 'One rule.', '', '<!-- bf:req k7m2 -->', 'Another rule.']),
    ];

    for (const text of texts) {
      const run = await refused(project, ['patch', 'k7m2'], text);
      expect(run.err[0], `error line for ${JSON.stringify(text)}`).toMatch(/must stay\W+k7m2\b/i);
    }
  });

  it('008-S09-T2.7 «Changed id is refused»: empty text is refused', async () => {
    // Test 008-S09-T2.7 «Changed id is refused»: both are refused
    const project = await builtProject();

    await refused(project, ['patch', 'k7m2'], '');
    await refused(project, ['patch', 'k7m2'], '  \n\t\n\r\n   ');
  });

  it('008-S09-T2.8 «Unknown or repeated id is refused»: no block, or two blocks', async () => {
    // Test 008-S09-T2.8 «Unknown or repeated id is refused»: each is refused
    const unknown = await builtProject();
    await refused(unknown, ['patch', 'zzzz'], ended(['<!-- bf:req zzzz -->', 'A new rule.']));

    const oneSource = await builtProject({
      [SOURCE]: ended(['<!-- bf:req k7m2 -->', 'One copy.', '', '<!-- bf:req k7m2 -->', 'Another copy.']),
    });
    await refused(oneSource, ['patch', 'k7m2'], NEW_BLOCK);

    const twoSources = await builtProject({ 'docs/a.md': ended(['<!-- bf:req k7m2 -->', 'One copy.']), 'docs/b.md': LOGIN });
    await buildSources(twoSources, ['docs/a.md', 'docs/b.md']);
    await refused(twoSources, ['patch', 'k7m2'], NEW_BLOCK);
  });

  it('008-S09-T2.9 «Unknown or repeated id is refused»: a registry path that is not a watched source is not followed', async () => {
    // Test 008-S09-T2.9 «Unknown or repeated id is refused»: `bf patch k7m2` and `bf show k7m2` are each refused, the named file keeps its bytes, and no output line holds its text
    const other = ended(['<!-- bf:req k7m2 -->', 'A rule elsewhere.']);
    const { parent, project } = makeNestedProject(
      { [SOURCE]: ended(['<!-- bf:req m4q1 -->', 'The first rule.']), 'notes/a.md': other },
      { 'outside.md': other, 'absolute.md': other },
    );
    await buildSources(project);
    const registry = readJson(project, IDS) as { ids: Record<string, unknown> };
    const targets = [
      { file: '../outside.md', path: parent.path('outside.md') },
      { file: parent.path('absolute.md'), path: parent.path('absolute.md') },
      { file: 'notes/a.md', path: join(project.root, 'notes', 'a.md') },
    ];

    for (const target of targets) {
      const ids = { ...registry.ids, k7m2: { title: 'A rule elsewhere.', file: target.file, status: 'active' } };
      project.write(IDS, JSON.stringify({ ...registry, ids }));
      const before = tree(parent);

      await refused(project, ['patch', 'k7m2'], NEW_BLOCK);
      const show = await refused(project, ['show', 'k7m2']);

      for (const line of [...show.out, ...show.err]) expect(line, `bf show when the registry names ${target.path}`).not.toContain('A rule elsewhere.');
      expect(tree(parent), `files after the registry names ${target.path}`).toEqual(before);
    }
  });

  it('008-S09-T2.10 «Unknown or repeated id is refused»: a terminal with no pipe', async () => {
    // Test 008-S09-T2.10 «Unknown or repeated id is refused»: refused at once, and the line says to pipe the new text
    const project = await builtProject();

    const run = await refused(project, ['patch', 'k7m2']);

    expect(run.err[0]).toMatch(/\bpipe\b/i);
  });

  it('008-S09-T2.11 «Text that swallows the next block is refused»: a code fence that never closes', async () => {
    // Test 008-S09-T2.11 «Text that swallows the next block is refused»: both are refused, and the line also names the open fence
    const project = await builtProject();

    for (const fence of ['```', '~~~']) {
      const run = await refused(project, ['patch', 'k7m2'], ended(['<!-- bf:req k7m2 -->', `${fence}ts`, 'const a = 1;']));
      expect(run.err[0], `error line for ${fence}`).toMatch(/fence/i);
    }
  });

  it('008-S09-T2.12 «Text that swallows the next block is refused»: an open comment, a loose hint, or an outer close', async () => {
    // Test 008-S09-T2.12 «Text that swallows the next block is refused»: each is refused
    const openComment = await builtProject();
    await refused(openComment, ['patch', 'k7m2'], ended(['<!-- bf:req k7m2 -->', 'The new rule.', '', '<!-- left open']));

    const looseHint = await builtProject({ [SOURCE]: `${LOGIN.replace(AFTER, '')}${ended(['', 'A loose paragraph.'])}${AFTER}` });
    await refused(looseHint, ['patch', 'k7m2'], ended(['<!-- bf:req k7m2 -->', 'The new rule.', '', '<!-- bf:req x9x9 -->']));

    const inRange = await builtProject({
      [SOURCE]: ended([
        '<!-- bf:req p1 -->',
        'The range starts.',
        '',
        '<!-- bf:req k7m2 -->',
        'The old rule.',
        '',
        '<!-- bf:req n1a2 -->',
        'The last rule.',
        '<!-- /bf p1 -->',
      ]),
    });
    await refused(inRange, ['patch', 'k7m2'], ended(['<!-- bf:req k7m2 -->', 'The new rule.', '<!-- /bf p1 -->']));
  });

  it('008-S09-T2.13 «Text that swallows the next block is refused»: a higher heading level', async () => {
    // Test 008-S09-T2.13 «Text that swallows the next block is refused»: refused, because `### Log out` would move inside `k7m2`
    const project = await builtProject({
      [SOURCE]: ended([
        '## Login',
        '<!-- bf:sec m4q1 -->',
        '',
        '### Log in',
        '<!-- bf:req k7m2 -->',
        'The old rule.',
        '',
        '### Log out',
        '<!-- bf:req n1a2 -->',
        'The user signs out.',
      ]),
    });

    await refused(project, ['patch', 'k7m2'], ended(['## Log in', '<!-- bf:req k7m2 -->', 'The new rule.']));
  });

  it('008-S09-T2.14 «Line endings are kept»: the new block takes the line ending of the source', async () => {
    // Test 008-S09-T2.14 «Line endings are kept»: every line of the new block has the line ending of the source; outside bytes are unchanged
    const oldBlock = ['<!-- bf:req k7m2 -->', 'The old rule.'];
    const newBlock = ['<!-- bf:req k7m2 -->', 'The new rule,', 'on two lines.'];
    const source = (block: readonly string[], eol: string): string =>
      ended(['<!-- bf:req m4q1 -->', 'The first rule.', '', ...block, '', '<!-- bf:req n1a2 -->', 'The last rule.'], eol);
    const cases = [
      { name: 'CRLF source, LF text', eol: '\r\n', text: ended(newBlock, '\n') },
      { name: 'LF source, CRLF text', eol: '\n', text: ended(newBlock, '\r\n') },
      { name: 'CRLF source, mixed text', eol: '\r\n', text: `${newBlock[0]}\r\n${newBlock[1]}\n${newBlock[2]}\r\n` },
    ];

    for (const { name, eol, text } of cases) {
      const project = await builtProject({ [SOURCE]: source(oldBlock, eol) });

      await patched(project, 'k7m2', text);

      expect(bytesOf(project), name).toBe(source(newBlock, eol));
    }
  });

  it('008-S09-T2.15 «Line endings are kept»: the 5 MB limit counts the bytes after the line ending change', async () => {
    // Test 008-S09-T2.15 «Line endings are kept»: the first is written with exit 0; the second is refused
    const before = ended(['<!-- bf:req m4q1 -->', 'The first rule.', ''], '\r\n');
    const after = ended(['', '<!-- bf:req n1a2 -->', 'The last rule.'], '\r\n');
    const project = await builtProject({ [SOURCE]: `${before}${ended(['<!-- bf:req k7m2 -->', 'The old rule.'], '\r\n')}${after}` });
    const open = ['<!-- bf:req k7m2 -->', '```'];
    const close = '```';
    // Every filler line is 98 characters, 100 bytes with CRLF; the last one takes what is left.
    const room = 5_000_000 - before.length - after.length - ended([...open, close], '\r\n').length;
    const full = Math.floor(room / 100) - 1;
    const filler = [...new Array<string>(full).fill('x'.repeat(98)), 'y'.repeat(room - full * 100 - 2)];
    const lines = [...open, ...filler, close];
    const expected = `${before}${ended(lines, '\r\n')}${after}`;
    expect(expected.length).toBe(5_000_000);

    await patched(project, 'k7m2', ended(lines, '\n'));

    expect(project.bytes(SOURCE)?.length).toBe(5_000_000);
    expect(bytesOf(project) === expected, 'the source holds the new block with CRLF').toBe(true);

    const longer = [...open, ...filler.slice(0, -1), `${filler.at(-1) ?? ''}y`, close];
    expect(Buffer.byteLength(`${before}${ended(longer, '\n')}${after}`)).toBeLessThan(5_000_000);

    await refused(project, ['patch', 'k7m2'], ended(longer, '\n'));
  }, 120_000);
});
