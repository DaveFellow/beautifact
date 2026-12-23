# Test plan · Slice 2 - Checks and install guide

AI-only. The user does not read this file.

Fixture rules for every entry:

- No test uses the network. npm gets a closed local registry, an empty cache, and empty user and global settings, as in slice 1.
- "Blocks npm git" means the user-level npm settings file holds `allow-git=none`, the npm 12 default. Do not set it as an environment variable, because that would win over the project's `.npmrc`.
- Workflow entries read the real `.github/workflows/install.yml` as data, never as raw text matches over the whole file. Do not import `yaml` or `js-yaml`: neither is an allowed dependency. Use a small reader in `tests/support/` that throws on syntax it does not know.
- Guide entries take the commands from the real `INSTALL.md` and `README.md`, and replace only the repository URL with a temporary `origin`. Small fake packages are enough unless the entry says "real".
- "The `.npmrc` command" is the `node -e` command in `INSTALL.md` that contains `allow-git`.

## Checks before a release

- T1.1 [logic] «Required check fails»
  - Input: the `release`, `check`, and `package` jobs
  - Expect: `release` needs exactly `package` and `check`; `check` needs `package`; `release.if` has no `always()`, `failure()`, or `cancelled()`; `package` and `check` have no `continue-on-error`, on the job or a step

- T1.2 [logic] «Required check fails»
  - Input: the `check` matrix, expanded by GitHub's rules: an `include` entry that overwrites no original value merges into existing combinations instead of adding one
  - Expect: `ubuntu-latest` and `windows-latest` each run Node 22, 24, and 26 with the bundled npm, plus one separate npm 12 run; `runs-on` and `node-version` use the matrix values

- T1.3 [logic] «Required check fails»
  - Input: the steps of `check` for an npm 12 combination and for a bundled npm combination
  - Expect: the npm 12 one installs `npm@12` globally after `setup-node` and before `scripts/check-install.mjs`; the bundled one skips that step

- T1.4 [logic] «Required check fails»
  - Input: the artifact steps and the scripts of all four jobs
  - Expect: `package` uploads the folder `build-package.mjs` wrote; the other jobs download that artifact name with no `run-id` or `repository`; `check-install.mjs` and `release.mjs` get the downloaded folder

- T1.5 [logic] «Required check fails»
  - Input: `node scripts/check-install.mjs <folder>` with a package whose `dist/bin.js` throws at start
  - Expect: exit code is not 0

- T1.6 [logic] [security] «Required check fails»
  - Input: the workflow's `permissions` and those of each job
  - Expect: the workflow has exactly `contents: read`; `release` has exactly `contents: write`; no other job has any write permission

- T1.7 [logic] [security] «Required check fails»
  - Input: the workflow triggers and `release.if`
  - Expect: triggers are only `push` to `master` and `workflow_dispatch`; `release.if` joins with `&&` only: event `push`, ref `refs/heads/master`, and repository `DaveFellow/beautifact`

- T1.8 [logic] [security] «Required check fails»
  - Input: every step of `package` and `release`
  - Expect: `package` runs `npm ci --ignore-scripts`, then `npm run build`, then `build-package.mjs`; `release` runs no `npm` or `npx`; every `uses` in the workflow starts with `actions/`

- T1.9 [logic] «macOS is not available»
  - Input: the `check-macos` job, and the `needs` chain of `release`
  - Expect: it runs `check-install.mjs` on `macos-latest` and needs only `package`; it has no `continue-on-error`, so a failure shows; `release` does not reach it, directly or through another job

- T1.10 [logic] «macOS is not available»
  - Input: the `concurrency` settings of the workflow and of `release`
  - Expect: `release` has a fixed group, with `cancel-in-progress` false or absent; the workflow itself has no `concurrency`, because a waiting macOS job would then hold the next release

## Install guide

- T2.1 [logic] «Newest release»
  - Input: a project on `0.1.0` with no `.npmrc`; `0.2.0` is released; user settings block npm git; the commands of the «Update» section of `INSTALL.md` run in order, through `npm install`
  - Expect: exit 0; the installed `package.json` has version `0.2.0`

- T2.2 [logic] «Newest release»
  - Input: a project that installed `0.1.0` with the `README.md` install command; `0.2.0` is released; the same command runs again
  - Expect: exit 0; the installed version is `0.2.0`

- T2.3 [logic] «Newest release»
  - Input: every `npm install` command with a `git+https://` link in `INSTALL.md` and `README.md`
  - Expect: each link ends in `.git#dist`, except the exact-release one in `README.md`, which ends in `.git#vX.Y.Z`; both files have at least one `#dist` command

- T2.4 [logic] «Exact release»
  - Input: `0.1.0` and `0.2.0` are released; an empty project runs the exact-release command of `README.md`, with its version set to `0.1.0`
  - Expect: exit 0; the installed version is `0.1.0`

- T2.5 [e2e] «Install on npm 12»
  - Input: the real built package, from `buildBfCommand()` and `build-package.mjs`; `node scripts/check-install.mjs <folder>` runs with no git identity, and user settings block npm git
  - Expect: exit 0; stdout shows the `.npmrc` command, then `npm install --save-dev`, then `npm ci`, and at the end `The install works on`

- T2.6 [logic] «Install on npm 12»
  - Input: the command blocks of `INSTALL.md`, in the install step and in the «Update» section
  - Expect: in both places the `.npmrc` command comes before `npm install`; `npm install-scripts approve` and `npm rebuild` appear nowhere

- T2.7 [logic] «Existing npm settings»
  - Input: the `.npmrc` command runs in each shell of the system (`sh`; on Windows, PowerShell 5.1 and `cmd`), with `save-exact=true` and `fund=false` in `.npmrc`
  - Expect: exit 0 in each; the file is the old text plus the line `allow-git=root`

- T2.8 [logic] «Existing npm settings»
  - Input: `.npmrc` is `save-exact=true` with no newline at the end; a second case uses CRLF line endings
  - Expect: the old bytes are kept as the start of the file, and `allow-git=root` is on its own line

- T2.9 [logic] «Existing npm settings»
  - Input: `.npmrc` mentions the setting only in comments: `# allow-git=none` and `; allow-git=all`
  - Expect: both comments stay, and the line `allow-git=root` is added

- T2.10 [logic] «Existing npm settings»
  - Input: a project with no `.npmrc`; the command runs twice
  - Expect: exit 0 both times; the file holds the line `allow-git=root` exactly once

- T2.11 [logic] «Git packages already allowed»
  - Input: `.npmrc` has, in separate cases, `allow-git=root`, `allow-git=all`, and `allow-git = all` with spaces, each beside another setting and with no newline at the end
  - Expect: exit 0; the file is byte-identical in each case

- T2.12 [logic] [security] «Git packages blocked on purpose»
  - Input: `.npmrc` has `allow-git=none` beside another setting
  - Expect: exit 0; the file is byte-identical

- T2.13 [logic] [security] «Git packages blocked on purpose»
  - Input: the text of the install step in `INSTALL.md`, before its `npm install` command
  - Expect: one paragraph or list item names `allow-git=none` and tells the agent to ask the user before changing it

## Assumptions

- [install] «Install check input»: `node scripts/check-install.mjs <package folder>` makes the temporary git repository itself — every check job then runs one command. Change it in `scripts/check-install.mjs`. Other options: make the repository in the workflow (the steps would differ per shell).
- [install] «npm 12 in the matrix»: the key `npm` is `12` on the extra runs, and a step with `if: matrix.npm` runs `npm install --global npm@${{ matrix.npm }}` — a normal run keeps the npm of its Node version. Change it in `.github/workflows/install.yml`. Other options: a separate job (`release` would need a third job, against D4).
- [install] «Repository guard»: `release.if` names `DaveFellow/beautifact` — a push to `master` in a fork then releases nothing. Change it in `.github/workflows/install.yml`.
- [install] «.npmrc command in Update»: the «Update» section repeats the command — a project installed earlier may not have the setting. Change it in `INSTALL.md`. Other options: link to the install step (an agent that reads only the section could miss it).
- [install] «Update in README»: the install command, run again, is also the update command — npm then takes the newest `dist` commit. Change it in `README.md`.
- [install] «Blocked setting»: the command exits 0 when it finds `allow-git=none` — the guide's text handles this case. Change it in `INSTALL.md`. Other options: exit 1 (an agent could read it as a broken command).

## Checked at acceptance

- «Required check fails»: the entries prove the job order from the workflow file. The real run on GitHub needs a push by the user.
- «macOS is not available»: same reason.
- «Install on npm 12»: T2.5 uses the installed npm with the npm 12 default. The real npm 12 runs in the `check` job, because downloading it needs the network.
