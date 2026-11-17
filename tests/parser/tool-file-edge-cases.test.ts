import { chmodSync, mkdirSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { identify } from '../../src/index.js';
import { makeNestedProject, runCli, tree, type CliRun } from '../support/outside-root.js';
import { idSource, LOGIN_SOURCE, makeProject, pagePathFor, SHARED_CONFIG, type Project } from '../support/project.js';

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

const A_SOURCE = '## Notes\n<!-- bf:sec x8r5 -->\n\nOpen items.\n';
const B_SOURCE = '## Tasks\n<!-- bf:sec t2n8 -->\n\nShip it.\n';

function linesNaming(run: CliRun, name: string): string[] {
  return run.lines.filter((line) => line.includes(name));
}

/** The shared config as JSON, with `edit` applied to a deep copy. */
function configText(edit: (config: Record<string, unknown>) => void): string {
  const config = JSON.parse(JSON.stringify(SHARED_CONFIG)) as Record<string, unknown>;
  edit(config);
  return `${JSON.stringify(config, null, 2)}\n`;
}

/** Runs `bf <argv>` and checks it printed one line naming the config, wrote nothing, and exited 0. */
async function expectConfigStop(project: Project, argv: string[], label: string): Promise<void> {
  const before = tree(project);

  const run = await runCli(project, argv);

  expect(run.lines, `printed lines (${label})`).toHaveLength(1);
  expect(run.lines[0], `printed line (${label})`).toContain(CONFIG);
  expect(tree(project), `files in the project (${label})`).toEqual(before);
  expect(run.code, `exit code (${label})`).toBe(0);
}

/** `docs/` plus `a` repeated, then `.md`, `length` characters long. */
function patternOfLength(length: number): string {
  return `docs/${'a'.repeat(length - 'docs/'.length - '.md'.length)}.md`;
}

const BAD_PATTERNS = ['docs/?.md', 'docs/{a.md', 'docs/a}.md', 'docs/{a{b}.md', '', patternOfLength(257)];

const VALID_ENTRY = { title: 'Login', file: 'docs/login.md', status: 'active' };

/** `levels` arrays nested inside each other. */
function nestedArrays(levels: number): unknown {
  let value: unknown = [];
  for (let n = 1; n < levels; n += 1) value = [value];
  return value;
}

describe('Tool file edge cases', () => {
  it('T35.2 a symlinked history folder gives one warning line for a build of two files', async () => {
    // Test T35.2 «Symlinked tool folder is not followed»: both pages are written, and exactly one output line names `beautyfact/history`. Nothing is created in the link's target. Exit code 0.
    const { parent, project } = makeNestedProject({ 'docs/a.md': A_SOURCE, 'docs/b.md': B_SOURCE });
    await runCli(project, ['build', 'docs/a.md', 'docs/b.md']);
    const victim = parent.path('victim-history');
    mkdirSync(victim, { recursive: true });
    rmSync(project.path('beautyfact/history'), { recursive: true, force: true });
    symlinkSync(victim, project.path('beautyfact/history'));

    const run = await runCli(project, ['build', 'docs/a.md', 'docs/b.md']);

    expect(project.bytes(pagePathFor('docs/a.md')), 'page of docs/a.md').toBeDefined();
    expect(project.bytes(pagePathFor('docs/b.md')), 'page of docs/b.md').toBeDefined();
    expect(linesNaming(run, 'beautyfact/history'), 'lines naming beautyfact/history').toHaveLength(1);
    expect(readdirSync(victim), 'files in the link target').toEqual([]);
    expect(run.code).toBe(0);
  });

  it('T35.3 a page path that is a folder skips that file with one line, and the other file builds', async () => {
    // Test T35.3 «Source that is not a regular file is skipped»: exactly one line names `docs/a.md`, `beautyfact/docs/docs/login.html` is written, and the exit code is 0.
    const project = makeProject({ 'docs/a.md': A_SOURCE, 'docs/login.md': LOGIN_SOURCE });
    mkdirSync(project.path(pagePathFor('docs/a.md')), { recursive: true });

    const run = await runCli(project, ['build', 'docs/a.md', 'docs/login.md']);

    expect(linesNaming(run, 'docs/a.md'), 'lines naming docs/a.md').toHaveLength(1);
    expect(project.bytes(LOGIN_PAGE), `${LOGIN_PAGE} is written`).toBeDefined();
    expect(run.code).toBe(0);
  });

  it('T35.4 identify reports a read-only source in one line and still saves the ids of the other file', async () => {
    // Test T35.4 «Identify keeps the registry when one file is skipped»: exactly one line names `docs/a.md`, and the bytes of `docs/a.md` are unchanged. The hints of `docs/login.md` gain ids, and `beautyfact/ids.json` lists them. Exit code 0. (Needs a non-root test run; skip the assertion path only if the process is root.)
    // Root can write a 0444 file, so this test cannot check anything as root: it fails instead of passing silently.
    expect(process.getuid?.(), 'this test needs a non-root process').not.toBe(0);
    const readOnly = '### Requirement: Session timeout\n<!-- bf:req -->\nWHEN 30 min pass THE SYSTEM SHALL end the session\n';
    const project = makeProject({ 'docs/a.md': readOnly, 'docs/login.md': IDENTIFY_SOURCE });
    chmodSync(project.path('docs/a.md'), 0o444);

    const output = await identify({
      root: project.root,
      files: ['docs/a.md', 'docs/login.md'],
      newId: idSource(['h6c4', 'q1w2', 'r3t5']),
    });

    expect(output.lines.filter((line) => line.includes('docs/a.md')), 'lines naming docs/a.md').toHaveLength(1);
    expect(project.bytes('docs/a.md')).toEqual(Buffer.from(readOnly));
    const source = project.text('docs/login.md') ?? '';
    const reqId = /<!-- bf:req (\S+) -->/.exec(source)?.[1];
    const acId = /<!-- bf:ac (\S+) -->/.exec(source)?.[1];
    expect(reqId, 'req hint id').toBeTypeOf('string');
    expect(acId, 'ac hint id').toBeTypeOf('string');
    const registry = project.text(IDS) ?? '';
    expect(registry).toContain(reqId ?? '(no req id)');
    expect(registry).toContain(acId ?? '(no ac id)');
    expect(output.ok, 'command result ok (exit code 0)').not.toBe(false);
  });

  it('T35.8 identify, export, and legend each stop with one line when the config is missing', async () => {
    // Test T35.8 «Unusable config stops quietly»: each prints exactly one line, and it names `beautyfact/config.json`. No file is created or changed. Exit code 0.
    for (const argv of [['identify', 'docs/login.md'], ['export', '--feature', 'docs/login.md'], ['legend']]) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
      project.remove(CONFIG);

      await expectConfigStop(project, argv, `bf ${argv.join(' ')}`);
    }
  });

  it('T35.14 a config whose types have the wrong shape stops the build, and a valid variant without events builds', async () => {
    // Test T35.14 «Unusable config stops quietly»: each bad config prints exactly one line naming `beautyfact/config.json`, writes nothing, and exits 0. The control writes the page.
    type Types = Record<string, Record<string, unknown>>;
    const card = (config: Record<string, unknown>): Record<string, unknown> =>
      ((config.types as Types).req?.variants as Record<string, Record<string, unknown>>).card ?? {};
    const bad: [string, (config: Record<string, unknown>) => void][] = [
      ['types.req is 5', (config) => { (config.types as Record<string, unknown>).req = 5; }],
      ['types.req.mods is "warn"', (config) => { ((config.types as Types).req ?? {}).mods = 'warn'; }],
      ['types.req.variants.card is 3', (config) => { (((config.types as Types).req ?? {}).variants as Record<string, unknown>).card = 3; }],
      ['a card event has "name": 1', (config) => { card(config).events = [{ name: 1, on: 'click', call: 'button.open' }]; }],
    ];
    for (const [label, edit] of bad) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
      project.write(CONFIG, configText(edit));

      await expectConfigStop(project, ['build', 'docs/login.md'], label);
    }
    const control = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    control.write(CONFIG, configText((config) => { delete card(config).events; }));
    const run = await runCli(control, ['build', 'docs/login.md']);
    expect(control.bytes(LOGIN_PAGE), 'control page is written').toBeDefined();
    expect(run.code, 'control exit code').toBe(0);
  });

  it('T35.15 an unusable watch pattern stops the build, and a 256-character pattern builds', async () => {
    // Test T35.15 «Unusable config stops quietly»: each bad pattern prints one line naming `beautyfact/config.json`, writes nothing, and exits 0. The control builds the page.
    for (const pattern of BAD_PATTERNS) {
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
      project.write(CONFIG, configText((config) => { config.watch = ['docs/*.md', pattern]; }));

      await expectConfigStop(project, ['build', 'docs/login.md'], `watch ${JSON.stringify(pattern)}`);
    }
    const control = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    control.write(CONFIG, configText((config) => { config.watch = ['docs/*.md', patternOfLength(256)]; }));
    const run = await runCli(control, ['build', 'docs/login.md']);
    expect(control.bytes(LOGIN_PAGE), 'control page is written').toBeDefined();
    expect(run.code, 'control exit code').toBe(0);
  });

  it('T35.16 watch add refuses an unusable pattern with one line and leaves the config unchanged', async () => {
    // Test T35.16 «Pattern is added once»: exactly one line naming the pattern. The bytes of `beautyfact/config.json` are unchanged. Exit code 0.
    for (const pattern of BAD_PATTERNS) {
      const project = makeProject();
      const before = project.bytes(CONFIG);

      const run = await runCli(project, ['watch', 'add', pattern]);

      const label = `watch add ${JSON.stringify(pattern)}`;
      expect(linesNaming(run, pattern), `lines naming the pattern (${label})`).toHaveLength(1);
      expect(project.bytes(CONFIG), `config bytes (${label})`).toEqual(before);
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  });

  it('T35.21 a history version that is a folder gives one warning line in build and in diff', async () => {
    // Test T35.21 «Symlinked history is not read»: the page is written. Each command prints exactly one warning line naming `v0001.md` and exits 0.
    const project = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    await runCli(project, ['build', 'docs/login.md']);
    const version = 'beautyfact/history/docs/login.md/v0001.md';
    expect(project.bytes(version), `${version} after the first build`).toBeDefined();
    rmSync(project.path(version), { force: true });
    mkdirSync(project.path(version));
    project.write('docs/login.md', LOGIN_SOURCE.replace('15 min', '30 min'));

    const built = await runCli(project, ['build', 'docs/login.md']);
    const diffed = await runCli(project, ['diff', 'docs/login.md']);

    expect(project.text(LOGIN_PAGE), 'page holds the edit').toContain('30 min');
    for (const [name, run] of [['build', built], ['diff', diffed]] as const) {
      expect(linesNaming(run, 'v0001.md'), `lines naming v0001.md (bf ${name})`).toHaveLength(1);
      expect(run.code, `exit code (bf ${name})`).toBe(0);
    }
  });

  it('T35.23 each malformed registry shape is ignored with one line, and the valid controls add none', async () => {
    // Test T35.23 «Malformed id registry is ignored»: each bad registry gives exactly one line more than the fresh copy, naming `beautyfact/ids.json`, and its bytes stay unchanged. The controls add no line. Exit code 0.
    const bad: [string, unknown][] = [
      ['"abc"', 'abc'],
      ['title 1', { ids: { k7m2: { title: 1, file: 'docs/login.md', status: 'active' } } }],
      ['status gone', { ids: { k7m2: { title: 'Login lockout', file: 'docs/login.md', status: 'gone' } } }],
      ['one valid, one invalid', { ids: { m4q1: VALID_ENTRY, k7m2: { title: 1, file: 'docs/login.md', status: 'active' } } }],
      ['replacement 5', { ids: {}, replacements: { 'a#k7m2#1': 5 } }],
      // Root, `ids`, and the entry are 3 levels; the extra field adds 62, so the JSON nests 65 levels.
      ['65 levels', { ids: { m4q1: { ...VALID_ENTRY, extra: nestedArrays(62) } } }],
    ];
    const controls: [string, unknown][] = [
      ['64 levels', { ids: { m4q1: { ...VALID_ENTRY, extra: nestedArrays(61) } } }],
      ['no replacements key', { ids: { m4q1: VALID_ENTRY } }],
    ];
    for (const [label, registry] of [...bad, ...controls]) {
      const text = JSON.stringify(registry);
      const project = makeProject({ 'docs/login.md': LOGIN_SOURCE, [IDS]: text });
      const fresh = makeProject({ 'docs/login.md': LOGIN_SOURCE });

      const run = await runCli(project, ['build', 'docs/login.md']);
      const freshRun = await runCli(fresh, ['build', 'docs/login.md']);

      const isBad = bad.some(([name]) => name === label);
      expect(run.lines, `printed lines (${label})`).toHaveLength(freshRun.lines.length + (isBad ? 1 : 0));
      expect(linesNaming(run, IDS), `lines naming ${IDS} (${label})`).toHaveLength(isBad ? 1 : 0);
      if (isBad) expect(project.text(IDS), `${IDS} bytes (${label})`).toBe(text);
      expect(run.code, `exit code (${label})`).toBe(0);
    }
  });
});
