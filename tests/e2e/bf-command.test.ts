import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, contains, type HtmlElement } from '../support/html.js';
import { LOGIN_SOURCE, makeProject, pagePathFor } from '../support/project.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const PAGE = pagePathFor('docs/login.md');

describe('The built bf command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('T6.2 bf build writes the mirrored page and leaves the source unchanged', () => {
    // Test T6.2 «Mirrored page and unchanged source»: `beautifact/docs/docs/login.html` exists, and the bytes of `docs/login.md` are unchanged
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    const before = project.bytes('docs/login.md');

    runBf(command, project.root, ['build', 'docs/login.md']);

    expect(project.bytes(PAGE), `${PAGE} exists`).toBeDefined();
    expect(project.bytes('docs/login.md')).toEqual(before);
  });

  it('T7.3 the page read from disk holds its ids and hooks and loads nothing remote', () => {
    // Test T7.3 «Page opens from disk»: the static HTML holds the ids `m4q1`, `k7m2`, and `t2n8`, plus their `data-route` and `data-ref` hooks; no `script` or stylesheet loads from `http:` or `https:`
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });

    runBf(command, project.root, ['build', 'docs/login.md']);

    const page = project.page();
    const login = page.get('m4q1');
    const lockout = page.get('k7m2');
    const steps = page.get('t2n8');
    expect(login.attrs.has('data-route')).toBe(true);
    const within = (block: HtmlElement) => (element: HtmlElement): boolean =>
      element === block || contains(block, element);
    expect(page.withAttr('data-ref', 'm4q1').some(within(lockout)), 'data-ref="m4q1" on or inside k7m2').toBe(true);
    expect(page.withAttr('data-ref', 'k7m2').some(within(steps)), 'data-ref="k7m2" on or inside t2n8').toBe(true);
    const remoteUrl = /^(https?:)?\/\//i;
    const remoteCss = /(@import|url\()\s*['"]?(https?:)?\/\//i;
    const styleText = (element: HtmlElement): string =>
      element.children.map((child) => (child.kind === 'text' ? child.value : '')).join('');
    const remote = page
      .elements()
      .filter(
        (element) =>
          (element.tag === 'script' && remoteUrl.test(attr(element, 'src') ?? '')) ||
          (element.tag === 'link' && remoteUrl.test(attr(element, 'href') ?? '')) ||
          (element.tag === 'style' && remoteCss.test(styleText(element))) ||
          remoteCss.test(attr(element, 'style') ?? ''),
      );
    expect(remote).toEqual([]);
  });
});
