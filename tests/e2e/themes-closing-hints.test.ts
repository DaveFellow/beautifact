import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, contains, descendants, parseHtml, textOf, type HtmlElement } from '../support/html.js';
import {
  PAGE,
  SPEC,
  byTag,
  makeThemeProject,
  manualConfig,
  names,
  only,
  withId,
} from '../parser/themes-fixture.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const REQ =
  '<bf-req><h3>{{title}}</h3><span class="slot-priority">{{slot.priority}}</span><div class="body">{{body}}</div></bf-req>\n';
const NOTE = '<aside>{{body}}</aside>\n';

function named(root: HtmlElement, className: string): HtmlElement {
  return only(
    descendants(root).filter((element) => (attr(element, 'class') ?? '').split(/\s+/).includes(className)),
    `.${className}`,
  );
}

function paragraphs(root: string | HtmlElement, text: string): HtmlElement[] {
  return byTag(root, 'p').filter((paragraph) => textOf(paragraph) === text);
}

function oneParagraph(root: string | HtmlElement, text: string): HtmlElement {
  return only(paragraphs(root, text), `p «${text}»`);
}

describe('Closing hints through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('004-S05-T4.1 «Bare closes nest»', () => {
    // Test 004-S05-T4.1 «Bare closes nest»: Exit code 0, stderr empty, source bytes unchanged. The slot holds `One`, the `aside` with `Two`, and `Three`. `{{body}}` holds `After`.
    const source = [
      '### Card',
      '<!-- bf:req k5my -->',
      '<!-- bf:#priority -->',
      'One',
      '',
      '<!-- bf:note -->',
      'Two',
      '',
      '<!-- /bf -->',
      'Three',
      '',
      '<!-- /bf -->',
      'After',
      '',
    ].join('\n');
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/note/default.html': NOTE,
      [SPEC]: source,
    });
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['build', SPEC]);
    const html = project.text(PAGE);
    expect(html, `${PAGE} is written`).toBeTypeOf('string');
    const page = parseHtml(html ?? '');
    const block = withId(page, 'k5my');
    const slot = named(block, 'slot-priority');
    const body = named(block, 'body');
    const note = only(
      byTag(page, 'aside').filter((element) => attr(element, 'data-type') === 'note'),
      'aside note',
    );
    const order = descendants(slot);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(project.bytes(SPEC)).toEqual(before);
    expect(contains(slot, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(slot, note)).toBe(true);
    expect(byTag(note, 'p').map((paragraph) => textOf(paragraph))).toEqual(['Two']);
    expect(contains(slot, oneParagraph(page, 'Three'))).toBe(true);
    expect(order.indexOf(oneParagraph(page, 'One'))).toBeLessThan(order.indexOf(note));
    expect(order.indexOf(note)).toBeLessThan(order.indexOf(oneParagraph(page, 'Three')));
    expect(byTag(body, 'p').map((paragraph) => textOf(paragraph))).toEqual(['After']);
    expect(/(?<!<)\/bf/.test(html ?? ''), 'closing hint on the page').toBe(false);
  });

  it('004-S05-T4.2 «Close with an unknown id»', () => {
    // Test 004-S05-T4.2 «Close with an unknown id»: Exit code 0, stderr empty, source bytes unchanged. Stdout has one `W-` line naming `/bf zz99`, and the page holds both paragraphs.
    const source = ['### Card', '<!-- bf:req k5my -->', 'One', '', '<!-- /bf zz99 -->', 'Two', ''].join('\n');
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/req/default.html': REQ,
      'beautifact/themes/default/note/default.html': NOTE,
      [SPEC]: source,
    });
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['build', SPEC]);
    const html = project.text(PAGE);
    expect(html, `${PAGE} is written`).toBeTypeOf('string');
    const page = parseHtml(html ?? '');
    const block = withId(page, 'k5my');
    const warningLines = run.stdout.split(/\r?\n/).filter((line) => line.startsWith('W-') && names(line, '/bf zz99'));

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(project.bytes(SPEC)).toEqual(before);
    expect(warningLines).toHaveLength(1);
    expect(run.stdout.split(/\r?\n/).filter((line) => line.startsWith('W-'))).toHaveLength(1);
    expect(contains(block, oneParagraph(page, 'One'))).toBe(true);
    expect(contains(block, oneParagraph(page, 'Two'))).toBe(true);
    expect(paragraphs(page, 'One')).toHaveLength(1);
    expect(paragraphs(page, 'Two')).toHaveLength(1);
    expect(/(?<!<)\/bf/.test(html ?? ''), 'closing hint on the page').toBe(false);
  });
});
