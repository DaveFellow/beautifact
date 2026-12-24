import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkInstall } from '../support/check-install.js';
import { localRegistry, npmSettings } from '../support/npm-env.js';
import { copyRepository, isolatedEnv, runNode, tempFolder } from '../support/package-repo.js';
import { buildBfCommand, type BuiltCommand } from './support/bf-command.js';

let built: BuiltCommand;

beforeAll(() => {
  built = buildBfCommand();
}, 120_000);

afterAll(() => {
  built.dispose();
});

describe('Install check of the built package', { timeout: 600_000 }, () => {
  it('007-S02-T2.5 «Install on npm 12»', async () => {
    // Test 007-S02-T2.5 «Install on npm 12»: exit 0; stdout shows the `.npmrc` command, then `npm install --save-dev`, then `npm ci`, and at the end `The install works on`.
    const copy = copyRepository(built);
    const folder = join(tempFolder('bf-built-'), 'package');
    const build = runNode(copy, ['scripts/build-package.mjs', folder]);
    expect(build.status, build.stderr).toBe(0);
    // No git identity, and user settings that block git packages, as npm 12 does by default.
    const npm = await npmSettings(isolatedEnv(), await localRegistry());
    writeFileSync(npm.userrc, 'allow-git=none\n');

    const run = checkInstall(folder, npm.env);

    expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(0);
    const setting = run.stdout.search(/node -e [^\n]*allow-git/);
    const install = run.stdout.indexOf('npm install --save-dev');
    const clean = run.stdout.search(/\bnpm ci\b/);
    expect(setting, 'the `.npmrc` command is shown').toBeGreaterThanOrEqual(0);
    expect(install, '`npm install --save-dev` comes after it').toBeGreaterThan(setting);
    expect(run.stdout).toMatch(/npm install --save-dev [^\n]*git\+file:/);
    expect(clean, '`npm ci` comes after the install').toBeGreaterThan(install);
    expect(run.stdout.trimEnd().split(/\r?\n/).pop()).toMatch(/^The install works on /);
  });
});
