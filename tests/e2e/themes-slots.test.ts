import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, contains, descendants, textOf, type HtmlElement } from '../support/html.js';
import {
  SPEC,
  byTag,
  childTag,
  makeThemeProject,
  manualConfig,
  names,
  only,
  withId,
} from '../parser/themes-fixture.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

function named(root: HtmlElement, className: string): HtmlElement {
  return only(
    descendants(root).filter((element) => (attr(element, 'class') ?? '').split(/\s+/).includes(className)),
    `.${className}`,
  );
}

describe('Slots through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('004-S04-T2.13 «Content moves to the slot»', () => {
    // Test 004-S04-T2.13 «Content moves to the slot»: Exit code 0, stderr empty, source bytes unchanged. The span with slot="footer" holds the paragraph then the note, {{body}} holds the #notes paragraph, and stdout has one W- line naming notes.
    const project = makeThemeProject(manualConfig('docs'), {
      'beautifact/themes/docs/req/default.html': '<bf-req>{{body}}</bf-req>\n',
      'beautifact/themes/docs/req/card.html':
        '<bf-card><span slot="footer">{{slot.priority}}</span><div class="body">{{body}}</div></bf-card>\n',
      'beautifact/themes/docs/note/default.html': '<aside>{{body}}</aside>\n',
      [SPEC]: [
        '### Card',
        '<!-- bf:req/card k5my -->',
        '<!-- bf:#priority -->',
        'Priority: must',
        '',
        '<!-- bf:note #priority -->',
        'Slotted note.',
        '',
        '<!-- bf:#notes -->',
        'Notes paragraph.',
        '',
      ].join('\n'),
    });
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['build', SPEC]);
    const html = project.text('beautifact/docs/docs/spec.html');
    expect(html, 'beautifact/docs/docs/spec.html is written').toBeTypeOf('string');
    const card = withId(html ?? '', 'k5my');
    const footer = only(
      byTag(card, 'span').filter((element) => attr(element, 'slot') === 'footer'),
      'span[slot=footer]',
    );
    const note = only(byTag(footer, 'aside'), 'footer note');
    const footerParagraphs = childTag(footer, 'p').map((paragraph) => textOf(paragraph));
    const warningLines = run.stdout.split(/\r?\n/).filter((line) => line.startsWith('W-') && names(line, 'notes'));

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(project.bytes(SPEC)).toEqual(before);
    expect(card.tag).toBe('bf-card');
    expect(footerParagraphs[0]).toBe('Priority: must');
    expect(contains(footer, note)).toBe(true);
    expect(textOf(only(childTag(note, 'p'), 'note p'))).toBe('Slotted note.');
    expect(textOf(footer)).toBe('Priority: must Slotted note.');
    expect(textOf(named(card, 'body'))).toContain('Notes paragraph.');
    expect(textOf(named(card, 'body'))).not.toContain('Priority: must');
    expect(textOf(named(card, 'body'))).not.toContain('Slotted note.');
    expect(warningLines).toHaveLength(1);
  });
});
