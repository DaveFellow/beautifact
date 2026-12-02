import { describe, expect, it } from 'vitest';
import { identify } from '../../src/index.js';
import { attr, textOf, type HtmlElement } from '../support/html.js';
import { runCli } from '../support/outside-root.js';
import { idSource, LOGIN_SOURCE, makeProject, OPENSPEC_WATCH, pagePathFor, SHARED_CONFIG } from '../support/project.js';

const IDS = 'beautyfact/ids.json';
const CONFIG = 'beautyfact/config.json';

/** The text nodes of `element` joined as they are, with no space added. */
function rawText(element: HtmlElement): string {
  return element.children.map((child) => (child.kind === 'text' ? child.value : rawText(child))).join('');
}

/** The `watch` list of the project's config. */
function watchList(text: string | undefined): unknown {
  return (JSON.parse(text ?? '{}') as { watch?: unknown }).watch;
}

describe('Mutation gaps, second run', () => {
  it('T36.1 the index title keeps plain bracket text and drops link targets', async () => {
    // Test T36.1 «One line per block»: the line `k7m2 Requirement: Not [c] but a and b`.
    const project = makeProject({
      'docs/login.md': `### Requirement: Not [c] but [a](x.md) and [b](y.md)
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`,
    });
    await runCli(project, ['build', 'docs/login.md']);

    const run = await runCli(project, ['index']);

    expect(run.lines).toEqual(['k7m2 Requirement: Not [c] but a and b']);
  });

  it('T36.2 watch add accepts a brace list and refuses a pattern with braces out of order', async () => {
    // Test T36.2 «Pattern is added once»: the first prints one `watching:` line, the config lists the pattern, and both pages are built; the second prints one line naming the pattern, the config bytes are unchanged, and the exit code is 0
    const good = '{docs,notes}/*.md';
    const project = makeProject({ 'docs/a.md': '## Alpha\n<!-- bf:sec m4q1 -->\n\nAlpha text.\n', 'notes/b.md': '## Beta\n<!-- bf:sec x8r5 -->\n\nBeta text.\n' });

    const added = await runCli(project, ['watch', 'add', good]);
    await runCli(project, ['build', '--all']);

    expect(added.lines, 'watch add output').toHaveLength(1);
    expect(added.lines[0]?.startsWith('watching:'), `«${added.lines[0] ?? ''}» is a watching: line`).toBe(true);
    expect(added.lines[0]).toContain(good);
    expect(watchList(project.text(CONFIG))).toEqual([...SHARED_CONFIG.watch, good]);
    expect(project.bytes(pagePathFor('docs/a.md')), 'page of docs/a.md').toBeDefined();
    expect(project.bytes(pagePathFor('notes/b.md')), 'page of notes/b.md').toBeDefined();

    const bad = 'docs/a}{b}.md';
    const refused = makeProject();
    const before = refused.bytes(CONFIG);

    const run = await runCli(refused, ['watch', 'add', bad]);

    expect(run.lines, 'watch add output').toHaveLength(1);
    expect(run.lines[0]).toContain(bad);
    expect(refused.bytes(CONFIG)).toEqual(before);
    expect(run.code).toBe(0);
  });

  it('T36.3 the OpenSpec watch list skips spec.md outside specs/, a look-alike name, and other folders', async () => {
    // Test T36.3 «OpenSpec adapter watch list»: pages exist for exactly the six files T35.17 expects. There is none for the three new files.
    const change = 'openspec/changes/001-demo';
    const files = [
      ...['proposal.md', 'design.md', 'tasks.md', 'notes.md', 'specs/spec.md', 'specs/auth/spec.md', 'specs/auth/deep/spec.md', 'specs/auth/spec.txt'].map(
        (file) => `${change}/${file}`,
      ),
      `${change}/notes/spec.md`,
      `${change}/specs/xspec.md`,
      'other/specs/auth/spec.md',
    ];
    const project = makeProject(
      Object.fromEntries(files.map((file, n) => [file, `## Part ${n}\n\nText ${n}.\n`])),
      { ...SHARED_CONFIG, watch: OPENSPEC_WATCH },
    );

    await runCli(project, ['build', '--all']);

    const expected = ['proposal.md', 'design.md', 'tasks.md', 'specs/spec.md', 'specs/auth/spec.md', 'specs/auth/deep/spec.md'];
    expect([...project.snapshot('beautyfact/docs').keys()].sort()).toEqual(expected.map((file) => pagePathFor(`${change}/${file}`)).sort());
  });

  it('T36.4 a block moved to another watched file keeps its id before the old file is rebuilt', async () => {
    // Test T36.4 «Edit keeps the hint id»: the page of `docs/a.md` gives that block the id `k7m2`, and no `fixed:` line is printed.
    const block = '### Requirement: Login lockout\n<!-- bf:req k7m2 -->\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n';
    const project = makeProject({ 'docs/b.md': `## Login\n<!-- bf:sec m4q1 -->\n\n${block}` });
    await runCli(project, ['build', 'docs/b.md']);
    project.write('docs/b.md', '## Login\n<!-- bf:sec m4q1 -->\n\nUsers sign in.\n');
    project.write('docs/a.md', `## Session timeout\n<!-- bf:sec x8r5 -->\n\n${block}`);

    const run = await runCli(project, ['build', 'docs/a.md']);

    expect(attr(project.page('docs/a.md').blockByHeading('Requirement: Login lockout', 'article'), 'id')).toBe('k7m2');
    expect(run.lines.filter((line) => line.includes('fixed:')), 'fixed: lines').toEqual([]);
  });

  it('T36.5 a registry entry whose file is not text is ignored with one line', async () => {
    // Test T36.5 «Malformed id registry is ignored»: exactly one line more than the fresh copy, naming `beautyfact/ids.json`. The registry bytes are unchanged. Exit code 0.
    const registry = '{"ids":{"k7m2":{"title":"Login lockout","file":1,"status":"active"}}}';
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE, [IDS]: registry });
    const fresh = makeProject({ 'docs/login.md': LOGIN_SOURCE });

    const run = await runCli(project, ['build', 'docs/login.md']);
    const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

    expect(run.lines, 'printed lines').toHaveLength(freshRun.lines.length + 1);
    const extra = run.lines.filter((line) => !freshRun.lines.includes(line));
    expect(extra, 'lines the fresh copy does not print').toHaveLength(1);
    expect(extra[0]).toContain(IDS);
    expect(run.lines.filter((line) => line.includes(IDS)), `lines naming ${IDS}`).toHaveLength(1);
    expect(project.text(IDS)).toBe(registry);
    expect(run.code).toBe(0);
  });

  it('T36.6 a heading that starts like an ordered item stays the heading of its steps block', async () => {
    // Test T36.6 «Hint under a heading types the section»: with spaces collapsed, the text of block `t2n8` is exactly «1. Slice one Add lockout counter Add tests».
    const project = makeProject({ 'docs/login.md': '## 1. Slice one\n<!-- bf:steps t2n8 -->\n1. Add lockout counter\n2. Add tests\n' });

    await runCli(project, ['build', 'docs/login.md']);

    expect(textOf(project.page().get('t2n8'))).toBe('1. Slice one Add lockout counter Add tests');
  });

  it('T36.7 a four-backtick fence holding a four-tilde line and a hint keeps both as code', async () => {
    // Test T36.7 «Fenced hint is not a hint»: the hint line shows as text in the code. There is no block `x8r5`.
    const project = makeProject({ 'docs/login.md': '````\n~~~~\n<!-- bf:sec x8r5 -->\n````\n' });

    await runCli(project, ['build', 'docs/login.md']);

    const page = project.page();
    const code = page.elements().filter((element) => element.tag === 'code');
    expect(code, 'code elements').toHaveLength(1);
    expect(rawText(code[0] ?? page.doc).replace(/\n$/, '')).toBe('~~~~\n<!-- bf:sec x8r5 -->');
    expect(page.find('x8r5'), 'block x8r5').toBeUndefined();
  });

  it('T36.8 identify fills hints on the first line of list items in place and changes nothing else', async () => {
    // Test T36.8 «Only hints change»: each hint becomes `<!-- bf:sec <id> -->` in place. Every other byte is identical.
    const source = '- <!-- bf:sec -->\n  para\n\n10. <!-- bf:sec -->\n    para\n';
    const project = makeProject({ 'docs/login.md': source });

    await identify({ root: project.root, files: ['docs/login.md'], newId: idSource(['h6c4', 'q1w2']) });

    expect(project.text('docs/login.md')).toBe('- <!-- bf:sec h6c4 -->\n  para\n\n10. <!-- bf:sec q1w2 -->\n    para\n');
  });

  it('T36.9 a web link inside a sentence keeps the words around it and one exact link', async () => {
    // Test T36.9 «Protocol-relative link stays text»: the paragraph's text is exactly «See w now.», with one `<a>` linking to `https://example.com/p`.
    const project = makeProject({ 'docs/login.md': 'See [w](https://example.com/p) now.\n' });

    await runCli(project, ['build', 'docs/login.md']);

    const page = project.page();
    const paragraph = page.elements().find((element) => element.tag === 'p' && textOf(element).includes('See'));
    expect(paragraph, 'the paragraph').toBeDefined();
    expect(textOf(paragraph ?? page.doc)).toBe('See w now.');
    expect(rawText(paragraph ?? page.doc)).toBe('See w now.');
    const links = page.elements().filter((element) => element.attrs.has('href'));
    expect(links.map((link) => [link.tag, attr(link, 'href'), textOf(link)])).toEqual([['a', 'https://example.com/p', 'w']]);
  });
});
