import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildBfCommand, type BuiltCommand } from '../e2e/support/bf-command.js';
import { copyRepository, filesUnder, jsonFile, REPO, runNode, tempFolder } from '../support/package-repo.js';

let built: BuiltCommand;

beforeAll(() => {
  built = buildBfCommand();
}, 120_000);

afterAll(() => {
  built.dispose();
});

/** Runs `node scripts/build-package.mjs <target>` from `copy`, where `target` does not exist yet. */
function buildPackage(copy: string) {
  const target = join(tempFolder('bf-built-'), 'package');
  return { target, run: runNode(copy, ['scripts/build-package.mjs', target]) };
}

describe('Ready-built package', { timeout: 60_000 }, () => {
  it('007-S01-T1.1 «Package contents»', () => {
    // Test 007-S01-T1.1 «Package contents»: exit 0; top-level entries are exactly `dist`, `themes`, `package.json`, `README.md`, `LICENSE`; every file under them except `package.json` is byte-identical to its source, with none missing.
    const copy = copyRepository(built);

    const { target, run } = buildPackage(copy);

    expect(run.status, run.stderr).toBe(0);
    const entries = existsSync(target) ? readdirSync(target).sort() : [];
    expect(entries).toEqual(['LICENSE', 'README.md', 'dist', 'package.json', 'themes']);

    const sources = [
      'LICENSE',
      'README.md',
      ...filesUnder(join(copy, 'dist')).map((path) => `dist/${path}`),
      ...filesUnder(join(copy, 'themes')).map((path) => `themes/${path}`),
    ];
    expect(sources).toContain('dist/bin.js');
    expect(sources).toContain('themes/default/theme.html');
    expect(filesUnder(target)).toEqual([...sources, 'package.json'].sort());
    const changed = sources.filter((path) => !readFileSync(join(target, path)).equals(readFileSync(join(copy, path))));
    expect(changed).toEqual([]);
  });

  it('007-S01-T1.2 «Package contents»', () => {
    // Test 007-S01-T1.2 «Package contents»: no `scripts` key and no `devDependencies` key; `name`, `version`, `type`, `bin`, and `engines` equal the repository's values.
    const copy = copyRepository(built);
    const source = jsonFile(join(REPO, 'package.json')) ?? {};

    const { target, run } = buildPackage(copy);

    expect(run.status, run.stderr).toBe(0);
    const manifest = jsonFile(join(target, 'package.json'));
    expect(manifest, 'the built package.json').toBeDefined();
    expect(Object.keys(manifest ?? {})).not.toContain('scripts');
    expect(Object.keys(manifest ?? {})).not.toContain('devDependencies');
    const kept = ['name', 'version', 'type', 'bin', 'engines'];
    expect(kept.map((key) => [key, manifest?.[key]])).toEqual(kept.map((key) => [key, source[key]]));
  });

  it('007-S01-T1.3 «Package contents»', () => {
    // Test 007-S01-T1.3 «Package contents»: exit code is not 0, and stderr names `dist`.
    const copy = copyRepository();

    const { run } = buildPackage(copy);

    expect(run.status, run.stderr).not.toBe(0);
    expect(run.status).not.toBeNull();
    expect(run.stderr).toMatch(/\bdist\b/);
  });
});
