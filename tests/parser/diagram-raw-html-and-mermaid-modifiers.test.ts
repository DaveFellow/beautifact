import { describe, expect, it } from 'vitest';
import { attr, textOf } from '../support/html.js';
import {
  buildLogin,
  childElements,
  handlerAttributes,
  planConfig,
  preText,
  tagged,
} from '../support/open-design.js';
import { makeProject } from '../support/project.js';

const DIAGRAM_HEAD = `### Diagram: Login flow
<!-- bf:diagram d3k8 -->
`;

describe('Diagram raw HTML and Mermaid modifiers', () => {
  it('003-S01-T4.4 «Only an svg element renders live»', async () => {
    // Test 003-S01-T4.4 «Only an svg element renders live»: when the page is parsed, the text of element `d3k8` holds `<img src=x onerror="go()">`; the page has no `img` element; no element has an attribute whose name starts with `on`; block `d3k8` holds one live `svg` element with one `rect`
    const img = '<img src=x onerror="go()">';
    const project = makeProject(
      {
        'docs/login.md': `${DIAGRAM_HEAD}${img}

<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>
`,
      },
      planConfig(),
    );

    await buildLogin(project);

    const page = project.page();
    const block = page.get('d3k8');
    expect(textOf(block)).toContain(img);
    expect(tagged(page.doc, 'img'), 'img elements').toEqual([]);
    expect(handlerAttributes(page)).toEqual([]);
    const svgs = tagged(block, 'svg');
    expect(svgs, 'live svg elements in d3k8').toHaveLength(1);
    expect(svgs.flatMap((svg) => tagged(svg, 'rect')), 'rect elements in the svg').toHaveLength(1);
  });

  it('003-S01-T2.7 «Mermaid source is handed to Mermaid»', async () => {
    // Test 003-S01-T2.7 «Mermaid source is handed to Mermaid»: when the page is parsed, block `d3k8` holds exactly one `pre` element, and its classes are `mermaid` and `wide`; that `pre` has no child element; its text is `graph TD; A-->B`, after removing at most one final line break
    const config = planConfig();
    config.types['diagram'] = { tag: 'figure', mods: ['wide'] };
    const project = makeProject(
      {
        'docs/login.md': `${DIAGRAM_HEAD}
<!-- bf:.wide -->
\`\`\`mermaid
graph TD; A-->B
\`\`\`
`,
      },
      config,
    );

    await buildLogin(project);

    const pres = tagged(project.page().get('d3k8'), 'pre');
    expect(pres, 'pre elements in d3k8').toHaveLength(1);
    const pre = pres[0];
    const classNames = (pre && attr(pre, 'class')) ?? '';
    expect(classNames.split(/\s+/).filter((name) => name !== '').sort()).toEqual(['mermaid', 'wide']);
    expect(pre && childElements(pre), 'child elements of the pre').toEqual([]);
    expect(pre && preText(pre)).toBe('graph TD; A-->B');
  });
});
