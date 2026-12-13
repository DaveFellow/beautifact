import { mkdirSync, realpathSync, renameSync, symlinkSync } from 'node:fs';
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';
import { identify } from '../../src/index.js';
import { isInside, traceReads } from '../support/read-trace.js';
import { link, linkTarget, makeNestedProject, runCli } from '../support/outside-root.js';
import { idSource, LOGIN_SOURCE, makeProject } from '../support/project.js';

const IDS = 'beautyfact/ids.json';

/** The T14.1 source: two typed blocks with no id. */
const IDENTIFY_SOURCE = `### Requirement: Login lockout
<!-- bf:req -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`;

/** The ids written into the `req` and `ac` hints of the T14.1 source. */
function hintIds(source: string): (string | undefined)[] {
  return [/<!-- bf:req (\S+) -->/.exec(source)?.[1], /<!-- bf:ac (\S+) -->/.exec(source)?.[1]];
}

describe('Identify and history through symlinks', () => {
  it('T25.1 identify on a symlink to a file inside the root writes the ids into the target', async () => {
    // Test T25.1 «Identify writes through an inside symlink»: the bytes of `notes/login.md` equal the fresh copy's `docs/login.md`, so both hints gained ids; `docs/login.md` is still a symlink to `../notes/login.md`; `beautyfact/ids.json` lists both new ids; the output is exactly two `wrote:` lines, and the command exits with code 0
    // Windows stores a symlink target with backslash separators; Linux keeps `../notes/login.md`.
    const target = process.platform === 'win32' ? '..\\notes\\login.md' : '../notes/login.md';
    const project = makeProject({ 'notes/login.md': IDENTIFY_SOURCE });
    link(project, 'docs/login.md', target);
    const fresh = makeProject({ 'docs/login.md': IDENTIFY_SOURCE });

    const output = await identify({ root: project.root, files: ['docs/login.md'], newId: idSource([]) });
    await identify({ root: fresh.root, files: ['docs/login.md'], newId: idSource([]) });

    const expected = fresh.bytes('docs/login.md');
    expect(expected, 'fresh copy source changed').not.toEqual(Buffer.from(IDENTIFY_SOURCE));
    expect(project.bytes('notes/login.md'), 'notes/login.md bytes').toEqual(expected);
    expect(linkTarget(project, 'docs/login.md'), 'docs/login.md link target').toBe(target);
    const registry = project.text(IDS) ?? '';
    for (const id of hintIds(project.text('notes/login.md') ?? '')) expect(registry, `${IDS} lists ${id}`).toContain(id ?? '(no id)');
    expect(output.lines, 'printed lines').toHaveLength(2);
    for (const line of output.lines) expect(line).toMatch(/^wrote: /);
    expect(output.ok, 'command result ok (exit code 0)').not.toBe(false);
  });

  it('T25.2 identify through a symlinked source folder inside the root writes the ids into the target', async () => {
    // Test T25.2 «Identify writes through an inside symlink»: both hints in `notes/login.md` now hold an id, and the two ids differ; `beautyfact/ids.json` lists both ids; `docs` is still a symlink to `notes`; the output is exactly two `wrote:` lines, and the command exits with code 0
    const project = makeProject({ 'notes/login.md': IDENTIFY_SOURCE });
    link(project, 'docs', 'notes');

    const run = await runCli(project, ['identify', 'docs/login.md']);

    const [reqId, acId] = hintIds(project.text('notes/login.md') ?? '');
    expect(reqId, 'req hint id').toBeTypeOf('string');
    expect(acId, 'ac hint id').toBeTypeOf('string');
    expect(reqId).not.toBe(acId);
    const registry = project.text(IDS) ?? '';
    expect(registry).toContain(reqId ?? '(no req id)');
    expect(registry).toContain(acId ?? '(no ac id)');
    expect(linkTarget(project, 'docs'), 'docs link target').toBe('notes');
    expect(run.lines, 'printed lines').toHaveLength(2);
    for (const line of run.lines) expect(line).toMatch(/^wrote: /);
    expect(run.code).toBe(0);
  });

  it('T25.3 diff does not read a history version whose files are symlinks', async () => {
    // Test T25.3 «Symlinked history is not read»: no read of a file in `victim/` is attempted; the output is exactly one line. It names a path under `beautyfact/history/` and has no added, changed, removed, or style-only result.; the command exits with code 0
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE });
    await runCli(project, ['build', 'docs/login.md']);
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));
    await runCli(project, ['build', 'docs/login.md']);
    const stored = [...project.snapshot('beautyfact/history').keys()].filter((path) => /^v0001(\.|$)/.test(basename(path)));
    expect(stored.length, 'files stored for v0001').toBeGreaterThan(0);
    const victim = parent.path('victim');
    mkdirSync(victim, { recursive: true });
    stored.forEach((path, n) => {
      const moved = parent.path(`victim/${n}-${basename(path)}`);
      renameSync(project.path(path), moved);
      symlinkSync(moved, project.path(path));
    });
    const victimReal = realpathSync(victim);
    const trace = traceReads(project.root);

    const run = await runCli(project, ['diff', 'docs/login.md', '--from', 'v0001']);

    trace.stop();
    const victimReads = trace.paths.filter((path) => isInside(path, victimReal) || isInside(path, victim));
    expect(victimReads, 'reads of files in victim/').toEqual([]);
    expect(run.lines, 'printed lines').toHaveLength(1);
    expect(run.lines[0]).toContain('beautyfact/history/');
    expect(run.lines[0]).not.toMatch(/\b(added|changed|removed|style-only)\b/);
    expect(run.code).toBe(0);
  });
});
