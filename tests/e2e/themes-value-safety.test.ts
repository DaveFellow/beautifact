import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import { SPEC, names, oneIssue, pageHtml, withId } from '../parser/themes-fixture.js';
import { reqProject, warningsNaming } from '../parser/themes-value-support.js';
import { buildBfCommand, runBf, type BuiltCommand } from './support/bf-command.js';

describe('Value safety through the built command', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('008-S02-T1.2 «Value with CSS syntax is dropped»', () => {
    // Test 008-S02-T1.2 «Value with CSS syntax is dropped»: exit 0; the block has `style="width: "`; exactly one `W-` line names `$size`; the page does not hold `evil.example`.
    const project = reqProject(
      { default: '<div style="width: {{$size}}">{{body}}</div>\n' },
      '<!-- bf:req k001 $size:"1px; background: url(https://evil.example)" -->\nText.\n',
    );

    const run = runBf(command, project.root, ['build', SPEC]);

    expect(run.status).toBe(0);
    const html = pageHtml(project);
    expect(attr(withId(html, 'k001'), 'style')).toBe('width: ');
    expect(warningsNaming(run.stdout.split(/\r?\n/), '$size')).toHaveLength(1);
    expect(html).not.toContain('evil.example');
  });

  it('008-S02-T2.1 «Scheme from a value is refused»', () => {
    // Test 008-S02-T2.1 «Scheme from a value is refused»: exit 0; one `E-` line names `req/default.html` and line 3; the page does not hold `javascript://`.
    const project = reqProject(
      { default: '<div>\n<p>Link</p>\n<a href="{{slot.scheme}}://{{slot.host}}">go</a>\n{{body}}\n</div>\n' },
      '<!-- bf:req -->\nText of the block.\n\n<!-- bf:#scheme -->\njavascript\n\n<!-- bf:#host -->\nx\n',
    );

    const run = runBf(command, project.root, ['build', SPEC]);
    const report = run.stdout.split(/\r?\n/);

    expect(run.status).toBe(0);
    const html = pageHtml(project);
    oneIssue(report, 'req/default.html', 3);
    expect(report.filter((line) => line.startsWith('E-') && names(line, 'req/default.html'))).toHaveLength(1);
    expect(html).not.toContain('javascript://');
    expect(html).toContain('Text of the block.');
  });
});
