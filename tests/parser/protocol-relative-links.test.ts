import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { main } from '../../src/cli.js';
import { attr, textOf, type HtmlElement } from '../support/html.js';
import { LOGIN_SOURCE, makeProject, type Page, type Project } from '../support/project.js';

const LOCKOUT_BODY = 'WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n';

/** The §7 source with `block` added as its own lines inside block `k7m2`, after its body line. */
function withInLockout(block: string): string {
  expect(LOGIN_SOURCE).toContain(LOCKOUT_BODY);
  return LOGIN_SOURCE.replace(LOCKOUT_BODY, `${LOCKOUT_BODY}\n${block}\n`);
}

interface CliRun {
  code: number;
  lines: string[];
}

/** Runs `bf <argv…>` from the project root and collects every printed line. */
async function runCli(project: Project, argv: string[]): Promise<CliRun> {
  const lines: string[] = [];
  const collect = (line: string): void => {
    lines.push(line);
  };
  const code = await main(argv, { cwd: project.root, out: collect, err: collect });
  return { code, lines };
}

/** Each `href` or `src` on the page that starts with `//` or contains `target`, as `<tag> <name>=<value>`. */
function protocolRelative(page: Page, target: string): string[] {
  return page.elements().flatMap((element) =>
    ['href', 'src']
      .filter((name) => {
        const value = attr(element, name) ?? '';
        return value.startsWith('//') || value.includes(target);
      })
      .map((name) => `${element.tag} ${name}=${attr(element, name) ?? ''}`),
  );
}

/** The innermost element whose visible text starts with «See». */
function seeParagraph(page: Page): HtmlElement | undefined {
  return page
    .elements()
    .filter((element) => textOf(element).startsWith('See'))
    .at(-1);
}

type Form = 'inline-link' | 'inline-image' | 'reference-link' | 'reference-image';

/** The Markdown lines for one link or image of that form. */
function linkMarkdown(form: Form, label: string, target: string): string {
  switch (form) {
    case 'inline-link':
      return `See [${label}](${target}).\n`;
    case 'inline-image':
      return `See ![${label}](${target}).\n`;
    case 'reference-link':
      return `See [${label}][r].\n\n[r]: ${target}\n`;
    case 'reference-image':
      return `See ![${label}][r].\n\n[r]: ${target}\n`;
  }
}

const labelArbitrary = fc
  .array(fc.stringMatching(/^[A-Za-z0-9]{1,6}$/), { minLength: 1, maxLength: 3 })
  .map((words) => words.join(' '));

const targetArbitrary = fc.oneof(
  fc.constantFrom('//host/path', '//host/a.png', '//10.0.0.1/share', '//a'),
  fc
    .record({
      host: fc.oneof(fc.stringMatching(/^[a-z0-9]{1,8}$/), fc.ipV4()),
      path: fc.option(fc.stringMatching(/^(\/[A-Za-z0-9._-]{1,8}){1,3}$/), { nil: undefined }),
    })
    .map(({ host, path }) => `//${host}${path ?? ''}`),
);

describe('Protocol-relative links', () => {
  it('T7.4 a link to //host/path renders as text with one warning line that names it', async () => {
    // Test T7.4 «Protocol-relative link stays text»: no element on the page has an `href` or `src` whose value starts with `//`; the text of that paragraph holds `x`; the output has exactly one line more than the build of the §7 source alone, and that line names `//host/path`; the command exits with code 0, and the source bytes are unchanged
    const project = makeProject({ 'docs/login.md': withInLockout('See [x](//host/path).') });
    const alone = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    const before = project.bytes('docs/login.md');

    const run = await runCli(project, ['build', 'docs/login.md']);
    const aloneRun = await runCli(alone, ['build', 'docs/login.md']);

    const page = project.page();
    expect(protocolRelative(page, '//host/path')).toEqual([]);
    const paragraph = seeParagraph(page);
    expect(paragraph, 'the paragraph «See x.»').toBeDefined();
    expect(textOf(paragraph ?? page.doc)).toContain('x');
    expect(run.lines).toHaveLength(aloneRun.lines.length + 1);
    expect(run.lines.filter((line) => line.includes('//host/path'))).toHaveLength(1);
    expect(aloneRun.lines.filter((line) => line.includes('//host/path'))).toEqual([]);
    expect(run.code).toBe(0);
    expect(project.bytes('docs/login.md')).toEqual(before);
  });

  it('T7.5 any link or image whose target starts with // renders as text with one warning line', async () => {
    // Test T7.5 «Protocol-relative link stays text»: no element on the page has an `href` or `src` whose value starts with `//`; the page has no `img` element for that target, and the label is in the page text; the output has exactly one line more than the same source without the link or image, and that line names the target; the command exits with code 0
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<Form>('inline-link', 'inline-image', 'reference-link', 'reference-image'),
        labelArbitrary,
        targetArbitrary,
        async (form, label, target) => {
          const project = makeProject({ 'docs/login.md': withInLockout(linkMarkdown(form, label, target)) });
          const without = makeProject({ 'docs/login.md': LOGIN_SOURCE });

          const run = await runCli(project, ['build', 'docs/login.md']);
          const withoutRun = await runCli(without, ['build', 'docs/login.md']);

          const page = project.page();
          expect(protocolRelative(page, target)).toEqual([]);
          const images = page
            .elements()
            .filter((element) => element.tag === 'img' && [...element.attrs.values()].some((value) => value.includes(target)))
            .map((element) => `img ${[...element.attrs].map(([name, value]) => `${name}=${value}`).join(' ')}`);
          expect(images).toEqual([]);
          expect(textOf(seeParagraph(page) ?? page.doc)).toContain(label);
          expect(run.lines).toHaveLength(withoutRun.lines.length + 1);
          expect(run.lines.filter((line) => line.includes(target))).toHaveLength(1);
          expect(withoutRun.lines.filter((line) => line.includes(target))).toEqual([]);
          expect(run.code).toBe(0);
        },
      ),
      { numRuns: 40 },
    );
  }, 60_000);
});

