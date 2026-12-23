import { readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';
import { main } from '../../src/cli.js';
import { makeNestedProject, runCli, tree } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, type Project } from '../support/project.js';

interface SplitRun {
  code: number;
  out: string[];
  err: string[];
  lines: string[];
}

/** Runs `bf <argv…>` from the project root and keeps stdout and stderr apart. */
async function runSplit(project: Project, argv: string[]): Promise<SplitRun> {
  const out: string[] = [];
  const err: string[] = [];
  const lines: string[] = [];
  const code = await main(argv, {
    cwd: project.root,
    out: (line) => {
      out.push(line);
      lines.push(line);
    },
    err: (line) => {
      err.push(line);
      lines.push(line);
    },
  });
  return { code, out, err, lines };
}

/** Builds `source`, writes `edited`, builds again, and runs `bf diff docs/login.md`. `files` are added to the project. */
async function diffAfterEdit(source: string, edited: string, files: Record<string, string> = {}): Promise<SplitRun> {
  expect(edited, 'the edit changes the source').not.toBe(source);
  const project = makeProject({ ...files, 'docs/login.md': source });
  await runCli(project, ['build', 'docs/login.md']);
  project.write('docs/login.md', edited);
  await runCli(project, ['build', 'docs/login.md']);
  return runSplit(project, ['diff', 'docs/login.md']);
}

const DIFF_SOURCE = `## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

\`\`\`text
counter = 5
limit = 15 min
\`\`\`

<!-- bf:diagram p9w3 -->
<svg viewBox="0 0 10 10">
<rect width="10" height="10"/>
<circle r="2"/>
</svg>
`;

const CLASSIFICATION = /\b(added|changed|removed|style-only)\b/;

describe('History and diff, edge cases', () => {
  it('T35.5 a variation change alone is the only style-only line on stdout', async () => {
    // Test T35.5 «Style-only change»: stdout is exactly `k7m2 style-only`. There is no line for `m4q1` or `t2n8`. Exit code 0.
    expect(LOGIN_SOURCE, 'the k7m2 hint names no variation').toContain('bf:req k7m2');
    const wide = '<article class="card wide">{{#if title}}<h3>{{title}}</h3>{{/if}}{{body}}</article>\n';

    const run = await diffAfterEdit(LOGIN_SOURCE, LOGIN_SOURCE.replace('bf:req k7m2', 'bf:req/wide k7m2'), {
      'beautifact/themes/default/req/wide.html': wide,
    });

    expect(run.out).toEqual(['k7m2 style-only']);
    expect(run.lines.filter((line) => /\b(m4q1|t2n8)\b/.test(line)), 'lines for m4q1 or t2n8').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T35.6 a change to the heading, a paragraph, a fence line, or an SVG line marks that block changed', async () => {
    // Test T35.6 «Edit keeps the hint id»: in each case, `bf diff docs/login.md` prints `<that id> changed`.
    const cases: [string, string, string][] = [
      ['heading', 'k7m2', DIFF_SOURCE.replace('### Requirement: Login lockout', '### Requirement: Account lockout')],
      ['paragraph', 'k7m2', DIFF_SOURCE.replace('SHALL lock for 15 min', 'SHALL lock for 30 min')],
      ['fence line', 'k7m2', DIFF_SOURCE.replace('counter = 5', 'counter = 6')],
      ['SVG line', 'p9w3', DIFF_SOURCE.replace('<circle r="2"/>', '<circle r="3"/>')],
    ];
    for (const [label, id, edited] of cases) {
      const run = await diffAfterEdit(DIFF_SOURCE, edited);

      expect(run.out, `diff output (${label})`).toContain(`${id} changed`);
    }
  });

  it('T35.12 diff refuses a source outside the root and a version that does not exist', async () => {
    // Test T35.12 «Path outside the root is refused»: each prints exactly one error line and no classification line. No file is changed. Exit code 1.
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE }, { 'outside.md': LOGIN_SOURCE });
    await runCli(project, ['build', 'docs/login.md']);
    const versions = readdirSync(project.path('beautifact/history/docs/login.md')).map((name) => basename(name, '.md'));
    expect(versions, 'saved versions').toContain('v0001');
    expect(versions, 'saved versions').not.toContain('v0009');

    for (const argv of [['diff', '../outside.md'], ['diff', 'docs/login.md', '--from', 'v0009']]) {
      const label = `bf ${argv.join(' ')}`;
      const before = tree(parent);

      const run = await runSplit(project, argv);

      expect(run.lines, `printed lines (${label})`).toHaveLength(1);
      const isError = run.err.length === 1 || /^E-|error/i.test(run.lines[0] ?? '');
      expect(isError, `«${run.lines[0] ?? ''}» is an error line (${label})`).toBe(true);
      expect(run.lines[0], `classification (${label})`).not.toMatch(CLASSIFICATION);
      expect(tree(parent), `files (${label})`).toEqual(before);
      expect(run.code, `exit code (${label})`).toBe(1);
    }
  });

  it('T35.20 three builds keep every earlier source with its page', async () => {
    // Test T35.20 «Rebuild keeps the previous pair»: `beautifact/history/docs/login.md/` holds versions whose sources are A and B (and C), each with its `.html` page.
    const sources = ['15 min', '30 min', '45 min'].map((time) => LOGIN_SOURCE.replace('15 min', time));
    const project = makeProject({ 'docs/login.md': sources[0] ?? '' });
    await runCli(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', sources[1] ?? '');
    await runCli(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', sources[2] ?? '');
    await runCli(project, ['build', 'docs/login.md']);

    const folder = 'beautifact/history/docs/login.md';
    const names = readdirSync(project.path(folder));
    const saved = names.filter((name) => name.endsWith('.md')).map((name) => project.text(`${folder}/${name}`));
    for (const [label, source] of [['A', sources[0]], ['B', sources[1]]] as const) {
      expect(saved, `a saved version holds source ${label}`).toContain(source);
    }
    for (const name of names.filter((entry) => entry.endsWith('.md'))) {
      expect(names, `page saved next to ${name}`).toContain(name.replace(/\.md$/, '.html'));
    }
  });
});
