// Releases the built package in a folder to the `dist` branch of `origin`, with the tag `v<version>`. Releases nothing
// when that version is already the newest one. Run it from a checkout of the repository.
// Usage: node scripts/release.mjs <package folder>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';

const BRANCH = 'refs/heads/dist';
const AUTHOR = 'github-actions[bot]';
const EMAIL = '41898282+github-actions[bot]@users.noreply.github.com';
/** Only `X.Y.Z` is released. */
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

const identity = {
  GIT_AUTHOR_NAME: AUTHOR,
  GIT_AUTHOR_EMAIL: EMAIL,
  GIT_COMMITTER_NAME: AUTHOR,
  GIT_COMMITTER_EMAIL: EMAIL,
};

/** Runs git without a shell, and returns what it prints. */
function git(args, { input, env } = {}) {
  return execFileSync('git', args, {
    input,
    env: { ...process.env, ...identity, ...env },
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'inherit'],
  }).trim();
}

/** The refs of `origin` that match `pattern`: ref name → object. */
function remoteRefs(pattern) {
  const lines = git(['ls-remote', '--refs', 'origin', pattern]).split('\n');
  return new Map(lines.filter(Boolean).map((line) => line.split('\t').reverse()));
}

/** Compares two `X.Y.Z` versions by number. */
function compare(left, right) {
  const other = right.split('.');
  for (const [index, part] of left.split('.').entries()) {
    const difference = Number(part) - Number(other[index]);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** The newest released version, or `undefined`. A tag that is not `vX.Y.Z` is not a release. */
function newestRelease() {
  return [...remoteRefs('refs/tags/v*').keys()]
    .map((ref) => ref.slice('refs/tags/v'.length))
    .filter((version) => VERSION.test(version))
    .sort(compare)
    .at(-1);
}

/** Writes a tree with exactly the files of `folder`, byte for byte, and returns its id. */
function writeTree(folder) {
  // `--stdin` skips every filter, so no line-ending setting can change a file. No ignore rule applies either.
  const entries = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const file = join(entry.parentPath, entry.name);
      const blob = git(['hash-object', '-w', '--stdin'], { input: readFileSync(file) });
      return `100644 ${blob}\t${relative(folder, file).split(sep).join('/')}\0`;
    });
  // A temporary index leaves the index of the checkout alone.
  const scratch = mkdtempSync(join(tmpdir(), 'beautifact-release-'));
  try {
    const env = { GIT_INDEX_FILE: join(scratch, 'index') };
    git(['update-index', '-z', '--index-info'], { input: entries.join(''), env });
    return git(['write-tree'], { env });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function release(folder) {
  if (!folder) throw new Error('Name the package folder to release.');
  const { version } = JSON.parse(readFileSync(join(resolve(folder), 'package.json'), 'utf8'));
  if (typeof version !== 'string' || !VERSION.test(version)) {
    throw new Error(`The version ${JSON.stringify(version)} is not of the form X.Y.Z, so nothing is released.`);
  }

  const newest = newestRelease();
  if (newest !== undefined) {
    const order = compare(version, newest);
    if (order === 0) {
      console.log(`Version ${version} is already released.`);
      return;
    }
    if (order < 0) throw new Error(`Version ${version} is lower than the released version ${newest}.`);
  }

  const parent = remoteRefs(BRANCH).get(BRANCH);
  if (parent !== undefined) git(['fetch', '--quiet', '--no-tags', 'origin', BRANCH]);
  const parents = parent === undefined ? [] : ['-p', parent];
  const commit = git(['commit-tree', writeTree(resolve(folder)), ...parents, '-m', `Release v${version}`]);
  // Both refs or neither. Without force, git refuses to move a tag or to drop a commit of `dist`.
  git(['push', '--atomic', 'origin', `${commit}:${BRANCH}`, `${commit}:refs/tags/v${version}`]);
  console.log(`Released ${version}.`);
}

try {
  release(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
