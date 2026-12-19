import { describe, expect, it } from 'vitest';
import { attr, textOf } from '../support/html.js';
import {
  SPEC,
  buildSpec,
  byTag,
  childTag,
  expectTyped,
  makeThemeProject,
  manualConfig,
  oneIssue,
  oneReport,
  only,
  pageHtml,
} from './themes-fixture.js';

const REQ = '<bf-req>{{body}}</bf-req>\n';

describe('Root element', () => {
  it('004-S01-T7.2 «Build attributes on the root»', async () => {
    // Test 004-S01-T7.2 «Build attributes on the root»: Build exits 0; stdout prints one report line naming req/ownid.html and line 1 and one naming req/owntype.html and line 1; neither broken template is used (<bf-card absent) and both blocks render through <bf-req data-type="req" data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/ownid.html': '<bf-card id="fixed">{{body}}</bf-card>\n',
      'beautifact/themes/default/req/owntype.html': '<bf-card data-type="req">{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/ownid -->
A.

<!-- bf:req/owntype -->
B.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneIssue(result.report, 'req/ownid.html', 1);
    oneIssue(result.report, 'req/owntype.html', 1);
    expect(html).not.toContain('<bf-card');
    const blocks = byTag(html, 'bf-req');
    expect(blocks).toHaveLength(2);
    expect(blocks.map((block) => textOf(only(childTag(block, 'p'), 'p')))).toEqual(['A.', 'B.']);
    for (const block of blocks) expectTyped(block, 'req', 'default');
  });

  it('004-S01-T7.3 «Two root elements»', async () => {
    // Test 004-S01-T7.3 «Two root elements»: Build exits 0; stdout prints one report line each naming req/two.html, req/none.html, and req/condroot.html with its line number; none of the three is used and all three blocks fall back to <bf-req data-type="req" data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/req/two.html': '<h3>{{title}}</h3><div>{{body}}</div>\n',
      'beautifact/themes/default/req/none.html': 'plain {{body}}\n',
      'beautifact/themes/default/req/condroot.html': '{{#if title}}<bf-card>{{title}}</bf-card>{{/if}}\n',
      [SPEC]: `<!-- bf:req/two -->
Two.

<!-- bf:req/none -->
None.

<!-- bf:req/condroot -->
Cond.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneIssue(result.report, 'req/two.html', 1);
    oneIssue(result.report, 'req/none.html', 1);
    oneIssue(result.report, 'req/condroot.html', 1);
    expect(html).not.toContain('<bf-card');
    expect(html).not.toContain('plain');
    const blocks = byTag(html, 'bf-req');
    expect(blocks).toHaveLength(3);
    expect(blocks.map((block) => textOf(only(childTag(block, 'p'), 'p')))).toEqual(['Two.', 'None.', 'Cond.']);
    for (const block of blocks) expectTyped(block, 'req', 'default');
  });
});

describe('Template errors', () => {
  it('004-S01-T8.2 «Broken variation falls back»', async () => {
    // Test 004-S01-T8.2 «Broken variation falls back»: Build exits 0; stdout prints one report line each naming req/default.html line 1, note/badblock.html line 1, and note/nestedloop.html line 1; the req block renders as <div data-type="req" data-variant="default" ...> holding <p>Plain fallback.</p> (no <bf-req>); both note blocks fall back to <bf-note data-type="note" data-variant="default" ...>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req>{{unknownThing}}</bf-req>\n',
      'beautifact/themes/default/note/default.html': '<bf-note>{{body}}</bf-note>\n',
      'beautifact/themes/default/note/badblock.html': '<bf-x>{{#unless title}}hi{{/unless}}</bf-x>\n',
      'beautifact/themes/default/note/nestedloop.html': '<bf-y>{{#each items}}{{#each items}}{{item}}{{/each}}{{/each}}</bf-y>\n',
      [SPEC]: `<!-- bf:req -->
Plain fallback.

<!-- bf:note/badblock -->
Bad block.

<!-- bf:note/nestedloop -->
Nested loop.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneIssue(result.report, 'req/default.html', 1);
    oneIssue(result.report, 'note/badblock.html', 1);
    oneIssue(result.report, 'note/nestedloop.html', 1);
    expect(byTag(html, 'bf-req')).toEqual([]);
    expect(html).not.toContain('<bf-x');
    expect(html).not.toContain('<bf-y');
    const fallback = only(
      byTag(html, 'div').filter((element) => attr(element, 'data-type') === 'req'),
      'req fallback',
    );
    expectTyped(fallback, 'req', 'default');
    expect(textOf(only(childTag(fallback, 'p'), 'p'))).toBe('Plain fallback.');
    const notes = byTag(html, 'bf-note');
    expect(notes).toHaveLength(2);
    expect(notes.map((note) => textOf(only(childTag(note, 'p'), 'p')))).toEqual(['Bad block.', 'Nested loop.']);
    for (const note of notes) expectTyped(note, 'note', 'default');
  });

  it('004-S01-T8.3 «Unused variable»', async () => {
    // Test 004-S01-T8.3 «Unused variable»: Build exits 0; stdout prints one warning line naming $colour; beautifact/docs/docs/spec.html renders <bf-req data-type="req" data-variant="default" ...> holding <p>Still renders.</p>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      [SPEC]: `<!-- bf:req $colour:red -->
Still renders.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'W-', ['$colour']);
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Still renders.');
  });

  it('004-S01-T8.4 «Missing variable with no default»', async () => {
    // Test 004-S01-T8.4 «Missing variable with no default»: Build exits 0; stdout prints one warning line naming $priority; beautifact/docs/docs/spec.html renders <bf-req data-type="req" data-variant="default" ...> holding <bf-badge></bf-badge> and <p>No priority.</p>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': '<bf-req><bf-badge>{{$priority}}</bf-badge>{{body}}</bf-req>\n',
      [SPEC]: `<!-- bf:req -->
No priority.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'W-', ['$priority']);
    const block = only(byTag(html, 'bf-req'), 'bf-req');
    expectTyped(block, 'req', 'default');
    const badge = only(childTag(block, 'bf-badge'), 'bf-badge');
    expect(textOf(badge)).toBe('');
    expect(html).toContain('<bf-badge></bf-badge>');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('No priority.');
  });

  it('004-S01-T8.5 «Unused variable»', async () => {
    // Test 004-S01-T8.5 «Unused variable»: Build exits 0; stdout prints one warning line naming $tone; beautifact/docs/docs/spec.html renders <bf-card variant="danger" data-type="req" data-variant="card" ...> holding <p>Duplicate.</p>.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/card.html': '<bf-card variant="{{$tone}}">{{body}}</bf-card>\n',
      [SPEC]: `<!-- bf:req/card $tone:info $tone:danger -->
Duplicate.
`,
    });

    const result = await buildSpec(project);
    const html = pageHtml(project);

    oneReport(result.report, 'W-', ['$tone']);
    const block = only(byTag(html, 'bf-card'), 'bf-card');
    expect(attr(block, 'variant')).toBe('danger');
    expectTyped(block, 'req', 'card');
    expect(textOf(only(childTag(block, 'p'), 'p'))).toBe('Duplicate.');
  });
});
