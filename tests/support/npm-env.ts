// npm with no network and no settings of this user, and command lines run through the shell. Test support only.
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { onTestFinished } from 'vitest';
import type { CommandRun } from '../e2e/support/bf-command.js';
import { isolatedEnv, REPO, tempFolder } from './package-repo.js';

const REGISTRY_SERVER = fileURLToPath(new URL('./registry-server.mjs', import.meta.url));

/**
 * The address of a registry on this machine that serves only `parse5` and `entities`, from this repository's
 * `node_modules`. It runs in its own process, because `spawnSync` blocks this one, and ends when the test ends.
 */
export async function localRegistry(): Promise<string> {
  const work = tempFolder('bf-registry-');
  const args = [REGISTRY_SERVER, join(REPO, 'node_modules'), work];
  const server = spawn(process.execPath, args, { env: isolatedEnv(), stdio: ['pipe', 'pipe', 'inherit'] });
  onTestFinished(() => {
    server.kill();
  });
  return new Promise((resolve, reject) => {
    createInterface({ input: server.stdout }).once('line', resolve);
    server.once('error', reject);
    server.once('exit', (code) => reject(new Error(`The local registry ended with ${code}.`)));
  });
}

/** A registry address on this machine where nothing listens. */
async function closedRegistry(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  await new Promise((resolve) => server.close(resolve));
  if (address === null || typeof address === 'string') throw new Error('No free port.');
  return `http://127.0.0.1:${address.port}/`;
}

export interface NpmSettings {
  /** `env` for npm: an empty cache, empty user and global settings, and by default a registry that cannot be reached. */
  env: NodeJS.ProcessEnv;
  /** The user-level settings file. A test writes into it to change the user's settings. */
  userrc: string;
}

export async function npmSettings(env: NodeJS.ProcessEnv, registry?: string): Promise<NpmSettings> {
  const folder = tempFolder('bf-npm-');
  const userrc = join(folder, 'userrc');
  writeFileSync(userrc, '');
  writeFileSync(join(folder, 'globalrc'), '');
  return {
    userrc,
    env: {
      ...env,
      npm_config_cache: join(folder, 'cache'),
      npm_config_userconfig: userrc,
      npm_config_globalconfig: join(folder, 'globalrc'),
      npm_config_registry: registry ?? (await closedRegistry()),
      npm_config_fetch_retries: '0',
      npm_config_audit: 'false',
      npm_config_fund: 'false',
      npm_config_update_notifier: 'false',
    },
  };
}

/** Runs a command line in `cwd` through the system shell, which finds `npm` and `npx` on every system. */
export function shell(command: string, cwd: string, env: NodeJS.ProcessEnv): CommandRun {
  const run = spawnSync(command, { cwd, env, shell: true, encoding: 'utf8', timeout: 180_000 });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}
