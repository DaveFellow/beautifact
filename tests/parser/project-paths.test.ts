import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it, onTestFinished } from 'vitest';
import { main } from '../../src/cli.js';
import { build, diff, exportFeature, identify } from '../../src/index.js';
import { idSource, LOGIN_SOURCE, makeProject, pagePathFor, Project, seedDefaultTheme, SHARED_CONFIG } from '../support/project.js';

const PAGE = pagePathFor('docs/login.md');

const UNHINTED_ID_SOURCE = `### Requirement: Login lockout
<!-- bf:req -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
`;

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

/** A source outside the root that build, identify, and export would each write something for. */
const OUTSIDE_SOURCE = `${UNHINTED_ID_SOURCE}
#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
`;

interface Layout {
  /** The folder that holds `<root>`: everything outside the root that a test can see. */
  parent: Project;
  /** The project at `<parent>/root`. */
  project: Project;
}

/** A project at `<parent>/root`, inside a fresh parent folder. Both are removed when the test ends. */
function makeNestedProject(files: Record<string, string> = {}): Layout {
  const folder = mkdtempSync(join(tmpdir(), 'bf-parent-'));
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  const project = new Project(join(folder, 'root'), SHARED_CONFIG);
  project.writeConfig(SHARED_CONFIG);
  seedDefaultTheme(project);
  for (const [path, content] of Object.entries(files)) project.write(path, content);
  return { parent: new Project(folder, SHARED_CONFIG), project };
}

interface CliRun {
  code: number;
  out: string[];
  err: string[];
  lines: string[];
}

/** Runs `bf <argv…>` from the project root and collects every printed line. */
async function runCli(project: Project, argv: string[]): Promise<CliRun> {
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

/** The command's result, or `undefined` when it rejects instead of returning one. */
async function settle<T>(run: Promise<T>): Promise<T | undefined> {
  try {
    return await run;
  } catch {
    return undefined;
  }
}

/** Asserts the run printed exactly one line, and that it is an error. */
function expectOneErrorLine(run: CliRun): void {
  expect(run.lines, 'printed lines').toHaveLength(1);
  const isError = run.err.length === 1 || /^E-|error/i.test(run.lines[0] ?? '');
  expect(isError, `«${run.lines[0] ?? ''}» is an error line`).toBe(true);
}

/** Every file under the folder, as path → bytes, compared as plain values. */
function filesOf(folder: Project): Record<string, string> {
  return Object.fromEntries([...folder.snapshot()].map(([path, bytes]) => [path, bytes.toString('base64')]));
}

describe('Project paths', () => {
  it('T17.1 bf build refuses a source path above the root and writes nothing', async () => {
    // Test T17.1 «Path outside the root is refused»: the command prints exactly one line, an error; the library result is not ok, and the command exits with code 1; no file under `<root>` or its parent folder is created or changed, including `beautifact/build.log`; the bytes of `outside.md` are unchanged
    const { parent, project } = makeNestedProject();
    parent.write('outside.md', LOGIN_SOURCE);
    const outsideBefore = parent.bytes('outside.md');
    const before = filesOf(parent);

    const run = await runCli(project, ['build', '../outside.md']);
    const result = await settle(build({ root: project.root, files: ['../outside.md'] }));

    expectOneErrorLine(run);
    expect(result?.ok, 'library result ok').toBe(false);
    expect(run.code).toBe(1);
    expect(project.bytes('beautifact/build.log')).toBeUndefined();
    expect(filesOf(parent)).toEqual(before);
    expect(parent.bytes('outside.md')).toEqual(outsideBefore);
  });

  it('T17.2 bf identify refuses an absolute path above the root and edits nothing', async () => {
    // Test T17.2 «Path outside the root is refused»: the command prints exactly one line, an error; the library result is not ok, and the command exits with code 1; the bytes of `outside.md` are unchanged; `beautifact/ids.json` is not created or changed
    const { parent, project } = makeNestedProject();
    parent.write('outside.md', UNHINTED_ID_SOURCE);
    const outside = parent.path('outside.md');
    const outsideBefore = parent.bytes('outside.md');
    const idsBefore = project.bytes('beautifact/ids.json');

    const run = await runCli(project, ['identify', outside]);
    const result = await settle(identify({ root: project.root, files: [outside] }));

    expectOneErrorLine(run);
    expect(result?.ok, 'library result ok').toBe(false);
    expect(run.code).toBe(1);
    expect(parent.bytes('outside.md')).toEqual(outsideBefore);
    expect(project.bytes('beautifact/ids.json')).toEqual(idsBefore);
  });

  it('T17.3 build, identify, and export each refuse any path that resolves outside the root', async () => {
    // Test T17.3 «Path outside the root is refused»: each run prints exactly one line; the library result is not ok, and the command exits with code 1; no file inside or outside `<root>` is created or changed
    await fc.assert(
      fc.asyncProperty(
        fc.stringMatching(/^[a-z]{1,8}$/).filter((name) => name !== 'root'),
        async (name) => {
          // Every run covers all 9 combinations of path form and command, each in a fresh project.
          for (const form of ['up', 'docs-up', 'absolute'] as const) {
            for (const command of ['build', 'identify', 'export'] as const) {
              const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE });
              parent.write(`${name}.md`, OUTSIDE_SOURCE);
              const path =
                form === 'up'
                  ? `../${name}.md`
                  : form === 'docs-up'
                    ? `docs/../../${name}.md`
                    : parent.path(`${name}.md`);
              const before = filesOf(parent);

              const argv = command === 'export' ? ['export', '--feature', path] : [command, path];
              const run = await runCli(project, argv);
              const result = await settle<{ ok?: boolean }>(
                command === 'build'
                  ? build({ root: project.root, files: [path] })
                  : command === 'identify'
                    ? identify({ root: project.root, files: [path] })
                    : exportFeature({ root: project.root, file: path }),
              );

              const label = `bf ${argv.join(' ')}`;
              expect(run.lines, `${label} printed lines`).toHaveLength(1);
              expect(result?.ok, `library ${command} result ok for ${path}`).toBe(false);
              expect(run.code, `${label} exit code`).toBe(1);
              expect(filesOf(parent), `files after ${label}`).toEqual(before);
            }
          }
        },
      ),
      { numRuns: 20 },
    );
  }, 60_000);

  it('T17.4 bf build with an absolute path inside the root runs as with the relative path', async () => {
    // Test T17.4 «Absolute path inside the root is accepted»: both runs write `beautifact/docs/docs/login.html` with the same bytes, and both print the same output
    const absolute = makeProject({ 'docs/login.md': LOGIN_SOURCE });
    const relative = makeProject({ 'docs/login.md': LOGIN_SOURCE });

    const absoluteRun = await runCli(absolute, ['build', absolute.path('docs/login.md')]);
    const relativeRun = await runCli(relative, ['build', 'docs/login.md']);

    const page = relative.bytes(PAGE);
    expect(page, 'page of the relative run').toBeDefined();
    expect(absolute.bytes(PAGE), 'page of the absolute run').toEqual(page);
    expect(absoluteRun.lines).toEqual(relativeRun.lines);
  });

  it('T17.5 bf identify with an absolute path inside the root runs as with the relative path', async () => {
    // Test T17.5 «Absolute path inside the root is accepted»: both runs leave the same bytes in `docs/login.md` and `beautifact/ids.json`, and both print the same `wrote:` lines
    const absolute = makeProject({ 'docs/login.md': IDENTIFY_SOURCE });
    const relative = makeProject({ 'docs/login.md': IDENTIFY_SOURCE });

    const absoluteOutput = await settle(
      identify({ root: absolute.root, files: [absolute.path('docs/login.md')], newId: idSource([]) }),
    );
    const relativeOutput = await identify({ root: relative.root, files: ['docs/login.md'], newId: idSource([]) });

    expect(relativeOutput.lines, 'wrote: lines of the relative run').toHaveLength(2);
    expect(absoluteOutput?.lines).toEqual(relativeOutput.lines);
    expect(absolute.bytes('docs/login.md')).toEqual(relative.bytes('docs/login.md'));
    expect(absolute.bytes('beautifact/ids.json')).toEqual(relative.bytes('beautifact/ids.json'));
  });

  it('T17.6 bf diff refuses a --from that is a path or not v plus four digits', async () => {
    // Test T17.6 «Path outside the root is refused»: each run prints exactly one line, an error, with no added, changed, removed, or style-only result; the library result is not ok, and the command exits with code 1; no file is created or changed
    const { parent, project } = makeNestedProject({ 'docs/login.md': LOGIN_SOURCE });
    await build({ root: project.root, files: ['docs/login.md'] });
    await build({ root: project.root, files: ['docs/login.md'] });

    // Decoys: copies of the saved `v0001.*` files at the places each bad `--from` would point to,
    // so code that skips the shape check finds a version and returns ok.
    const saved = [...project.snapshot('beautifact/history')].filter(([path]) => /^v0001(\.|$)/.test(basename(path)));
    expect(saved.length, 'the builds saved a v0001 version under beautifact/history').toBeGreaterThan(0);
    for (const [path, bytes] of saved) {
      const folder = project.path(dirname(path));
      const extension = basename(path).slice('v0001'.length);
      for (const decoy of [join(folder, `v1${extension}`), `${resolve(folder, '../../v0001')}${extension}`]) {
        mkdirSync(dirname(decoy), { recursive: true });
        writeFileSync(decoy, bytes);
      }
    }

    for (const from of ['../../v0001', 'v1']) {
      const before = filesOf(parent);

      const run = await runCli(project, ['diff', 'docs/login.md', '--from', from]);
      const result = await settle(diff({ root: project.root, file: 'docs/login.md', from }));

      expectOneErrorLine(run);
      expect(run.lines[0], `--from ${from}`).not.toMatch(/\b(added|changed|removed|style-only)\b/);
      expect(result?.ok, `library result ok for --from ${from}`).toBe(false);
      expect(run.code, `exit code for --from ${from}`).toBe(1);
      expect(filesOf(parent), `files after --from ${from}`).toEqual(before);
    }
  });
});
