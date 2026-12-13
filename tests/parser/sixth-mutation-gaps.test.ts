import { describe, expect, it } from 'vitest';
import { attr, textOf } from '../support/html.js';
import { makeProject, pagePathFor, SHARED_CONFIG } from '../support/project.js';
import { isWarningLine, runSplit } from '../support/split-run.js';

describe('Mutation gaps, sixth run', () => {
  it('T43.1 a must requirement with no id and no citing steps is named by its heading in one must-task line', async () => {
    // Test T43.1 «Must requirement without a task»: the page is written, exit code 0, and exactly one `must-task` line on the standard output contains `Login lockout`.
    const { practice: _practice, ...defaultPractice } = SHARED_CONFIG;
    const source = '## Login lockout\n<!-- bf:req.must -->\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n';
    const project = makeProject({ 'docs/login.md': source });
    project.write('beautifact/config.json', `${JSON.stringify(defaultPractice, null, 2)}\n`);

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(project.bytes(pagePathFor('docs/login.md')), 'the page is written').toBeDefined();
    expect(run.code, 'exit code').toBe(0);
    const mustTask = run.out.filter((line) => line.includes('must-task') && line.includes('Login lockout'));
    expect(mustTask, 'must-task lines on stdout naming Login lockout').toHaveLength(1);
  });

  it('T43.2 a protocol-relative link after a closed code fence is warned once and stays text', async () => {
    // Test T43.2 «Protocol-relative link stays text»: exactly one warning line on the standard output names `//host/path`, the page has no `href` to `//host/path` and shows the text `x`, and the command exits with code 0.
    const source = '```\ncode\n```\n\n[x](//host/path)\n';
    const project = makeProject({ 'docs/login.md': source });

    const run = await runSplit(project, ['build', 'docs/login.md']);

    const warnings = run.out.filter((line) => isWarningLine(line) && line.includes('//host/path'));
    expect(warnings, 'warning lines on stdout naming //host/path').toHaveLength(1);
    const page = project.page();
    const hrefs = page.elements().filter((element) => (attr(element, 'href') ?? '').includes('//host/path'));
    expect(hrefs, 'elements with an href to //host/path').toEqual([]);
    const shown = page.elements().filter((element) => element.tag === 'p' && textOf(element).includes('x'));
    expect(shown, 'paragraphs showing the text x').toHaveLength(1);
    expect(run.code, 'exit code').toBe(0);
  });
});
