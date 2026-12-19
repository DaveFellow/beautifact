import { describe, expect, it } from 'vitest';
import { textOf } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectClean,
  expectNoPrefix,
  expectTyped,
  makeThemeProject,
  manualConfig,
  oneReport,
  only,
  pageHtml,
} from './themes-fixture.js';

const REQ = '<bf-req>{{body}}</bf-req>\n';
const STEPS = '<bf-steps>{{body}}</bf-steps>\n';

describe('Default variation', () => {
  it('004-S01-T2.1 «Hint with no variation»', async () => {
    // Test 004-S01-T2.1 «Hint with no variation»: Build exits 0 with no warnings; beautifact/docs/docs/spec.html renders <bf-req-default data-type="req" data-variant="default" ...> holding <p>Hello.</p> and contains no <bf-req-card>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req-default>{{body}}</bf-req-default>\n',
      'beautifact/themes/default/req/card.html': '<bf-req-card>{{body}}</bf-req-card>\n',
      [SPEC]: `<!-- bf:req -->
Hello.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const block = only(byTag(html, 'bf-req-default'), 'bf-req-default');
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Hello.');
    expect(html).not.toContain('<bf-req-card');
  });

  it('004-S01-T2.2 «Near variation is fixed in the page»', async () => {
    // Test 004-S01-T2.2 «Near variation is fixed in the page»: Build exits 0; stdout contains one fixed: line naming both stesp and steps; beautifact/docs/docs/spec.html renders <bf-steps data-type="req" data-variant="steps" ...> holding <p>Run build.</p>; docs/spec.md bytes are identical to before the build.
    const source = `<!-- bf:req/stesp -->
Run build.
`;
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/steps.html': STEPS,
      [SPEC]: source,
    });
    const before = project.bytes(SPEC);

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'fixed:', ['stesp', 'steps']);
    const block = only(byTag(html, 'bf-steps'), 'bf-steps');
    expectTyped(block, 'req', 'steps');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Run build.');
    expect(project.bytes(SPEC)).toEqual(before);
  });

  it('004-S01-T2.3 «Unknown variation falls back»', async () => {
    // Test 004-S01-T2.3 «Unknown variation falls back»: Build exits 0; stdout contains one warning line naming gallery and no fixed: line; beautifact/docs/docs/spec.html renders <bf-req data-type="req" data-variant="default" ...> holding <p>Photos.</p>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/steps.html': STEPS,
      [SPEC]: `<!-- bf:req/gallery -->
Photos.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'W-', ['gallery']);
    expectNoPrefix(result.report, 'fixed:');
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Photos.');
  });

  it('004-S01-T2.4 «Unknown variation falls back»', async () => {
    // Test 004-S01-T2.4 «Unknown variation falls back»: Build exits 0; stdout contains one warning line naming cars, card, and cart and no fixed: line; beautifact/docs/docs/spec.html renders <bf-req data-type="req" data-variant="default" ...> holding <p>Ambiguous.</p>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/card.html': '<bf-card>{{body}}</bf-card>\n',
      'beautifact/themes/default/req/cart.html': '<bf-cart>{{body}}</bf-cart>\n',
      [SPEC]: `<!-- bf:req/cars -->
Ambiguous.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'W-', ['cars', 'card', 'cart']);
    expectNoPrefix(result.report, 'fixed:');
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Ambiguous.');
    expect(html).not.toContain('<bf-card');
    expect(html).not.toContain('<bf-cart');
  });

  it('004-S01-T2.5 «Type with no default»', async () => {
    // Test 004-S01-T2.5 «Type with no default»: Build exits 0 with no warning or error; beautifact/docs/docs/spec.html renders the first block as <div data-type="note" data-variant="default" ...> holding <p>Side note.</p>, and the second as <aside data-type="note" data-variant="side" ...> holding <p>Explicit side.</p>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/note/side.html': '<aside>{{body}}</aside>\n',
      [SPEC]: `<!-- bf:note -->
Side note.

<!-- bf:note/side -->
Explicit side.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const plain = only(
      byTag(html, 'div').filter((element) => element.attrs.get('data-type') === 'note'),
      'note fallback',
    );
    expectTyped(plain, 'note', 'default');
    expect(textOf(only(childTag(plain, 'p'), 'p'))).toBe('Side note.');
    const side = only(byTag(html, 'aside'), 'aside');
    expectTyped(side, 'note', 'side');
    expect(textOf(only(childTag(side, 'p'), 'p'))).toBe('Explicit side.');
  });
});

describe('Variation metadata', () => {
  it('004-S01-T3.1 «Description is read and not written»', async () => {
    // Test 004-S01-T3.1 «Description is read and not written»: Build exits 0 with no warnings; beautifact/docs/docs/spec.html renders <bf-req data-type="req" data-variant="default" ...> holding <h3>Auth</h3> and <p>Users sign in.</p>, and contains neither the metadata comment nor description: nor A requirement.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': `
<!--
description: A requirement.
-->
<bf-req><h3>{{title}}</h3>{{body}}</bf-req>
`,
      [SPEC]: `### Auth
<!-- bf:req -->
Users sign in.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    expectClean(result.report);
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'h3'), 'h3'))).toBe('Auth');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Users sign in.');
    expect(html).not.toContain('description:');
    expect(html).not.toContain('A requirement.');
  });

  it('004-S01-T3.2 «Unknown metadata key»', async () => {
    // Test 004-S01-T3.2 «Unknown metadata key»: Build exits 0; stdout prints one warning line naming req/card.html and colour; beautifact/docs/docs/spec.html renders <bf-card data-type="req" data-variant="card" ...> holding <p>Painted.</p>, and omits the metadata comment and its text.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/card.html': `<!--
description: Card layout.
colour: red
-->
<bf-card>{{body}}</bf-card>
`,
      [SPEC]: `<!-- bf:req/card -->
Painted.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'W-', ['req/card.html', 'colour']);
    const block = only(byTag(html, 'bf-card'), 'bf-card');
    expectTyped(block, 'req', 'card');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Painted.');
    expect(html).not.toContain('Card layout.');
    expect(html).not.toContain('colour: red');
    expect(html).not.toContain('colour');
  });
});
