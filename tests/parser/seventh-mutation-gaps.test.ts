import { describe, expect, it } from 'vitest';
import { attr, textOf } from '../support/html.js';
import { makeProject } from '../support/project.js';
import { isWarningLine, runSplit } from '../support/split-run.js';

describe('Mutation gaps, seventh run', () => {
  it('T44.1 a protocol-relative link right after a closed tilde fence is warned once and stays text', async () => {
    // Test T44.1 «Protocol-relative link stays text»: exactly one warning line on the standard output names `//host/path`; the page has no element whose `href` holds `//host/path`; one paragraph shows the text `x`; the command exits with code 0.
    const source = '~~~\ncode\n~~~\n[x](//host/path)\n';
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
