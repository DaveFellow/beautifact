import { describe, expect, it } from 'vitest';
import { build, diff, type BuildResult } from '../../src/index.js';
import { attr } from '../support/html.js';
import { makeProject, type Project } from '../support/project.js';

const DUPLICATE_SOURCE = `### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req k7m2 -->
Sessions end after 30 min idle.
`;

function lockout(hint: string, title: string, minutes: string): string {
  return `### Requirement: ${title}
${hint}
WHEN 5 failed attempts THE SYSTEM SHALL lock for ${minutes}
`;
}

/** Retires `q1z9` (and `m4q1`) through builds, then builds the two `k7m2` blocks. */
async function buildDuplicate(): Promise<{ project: Project; result: BuildResult }> {
  const project = makeProject({
    'docs/login.md': `## Old notes
<!-- bf:sec q1z9 -->

Kept for history.
`,
  });
  await build({ root: project.root, files: ['docs/login.md'] });
  project.write(
    'docs/login.md',
    `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.
`,
  );
  await build({ root: project.root, files: ['docs/login.md'] });
  project.write('docs/login.md', DUPLICATE_SOURCE);
  const result = await build({ root: project.root, files: ['docs/login.md'] });
  return { project, result };
}

function sessionTimeoutId(project: Project): string | undefined {
  return attr(project.page().blockByHeading('Requirement: Session timeout', 'article'), 'id');
}

describe('Block ids', () => {
  it('T5.1 title and body edits keep the hint id, and diff marks it changed', async () => {
    // Test T5.1 «Edit keeps the hint id»: the page id is still `k7m2`, and `bf diff` classifies `k7m2` as changed
    const project = makeProject({ 'docs/login.md': lockout('<!-- bf:req k7m2 -->', 'Login lockout', '15 min') });
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write('docs/login.md', lockout('<!-- bf:req k7m2 -->', 'Account lockout', '30 min'));

    await build({ root: project.root, files: ['docs/login.md'] });
    const changes = await diff({ root: project.root, file: 'docs/login.md' });

    expect(attr(project.page().blockByHeading('Requirement: Account lockout', 'article'), 'id')).toBe('k7m2');
    expect(changes.blocks['k7m2']).toBe('changed');
  });

  it('T5.2 a new hint id with the same title is a removal and an addition', async () => {
    // Test T5.2 «Edit keeps the hint id»: `bf diff` classifies `k7m2` as removed and `z5c2` as added. Nothing is matched by title.
    const project = makeProject({ 'docs/login.md': lockout('<!-- bf:req k7m2 -->', 'Login lockout', '15 min') });
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write('docs/login.md', lockout('<!-- bf:req z5c2 -->', 'Login lockout', '15 min'));

    await build({ root: project.root, files: ['docs/login.md'] });
    const changes = await diff({ root: project.root, file: 'docs/login.md' });

    expect(changes.blocks['k7m2']).toBe('removed');
    expect(changes.blocks['z5c2']).toBe('added');
  });

  it('T5.3 a duplicate id is replaced on the page with a free id, and the source keeps it', async () => {
    // Test T5.3 «Duplicate id is replaced only on the page»: «Login lockout» keeps `k7m2`; «Session timeout» gets an id that is not `k7m2`, `q1z9`, or any other active or retired id; both source hints still say `k7m2`
    const { project } = await buildDuplicate();

    const page = project.page();
    expect(attr(page.blockByHeading('Requirement: Login lockout', 'article'), 'id')).toBe('k7m2');
    const replacement = sessionTimeoutId(project);
    expect(replacement).toBeTypeOf('string');
    expect(['k7m2', 'q1z9', 'm4q1']).not.toContain(replacement);
    expect(project.text('docs/login.md')).toBe(DUPLICATE_SOURCE);
  });

  it('T5.4 the duplicate replacement is reported as one fixed line', async () => {
    // Test T5.4 «Duplicate id is replaced only on the page»: the report has exactly one `fixed:` line. It names `k7m2` and the new id of «Session timeout».
    const { project, result } = await buildDuplicate();

    const replacement = sessionTimeoutId(project) ?? '(no id)';
    const fixed = result.report.filter((line) => line.startsWith('fixed:'));
    expect(fixed).toHaveLength(1);
    expect(fixed[0]).toContain('k7m2');
    expect(fixed[0]).toContain(replacement);
  });

  it('T5.5 a rebuild with no change reuses the duplicate replacement', async () => {
    // Test T5.5 «Duplicate id is replaced only on the page»: «Session timeout» gets the same replacement id as in the first build
    const { project } = await buildDuplicate();
    const first = sessionTimeoutId(project);

    await build({ root: project.root, files: ['docs/login.md'] });

    expect(first).toBeTypeOf('string');
    expect(sessionTimeoutId(project)).toBe(first);
  });

  it('T5.6 a retired id used again is replaced and reported', async () => {
    // Test T5.6 «Duplicate id is replaced only on the page»: «Password reset» gets an id other than `q1z9`, and the report has a `fixed:` line for `q1z9`
    const login = `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.
`;
    const project = makeProject({
      'docs/login.md': `${login}
### Requirement: Session timeout
<!-- bf:req q1z9 -->
Sessions end after 30 min idle.
`,
    });
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write('docs/login.md', login);
    await build({ root: project.root, files: ['docs/login.md'] });
    project.write(
      'docs/login.md',
      `${login}
### Requirement: Password reset
<!-- bf:req q1z9 -->
A reset link expires after 1 hour.
`,
    );

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const id = attr(project.page().blockByHeading('Requirement: Password reset', 'article'), 'id');
    expect(id).toBeTypeOf('string');
    expect(id).not.toBe('q1z9');
    expect(result.report.some((line) => line.startsWith('fixed:') && line.includes('q1z9'))).toBe(true);
  });

  it('T5.8 a typed block with no id is not an error and gets no id attribute', async () => {
    // Test T5.8 «Typed block without an id is normal»: the report has no error or issue line for «Session timeout»; the «Session timeout» `article` has no `id` attribute; the source bytes are unchanged
    const project = makeProject({
      'docs/login.md': `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req -->
Sessions end after 30 min idle.
`,
    });
    const before = project.bytes('docs/login.md');

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const block = project.page().blockByHeading('Requirement: Session timeout', 'article');
    expect(block.attrs.has('id')).toBe(false);
    // Every other block in the file is valid, so the report has no error line and no fixed line at all.
    expect(result.report.filter((line) => /\bE-\w/.test(line) || /\bfixed:/.test(line))).toEqual([]);
    // A missing id is normal: no line names «Session timeout» and no line warns about an absent id.
    expect(result.report.filter((line) => line.includes('Session timeout'))).toEqual([]);
    expect(result.report.filter((line) => /\bid\b/i.test(line) && /missing|no /i.test(line))).toEqual([]);
    expect(project.bytes('docs/login.md')).toEqual(before);
  });
});
