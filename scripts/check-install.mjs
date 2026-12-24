// Installs a built package in an empty project with the commands of INSTALL.md, then checks that a page builds and that
// `npm ci` works afterwards. The package goes into a temporary local git repository, so it is installed as from GitHub.
// Usage: node scripts/check-install.mjs <package folder>, with a folder that build-package.mjs wrote.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const folder = process.argv[2];
if (!folder) throw new Error('Name the package folder to install.');

const windows = process.platform === 'win32';
const guide = readFileSync(join(import.meta.dirname, '..', 'INSTALL.md'), 'utf8').replaceAll('\r\n', '\n');
const blocks = [...guide.matchAll(/^```(sh|powershell)\n([\s\S]*?)^```/gm)].map(([, language, text]) => ({ language, text }));

/** The first command block of the guide that holds `part`, in the language of this system when there are two. */
function step(part, language = 'sh') {
  const found = blocks.filter((block) => block.language === language && block.text.includes(part));
  if (found.length === 0) throw new Error(`INSTALL.md has no ${language} block with: ${part}`);
  return found[0].text;
}

/** A new temporary folder. The native call also expands a short Windows name, such as RUNNER~1. */
const temporary = (prefix) => realpathSync.native(mkdtempSync(join(tmpdir(), prefix)));

/** A git repository whose `dist` branch holds the files of the package folder, byte for byte. */
function packageRepository() {
  const repository = temporary('beautifact-dist-');
  cpSync(resolve(folder), repository, { recursive: true });
  // This machine may have no git identity, and its own settings must not change or leave out a file.
  const settings = ['user.name=beautifact', 'user.email=check@example.invalid', 'core.autocrlf=false', 'commit.gpgsign=false'];
  const git = (...args) => execFileSync('git', [...settings.flatMap((setting) => ['-c', setting]), ...args], { cwd: repository });
  git('init', '--quiet', '--initial-branch=dist');
  git('add', '--all', '--force');
  git('commit', '--quiet', '-m', 'Built package');
  return repository;
}

const source = `git+${pathToFileURL(packageRepository()).href}#dist`;
const project = temporary('beautifact-install-');

function run(command, input) {
  console.log(`\n$ ${command.trim()}`);
  const [shell, args] = windows
    ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', `${command}\nexit $LASTEXITCODE`]]
    : ['sh', ['-ec', command]];
  const result = spawnSync(shell, args, { cwd: project, encoding: 'utf8', input, timeout: 600_000 });
  const output = `${result.stdout}${result.stderr}`;
  console.log(output.trim());
  return { status: result.status, output };
}

function must(command, input) {
  const result = run(command, input);
  if (result.status !== 0) throw new Error(`The command failed with ${result.status}.`);
  return result.output;
}

/**
 * Runs a Claude Code hook as Claude Code does: without a shell, in its current folder `cwd`, with the project root in
 * its `args` and environment.
 */
function mustRunHook({ command, args }, cwd, input) {
  const filled = args.map((arg) => arg.replaceAll('${CLAUDE_PROJECT_DIR}', project));
  console.log(`\n$ ${[command, ...filled].join(' ')}`);
  const env = { ...process.env, CLAUDE_PROJECT_DIR: project };
  const result = spawnSync(command, filled, { cwd, env, encoding: 'utf8', input, timeout: 600_000 });
  console.log(`${result.stdout}${result.stderr}`.trim());
  if (result.status !== 0) throw new Error(`The hook failed with ${result.status}.`);
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`ok: ${message}`);
}

// The log then shows which npm ran the check.
must('npm --version');
must(step('allow-git'));
must(step('npm install --save-dev').replace(/git\+\S+/, () => `"${source}"`));
expect(run(step('bf legend')).output.includes('E-config'), 'bf runs after the install');
must(step('themes/webawesome', windows ? 'powershell' : 'sh'));
must(step('createConfig'));
must('npx --no-install bf init --agents claude,cursor --yes');
must(step('bf watch add'));

const config = JSON.parse(readFileSync(join(project, 'beautifact', 'config.json'), 'utf8'));
expect(config.theme === 'webawesome' && config.assets?.length === 2, 'the config has the theme and its assets');
expect(config.watch.includes('specs/**/*.md'), 'the config has the watch pattern');
expect(existsSync(join(project, '.claude/skills/beautifact/types/req.md')), 'the skill describes the theme');

mkdirSync(join(project, 'specs'));
const file = join(project, 'specs', 'login.md');
writeFileSync(file, '# Login\n<!-- bf:sec -->\n\n## Lockout\n<!-- bf:req $priority:must -->\n\nFive failed sign-ins lock the account.\n');
const settings = JSON.parse(readFileSync(join(project, '.claude', 'settings.json'), 'utf8'));
const hook = settings.hooks.PostToolUse[0].hooks[0];
// From a subfolder, so only the project root that the hook is given leads to the config and the pages.
const subfolder = join(project, 'specs');
mustRunHook(hook, subfolder, JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Write', cwd: subfolder, tool_input: { file_path: file } }));
const page = join(project, 'beautifact', 'docs', 'specs', 'login.html');
expect(existsSync(page) && readFileSync(page, 'utf8').includes('Five failed sign-ins'), 'the hook builds the page');

// A later clean install, as in the project's own CI, reads the same .npmrc.
must('npm ci');
must(step('bf legend'));
console.log(`\nThe install works on ${process.platform}.`);
