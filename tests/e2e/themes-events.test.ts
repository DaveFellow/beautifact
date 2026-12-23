import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, parseHtml } from '../support/html.js';
import { eventScripts, runPage } from '../support/page-run.js';
import {
  BUTTON_REQ,
  called,
  calls,
  eventShell,
  expectOneWarning,
  onlyElement,
  register,
} from '../parser/themes-events-support.js';
import {
  SPEC,
  byTag,
  makeThemeProject,
  manualConfig,
  names,
  pageHtml,
  type ThemeProject,
} from '../parser/themes-fixture.js';
import { single } from '../parser/themes-shell-support.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

function eventProject(template: string, source: string): ThemeProject {
  return makeThemeProject(manualConfig('default'), {
    'beautifact/themes/default/theme.html': eventShell(register('copyLink')),
    'beautifact/themes/default/req/default.html': template,
    [SPEC]: source,
  });
}

describe('Theme events through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('004-S06-T6.1 «Handler runs once per click»', () => {
    // Test 004-S06-T6.1 «Handler runs once per click»: Exit code 0, stderr empty, source bytes unchanged. The event script is the first script in head. copyLink runs once, with the click event and the second button.
    const project = eventProject(BUTTON_REQ, '<!-- bf:req -->\nOne.\n\n<!-- bf:req -->\nTwo.\n');
    const before = project.bytes(SPEC);

    const run = runBf(command, project.root, ['build', SPEC]);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(project.bytes(SPEC)).toEqual(before);
    const html = pageHtml(project);
    const doc = parseHtml(html);
    const found = eventScripts(doc);
    expect(found, 'event scripts').toHaveLength(1);
    expect(byTag(single(doc, 'head'), 'script')[0], 'first script in head').toBe(found[0]);
    expect(byTag(doc, 'button').map((button) => attr(button, 'data-on-click'))).toEqual(['copyLink', 'copyLink']);

    const page = runPage(html);
    const second = page.byTag('button')[1]!;
    const event = page.click(second);

    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink']);
    expect(calls(page)[0]?.event).toBe(event);
    expect(calls(page)[0]?.element).toBe(second);
  });

  it('004-S06-T6.2 «Unknown handler»', () => {
    // Test 004-S06-T6.2 «Unknown handler»: Exit code 0, stderr empty, and no stdout line names missing. The click gives exactly one console.warn that names missing.
    const project = eventProject(
      '<article><button on:click="missing">Go</button>{{body}}</article>\n',
      '<!-- bf:req -->\nOne.\n',
    );

    const run = runBf(command, project.root, ['build', SPEC]);

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout.split(/\r?\n/).filter((line) => names(line, 'missing'))).toEqual([]);
    const html = pageHtml(project);
    expect(byTag(html, 'button').map((button) => attr(button, 'data-on-click'))).toEqual(['missing']);

    const page = runPage(html);
    page.click(onlyElement(page, 'button'));

    expect(page.errors).toEqual([]);
    expectOneWarning(page, 'missing');
    expect(called(page)).toEqual([]);
  });
});
