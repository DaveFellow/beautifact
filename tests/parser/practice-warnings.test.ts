import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { main } from '../../src/cli.js';
import { build, type Config } from '../../src/index.js';
import { makeProject, OPENSPEC_WATCH, pagePathFor, type Project, SHARED_CONFIG } from '../support/project.js';

function mustSource(priority: string): string {
  return `## Login
<!-- bf:sec m4q1 -->

Users sign in with email.

### Requirement: Login lockout
<!-- bf:req.${priority} k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;
}

const DELTA = 'openspec/changes/001-demo/specs/auth/spec.md';

const REMOVED_SOURCE = `## REMOVED Requirements

### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;

function deltaConfig(practice: Config['practice']): Config {
  return { ...SHARED_CONFIG, practice, watch: ['docs/*.md', ...OPENSPEC_WATCH] };
}

/** Runs `bf <argv…>` from the project root and resolves to the exit code. */
function runCli(project: Project, argv: string[]): Promise<number> {
  const ignore = (): void => undefined;
  return main(argv, { cwd: project.root, out: ignore, err: ignore });
}

describe('Practice warnings', () => {
  it('T9.1 a must requirement no task cites is a warning, and the build still succeeds', async () => {
    // Test T9.1 «Must requirement without a task»: the page is written; the build reports success; the report has a `must-task` line that names `k7m2`
    const project = makeProject({ 'docs/login.md': mustSource('must') });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    project.page();
    expect(result.ok).toBe(true);
    expect(result.report.some((line) => line.includes('must-task') && line.includes('k7m2'))).toBe(true);
  });

  it('T9.2 bf build of a source with a practice warning exits 0 and writes the page', async () => {
    // Test T9.2 «Must requirement without a task»: the command exits with code 0, and `beautifact/docs/docs/login.html` is written
    const project = makeProject({ 'docs/login.md': mustSource('must') });

    const code = await runCli(project, ['build', 'docs/login.md']);

    expect(code).toBe(0);
    expect(existsSync(project.path(pagePathFor('docs/login.md')))).toBe(true);
  });

  it('T9.3 the practice line is copied to the build log', async () => {
    // Test T9.3 «Must requirement without a task»: `beautifact/build.log` contains the same `must-task` line as the report
    const project = makeProject({ 'docs/login.md': mustSource('must') });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    const line = result.report.find((entry) => entry.includes('must-task'));
    expect(line).toBeTypeOf('string');
    expect(project.text('beautifact/build.log') ?? '').toContain(line ?? '(no must-task line)');
  });

  it('T9.4 a should requirement gets no must-task line', async () => {
    // Test T9.4 «Must requirement without a task»: the report has no `must-task` line
    const project = makeProject({ 'docs/login.md': mustSource('should') });

    const result = await build({ root: project.root, files: ['docs/login.md'] });

    project.page();
    expect(result.report.filter((line) => line.includes('must-task'))).toEqual([]);
  });

  it('T9.5 removed-reason does not run when the practice list leaves it out', async () => {
    // Test T9.5 «A rule left out of the list does not run»: the report has no `removed-reason` line
    const project = makeProject({ [DELTA]: REMOVED_SOURCE }, deltaConfig(['must-task', 'task-done-when']));

    const result = await build({ root: project.root, files: [DELTA] });

    project.page(DELTA);
    expect(result.report.filter((line) => line.includes('removed-reason'))).toEqual([]);
  });

  it('T9.6 removed-reason runs with the default practice list', async () => {
    // Test T9.6 «A rule left out of the list does not run»: the report has a `removed-reason` line that names `k7m2`
    const project = makeProject({ [DELTA]: REMOVED_SOURCE }, deltaConfig(['must-task', 'task-done-when', 'removed-reason']));

    const result = await build({ root: project.root, files: [DELTA] });

    expect(result.report.some((line) => line.includes('removed-reason') && line.includes('k7m2'))).toBe(true);
  });
});
