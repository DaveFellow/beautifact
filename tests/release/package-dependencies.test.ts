import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildBfCommand, type BuiltCommand } from '../e2e/support/bf-command.js';
import { copyRepository, jsonFile, runNode, tempFolder } from '../support/package-repo.js';

let built: BuiltCommand;

beforeAll(() => {
  built = buildBfCommand();
}, 120_000);

afterAll(() => {
  built.dispose();
});

describe('Packages of the ready-built package', { timeout: 60_000 }, () => {
  it('008-S01-T2.1 «Package contents»', () => {
    // Test 008-S01-T2.1 «Package contents»: its `package.json` has `dependencies` equal to `{ "parse5": "8.1.1" }`; the package has no `node_modules` folder and no `bundleDependencies` key.
    const copy = copyRepository(built);
    const target = join(tempFolder('bf-built-'), 'package');

    const run = runNode(copy, ['scripts/build-package.mjs', target]);

    expect(run.status, run.stderr).toBe(0);
    const manifest = jsonFile(join(target, 'package.json')) ?? {};
    expect(manifest['dependencies']).toEqual({ parse5: '8.1.1' });
    expect(existsSync(join(target, 'node_modules'))).toBe(false);
    expect(Object.keys(manifest)).not.toContain('bundleDependencies');
    expect(Object.keys(manifest)).not.toContain('bundledDependencies');
  });
});
