import { describe, expect, it } from 'vitest';
import { build } from '../../src/index.js';
import { classes } from '../support/html.js';
import { makeProject } from '../support/project.js';

const LOCKOUT_BODY = 'WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min';

/** «Login lockout» with `hint` as the first line under its heading. */
function lockoutWithHint(hint: string): string {
  return `### Requirement: Login lockout
${hint}
${LOCKOUT_BODY}
`;
}

const PRIORITIES = ['must', 'should', 'could', 'wont'];

describe('Requirement with no priority', () => {
  it('T2.11 a requirement with no priority is allowed and reported for nothing', async () => {
    // Test T2.11 «Requirement card in the default theme»: element `k7m2` has the class `card` and none of `must`, `should`, `could`, or `wont`. The report has no line that names `k7m2`.
    const project = makeProject({ 'docs/login.md': lockoutWithHint('<!-- bf:req k7m2 -->') });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const names = classes(project.page().get('k7m2'));
    expect(names).toContain('card');
    expect(names.filter((name) => PRIORITIES.includes(name))).toEqual([]);
    expect(result.report.filter((line) => line.includes('k7m2'))).toEqual([]);
  });
});
