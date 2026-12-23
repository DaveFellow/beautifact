import { describe, expect, it } from 'vitest';
import { attr, descendants, textOf } from '../support/html.js';
import { buildLogin, planConfig } from '../support/open-design.js';
import { makeProject, pagePathFor } from '../support/project.js';

const PAGE = pagePathFor('docs/login.md');

const ORDERED_PARTS = ['<div>', '<!-- bf:sec x8r5 -->', 'Users sign in with email.', '</div>'];

/** Index of each part in `text`, each searched after the previous one; -1 once a part is missing. */
function positionsInOrder(text: string, parts: string[]): number[] {
  const positions: number[] = [];
  let from = 0;
  for (const part of parts) {
    const at = from < 0 ? -1 : text.indexOf(part, from);
    positions.push(at);
    from = at < 0 ? -1 : at + part.length;
  }
  return positions;
}

describe('Hint line in a fence inside raw HTML', () => {
  it('003-S01-T6.7 «Hint line in a fence inside raw HTML stays text»', async () => {
    // Test 003-S01-T6.7 «Hint line in a fence inside raw HTML stays text»: the page is written, and the command exits with code 0; when the page is parsed, the text of element `m4q1` holds `<div>`, `<!-- bf:sec x8r5 -->`, `Users sign in with email.`, and `</div>`, in that order; the page has no element `x8r5`; element `m4q1` is the only element with `data-type="sec"`
    const cases: { name: string; fence: string }[] = [
      { name: 'case 1, tilde fence', fence: '~~~' },
      { name: 'case 2, backtick fence', fence: '```' },
    ];
    for (const { name, fence } of cases) {
      const lines = [
        '## Login',
        '<!-- bf:sec m4q1 -->',
        '',
        '<div>',
        fence,
        '<!-- bf:sec x8r5 -->',
        'Users sign in with email.',
        fence,
        '</div>',
      ];
      const project = makeProject({ 'docs/login.md': `${lines.join('\n')}\n` }, planConfig());

      const run = await buildLogin(project);

      expect(project.text(PAGE), `page ${PAGE} is written for ${name}`).toBeTypeOf('string');
      expect(run.code, `exit code for ${name}`).toBe(0);
      const page = project.page();
      const positions = positionsInOrder(textOf(page.get('m4q1')), ORDERED_PARTS);
      expect(
        positions.every((at) => at >= 0),
        `text of m4q1 holds ${ORDERED_PARTS.join(', ')} in order for ${name}: ${positions.join(', ')}`,
      ).toBe(true);
      expect(page.find('x8r5'), `element x8r5 for ${name}`).toBeUndefined();
      const sections = descendants(page.doc).filter((element) => attr(element, 'data-type') === 'sec');
      expect(
        sections.map((element) => attr(element, 'id') ?? '(no id)'),
        `elements with data-type sec for ${name}`,
      ).toEqual(['m4q1']);
    }
  });
});
