import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browserPage } from '../support/browser-page.js';
import { expectBuildItemsBefore } from '../support/page-head.js';
import { expectLimitLine, historyFiles } from '../support/page-size.js';
import { runPage } from '../support/page-run.js';
import { PAGE, SPEC, makeThemeProject, manualConfig } from '../parser/themes-fixture.js';
import { BUTTON_REQ, called, onlyElement, register } from '../parser/themes-events-support.js';
import { shellConfig } from '../parser/themes-shell-support.js';
import { pagePathFor } from '../support/project.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

const OTHER = 'docs/other.md';
const LIBRARY = 'https://cdn.example/lib.js';

/** `levels` closed ranges, each holding one paragraph and the next range. */
function nestedNotes(levels: number): string {
  let open = '';
  for (let n = 1; n <= levels; n += 1) open += `<!-- bf:note -->\nP${String(n)}\n\n`;
  return `${open}${'<!-- /bf -->\n'.repeat(levels)}`;
}

function lines(stdout: string): string[] {
  return stdout.split(/\r?\n/).filter((line) => line !== '');
}

describe('Page output through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('008-S03-T1.1 «Theme that multiplies content»', () => {
    // Test 008-S03-T1.1 «Theme that multiplies content»: exit 0 within the 30 s of `runBf`; one `E-` line, the limit line for `docs/spec.md`; its page keeps its bytes; its history holds only `v0001`; the other page has the edit.
    const project = makeThemeProject(manualConfig('default'), {
      'beautifact/themes/default/note/default.html': '<div>{{body}}{{body}}</div>\n',
      [SPEC]: '<!-- bf:note -->\nOld spec.\n',
      [OTHER]: '<!-- bf:note -->\nOld other.\n',
    });
    const first = runBf(command, project.root, ['build', SPEC, OTHER]);
    expect(first.status, 'first build').toBe(0);
    const before = project.bytes(PAGE);
    expect(before !== undefined, 'first spec page is written').toBe(true);

    project.write(SPEC, nestedNotes(30));
    project.write(OTHER, '<!-- bf:note -->\nNew other.\n');
    const run = runBf(command, project.root, ['build', SPEC, OTHER]);

    expect(run.status).toBe(0);
    expectLimitLine(lines(run.stdout), SPEC);
    expect(
      lines(run.stdout).filter((line) => line.startsWith('E-') && line.includes(SPEC)),
      'E- lines naming the spec',
    ).toHaveLength(1);
    expect(project.bytes(PAGE)?.equals(before as Buffer), 'the spec page keeps its bytes').toBe(true);
    expect(historyFiles(project.root, SPEC)).toEqual(['v0001.html', 'v0001.md']);
    expect(project.text(pagePathFor(OTHER))?.includes('New other.'), 'the other page has the edit').toBe(true);
  }, 90_000);

  it('008-S03-T3.1 «Script before the head»', () => {
    // Test 008-S03-T3.1 «Script before the head»: exit 0; the browser head holds the build head items in order, all before that script; no page error; `copyLink` runs once.
    const project = makeThemeProject(shellConfig('default', { trustedSources: ['https://cdn.example'], assets: [LIBRARY] }), {
      'beautifact/themes/default/theme.html': `<!doctype html><html><script>\n${register('copyLink')}\n</script><head><title>{{page.title}}</title></head><body>{{page.content}}</body></html>`,
      'beautifact/themes/default/req/default.html': BUTTON_REQ,
      [SPEC]: '<!-- bf:req -->\nBody.\n',
    });

    const run = runBf(command, project.root, ['build', SPEC]);

    expect(run.status).toBe(0);
    const html = project.text(PAGE) ?? '';
    expectBuildItemsBefore(
      browserPage(html),
      LIBRARY,
      (element) => element.tag === 'script' && element.text.includes('beautifact.on('),
      'shell script',
    );
    const page = runPage(html);
    expect(page.errors).toEqual([]);
    page.click(onlyElement(page, 'button'));
    expect(page.errors).toEqual([]);
    expect(called(page)).toEqual(['copyLink']);
  });
});
