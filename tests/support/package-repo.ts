// Temporary copies of this repository, and processes that see no user settings. Test support only.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onTestFinished } from 'vitest';
import type { BuiltCommand, CommandRun } from '../e2e/support/bf-command.js';

/** The root of this repository. */
export const REPO = fileURLToPath(new URL('../../', import.meta.url));

/** What a repository copy holds. It has no `dist/` and no `node_modules/`. */
const COPIED = [
  'package.json',
  'package-lock.json',
  '.npmrc',
  'README.md',
  'LICENSE',
  'INSTALL.md',
  'tsconfig.json',
  'tsconfig.build.json',
  'src',
  'tests',
  'scripts',
  'themes',
];

/** A new temporary folder, removed when the test ends. */
export function tempFolder(prefix: string): string {
  // The native call also expands a short Windows name, such as RUNNER~1.
  const folder = realpathSync.native(mkdtempSync(join(tmpdir(), prefix)));
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  });
  return folder;
}

/** A temporary copy of this repository, with a stray root file. With `built`, its `dist/` is that command's. */
export function copyRepository(built?: BuiltCommand): string {
  const copy = tempFolder('bf-repo-');
  for (const path of COPIED) cpSync(join(REPO, path), join(copy, path), { recursive: true });
  writeFileSync(join(copy, 'stray.txt'), 'A file that is not part of the package.\n');
  if (built !== undefined) cpSync(dirname(built.bin), join(copy, 'dist'), { recursive: true });
  return copy;
}

/**
 * The environment of this run without any git or npm setting. Git reads only `config`, a file in a new folder, and may
 * not guess a user identity.
 */
export function isolatedEnv(config = ''): NodeJS.ProcessEnv {
  const file = join(tempFolder('bf-git-config-'), 'gitconfig');
  writeFileSync(file, `[user]\n\tuseConfigOnly = true\n${config}`);
  const kept = Object.entries(process.env).filter(([name]) => !/^(git_|npm_|email$)/i.test(name));
  return { ...Object.fromEntries(kept), GIT_CONFIG_GLOBAL: file, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' };
}

/** Runs `node <args…>` in `cwd`. */
export function runNode(cwd: string, args: string[], env: NodeJS.ProcessEnv = isolatedEnv()): CommandRun {
  const run = spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', timeout: 60_000 });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** Every file under `folder`, as sorted `/` paths relative to it. A missing folder holds none. */
export function filesUnder(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

/** The parsed JSON file, or `undefined` when it does not exist. */
export function jsonFile(path: string): Record<string, unknown> | undefined {
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>) : undefined;
}
