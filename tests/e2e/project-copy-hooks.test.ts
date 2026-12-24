import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshWith } from '../support/agents.js';
import { claudeCall, cursorEdit, runAsClaudeCode, writtenClaudeHook } from '../support/hook.js';
import { at, isRecord, makeRoot, readJson } from '../support/install.js';
import { OPENSPEC_WATCH, pagePathFor, Project, SHARED_CONFIG } from '../support/project.js';
import { buildBfCommand, runBf, type BuiltCommand, type CommandRun } from './support/bf-command.js';

/** A watched file that init does not see, so only the hook can build its page. */
const SOURCE = 'openspec/changes/001-demo/design.md';
const PAGE = pagePathFor(SOURCE);
const DESIGN = '## Context\n<!-- bf:sec d7p2 -->\nAccounts lock after 5 failed attempts.\n';

/** «A copy»: the whole built package, as `<folder>/node_modules/beautifact`. Returns its `dist/bin.js`. */
function installCopy(command: BuiltCommand, folder: Project): string {
  cpSync(dirname(dirname(command.bin)), folder.path('node_modules/beautifact'), { recursive: true });
  return folder.path('node_modules/beautifact/dist/bin.js');
}

/**
 * The environment of a plain shell: no `npm_` setting of the test run, no `CLAUDE_PROJECT_DIR`, and no `node_modules`
 * folder on `PATH`.
 * `first` folders lead `PATH`, before the folder of this `node`.
 */
function shellEnv(first: string[] = [], extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  let path = '';
  for (const [name, value] of Object.entries(process.env)) {
    if (name.toLowerCase() === 'path') path = value ?? '';
    else if (!name.toLowerCase().startsWith('npm_') && name.toUpperCase() !== 'CLAUDE_PROJECT_DIR') env[name] = value;
  }
  const kept = path.split(delimiter).filter((entry) => !entry.includes('node_modules'));
  return { ...env, PATH: [...first, dirname(process.execPath), ...kept].join(delimiter), ...extra };
}

/** Runs `line` through the system shell from `cwd`, with `input` on stdin. */
function runShell(line: string, cwd: string, input: string, env: NodeJS.ProcessEnv): CommandRun {
  const run = spawnSync(line, { cwd, env, input, shell: true, encoding: 'utf8', timeout: 30_000 });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** A global `bf` under the npm global prefix `prefix` that writes `marker`. Returns the folder that goes on `PATH`. */
function installGlobalBf(prefix: Project, marker: string): string {
  const windows = process.platform === 'win32';
  const modules = windows ? 'node_modules' : 'lib/node_modules';
  prefix.write(`${modules}/bf/package.json`, '{ "name": "bf", "version": "1.0.0", "bin": { "bf": "cli.js" } }\n');
  prefix.write(`${modules}/bf/cli.js`, `#!/usr/bin/env node\nrequire('node:fs').writeFileSync(${JSON.stringify(marker)}, 'ran');\n`);
  const bin = windows ? prefix.root : prefix.path('bin');
  const script = windows ? 'bf' : 'bin/bf';
  prefix.write(script, `#!/bin/sh\nexec node "${prefix.path(`${modules}/bf/cli.js`).replaceAll('\\', '/')}" "$@"\n`);
  chmodSync(prefix.path(script), 0o755);
  // Windows gets the shim `cmd` runs beside the extensionless one, as npm lays them out; `npx` looks for the latter.
  if (windows) prefix.write('bf.cmd', '@node "%~dp0node_modules\\bf\\cli.js" %*\r\n');
  return bin;
}

describe('Project copy in hooks, built', () => {
  let command: BuiltCommand;

  beforeAll(() => {
    command = buildBfCommand();
  }, 120_000);

  afterAll(() => {
    command.dispose();
  });

  it('008-S10-T4.2 «Global command is not used»', () => {
    // Test 008-S10-T4.2 «Global command is not used»: The command holds no `npx`; the marker file of the global `bf` does not exist, and no page is written.
    const { parent, root } = makeRoot();
    const copy = installCopy(command, root);
    const prefix = new Project(parent.path('global'), SHARED_CONFIG);
    const bin = installGlobalBf(prefix, parent.path('global-bf-ran'));
    const env = shellEnv([bin], { npm_config_prefix: prefix.root });
    expect(runShell('bf hook', root.root, '', env).status, 'the fake global bf runs from PATH').toBe(0);
    expect(parent.text('global-bf-ran'), 'the fake global bf writes its marker').toBe('ran');
    parent.remove('global-bf-ran');

    const init = runBf({ ...command, bin: copy }, root.root, freshWith('claude'));
    const hook = writtenClaudeHook(root);
    rmSync(join(root.root, 'node_modules', 'beautifact'), { recursive: true, force: true });
    root.write(SOURCE, DESIGN);

    expect(init.status, 'init exit code').toBe(0);
    expect(hook.command, 'the written hook command').not.toBe('');
    expect([hook.command, ...hook.args].join(' '), 'the written hook').not.toContain('npx');
    const run = runAsClaudeCode(hook, root, root.root, claudeCall(root.path(SOURCE)), env);
    expect(run.status, 'the hook program started').not.toBeNull();
    expect(parent.bytes('global-bf-ran'), 'the marker of the global bf').toBeUndefined();
    expect(root.bytes(PAGE), PAGE).toBeUndefined();
  }, 60_000);

  it('008-S10-T4.6 «Hook run from a subfolder»', () => {
    // Test 008-S10-T4.6 «Hook run from a subfolder»: Init and the hook exit 0, the hook prints nothing, the page is in `<root>/beautifact/`, and `<root>/packages/app/beautifact` does not exist.
    const { root } = makeRoot();
    const copy = installCopy(command, root);
    mkdirSync(root.path('packages/app'), { recursive: true });

    const init = runBf({ ...command, bin: copy }, root.root, freshWith('claude'));
    root.write(SOURCE, DESIGN);

    expect(init.status, 'init exit code').toBe(0);
    expect(root.bytes(PAGE), `${PAGE} before the hook`).toBeUndefined();
    const call = claudeCall(root.path(SOURCE));
    const run = runAsClaudeCode(writtenClaudeHook(root), root, root.path('packages/app'), call, shellEnv());
    expect(run.status, 'hook exit code').toBe(0);
    expect(run.stdout, 'hook stdout').toBe('');
    expect(run.stderr, 'hook stderr').toBe('');
    expect(root.bytes(PAGE), `${PAGE} after the hook`).toBeDefined();
    expect(existsSync(root.path('packages/app/beautifact')), '<root>/packages/app/beautifact').toBe(false);
  }, 60_000);

  it('008-S10-T4.10 «Configured folder»', () => {
    // Test 008-S10-T4.10 «Configured folder»: Both inits and both hooks exit 0, the hooks print nothing, and each hook writes the page, starting with no page there.
    const { parent, root } = makeRoot();
    const shared = new Project(parent.path('shared tools'), SHARED_CONFIG);
    const copy = installCopy(command, shared);
    const config = { framework: 'openspec', mode: 'auto', watch: OPENSPEC_WATCH, installDir: '../shared tools' };
    root.write('beautifact/config.json', `${JSON.stringify(config, null, 2)}\n`);

    const relative = runBf({ ...command, bin: copy }, root.root, freshWith('claude,cursor'));

    expect(relative.status, 'init exit code, relative installDir').toBe(0);
    const edits = at(readJson(root, '.cursor/hooks.json'), 'hooks', 'afterFileEdit');
    const first: unknown = Array.isArray(edits) ? edits[0] : undefined;
    const line = isRecord(first) && typeof first.command === 'string' ? first.command : '';
    expect(line, 'the written Cursor hook').not.toBe('');
    root.write(SOURCE, DESIGN);
    expect(root.bytes(PAGE), `${PAGE} before the Cursor hook`).toBeUndefined();
    const cursor = runShell(line, root.root, cursorEdit(root.path(SOURCE)), shellEnv());
    expect(cursor.status, 'Cursor hook exit code').toBe(0);
    expect(cursor.stdout, 'Cursor hook stdout').toBe('');
    expect(cursor.stderr, 'Cursor hook stderr').toBe('');
    expect(root.bytes(PAGE), `${PAGE} after the Cursor hook`).toBeDefined();

    const saved = readJson(root, 'beautifact/config.json');
    expect(isRecord(saved), 'the saved config').toBe(true);
    const absoluteConfig = { ...(isRecord(saved) ? saved : {}), installDir: shared.root };
    root.write('beautifact/config.json', `${JSON.stringify(absoluteConfig, null, 2)}\n`);

    const absolute = runBf({ ...command, bin: copy }, root.root, freshWith('claude,cursor'));

    expect(absolute.status, 'init exit code, absolute installDir').toBe(0);
    root.remove(PAGE);
    expect(root.bytes(PAGE), `${PAGE} before the Claude hook`).toBeUndefined();
    const run = runAsClaudeCode(writtenClaudeHook(root), root, root.root, claudeCall(root.path(SOURCE)), shellEnv());
    expect(run.status, 'Claude hook exit code').toBe(0);
    expect(run.stdout, 'Claude hook stdout').toBe('');
    expect(run.stderr, 'Claude hook stderr').toBe('');
    expect(root.bytes(PAGE), `${PAGE} after the Claude hook`).toBeDefined();
  }, 60_000);
});
