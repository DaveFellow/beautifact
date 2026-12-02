import { describe, expect, it } from 'vitest';
import { attr } from '../support/html.js';
import { makeProject, pagePathFor } from '../support/project.js';
import { runSplit } from '../support/split-run.js';

describe('Mutation gaps, eighth run', () => {
  it('T45.1 a modifier-only hint as the last line leaves the req block typed and the build clean', async () => {
    // Test T45.1 «Modifier-only hint keeps the type»: the page for `docs/login.md` is written; no output line starts with `E-`; the block `k7m2` is still the `req` element (`article`, `data-type="req"`); the source bytes are unchanged; the command exits with code 0.
    const source =
      '### Requirement: Login lockout\n<!-- bf:req k7m2 -->\nWHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min\n\n<!-- bf:.warn -->\n';
    const project = makeProject({ 'docs/login.md': source });
    const before = project.bytes('docs/login.md');

    const run = await runSplit(project, ['build', 'docs/login.md']);

    expect(project.bytes(pagePathFor('docs/login.md')), 'the page is written').toBeDefined();
    expect(run.lines.filter((line) => line.startsWith('E-')), 'output lines starting with E-').toEqual([]);
    const block = project.page().get('k7m2');
    expect(block.tag, 'tag of block k7m2').toBe('article');
    expect(attr(block, 'data-type'), 'data-type of block k7m2').toBe('req');
    expect(project.bytes('docs/login.md'), 'source bytes').toEqual(before);
    expect(run.code, 'exit code').toBe(0);
  });
});
