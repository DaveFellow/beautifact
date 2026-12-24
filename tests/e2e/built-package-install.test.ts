import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { localRegistry } from '../support/npm-env.js';
import { copyRepository, isolatedEnv, jsonFile, REPO, runNode, tempFolder } from '../support/package-repo.js';
import { Origin } from '../support/release-remote.js';
import { buildBfCommand, type BuiltCommand } from './support/bf-command.js';

let built: BuiltCommand;

beforeAll(() => {
  built = buildBfCommand();
}, 120_000);

afterAll(() => {
  built.dispose();
});

/** A registry address on this machine where nothing listens. */
async function closedRegistry(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  await new Promise((resolve) => server.close(resolve));
  if (address === null || typeof address === 'string') throw new Error('No free port.');
  return `http://127.0.0.1:${address.port}/`;
}

/** `env` for npm: an empty cache, no user or global settings, and a registry that cannot be reached. */
async function npmEnv(env: NodeJS.ProcessEnv): Promise<NodeJS.ProcessEnv> {
  const folder = tempFolder('bf-npm-');
  writeFileSync(join(folder, 'userrc'), '');
  writeFileSync(join(folder, 'globalrc'), '');
  return {
    ...env,
    npm_config_cache: join(folder, 'cache'),
    npm_config_userconfig: join(folder, 'userrc'),
    npm_config_globalconfig: join(folder, 'globalrc'),
    npm_config_registry: await closedRegistry(),
    npm_config_fetch_retries: '0',
    npm_config_audit: 'false',
    npm_config_fund: 'false',
    npm_config_update_notifier: 'false',
  };
}

/** Runs a command line in `cwd` through the shell, which finds `npm` and `npx` on every system. */
function shell(command: string, cwd: string, env: NodeJS.ProcessEnv) {
  const run = spawnSync(command, { cwd, env, shell: true, encoding: 'utf8', timeout: 180_000 });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** The file names in a `.tgz`. */
function tarNames(path: string): string[] {
  const data = gunzipSync(readFileSync(path));
  const text = (start: number, end: number): string => data.toString('utf8', start, end).split('\0')[0] ?? '';
  const names: string[] = [];
  for (let at = 0; at + 512 <= data.length && text(at, at + 100) !== ''; ) {
    const prefix = text(at + 345, at + 500);
    names.push(prefix === '' ? text(at, at + 100) : `${prefix}/${text(at, at + 100)}`);
    at += 512 + Math.ceil(Number.parseInt(text(at + 124, at + 136).trim() || '0', 8) / 512) * 512;
  }
  return names;
}

describe('Install of the built package', { timeout: 300_000 }, () => {
  it('008-S01-T2.2 «Nothing to build or download»', async () => {
    // Test 008-S01-T2.2 «Nothing to build or download»: exit 0; the lockfile lists exactly `beautifact`, `parse5` at `8.1.1`, and `entities`, none with `hasInstallScript`; `bf init`, then `bf legend`, exit 0 and list `req`.
    const copy = copyRepository(built);
    const folder = join(tempFolder('bf-built-'), 'package');
    const build = runNode(copy, ['scripts/build-package.mjs', folder]);
    expect(build.status, build.stderr).toBe(0);
    const origin = new Origin();
    const release = origin.release(folder);
    expect(release.status, release.stderr).toBe(0);
    const project = tempFolder('bf-project-');
    // A build script of the package would run here, and would fail without the development tools.
    const env = { ...(await npmEnv(origin.env)), npm_config_registry: await localRegistry(), npm_config_ignore_scripts: 'false' };

    const install = shell(`npm install --allow-git=root "git+${origin.url}#dist"`, project, env);

    expect(install.status, install.stderr).toBe(0);
    const lock = jsonFile(join(project, 'package-lock.json'));
    const packages = (lock?.['packages'] ?? {}) as Record<string, { version?: string; hasInstallScript?: boolean }>;
    const added = Object.keys(packages)
      .filter((name) => name !== '')
      .sort();
    expect(added).toEqual(['node_modules/beautifact', 'node_modules/entities', 'node_modules/parse5']);
    expect(packages['node_modules/parse5']?.version).toBe('8.1.1');
    expect(added.filter((name) => packages[name]?.hasInstallScript === true)).toEqual([]);
    // Without a project config, `bf legend` only reports that it is missing. `bf init` writes it from the package.
    const init = shell('npx --no-install bf init --framework none --mode auto --agents claude --yes', project, env);
    expect(init.status, init.stderr).toBe(0);
    const legend = shell('npx --no-install bf legend', project, env);
    expect(legend.status, legend.stderr).toBe(0);
    expect(legend.stdout).toMatch(/\breq\b/);
  });

  it('008-S01-T2.3 «Source install still works»', async () => {
    // Test 008-S01-T2.3 «Source install still works»: exit 0; the tarball holds `package/dist/bin.js`.
    const copy = copyRepository();
    const modules = join(copy, 'node_modules');
    symlinkSync(join(REPO, 'node_modules'), modules, 'junction');
    // Removes the link itself first, so removing the copy can never reach the real packages.
    onTestFinished(() => {
      unlinkSync(modules);
    });
    const out = tempFolder('bf-tarball-');
    const env = await npmEnv(isolatedEnv());

    const pack = shell(`npm pack --ignore-scripts=false --pack-destination "${out}"`, copy, env);

    expect(pack.status, pack.stderr).toBe(0);
    const tarballs = readdirSync(out).filter((name) => name.endsWith('.tgz'));
    expect(tarballs).toHaveLength(1);
    expect(tarNames(join(out, tarballs[0] ?? ''))).toContain('package/dist/bin.js');
  });
});
