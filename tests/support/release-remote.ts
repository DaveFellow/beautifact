// A temporary bare `origin`, fake packages, and runs of `scripts/release.mjs` from fresh clones. Test support only.
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect } from 'vitest';
import type { CommandRun } from '../e2e/support/bf-command.js';
import { isolatedEnv, REPO, runNode, tempFolder } from './package-repo.js';

/** The files of a package besides `package.json`: path → content. */
export type PackageFiles = Record<string, string>;

const writeFiles = (folder: string, files: PackageFiles): void => {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content);
  }
};

/** A small package of one version. Its contents name the version, so two versions differ. */
export function smallPackage(version: string): PackageFiles {
  return {
    'dist/bin.js': `#!/usr/bin/env node\nconsole.log(${JSON.stringify(version)});\n`,
    'themes/default/theme.html': `<main>\r\n${version}\r\n</main>\r\n`,
    'README.md': `# beautifact ${JSON.stringify(version)}\r\n`,
    LICENSE: 'MIT\n',
  };
}

/** A new package folder of `version`, holding `package.json` and `files`. */
export function makePackage(version: string, files: PackageFiles = smallPackage(version)): string {
  const folder = tempFolder('bf-package-');
  const manifest = { name: 'beautifact', version, type: 'module', bin: { bf: 'dist/bin.js' }, engines: { node: '>=22' } };
  writeFiles(folder, { ...files, 'package.json': `${JSON.stringify(manifest, null, 2)}\n` });
  return folder;
}

export class Origin {
  readonly env: NodeJS.ProcessEnv;
  readonly url: string;
  private readonly base: string;
  private readonly bare: string;
  private clones = 0;

  /** `origin` has `master` only. It holds `scripts/`, and its `.gitignore` lists `dist/`. */
  constructor(config = '') {
    this.env = isolatedEnv(config);
    this.base = tempFolder('bf-origin-');
    this.bare = join(this.base, 'origin.git');
    this.url = pathToFileURL(this.bare).href;
    this.git(this.base, 'init', '--quiet', '--bare', '--initial-branch=master', this.bare);
    const seed = join(this.base, 'seed');
    this.git(this.base, 'init', '--quiet', '--initial-branch=master', seed);
    cpSync(join(REPO, 'scripts'), join(seed, 'scripts'), { recursive: true });
    // The root version differs from every package, so only the package folder can name the release.
    writeFiles(seed, { '.gitignore': 'dist/\n', 'package.json': '{ "version": "0.0.0", "type": "module" }\n' });
    this.git(seed, 'add', '--all');
    this.git(seed, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--quiet', '-m', 'Source');
    this.git(seed, 'push', '--quiet', this.url, 'master');
  }

  private git(cwd: string, ...args: string[]): string {
    return execFileSync('git', args, { cwd, env: this.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  }

  /** Every branch and tag of `origin`: ref name → peeled commit. */
  refs(): Record<string, string> {
    const format = '--format=%(refname)%09%(objectname)%09%(*objectname)';
    const lines = this.git(this.bare, 'for-each-ref', format, 'refs/heads', 'refs/tags').split('\n');
    return Object.fromEntries(
      lines
        .filter((line) => line !== '')
        .map((line) => {
          const [name = '', object = '', peeled = ''] = line.split('\t');
          return [name, peeled === '' ? object : peeled];
        }),
    );
  }

  /** The parents of `commit`. */
  parents(commit: string): string[] {
    return this.git(this.bare, 'rev-list', '--parents', '-n', '1', commit).trim().split(' ').slice(1);
  }

  /** The files of `commit`: path → bytes in base64. */
  files(commit: string): Record<string, string> {
    const paths = this.git(this.bare, 'ls-tree', '-r', '-z', '--name-only', commit)
      .split('\0')
      .filter((path) => path !== '');
    return Object.fromEntries(
      paths.map((path) => {
        const bytes = execFileSync('git', ['cat-file', 'blob', `${commit}:${path}`], { cwd: this.bare, env: this.env });
        return [path, bytes.toString('base64')];
      }),
    );
  }

  /** Adds a tag in `origin` that the release script did not make. */
  tag(name: string, target = 'refs/heads/master'): void {
    this.git(this.bare, 'tag', name, target);
  }

  /** Makes `origin` refuse every change of `ref`, and no other ref. */
  refuse(ref: string): void {
    const hook = join(this.bare, 'hooks', 'update');
    mkdirSync(dirname(hook), { recursive: true });
    writeFileSync(hook, `#!/bin/sh\nif [ "$1" = "${ref}" ]; then\n  echo "refused $1" >&2\n  exit 1\nfi\n`);
    chmodSync(hook, 0o755);
  }

  /** Runs `node scripts/release.mjs <folder>` from a fresh clone, made with `cloneArgs`. */
  release(folder: string, cloneArgs: string[] = []): CommandRun {
    this.clones += 1;
    const clone = join(this.base, `clone-${this.clones}`);
    this.git(this.base, 'clone', '--quiet', ...cloneArgs, this.url, clone);
    return runNode(clone, ['scripts/release.mjs', folder], this.env);
  }

  /** Releases `version` as test setup, and returns its commit. */
  publish(version: string, files: PackageFiles = smallPackage(version)): string {
    const run = this.release(makePackage(version, files));
    expect(run.status, `setup: release ${version}\n${run.stderr}`).toBe(0);
    const refs = this.refs();
    const commit = refs[`refs/tags/v${version}`];
    expect(commit, `setup: tag v${version}`).toBeDefined();
    expect(refs['refs/heads/dist'], `setup: dist after ${version}`).toBe(commit);
    return commit ?? '';
  }
}
