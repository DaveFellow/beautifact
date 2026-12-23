// Writes the built package of beautifact to a folder: the files that `npm pack` lists, with a `package.json` that needs
// no build. Run `npm run build` first.
// Usage: node scripts/build-package.mjs <folder>
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** With one of these, npm prepares a git package during the install, so the built package has neither. */
const DROPPED_KEYS = ['scripts', 'devDependencies'];

const root = join(import.meta.dirname, '..');

function build(folder) {
  if (!folder) throw new Error('Name the folder to write the package to.');
  const target = resolve(folder);
  // A file left from an earlier run would ship with the release.
  if (existsSync(target) && readdirSync(target).length > 0) throw new Error(`The folder is not empty: ${target}`);
  if (!existsSync(join(root, 'dist'))) throw new Error('There is no dist/ folder. Run `npm run build` first.');

  // npm is a .cmd file on Windows, which needs a shell. The command holds no input.
  const listed = execSync('npm pack --dry-run --json --ignore-scripts', {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  // The list is in an array, or under the package name.
  const [{ files }] = Object.values(JSON.parse(listed));

  for (const { path } of files) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    copyFileSync(join(root, path), join(target, path));
  }
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  for (const key of DROPPED_KEYS) delete manifest[key];
  writeFileSync(join(target, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Wrote the package of ${manifest.version} to ${target}`);
}

try {
  build(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
