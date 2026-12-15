import { describe, expect, it } from 'vitest';
import { classes, type HtmlElement } from '../support/html.js';
import { buildLogin, planConfig, tagged } from '../support/open-design.js';
import { makeProject } from '../support/project.js';

const RAW_LINES = ['<div>', '~~~', '<!-- bf:sec x8r5 -->', 'Users sign in with email.', '~~~', '</div>'];

/**
 * The text a browser reads from a `pre` element: every text node inside it, joined as written, without the one line
 * break an HTML parser drops right after the `pre` start tag. Nothing is removed at the end.
 */
function preContent(pre: HtmlElement): string {
  const parts: string[] = [];
  const walk = (node: HtmlElement): void => {
    for (const child of node.children) {
      if (child.kind === 'text') parts.push(child.value);
      else walk(child);
    }
  };
  walk(pre);
  const raw = parts.join('');
  return raw.startsWith('\r\n') ? raw.slice(2) : raw.startsWith('\n') ? raw.slice(1) : raw;
}

describe('Raw HTML block with a fenced hint line', () => {
  it('003-S01-T6.8 «Hint line in a fence inside raw HTML stays text»', async () => {
    // Test 003-S01-T6.8 «Hint line in a fence inside raw HTML stays text»: when the page is parsed, element `m4q1` holds exactly one `pre` element with the class `html`, and no `code` element; the text of that `pre` is those 6 lines joined by LF; the page has no element `x8r5`
    const lines = ['## Login', '<!-- bf:sec m4q1 -->', '', ...RAW_LINES];
    const project = makeProject({ 'docs/login.md': `${lines.join('\n')}\n` }, planConfig());

    await buildLogin(project);

    const page = project.page();
    const block = page.get('m4q1');
    const htmlPres = tagged(block, 'pre').filter((pre) => classes(pre).includes('html'));
    expect(htmlPres, 'pre elements with the class html inside m4q1').toHaveLength(1);
    expect(tagged(block, 'code'), 'code elements inside m4q1').toHaveLength(0);
    const [pre] = htmlPres;
    expect(pre && preContent(pre), 'text of that pre').toBe(RAW_LINES.join('\n'));
    expect(page.find('x8r5'), 'element x8r5').toBeUndefined();
  });
});
