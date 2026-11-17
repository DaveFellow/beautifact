import { describe, expect, it } from 'vitest';
import { expectOneExtraLineNaming, link, runCli, tree } from '../support/outside-root.js';
import { LOGIN_SOURCE, makeProject, pagePathFor, type Project } from '../support/project.js';

const IDS = 'beautyfact/ids.json';
const CONFIG = 'beautyfact/config.json';
const LOGIN_PAGE = pagePathFor('docs/login.md');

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

const MERGE_CONFLICT = [
  '<<<<<<< HEAD',
  '{"ids":{}}',
  '=======',
  '{"ids":{"x8r5":{"title":"Session timeout","file":"docs/a.md","status":"active"}}}',
  '>>>>>>> main',
  '',
].join('\n');

/** Builds `docs/login.md` with `registry` as `beautyfact/ids.json`, next to a fresh copy with no registry, and checks the result. */
async function expectRegistryIgnored(registry: string, label: string): Promise<void> {
  const project = makeProject({ 'docs/login.md': LOGIN_SOURCE, [IDS]: registry });
  const fresh = makeProject({ 'docs/login.md': LOGIN_SOURCE });

  const run = await runCli(project, ['build', 'docs/login.md']);
  const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

  expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written (${label})`).toBeDefined();
  expectOneExtraLineNaming(run, freshRun, IDS);
  expect(project.bytes(IDS)?.equals(Buffer.from(registry)), `${IDS} bytes unchanged (${label})`).toBe(true);
  expect(run.code, `exit code (${label})`).toBe(0);
}

/** Runs `bf build docs/login.md` and checks it prints one line naming the config and writes nothing. */
async function expectConfigStopsQuietly(project: Project, label: string): Promise<void> {
  const before = tree(project);

  const run = await runCli(project, ['build', 'docs/login.md']);

  expect(run.lines, `printed lines (${label})`).toHaveLength(1);
  expect(run.lines[0], `printed line (${label})`).toContain(CONFIG);
  expect(tree(project), `files in the project (${label})`).toEqual(before);
  expect(run.code, `exit code (${label})`).toBe(0);
}

describe('Bad tool files', () => {
  it('T34.1 an id registry holding merge-conflict text is treated as empty and left unchanged', async () => {
    // Test T34.1 «Malformed id registry is ignored»: `beautyfact/docs/docs/login.html` is written; the output has exactly one line more than the fresh copy's, and that line names `beautyfact/ids.json`; the bytes of `beautyfact/ids.json` are unchanged, and the command exits with code 0
    await expectRegistryIgnored(MERGE_CONFLICT, 'merge conflict');
  });

  it('T34.2 an id registry that is null, has a null entry, or is larger than 5 MB is treated as empty and left unchanged', async () => {
    // Test T34.2 «Malformed id registry is ignored»: `beautyfact/docs/docs/login.html` is written; the output has exactly one line more than the fresh copy's, and that line names `beautyfact/ids.json`; the bytes of `beautyfact/ids.json` are unchanged, and the command exits with code 0
    const padded = '{"ids":{}}'.padEnd(6_000_000, ' ');
    const cases: [string, string][] = [
      ['null', 'null'],
      ['{"ids":{"k7m2":null}}', 'null entry'],
      [padded, '6,000,000 bytes'],
    ];
    for (const [registry, label] of cases) await expectRegistryIgnored(registry, label);
  }, 60_000);

  it('T34.3 a missing config stops the build with one line and no writes', async () => {
    // Test T34.3 «Unusable config stops quietly»: the output is exactly one line, and it names `beautyfact/config.json`; no file in the project is created or changed; the command exits with code 0
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    project.remove(CONFIG);

    await expectConfigStopsQuietly(project, 'no config');
  });

  it('T34.4 a malformed config or one with null types stops the build with one line and no writes', async () => {
    // Test T34.4 «Unusable config stops quietly»: the output is exactly one line, and it names `beautyfact/config.json`; no file in the project is created or changed, and the config bytes are unchanged; the command exits with code 0
    for (const config of ['{"types": ', '{"types": null, "watch": ["docs/*.md"]}']) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
      project.write(CONFIG, config);

      await expectConfigStopsQuietly(project, config);

      expect(project.bytes(CONFIG), `config bytes (${config})`).toEqual(Buffer.from(config));
    }
  });

  it('T34.5 identify still saves the registry for a changed file when another file is skipped', async () => {
    // Test T34.5 «Identify keeps the registry when one file is skipped»: both hints in `docs/login.md` now hold an id, and `beautyfact/ids.json` lists both; the output is two `wrote:` lines and exactly one line that names `docs/loop.md`; the command exits with code 0
    const project = makeProject({ 'docs/login.md': IDENTIFY_SOURCE });
    link(project, 'docs/loop.md', '.');

    const run = await runCli(project, ['identify', 'docs/login.md', 'docs/loop.md']);

    const source = project.text('docs/login.md') ?? '';
    const reqId = /<!-- bf:req (\S+) -->/.exec(source)?.[1];
    const acId = /<!-- bf:ac (\S+) -->/.exec(source)?.[1];
    expect(reqId, 'req hint id').toBeTypeOf('string');
    expect(acId, 'ac hint id').toBeTypeOf('string');
    const registry = project.text(IDS) ?? '';
    expect(registry).toContain(reqId ?? '(no req id)');
    expect(registry).toContain(acId ?? '(no ac id)');
    expect(run.lines.filter((line) => /^wrote: /.test(line)), 'wrote: lines').toHaveLength(2);
    expect(run.lines.filter((line) => line.includes('docs/loop.md')), 'lines naming docs/loop.md').toHaveLength(1);
    expect(run.lines, 'printed lines').toHaveLength(3);
    expect(run.code).toBe(0);
  });
});
