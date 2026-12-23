import { describe, expect, it } from 'vitest';
import { checkInstall } from '../support/check-install.js';
import { npmSettings } from '../support/npm-env.js';
import { isolatedEnv } from '../support/package-repo.js';
import { makePackage, smallPackage } from '../support/release-remote.js';

describe('Install check of a broken package', { timeout: 600_000 }, () => {
  it('007-S02-T1.5 «Required check fails»', async () => {
    // Test 007-S02-T1.5 «Required check fails»: exit code is not 0. The failure is the broken tool, after the script installed the package folder from a git repository.
    const broken = "#!/usr/bin/env node\nthrow new Error('beautifact is broken on purpose');\n";
    const folder = makePackage('0.1.0', { ...smallPackage('0.1.0'), 'dist/bin.js': broken });
    const npm = await npmSettings(isolatedEnv());

    const run = checkInstall(folder, npm.env);

    expect(run.status, run.stdout).not.toBe(0);
    expect(run.status, 'the script ended by itself').not.toBeNull();
    expect(run.stdout).toMatch(/npm install --save-dev [^\n]*git\+file:/);
    expect(run.stdout + run.stderr).toContain('beautifact is broken on purpose');
  });
});
