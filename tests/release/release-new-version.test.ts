import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { filesUnder, jsonFile, REPO } from '../support/package-repo.js';
import { makePackage, Origin, smallPackage } from '../support/release-remote.js';

/** The files of a package folder: path → bytes in base64. */
function packageBytes(folder: string): Record<string, string> {
  return Object.fromEntries(filesUnder(folder).map((path) => [path, readFileSync(join(folder, path)).toString('base64')]));
}

describe('Release on a new version', { timeout: 120_000 }, () => {
  it('007-S01-T2.1 «First release»', () => {
    // Test 007-S01-T2.1 «First release»: exit 0; `dist` and `v0.1.0` are the same commit; its files are byte-identical to the package, `dist/` included, and nothing else; `master` is unchanged.
    const origin = new Origin('[core]\n\tautocrlf = true\n');
    const master = origin.refs()['refs/heads/master'];
    const folder = makePackage('0.1.0');

    const run = origin.release(folder);

    expect(run.status, run.stderr).toBe(0);
    const refs = origin.refs();
    const released = refs['refs/tags/v0.1.0'];
    expect(released, 'tag v0.1.0').toBeDefined();
    expect(refs['refs/heads/dist']).toBe(released);
    expect(origin.files(released ?? '')).toEqual(packageBytes(folder));
    expect(refs['refs/heads/master']).toBe(master);
  });

  it('007-S01-T2.2 «First release»', () => {
    // Test 007-S01-T2.2 «First release»: `package.json`, the lockfile's `version`, and its `packages[""].version` are equal, and are `0.1.0` or higher.
    const manifest = jsonFile(join(REPO, 'package.json'));
    const lock = jsonFile(join(REPO, 'package-lock.json'));
    const version = String(manifest?.['version']);
    const packages = lock?.['packages'] as Record<string, { version?: string }> | undefined;

    expect({ lock: lock?.['version'], root: packages?.['']?.version }).toEqual({ lock: version, root: version });
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(version.localeCompare('0.1.0', 'en', { numeric: true }), `version ${version}`).toBeGreaterThanOrEqual(0);
  });

  it('007-S01-T2.3 «Next release»', () => {
    // Test 007-S01-T2.3 «Next release»: exit 0; `dist` and `v0.2.0` are one new commit whose parent is the old one; its files are exactly the new package; `v0.1.0` still points to the old commit.
    const origin = new Origin();
    const old = origin.publish('0.1.0', { ...smallPackage('0.1.0'), 'themes/default/dropped.html': '<i>old</i>\n' });
    const folder = makePackage('0.2.0', { ...smallPackage('0.2.0'), 'dist/added.js': 'export const added = true;\n' });

    const run = origin.release(folder, ['--depth', '1', '--no-tags', '--single-branch', '--branch', 'master']);

    expect(run.status, run.stderr).toBe(0);
    const refs = origin.refs();
    const released = refs['refs/tags/v0.2.0'];
    expect(released, 'tag v0.2.0').toBeDefined();
    expect(refs['refs/heads/dist']).toBe(released);
    expect(origin.parents(released ?? '')).toEqual([old]);
    expect(origin.files(released ?? '')).toEqual(packageBytes(folder));
    expect(refs['refs/tags/v0.1.0']).toBe(old);
  });

  it('007-S01-T2.4 «Version compared by number»', () => {
    // Test 007-S01-T2.4 «Version compared by number»: exit 0; `dist` and `v0.10.0` point to the same new commit.
    const origin = new Origin();
    const old = origin.publish('0.9.0');

    const run = origin.release(makePackage('0.10.0'));

    expect(run.status, run.stderr).toBe(0);
    const refs = origin.refs();
    const released = refs['refs/tags/v0.10.0'];
    expect(released, 'tag v0.10.0').toBeDefined();
    expect(released).not.toBe(old);
    expect(refs['refs/heads/dist']).toBe(released);
  });

  it('007-S01-T2.5 «Version compared by number»', () => {
    // Test 007-S01-T2.5 «Version compared by number»: exit 0; `v0.2.0` is added; `vnext` and `v9.0.0-rc.1` do not change.
    const origin = new Origin();
    origin.publish('0.1.0');
    origin.tag('vnext');
    origin.tag('v9.0.0-rc.1');
    const before = origin.refs();

    const run = origin.release(makePackage('0.2.0'));

    expect(run.status, run.stderr).toBe(0);
    const refs = origin.refs();
    expect(refs['refs/tags/v0.2.0'], 'tag v0.2.0').toBeDefined();
    expect(refs['refs/tags/vnext']).toBe(before['refs/tags/vnext']);
    expect(refs['refs/tags/v9.0.0-rc.1']).toBe(before['refs/tags/v9.0.0-rc.1']);
  });

  it('007-S01-T2.6 «Same version»', () => {
    // Test 007-S01-T2.6 «Same version»: exit 0; refs are unchanged.
    const origin = new Origin();
    origin.publish('0.1.0');
    const before = origin.refs();
    const folder = makePackage('0.1.0', { ...smallPackage('0.1.0'), 'dist/bin.js': 'console.log("changed");\n' });

    const run = origin.release(folder, ['--no-tags']);

    expect(run.status, run.stderr).toBe(0);
    expect(origin.refs()).toEqual(before);
  });
});
