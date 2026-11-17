import { describe, expect, it } from 'vitest';
import { build, identify, type BuildResult } from '../../src/index.js';
import { textOf } from '../support/html.js';
import { idSource, makeProject, type Project } from '../support/project.js';

const LOGIN = `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.
`;

const SESSION_TIMEOUT = `## Session timeout
<!-- bf:sec x8r5 -->

Sessions end after 30 min idle.
`;

const PASSWORD_RESET = `## Password reset
<!-- bf:sec h6c4 -->

A reset link expires after 1 hour.
`;

const LOCKOUT_CITING_TIMEOUT = `### Requirement: Login lockout
<!-- bf:req k7m2 ~x8r5 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;

/** T13.1 steps: build `docs/a.md` with `x8r5`, move that block to `docs/b.md`, rebuild `docs/a.md` only. */
async function moveTimeoutToB(): Promise<Project> {
  const project = makeProject({ 'docs/a.md': `${LOGIN}\n${SESSION_TIMEOUT}` });
  await build({ root: project.root, files: ['docs/a.md'] });
  project.write('docs/a.md', LOGIN);
  project.write('docs/b.md', SESSION_TIMEOUT);
  await build({ root: project.root, files: ['docs/a.md'] });
  return project;
}

/** T13.2 steps: the T13.1 steps, then a build of `docs/b.md`. */
async function buildB(): Promise<{ project: Project; result: BuildResult }> {
  const project = await moveTimeoutToB();
  const result = await build({ root: project.root, files: ['docs/b.md'] });
  return { project, result };
}

/** T13.3 steps: the T13.2 steps, then `x8r5` deleted from `docs/b.md` and `docs/b.md` rebuilt. */
async function deleteTimeoutFromB(): Promise<Project> {
  const { project } = await buildB();
  project.write('docs/b.md', PASSWORD_RESET);
  await build({ root: project.root, files: ['docs/b.md'] });
  return project;
}

/** T13.5 steps: `docs/b.md` cites `~x8r5`, then the `x8r5` block leaves `docs/a.md` and `docs/a.md` is rebuilt. */
async function deleteCitedTimeout(): Promise<Project> {
  const project = makeProject({ 'docs/a.md': `${LOGIN}\n${SESSION_TIMEOUT}`, 'docs/b.md': LOCKOUT_CITING_TIMEOUT });
  await build({ root: project.root, files: ['docs/a.md'] });
  await build({ root: project.root, files: ['docs/b.md'] });
  project.write('docs/a.md', LOGIN);
  await build({ root: project.root, files: ['docs/a.md'] });
  return project;
}

describe('Retired ids', () => {
  it('T13.1 an id still owned by a block in another watched file is not retired', async () => {
    // Test T13.1 «Id is retired only when no watched file has it»: the index embedded in the `docs/a.md` page does not list `x8r5` with status «removed»
    const project = await moveTimeoutToB();

    const entries = project.page('docs/a.md').jsonIndex();

    expect(entries['x8r5']?.status).not.toBe('removed');
  });

  it('T13.2 the moved block keeps its id on the other page with no fix', async () => {
    // Test T13.2 «Id is retired only when no watched file has it»: «Session timeout» keeps id `x8r5` on the `docs/b.md` page, and the report has no `fixed:` line for `x8r5`
    const { project, result } = await buildB();

    expect(textOf(project.page('docs/b.md').get('x8r5'))).toContain('Session timeout');
    expect(result.report.filter((line) => line.startsWith('fixed:') && line.includes('x8r5'))).toEqual([]);
  });

  it('T13.3 an id gone from every watched file is listed as removed', async () => {
    // Test T13.3 «Id gone from every watched file»: the index embedded in the `docs/b.md` page lists `x8r5` with status «removed»
    const project = await deleteTimeoutFromB();

    expect(project.page('docs/b.md').jsonIndex()['x8r5']?.status).toBe('removed');
  });

  it('T13.4 identify never issues a retired id', async () => {
    // Test T13.4 «Id gone from every watched file»: neither hint gains `x8r5`, and no `wrote:` line names `x8r5`
    const project = await deleteTimeoutFromB();
    project.write(
      'docs/c.md',
      `## Sign out
<!-- bf:sec -->

Sessions end on sign out.

## Remember me
<!-- bf:sec -->

Sessions last 30 days.
`,
    );

    const output = await identify({ root: project.root, files: ['docs/c.md'], newId: idSource(['x8r5']) });

    const ids = [...(project.text('docs/c.md') ?? '').matchAll(/<!-- bf:sec (\S+) -->/g)].map((match) => match[1]);
    expect(ids).toHaveLength(2);
    expect(ids).not.toContain('x8r5');
    expect(output.lines.filter((line) => line.startsWith('wrote:') && line.includes('x8r5'))).toEqual([]);
  });

  it('T13.5 a citation does not keep an id alive', async () => {
    // Test T13.5 «Citation does not keep an id»: the index embedded in the `docs/a.md` page lists `x8r5` with status «removed»
    const project = await deleteCitedTimeout();

    expect(project.page('docs/a.md').jsonIndex()['x8r5']?.status).toBe('removed');
  });

  it('T13.6 a citation of a retired id is reported as unknown', async () => {
    // Test T13.6 «Citation does not keep an id»: the report names the unknown id `x8r5` for block `k7m2`
    const project = await deleteCitedTimeout();

    const result = await build({ root: project.root, files: ['docs/b.md'] });

    expect(
      result.report.some((line) => line.includes('x8r5') && line.includes('k7m2') && /unknown/i.test(line)),
    ).toBe(true);
  });
});
