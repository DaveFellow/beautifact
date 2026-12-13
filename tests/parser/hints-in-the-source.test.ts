import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { attr, contains, textOf } from '../support/html.js';
import { makeProject, SHARED_CONFIG } from '../support/project.js';

describe('Hints in the source', () => {
  it('T1.1 hint under a heading types the section as an article with its id and modifier', async () => {
    // Test T1.1 «Hint under a heading types the section»: the section is an `article` with id `k7m2`, which has the class `warn`
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req.warn k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const block = page.get('k7m2');
    expect(block.tag).toBe('article');
    expect(attr(block, 'class')?.split(/\s+/)).toContain('warn');
    // The `article` is the section itself: it holds the heading it types.
    expect(contains(block, page.heading('Requirement: Login lockout'))).toBe(true);
  });

  it('T1.2 hint under a heading types the section up to the next heading of the same level', async () => {
    // Test T1.2 «Hint under a heading types the section»: block `k7m2` contains «Fifth failure» and does not contain «Session timeout»
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req.warn k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
The account locks.

### Requirement: Session timeout
<!-- bf:req x8r5 -->
Sessions end after 30 min idle.
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const text = textOf(project.page().get('k7m2'));
    expect(text).toContain('Fifth failure');
    expect(text).not.toContain('Session timeout');
  });

  it('T1.3 hint on the first line under a heading includes the heading', async () => {
    // Test T1.3 «Hint under a heading includes the heading»: block `k7m2` contains the heading text «Requirement: Login lockout»
    const project = makeProject({
      'docs/login.md': `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    expect(textOf(project.page().get('k7m2'))).toContain('Requirement: Login lockout');
  });

  it('T1.4 deeper hinted heading is a child of the outer hinted heading', async () => {
    // Test T1.4 «Deeper heading is a child»: element `k7m2` is inside element `m4q1`. No extra nesting marker is in the source.
    const source = `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;
    const project = makeProject({ 'docs/login.md': source });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const login = page.get('m4q1');
    // `m4q1` is the «Login» section: its hint sits under `## Login`.
    expect(contains(login, page.heading('Login')), 'm4q1 holds the heading «Login»').toBe(true);
    expect(contains(login, page.get('k7m2'))).toBe(true);
    // The build added no nesting marker: the source keeps its two hints and nothing else.
    expect(project.bytes('docs/login.md')).toEqual(Buffer.from(source));
  });

  it('T1.5 fenced hint is shown as text and types no block', async () => {
    // Test T1.5 «Fenced hint is not a hint»: the page shows that line as text, and no block has id `k7m2`
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

\`\`\`markdown
<!-- bf:req k7m2 -->
\`\`\`
`,
    });

    await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    expect(textOf(page.doc)).toContain('<!-- bf:req k7m2 -->');
    expect(page.find('k7m2')).toBeUndefined();
  });

  it('T1.6 a hint in a fence, in inline code, or after text types no block', async () => {
    // Test T1.6 «Fenced hint is not a hint»: no block on the page has that id or is typed by that hint
    const types = Object.keys(SHARED_CONFIG.types);
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...types),
        fc.stringMatching(/^[a-z0-9]{4}$/).filter((id) => id !== 'm4q1'),
        fc.constantFrom('fence', 'inline', 'after-text'),
        async (type, id, placement) => {
          const hint = `<!-- bf:${type} ${id} -->`;
          const literal =
            placement === 'fence' ? `\`\`\`\n${hint}\n\`\`\`` : placement === 'inline' ? `Use \`${hint}\` here.` : `Open items ${hint}`;
          const project = makeProject({
            'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

${literal}

Open items
`,
          });

          await build({ root: project.root, files: ['docs/login.md'] });

          const page = project.page();
          const login = page.get('m4q1');
          const tag = SHARED_CONFIG.types[type]?.tag;
          const typedByHint = page
            .elements()
            .filter((element) => element.tag === tag && element !== login && !contains(element, login));
          expect(page.find(id)).toBeUndefined();
          expect(typedByHint).toEqual([]);
          // The block after the literal is where a misread hint would land: it stays an untyped paragraph inside `m4q1`.
          const openItems = page.elements().filter((element) => textOf(element) === 'Open items').at(-1);
          expect(openItems).toBeDefined();
          const paragraph = openItems ?? page.doc;
          expect(contains(login, paragraph)).toBe(true);
          expect(page.isTyped(paragraph)).toBe(false);
          expect(page.typedAncestors(paragraph).filter((element) => element !== login)).toEqual([]);
        },
      ),
      { numRuns: 30 },
    );
  }, 60_000);

  it('T1.7 untyped block stays untyped and is reported once', async () => {
    // Test T1.7 «Untyped block is reported»: the «Notes» block has no type from `beautifact/config.json`. The report has exactly one missing-hint line, and it names «Notes».
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

## Notes

Open items
`,
    });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const page = project.page();
    const notes = page.heading('Notes');
    expect(page.isTyped(notes)).toBe(false);
    expect(page.typedAncestors(notes)).toEqual([]);
    const missing = result.report.filter((line) => /missing-hint/i.test(line));
    expect(missing).toHaveLength(1);
    expect(missing[0]).toContain('Notes');
  });
});
