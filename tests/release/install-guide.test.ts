import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  atOrigin,
  blocksOf,
  commandsOf,
  document,
  guideParts,
  isInstall,
  isNpmrcCommand,
  linkCommands,
  npmrcCommand,
} from '../support/guide.js';
import { npmSettings, shell } from '../support/npm-env.js';
import { jsonFile, tempFolder } from '../support/package-repo.js';
import { Origin } from '../support/release-remote.js';

/** The version of the beautifact that `project` has installed. */
const installed = (project: string): unknown => jsonFile(join(project, 'node_modules', 'beautifact', 'package.json'))?.['version'];

const EXACT = /#v[^\s"'`]+/;

/** A new project folder. With `npmrc`, it holds that `.npmrc`. */
function projectWith(npmrc?: string): { folder: string; npmrc: string } {
  const folder = tempFolder('bf-npmrc-');
  if (npmrc !== undefined) writeFileSync(join(folder, '.npmrc'), npmrc);
  return { folder, npmrc: join(folder, '.npmrc') };
}

/** Runs `command` in `folder` through the system shell, and expects exit 0. */
function succeeds(command: string, folder: string): void {
  const run = shell(command, folder, process.env);
  expect(run.status, run.stderr).toBe(0);
}

/** Every shell of this system, each as a way to run one command line in a folder. */
function shells(): { name: string; run: (command: string, folder: string) => { status: number | null; stderr: string } }[] {
  const spawn = (file: string, args: string[], folder: string): { status: number | null; stderr: string } => {
    const run = spawnSync(file, args, { cwd: folder, encoding: 'utf8', timeout: 60_000 });
    return { status: run.status, stderr: `${run.error?.message ?? ''}${run.stderr ?? ''}` };
  };
  if (process.platform !== 'win32') return [{ name: 'sh', run: (command, folder) => spawn('sh', ['-c', command], folder) }];
  // Git for Windows brings `sh`, three folders above its own programs.
  const gitSh = join(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '..', '..', '..', 'bin', 'sh.exe');
  const powershell = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command'];
  return [
    { name: 'sh', run: (command, folder) => spawn(gitSh, ['-c', command], folder) },
    {
      name: 'PowerShell 5.1',
      run: (command, folder) => spawn('powershell.exe', [...powershell, `${command}\nexit $LASTEXITCODE`], folder),
    },
    { name: 'cmd', run: (command, folder) => shell(command, folder, process.env) },
  ];
}

describe('Install guide: releases', { timeout: 600_000 }, () => {
  it('007-S02-T2.1 «Newest release»', async () => {
    // Test 007-S02-T2.1 «Newest release»: exit 0; the installed `package.json` has version `0.2.0`.
    const origin = new Origin();
    origin.publish('0.1.0');
    const npm = await npmSettings(origin.env);
    const project = tempFolder('bf-project-');
    writeFileSync(join(project, 'package.json'), '{ "name": "demo", "version": "1.0.0" }\n');
    const setup = shell(`npm install --save-dev --allow-git=root "git+${origin.url}#dist"`, project, npm.env);
    expect(setup.status, `setup: install 0.1.0\n${setup.stderr}`).toBe(0);
    expect(installed(project), 'setup: the project is on 0.1.0').toBe('0.1.0');
    origin.publish('0.2.0');
    writeFileSync(npm.userrc, 'allow-git=none\n');
    expect(existsSync(join(project, '.npmrc')), 'setup: the project has no .npmrc').toBe(false);
    const commands = commandsOf(guideParts().update);
    const install = commands.findIndex(isInstall);
    expect(install, 'the «Update» section has an `npm install` command').toBeGreaterThanOrEqual(0);

    for (const command of commands.slice(0, install + 1)) {
      const run = shell(isInstall(command) ? atOrigin(command, origin.url) : command, project, npm.env);
      expect(run.status, `${command}\n${run.stderr}`).toBe(0);
    }

    expect(installed(project)).toBe('0.2.0');
  });

  it('007-S02-T2.2 «Newest release»', async () => {
    // Test 007-S02-T2.2 «Newest release»: exit 0; the installed version is `0.2.0`.
    const origin = new Origin();
    origin.publish('0.1.0');
    const npm = await npmSettings(origin.env);
    const project = tempFolder('bf-project-');
    const found = linkCommands(document('README.md')).find(({ command }) => !EXACT.test(command));
    expect(found, 'README.md has an install command').toBeDefined();
    const command = atOrigin(found?.command ?? '', origin.url);
    const first = shell(command, project, npm.env);
    expect(first.status, first.stderr).toBe(0);
    expect(installed(project), 'the README command installs the release').toBe('0.1.0');
    origin.publish('0.2.0');

    const again = shell(command, project, npm.env);

    expect(again.status, again.stderr).toBe(0);
    expect(installed(project)).toBe('0.2.0');
  });

  it('007-S02-T2.3 «Newest release»', () => {
    // Test 007-S02-T2.3 «Newest release»: each link ends in `.git#dist`, except the exact-release one in `README.md`, which ends in `.git#vX.Y.Z`; both files have at least one `#dist` command.
    const guide = linkCommands(document('INSTALL.md')).flatMap(({ links }) => links);
    const readme = linkCommands(document('README.md')).flatMap(({ links }) => links);
    const dist = /\.git#dist$/;
    const exact = /\.git#v(\d+\.\d+\.\d+|X\.Y\.Z)$/;

    expect(guide.filter((link) => !dist.test(link))).toEqual([]);
    expect(readme.filter((link) => !dist.test(link) && !exact.test(link))).toEqual([]);
    expect(guide.filter((link) => dist.test(link)).length).toBeGreaterThan(0);
    expect(readme.filter((link) => dist.test(link)).length).toBeGreaterThan(0);
    expect(readme.filter((link) => exact.test(link)).length).toBeGreaterThan(0);
  });

  it('007-S02-T2.4 «Exact release»', async () => {
    // Test 007-S02-T2.4 «Exact release»: exit 0; the installed version is `0.1.0`.
    const origin = new Origin();
    origin.publish('0.1.0');
    origin.publish('0.2.0');
    const npm = await npmSettings(origin.env);
    const project = tempFolder('bf-project-');
    const found = linkCommands(document('README.md')).find(({ command }) => EXACT.test(command));
    expect(found, 'README.md has an exact-release command').toBeDefined();
    const command = atOrigin(found?.command ?? '', origin.url).replace(EXACT, '#v0.1.0');

    const run = shell(command, project, npm.env);

    expect(run.status, run.stderr).toBe(0);
    expect(installed(project)).toBe('0.1.0');
  });
});

describe('Install guide: npm settings', { timeout: 120_000 }, () => {
  it('007-S02-T2.6 «Install on npm 12»', () => {
    // Test 007-S02-T2.6 «Install on npm 12»: in the install step and in the «Update» section, the `.npmrc` command comes before `npm install`; `npm install-scripts approve` and `npm rebuild` appear nowhere.
    npmrcCommand();

    for (const [place, part] of Object.entries(guideParts())) {
      const commands = commandsOf(part);
      const setting = commands.findIndex(isNpmrcCommand);
      const install = commands.findIndex(isInstall);
      expect(setting, `${place}: the \`.npmrc\` command`).toBeGreaterThanOrEqual(0);
      expect(install, `${place}: \`npm install\` comes after it`).toBeGreaterThan(setting);
    }
    expect(document('INSTALL.md')).not.toMatch(/npm(\.cmd)? (install-scripts|rebuild)/);
  });

  it('007-S02-T2.7 «Existing npm settings»', () => {
    // Test 007-S02-T2.7 «Existing npm settings»: exit 0 in each shell; the file is the old text plus the line `allow-git=root`.
    const command = npmrcCommand();
    const old = 'save-exact=true\nfund=false\n';

    for (const { name, run } of shells()) {
      const project = projectWith(old);
      const result = run(command, project.folder);
      expect(result.status, `${name}\n${result.stderr}`).toBe(0);
      const now = readFileSync(project.npmrc, 'utf8');
      expect(now.slice(0, old.length), name).toBe(old);
      expect(now.slice(old.length), name).toMatch(/^allow-git=root(\r?\n)?$/);
    }
  });

  it('007-S02-T2.8 «Existing npm settings»', () => {
    // Test 007-S02-T2.8 «Existing npm settings»: the old bytes are kept as the start of the file, and `allow-git=root` is on its own line.
    const command = npmrcCommand();
    const cases = [
      { old: 'save-exact=true', added: /^\r?\nallow-git=root(\r?\n)?$/ },
      { old: 'save-exact=true\r\nfund=false\r\n', added: /^allow-git=root(\r?\n)?$/ },
    ];

    for (const { old, added } of cases) {
      const project = projectWith(old);
      succeeds(command, project.folder);
      const now = readFileSync(project.npmrc);
      const start = Buffer.from(old);
      expect(now.subarray(0, start.length).toString('utf8'), JSON.stringify(old)).toBe(old);
      expect(now.subarray(start.length).toString('utf8'), JSON.stringify(old)).toMatch(added);
    }
  });

  it('007-S02-T2.9 «Existing npm settings»', () => {
    // Test 007-S02-T2.9 «Existing npm settings»: both comments stay, and the line `allow-git=root` is added.
    const command = npmrcCommand();
    const old = '# allow-git=none\n; allow-git=all\n';
    const project = projectWith(old);

    succeeds(command, project.folder);

    const now = readFileSync(project.npmrc, 'utf8');
    expect(now.slice(0, old.length)).toBe(old);
    expect(now.slice(old.length)).toMatch(/^allow-git=root(\r?\n)?$/);
  });

  it('007-S02-T2.10 «Existing npm settings»', () => {
    // Test 007-S02-T2.10 «Existing npm settings»: exit 0 both times; the file holds the line `allow-git=root` exactly once.
    const command = npmrcCommand();
    const project = projectWith();

    succeeds(command, project.folder);
    succeeds(command, project.folder);

    const lines = readFileSync(project.npmrc, 'utf8').split(/\r?\n/);
    expect(lines.filter((line) => line !== '')).toEqual(['allow-git=root']);
  });

  it('007-S02-T2.11 «Git packages already allowed»', () => {
    // Test 007-S02-T2.11 «Git packages already allowed»: exit 0; the file is byte-identical for `allow-git=root`, `allow-git=all`, and `allow-git = all`.
    const command = npmrcCommand();

    for (const setting of ['allow-git=root', 'allow-git=all', 'allow-git = all']) {
      const old = `save-exact=true\n${setting}`;
      const project = projectWith(old);
      succeeds(command, project.folder);
      expect(readFileSync(project.npmrc).toString('base64'), setting).toBe(Buffer.from(old).toString('base64'));
    }
  });

  it('007-S02-T2.12 «Git packages blocked on purpose»', () => {
    // Test 007-S02-T2.12 «Git packages blocked on purpose»: exit 0; the file is byte-identical.
    const command = npmrcCommand();
    const old = 'save-exact=true\nallow-git=none\n';
    const project = projectWith(old);

    succeeds(command, project.folder);

    expect(readFileSync(project.npmrc).toString('base64')).toBe(Buffer.from(old).toString('base64'));
  });

  it('007-S02-T2.13 «Git packages blocked on purpose»', () => {
    // Test 007-S02-T2.13 «Git packages blocked on purpose»: in the install step, before its `npm install` command, one paragraph or list item names `allow-git=none` and tells the agent to ask the user before changing it.
    const { install } = guideParts();
    const block = blocksOf(install).find(({ body }) => body.split('\n').some((line) => isInstall(line.trim())));
    expect(block, 'INSTALL.md has an `npm install` command').toBeDefined();
    const before = install.slice(0, block?.at ?? 0);
    const step = before.slice(Math.max(before.lastIndexOf('\n## '), 0));
    const prose = step.replace(/^[ \t]*```[\s\S]*?^[ \t]*```[ \t]*$/gm, '');
    const chunks = prose
      .split(/\n[ \t]*\n|\n(?=[ \t]*(?:[-*]|\d+\.) )/)
      .map((chunk) => chunk.replace(/\s+/g, ' '))
      .filter((chunk) => chunk.includes('allow-git=none'));

    expect(chunks, 'the install step names `allow-git=none`').not.toEqual([]);
    const tells = chunks.filter((chunk) => /ask the user/i.test(chunk) && /\bbefore\b/i.test(chunk) && /chang/i.test(chunk));
    expect(tells, chunks.join('\n')).not.toEqual([]);
  });
});
