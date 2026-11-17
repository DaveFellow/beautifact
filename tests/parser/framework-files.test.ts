import { describe, expect, it } from 'vitest';
import { adapterWatchList, build, createConfig } from '../../src/index.js';
import { makeProject } from '../support/project.js';

const DELTA = 'openspec/changes/001-demo/specs/auth/spec.md';

describe('Framework files', () => {
  it('T10.1 framework headings with no hint stay untyped and are reported', async () => {
    // Test T10.1 «Requirement without a hint stays untyped»: both blocks have no type, and the report has a missing-hint line for each
    const project = makeProject({
      [DELTA]: `### Requirement: Login lockout
The system SHALL lock the account after 5 failed attempts.

#### Scenario: Fifth failure
- **WHEN** the user fails a fifth time
- **THEN** login is blocked
`,
    });

    const result = await build({ root: project.root, files: [DELTA] });

    const page = project.page(DELTA);
    for (const title of ['Requirement: Login lockout', 'Scenario: Fifth failure']) {
      const heading = page.heading(title);
      expect(page.typedAncestors(heading), `typed blocks around «${title}»`).toEqual([]);
    }
    const missing = result.report.filter((line) => /missing-hint/i.test(line));
    const lockoutLines = missing.flatMap((line, index) => (line.includes('Login lockout') ? [index] : []));
    const fifthLines = missing.flatMap((line, index) => (line.includes('Fifth failure') ? [index] : []));
    expect(lockoutLines, 'missing-hint lines naming «Login lockout»').not.toHaveLength(0);
    expect(fifthLines, 'missing-hint lines naming «Fifth failure»').not.toHaveLength(0);
    // Two distinct lines: one line naming both headings does not cover both blocks.
    expect(
      lockoutLines.some((lockout) => fifthLines.some((fifth) => fifth !== lockout)),
      'two distinct missing-hint lines',
    ).toBe(true);
  });

  it('T10.4 the OpenSpec adapter watches the proposal, design, tasks, and spec deltas', () => {
    // Test T10.4 «OpenSpec adapter watch list»: exactly `openspec/changes/*/{proposal,design,tasks}.md` and `openspec/changes/*/specs/**/spec.md`
    expect(adapterWatchList('openspec')).toEqual([
      'openspec/changes/*/{proposal,design,tasks}.md',
      'openspec/changes/*/specs/**/spec.md',
    ]);
  });

  it('T10.5 the Spec Kit adapter watches spec, plan, and tasks of each feature', () => {
    // Test T10.5 «Spec Kit adapter watch list»: exactly `specs/*/{spec,plan,tasks}.md`
    expect(adapterWatchList('speckit')).toEqual(['specs/*/{spec,plan,tasks}.md']);
  });

  it('T10.6 with no framework the confirmed watch list is used and no adapter is named', () => {
    // Test T10.6 «No framework»: the watch list is exactly `["docs/specs/*.md"]`, and the config names no framework adapter
    const config = createConfig({ framework: 'none', watch: ['docs/specs/*.md'] });

    expect(config.watch).toEqual(['docs/specs/*.md']);
    expect(Object.keys(config)).not.toContain('framework');
  });
});
