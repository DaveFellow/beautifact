import { rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { attr, classes, descendants, textOf, type HtmlElement } from '../support/html.js';
import { link, makeNestedProject } from '../support/outside-root.js';
import { eventScripts } from '../support/page-run.js';
import { makeProject, SHARED_CONFIG, type Project } from '../support/project.js';
import { namesWord, runSplit, type SplitRun } from '../support/split-run.js';

const SPEC = 'docs/spec.md';

const REQ_BLOCK = '### Login\n<!-- bf:req k5my -->\nLock the account after five failures.\n';

const SHELL = '<!doctype html><html><head><title>{{page.title}}</title></head><body>{{page.content}}</body></html>\n';

/** The config keys of the earlier design, with a `card` variant that may hold an event. */
function oldKeys(cardEvent?: string): Record<string, unknown> {
  const card =
    cardEvent === undefined
      ? {}
      : {
          events: [{ name: cardEvent, on: 'click', call: 'button.open' }],
          children: { button: { tag: 'button', functions: ['open'] } },
        };
  return {
    types: {
      req: {
        tag: 'aside',
        mods: ['must', 'should'],
        variants: { card },
      },
    },
    practice: ['must-task', 'task-done-when', 'removed-reason'],
  };
}

function writeRawConfig(project: Project, extra: Record<string, unknown>): void {
  project.write('beautifact/config.json', `${JSON.stringify({ ...SHARED_CONFIG, ...extra }, null, 2)}\n`);
}

async function buildOnce(project: Project): Promise<SplitRun> {
  const before = project.bytes(SPEC);
  const run = await runSplit(project, ['build', SPEC]);
  expect(run.code, 'exit code').toBe(0);
  expect(project.bytes(SPEC), 'source bytes').toEqual(before);
  return run;
}

/** Every `E-` or `W-` line, except the line for an unhinted heading. */
function problems(run: SplitRun): string[] {
  return run.lines.filter((line) => /^(E|W)-/.test(line) && !line.startsWith('E-missing-hint'));
}

function blocks(elements: HtmlElement[], tag: string): HtmlElement[] {
  return elements.filter((element) => element.tag === tag);
}

describe('Config and cutover', () => {
  it('004-S07-T1.1 «Theme is read from the config»', async () => {
    // Test 004-S07-T1.1 «Theme is read from the config»: `k5my` is a `bf-doc` with `data-type="req"`. The page holds no `article`.
    const project = makeProject({
      'beautifact/themes/docs/theme.html': SHELL,
      'beautifact/themes/docs/req/default.html': '<bf-doc>{{#if title}}<h3>{{title}}</h3>{{/if}}{{body}}</bf-doc>\n',
      [SPEC]: REQ_BLOCK,
    });
    writeRawConfig(project, { theme: 'docs' });

    const run = await buildOnce(project);

    expect(problems(run)).toEqual([]);
    const page = project.page(SPEC);
    expect(page.get('k5my').tag).toBe('bf-doc');
    expect(attr(page.get('k5my'), 'data-type')).toBe('req');
    expect(blocks(page.elements(), 'article'), 'article elements').toEqual([]);
  });

  it('004-S07-T1.2 «No theme means default»', async () => {
    // Test 004-S07-T1.2 «No theme means default»: `k5my` is a `bf-mine`, so the project's `default` folder is used, not `docs` and not the shipped file.
    const project = makeProject({
      'beautifact/themes/default/req/default.html': '<bf-mine>{{#if title}}<h3>{{title}}</h3>{{/if}}{{body}}</bf-mine>\n',
      'beautifact/themes/docs/theme.html': SHELL,
      'beautifact/themes/docs/req/default.html': '<bf-doc>{{body}}</bf-doc>\n',
      [SPEC]: REQ_BLOCK,
    });

    const run = await buildOnce(project);

    expect(problems(run)).toEqual([]);
    expect(project.page(SPEC).get('k5my').tag).toBe('bf-mine');
  });

  it('004-S07-T1.3 «No theme means default»', async () => {
    // Test 004-S07-T1.3 «No theme means default»: Exactly one `E-` line names theme `default`. `k5my` is a `div` with `data-type="req"` that holds the heading and paragraph. The page holds the event script (it defines `beautifact.on`).
    const project = makeProject({ [SPEC]: REQ_BLOCK });
    rmSync(project.path('beautifact/themes'), { recursive: true, force: true });

    const run = await buildOnce(project);

    const errors = run.lines.filter((line) => line.startsWith('E-'));
    expect(errors, 'E- lines').toHaveLength(1);
    expect(namesWord(errors[0] ?? '', 'default'), errors[0]).toBe(true);
    const page = project.page(SPEC);
    const block = page.get('k5my');
    expect(block.tag).toBe('div');
    expect(attr(block, 'data-type')).toBe('req');
    expect(textOf(block)).toContain('Login');
    expect(textOf(block)).toContain('Lock the account after five failures.');
    expect(eventScripts(page.doc), 'event scripts').toHaveLength(1);
  });

  it('004-S07-T1.4 «No theme means default»', async () => {
    // Test 004-S07-T1.4 «No theme means default»: One `W-symlink` line and one `E-` line name `default`. `k5my` is a `div`, and the page does not hold `OUTSIDE`.
    const { parent, project } = makeNestedProject(
      { [SPEC]: REQ_BLOCK },
      { 'outside-theme/theme.html': SHELL, 'outside-theme/req/default.html': '<bf-out>OUTSIDE {{body}}</bf-out>\n' },
    );
    rmSync(project.path('beautifact/themes/default'), { recursive: true, force: true });
    link(project, 'beautifact/themes/default', parent.path('outside-theme'));

    const run = await buildOnce(project);

    const symlinks = run.lines.filter((line) => line.startsWith('W-symlink'));
    const errors = run.lines.filter((line) => line.startsWith('E-'));
    expect(symlinks, 'W-symlink lines').toHaveLength(1);
    expect(symlinks[0]).toContain('default');
    expect(errors, 'E- lines').toHaveLength(1);
    expect(namesWord(errors[0] ?? '', 'default'), errors[0]).toBe(true);
    const page = project.page(SPEC);
    expect(page.get('k5my').tag).toBe('div');
    expect(page.html).not.toContain('OUTSIDE');
  });

  it('004-S07-T1.5 «Old keys are ignored»', async () => {
    // Test 004-S07-T1.5 «Old keys are ignored»: Both pages are byte-identical, and both print the same lines. No line holds `types`, `practice`, `must-task`, `task-done-when`, or `removed-reason`. `k5my` is an `article`.
    const source = [
      REQ_BLOCK,
      '### Timeout',
      '<!-- bf:req -->',
      'End the session after thirty minutes.',
      '',
      '### Tasks',
      '<!-- bf:steps t2n8 -->',
      '- Add the counter',
      '',
    ].join('\n');
    const plain = makeProject({ [SPEC]: source });
    const old = makeProject({ [SPEC]: source });
    writeRawConfig(old, oldKeys());

    const plainRun = await buildOnce(plain);
    const oldRun = await buildOnce(old);

    expect(old.bytes('beautifact/docs/docs/spec.html')).toEqual(plain.bytes('beautifact/docs/docs/spec.html'));
    expect(oldRun.lines).toEqual(plainRun.lines);
    for (const word of ['types', 'practice', 'must-task', 'task-done-when', 'removed-reason']) {
      expect(
        oldRun.lines.filter((line) => line.includes(word)),
        `lines holding ${word}`,
      ).toEqual([]);
    }
    expect(problems(oldRun)).toEqual([]);
    expect(old.page(SPEC).get('k5my').tag).toBe('article');
  });

  it('004-S07-T1.6 «Old keys are ignored»', async () => {
    // Test 004-S07-T1.6 «Old keys are ignored»: Each build writes the page with `k5my` as an `article`. No line names `types`, `practice`, or `script`, and no line starts with `E-config`.
    const shapes: [string, Record<string, unknown>][] = [
      ['types 5', { types: 5 }],
      ['types.req 5', { types: { req: 5 } }],
      ['types.req.tag script', { types: { req: { tag: 'script' } } }],
      ['types.req.mods warn', { types: { req: { tag: 'article', mods: 'warn' } } }],
      ['practice {}', { practice: {} }],
      ['practice nope', { practice: ['nope'] }],
    ];
    for (const [label, extra] of shapes) {
      const project = makeProject({ [SPEC]: REQ_BLOCK });
      writeRawConfig(project, extra);

      const run = await buildOnce(project);

      expect(
        run.lines.filter((line) => /types|practice|script|^E-config/.test(line)),
        `report lines (${label})`,
      ).toEqual([]);
      expect(project.page(SPEC).get('k5my').tag, label).toBe('article');
    }
  });

  it('004-S07-T1.7 «Old keys are ignored»', async () => {
    // Test 004-S07-T1.7 «Old keys are ignored»: The page shows the heading and paragraph. No element has the class `must`, or a `data-on`, `data-call`, or `data-on-*` attribute.
    const project = makeProject({
      [SPEC]: '### Login\n<!-- bf:req/card.must k5my|openModal -->\nLock the account after five failures.\n',
    });
    writeRawConfig(project, oldKeys('openModal'));

    await buildOnce(project);

    const page = project.page(SPEC);
    const elements = descendants(page.doc);
    const text = textOf(page.doc);
    expect(text).toContain('Login');
    expect(text).toContain('Lock the account after five failures.');
    expect(
      elements.filter((element) => classes(element).includes('must')),
      'elements with class must',
    ).toEqual([]);
    expect(
      elements.flatMap((element) =>
        [...element.attrs.keys()].filter((name) => name === 'data-on' || name === 'data-call' || name.startsWith('data-on-')),
      ),
      'event attributes',
    ).toEqual([]);
  });
});
