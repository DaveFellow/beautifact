import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr, contains, textOf } from '../support/html.js';
import { eventScripts } from '../support/page-run.js';
import { FRESH_INSTALL, LISTED_FILES, makeRoot, THEME_FILES } from '../support/install.js';
import { makeProject, SHARED_CONFIG, SHIPPED_THEME } from '../support/project.js';
import { buildBfCommand, type BuiltCommand } from './support/bf-command.js';
import { runBfWithInput } from './support/bf-processes.js';

const SPEC = 'docs/spec.md';
const PROPOSAL = 'openspec/changes/001-demo/proposal.md';

const CITED_SOURCE = [
  '### Login',
  '<!-- bf:req k7m2 >x8r5 -->',
  'Lock the account after five failures.',
  '',
  '#### Scenario: Lockout',
  '<!-- bf:ac p9w3 ^k7m2 -->',
  'An intro to the lockout.',
  '',
  '- **Given** four failures',
  '- **When** one more failure happens',
  '- **Then** the account is locked',
  '',
  '### Tasks',
  '<!-- bf:steps t2n8 >k7m2 -->',
  '- Add the counter',
  '- Show the timer',
  '',
  '## Why',
  '<!-- bf:sec x8r5 ~k7m2 -->',
  'Attackers guess passwords.',
  '',
].join('\n');

describe('Cutover through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('004-S07-T1.8 «Old keys are ignored»', () => {
    // Test 004-S07-T1.8 «Old keys are ignored»: Exit 0, stderr empty. stdout names neither key. `req` is `article.card`, the `dl` holds its heading and intro once, the page holds the event script and no `data-ref`, and the source bytes are unchanged.
    const project = makeProject({ [SPEC]: CITED_SOURCE });
    project.write(
      'beautifact/config.json',
      `${JSON.stringify(
        {
          ...SHARED_CONFIG,
          types: { req: { tag: 'aside', mods: ['must'] } },
          practice: ['must-task', 'task-done-when', 'removed-reason'],
        },
        null,
        2,
      )}\n`,
    );
    const before = project.bytes(SPEC);

    const run = runBfWithInput(command, project.root, ['build', SPEC], '');

    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    expect(run.stdout).not.toMatch(/\b(types|practice)\b/);
    expect(project.bytes(SPEC)).toEqual(before);
    const page = project.page(SPEC);
    const req = page.get('k7m2');
    expect(req.tag).toBe('article');
    expect(attr(req, 'class')).toBe('card');
    const scenario = page.get('p9w3');
    expect(scenario.tag).toBe('dl');
    const headings = page.elements().filter((element) => /^h[1-6]$/.test(element.tag) && textOf(element) === 'Scenario: Lockout');
    expect(headings, 'scenario headings').toHaveLength(1);
    expect(headings.every((heading) => contains(scenario, heading))).toBe(true);
    expect(textOf(scenario).split('An intro to the lockout.'), 'intro inside the dl').toHaveLength(2);
    expect(textOf(page.doc).split('An intro to the lockout.'), 'intro in the page').toHaveLength(2);
    expect(eventScripts(page.doc), 'event scripts').toHaveLength(1);
    expect(page.elements().filter((element) => element.attrs.has('data-ref'))).toEqual([]);
  });

  it('004-S07-T9.1 «Yes flag writes without questions»', () => {
    // Test 004-S07-T9.1 «Yes flag writes without questions»: Both exit 0, and no line holds `[Y/n]` or `[auto]`. All 17 listed files exist. The five templates and `theme.html` equal the repo's `themes/default/`. In the page, `m4q1` is a `section` with `data-type="sec"`.
    const { root } = makeRoot();

    const install = runBfWithInput(command, root.root, FRESH_INSTALL, '');
    const build = runBfWithInput(command, root.root, ['build', PROPOSAL], '');

    for (const run of [install, build]) {
      expect(run.status).toBe(0);
      expect(`${run.stdout}${run.stderr}`).not.toMatch(/\[Y\/n\]|\[auto\]/);
    }
    expect(LISTED_FILES).toHaveLength(17);
    expect(LISTED_FILES.filter((path) => root.bytes(path) === undefined), 'missing listed files').toEqual([]);
    for (const path of THEME_FILES) {
      const shipped = readFileSync(join(SHIPPED_THEME, path.slice('beautifact/themes/default/'.length)));
      expect(root.bytes(path), path).toEqual(shipped);
    }
    const block = root.page(PROPOSAL).get('m4q1');
    expect(block.tag).toBe('section');
    expect(attr(block, 'data-type')).toBe('sec');
  });
});
