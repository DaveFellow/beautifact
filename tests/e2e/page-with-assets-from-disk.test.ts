import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, contains, textOf, type HtmlElement } from '../support/html.js';
import { assetConfig } from '../support/page-assets.js';
import { LOGIN_SOURCE, makeProject, Page, pagePathFor } from '../support/project.js';
import { planConfig } from '../support/open-design.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const PAGE = pagePathFor('docs/login.md');

describe('A page with assets opened from disk', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('003-S02-T7.6 «Page opens from disk»', () => {
    // Test 003-S02-T7.6 «Page opens from disk»: the page body holds the elements `m4q1`, `k7m2`, and `t2n8`; element `m4q1` carries `data-route`, and element `k7m2` carries `data-depends="m4q1"`; the page text holds «Login lockout» and «Add lockout counter»
    const config = planConfig();
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE }, config);
    project.write(
      'beautifact/config.json',
      assetConfig({
        assets: ['https://cdn.example/theme.css', 'https://cdn.example/lib.js'],
        trustedSources: ['https://cdn.example'],
      }).text,
    );

    runBf(command, project.root, ['build', 'docs/login.md']);

    const page = new Page(readFileSync(project.path(PAGE), 'utf8'), config);
    const bodies = page.elements().filter((element) => element.tag === 'body');
    expect(bodies, 'the body element').toHaveLength(1);
    const body = bodies[0] as HtmlElement;
    for (const id of ['m4q1', 'k7m2', 't2n8']) {
      expect(contains(body, page.get(id)), `the body holds ${id}`).toBe(true);
    }
    expect(page.get('m4q1').attrs.has('data-route'), 'm4q1 carries data-route').toBe(true);
    expect(attr(page.get('k7m2'), 'data-depends'), 'data-depends of k7m2').toBe('m4q1');
    const text = textOf(page.doc);
    expect(text).toContain('Login lockout');
    expect(text).toContain('Add lockout counter');
  });
});
