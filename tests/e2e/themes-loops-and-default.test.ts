import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, classes, textOf, type HtmlElement } from '../support/html.js';
import {
  SPEC,
  byTag,
  childTag,
  expectTyped,
  makeThemeProject,
  manualConfig,
  only,
  withId,
} from '../parser/themes-fixture.js';
import { seedShippedDefaultTheme } from '../parser/themes-loops-support.js';
import { expectCleanBesidesHeading } from '../parser/themes-shell-support.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const SHELL =
  '<!doctype html><html><head><title>{{page.title}}</title></head><body>{{page.content}}</body></html>\n';

const FEATURE = 'beautifact/features/docs-spec.feature';

interface FieldRow {
  name: string;
  label: string;
  body: string;
}

function lines(stdout: string): string[] {
  return stdout.split(/\r?\n/).filter((line) => line !== '');
}

function at(items: readonly HtmlElement[], index: number, label: string): HtmlElement {
  const item = items[index];
  expect(item, `${label} ${String(index)}`).toBeDefined();
  return item as HtmlElement;
}

function block(html: string, id: string, tag: string): HtmlElement {
  const element = withId(html, id);
  expect(element.tag, id).toBe(tag);
  return element;
}

function expectFields(element: HtmlElement, rows: readonly FieldRow[]): void {
  const fields = childTag(element, 'div').filter((child) => attr(child, 'data-field') !== undefined);
  expect(fields, 'data-field children').toHaveLength(rows.length);
  rows.forEach((row, index) => {
    const field = at(fields, index, 'field');
    expect(attr(field, 'data-field')).toBe(row.name);
    expect(textOf(only(childTag(field, 'dt'), 'dt'))).toBe(row.label);
    expect(textOf(only(childTag(field, 'dd'), 'dd'))).toBe(row.body);
  });
}

describe('Lists, fields, and the default theme through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('004-S03-T1.9 «Paired tabs share an id»', () => {
    // Test 004-S03-T1.9 «Paired tabs share an id»: Exit code 0, stdout clean besides the expected E-missing-hint on unhinted H1 Tabs, stderr empty, docs/spec.md bytes unchanged; beautifact/docs/docs/spec.html holds <bf-tabs id="k5my" data-type="ac" data-variant="tabs" data-route="k5my" data-when="the user runs bf build"> containing <bf-tab panel="k5my-1">Given</bf-tab>, <bf-tab panel="k5my-2">When</bf-tab>, <bf-tab-panel name="k5my-1">a config</bf-tab-panel>, and <bf-tab-panel name="k5my-2">the user runs bf build</bf-tab-panel>.
    const project = makeThemeProject(manualConfig('docs'), {
      'beautifact/themes/docs/theme.html': SHELL,
      'beautifact/themes/docs/ac/default.html': '<dl>{{body}}</dl>\n',
      'beautifact/themes/docs/ac/tabs.html':
        '<bf-tabs data-when="{{items.when}}">{{#each items}}<bf-tab panel="{{id}}">{{item.label}}</bf-tab>{{/each}}{{#each items}}<bf-tab-panel name="{{id}}">{{item.body}}</bf-tab-panel>{{/each}}</bf-tabs>\n',
      [SPEC]: ['# Tabs', '', '<!-- bf:ac/tabs k5my -->', '- **Given** a config', '- **When** the user runs bf build', ''].join('\n'),
    });
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['build', SPEC]);
    const html = project.text('beautifact/docs/docs/spec.html');
    expect(html, 'beautifact/docs/docs/spec.html is written').toBeTypeOf('string');
    const tabs = block(html ?? '', 'k5my', 'bf-tabs');
    expectTyped(tabs, 'ac', 'tabs');
    expect(attr(tabs, 'data-route')).toBe('k5my');
    expect(attr(tabs, 'data-when')).toBe('the user runs bf build');
    const tabElements = childTag(tabs, 'bf-tab');
    const panels = childTag(tabs, 'bf-tab-panel');
    expect(tabElements).toHaveLength(2);
    expect(panels).toHaveLength(2);
    expect(attr(at(tabElements, 0, 'bf-tab'), 'panel')).toBe('k5my-1');
    expect(textOf(at(tabElements, 0, 'bf-tab'))).toBe('Given');
    expect(attr(at(tabElements, 1, 'bf-tab'), 'panel')).toBe('k5my-2');
    expect(textOf(at(tabElements, 1, 'bf-tab'))).toBe('When');
    expect(attr(at(panels, 0, 'bf-tab-panel'), 'name')).toBe('k5my-1');
    expect(textOf(at(panels, 0, 'bf-tab-panel'))).toBe('a config');
    expect(attr(at(panels, 1, 'bf-tab-panel'), 'name')).toBe('k5my-2');
    expect(textOf(at(panels, 1, 'bf-tab-panel'))).toBe('the user runs bf build');
    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expectCleanBesidesHeading(lines(run.stdout), 'Tabs');
    expect(project.bytes(SPEC)).toEqual(before);
  });

  it('004-S03-T2.5 «Acceptance block in the default theme»', () => {
    // Test 004-S03-T2.5 «Acceptance block in the default theme»: Exit code 0, stdout clean besides the expected E-missing-hint on unhinted H1 Auth Spec, stderr empty, docs/spec.md bytes unchanged; beautifact/docs/docs/spec.html has <title>Auth Spec</title>, <section id="s1a2">, <article class="card" id="k5my">, <dl id="a1b2"> with given/when/then <div data-field> items, <ol id="t2n8"> with <li>Build</li> and <li>Check</li>, and <figure id="d3k8"> with live <svg><rect width="10" height="10"/></svg>, and contains no description: metadata comment.
    const project = makeThemeProject(manualConfig('default'), {
      [SPEC]: [
        '# Auth Spec',
        '',
        '## Login',
        '<!-- bf:sec s1a2 -->',
        '',
        '### Export the spec',
        '<!-- bf:req k5my -->',
        'The user exports.',
        '',
        '#### Scenario: Run',
        '<!-- bf:ac a1b2 -->',
        '- **Given** a config',
        '- **When** the user runs bf build',
        '- **Then** the page builds',
        '',
        '### Steps',
        '<!-- bf:steps t2n8 -->',
        '1. Build',
        '2. Check',
        '',
        '### Diagram',
        '<!-- bf:diagram d3k8 -->',
        '<svg><rect width="10" height="10"/></svg>',
        '',
      ].join('\n'),
    });
    seedShippedDefaultTheme(project);
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['build', SPEC]);
    const html = project.text('beautifact/docs/docs/spec.html');
    expect(html, 'beautifact/docs/docs/spec.html is written').toBeTypeOf('string');
    const page = html ?? '';
    expect(textOf(only(byTag(page, 'title'), 'title'))).toBe('Auth Spec');
    expect(block(page, 's1a2', 'section').tag).toBe('section');
    const card = block(page, 'k5my', 'article');
    expect(classes(card)).toContain('card');
    const dl = block(page, 'a1b2', 'dl');
    expectFields(dl, [
      { name: 'given', label: 'Given', body: 'a config' },
      { name: 'when', label: 'When', body: 'the user runs bf build' },
      { name: 'then', label: 'Then', body: 'the page builds' },
    ]);
    const steps = block(page, 't2n8', 'ol');
    expect(childTag(steps, 'li').map((item) => textOf(item))).toEqual(['Build', 'Check']);
    const figure = block(page, 'd3k8', 'figure');
    const rect = only(byTag(only(byTag(figure, 'svg'), 'svg'), 'rect'), 'rect');
    expect(attr(rect, 'width')).toBe('10');
    expect(attr(rect, 'height')).toBe('10');
    expect(page).not.toContain('description:');
    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expectCleanBesidesHeading(lines(run.stdout), 'Auth Spec');
    expect(project.bytes(SPEC)).toEqual(before);
  });

  it('004-S03-T2.6 «Given When two Then and But»', () => {
    // Test 004-S03-T2.6 «Given When two Then and But»: Exit code 0, stderr empty, docs/spec.md bytes unchanged; beautifact/features/docs-spec.feature holds all three scenarios with their exact present Gherkin step lines in source order (Given, When, Then, Then, But for Lockout; Then, When, And for Unusual; Given and Then with no invented When for Missing when).
    const project = makeThemeProject(manualConfig('default'), {
      [SPEC]: [
        '# Auth',
        '',
        '#### Scenario: Lockout',
        '<!-- bf:ac a1b2 -->',
        '- **Given** 4 failed attempts',
        '- **When** the user fails once more',
        '- **Then** login is blocked',
        '- **Then** a timer is shown',
        '- **But** the counter is not reset',
        '',
        '#### Scenario: Unusual',
        '<!-- bf:ac a3b4 -->',
        '- **Then** a warning appears',
        '- **When** the user submits',
        '- **And** the form stays open',
        '',
        '#### Scenario: Missing when',
        '<!-- bf:ac a5b6 -->',
        '- **Given** a file',
        '- **Then** it builds',
        '',
      ].join('\n'),
    });
    seedShippedDefaultTheme(project);
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['export', '--feature', SPEC]);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(project.bytes(SPEC)).toEqual(before);
    const feature = project.text(FEATURE);
    expect(feature, FEATURE).toBeTypeOf('string');
    const trimmed = (feature ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '');
    expect(trimmed).toEqual([
      'Feature: docs-spec',
      'Scenario: Lockout',
      'Given 4 failed attempts',
      'When the user fails once more',
      'Then login is blocked',
      'Then a timer is shown',
      'But the counter is not reset',
      'Scenario: Unusual',
      'Then a warning appears',
      'When the user submits',
      'And the form stays open',
      'Scenario: Missing when',
      'Given a file',
      'Then it builds',
    ]);
  });
});
