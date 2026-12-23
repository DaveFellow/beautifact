# Test plan · Slice 1 - Package and release

AI-only. The user does not read this file.

Fixture rules for every entry:

- Package entries run `node scripts/build-package.mjs <folder>` from the root of a temporary copy of this repository. Its `dist/` comes from `buildBfCommand()`. Never write to the real `dist/`.
- Release entries run `node scripts/release.mjs <package folder>` from the root of a temporary clone whose `origin` is a temporary bare repository. Small fake packages are enough.
- Git sees no user identity and no global config. No test uses the network.
- "Refs" means the branches and tags of the bare `origin`, compared by peeled commit (`v0.1.0^{commit}`).

## Ready-built package

- T1.1 [logic] «Package contents»
  - Input: a repository copy that also holds `src/`, `tests/`, `scripts/`, `INSTALL.md`, `.npmrc`, and a stray root file; the target folder does not exist yet
  - Expect: exit 0; top-level entries are exactly `dist`, `themes`, `package.json`, `README.md`, `LICENSE`; every file under them except `package.json` is byte-identical to its source, with none missing

- T1.2 [logic] «Package contents»
  - Input: the `package.json` of the package built from the repository copy
  - Expect: no `scripts` key and no `devDependencies` key; `name`, `version`, `type`, `bin`, and `engines` equal the repository's values

- T1.3 [logic] «Package contents»
  - Input: a repository copy with no `dist/` folder
  - Expect: exit code is not 0, and stderr names `dist`

- T1.4 [e2e] «Nothing to build or download»
  - Input: built package released to a bare repository; an empty project runs `npm install --allow-git=root git+file://<bare>#dist` with the npm registry set to a closed local port
  - Expect: exit 0; the project's lockfile lists `beautifact` as its only package; the installed `bf legend` exits 0 and lists `req`

- T1.5 [e2e] «Source install still works»
  - Input: a source copy without `dist/`, with `node_modules` linked to this repository's, runs `npm pack --ignore-scripts=false`, which runs `prepare` as a git install does
  - Expect: exit 0; the tarball holds `package/dist/bin.js`. This already passes before green, because it pins today's behavior

## Release on a new version

- T2.1 [logic] «First release»
  - Input: package `0.1.0`; `origin` has `master` only, whose `.gitignore` lists `dist/`; git runs with `core.autocrlf=true`
  - Expect: exit 0; `dist` and `v0.1.0` are the same commit; its files are byte-identical to the package, `dist/` included, and nothing else; `master` is unchanged

- T2.2 [logic] «First release»
  - Input: the real `package.json` and `package-lock.json` of this repository
  - Expect: `package.json`, the lockfile's `version`, and its `packages[""].version` are equal, and are `0.1.0` or higher. Do not pin `0.1.0` exactly, or the next release breaks the test

- T2.3 [logic] «Next release»
  - Input: `0.1.0` is released; package `0.2.0` drops one file and adds another; a fresh `--depth 1 --no-tags --single-branch` clone of `master` runs the release
  - Expect: exit 0; `dist` and `v0.2.0` are one new commit whose parent is the old one; its files are exactly the new package; `v0.1.0` still points to the old commit

- T2.4 [logic] «Version compared by number»
  - Input: `v0.9.0` is released, then package `0.10.0`
  - Expect: exit 0; `dist` and `v0.10.0` point to the same new commit

- T2.5 [logic] «Version compared by number»
  - Input: `v0.1.0` is released; `origin` also has the tags `vnext` and `v9.0.0-rc.1`; package `0.2.0`
  - Expect: exit 0; `v0.2.0` is added; `vnext` and `v9.0.0-rc.1` do not change

- T2.6 [logic] «Same version»
  - Input: `v0.1.0` is released; a fresh clone without tags runs the release with package `0.1.0`, whose files differ
  - Expect: exit 0; refs are unchanged

- T2.7 [logic] «Lower version»
  - Input: `v0.1.0` is released, then package `0.0.9`
  - Expect: exit code is not 0; stderr contains `0.0.9` and `0.1.0`; refs are unchanged

- T2.8 [logic] «Lower version»
  - Input: `v0.9.0` and `v0.10.0` are released, then package `0.9.0`
  - Expect: exit code is not 0; stderr contains `0.9.0` and `0.10.0`; refs are unchanged

- T2.9 [logic] «Version with a suffix»
  - Input: `v0.1.0` is released, then package `0.2.0-beta.1`
  - Expect: exit code is not 0; stderr contains `0.2.0-beta.1`; refs are unchanged

- T2.10 [logic] [security] «Version with a suffix»
  - Input: each of the versions `0.2.0 --force`, `0.2.0;echo x`, `--delete`, `0.2`, `v0.2.0`, and `0.2.0` followed by a newline
  - Expect: each exits with a code other than 0, and refs are unchanged after each

- T2.11 [logic] [security] «Release cannot be written»
  - Input: `v0.1.0` is released; an `update` hook in `origin` refuses `refs/tags/v0.2.0` only; package `0.2.0`
  - Expect: exit code is not 0; `dist` still points to the `0.1.0` commit, and `v0.2.0` does not exist

- T2.12 [logic] [security] «Release cannot be written»
  - Input: `v0.1.0` is released; an `update` hook in `origin` refuses `refs/heads/dist` only; package `0.2.0`
  - Expect: exit code is not 0; `dist` still points to the `0.1.0` commit, and `v0.2.0` does not exist

## Assumptions

- [install] «Release script input»: `node scripts/release.mjs <package folder>`, run from the checkout, reads the version from that folder's `package.json` and pushes to `origin` — the release job gets the checked package as a folder. Change it in `scripts/release.mjs`. Other options: read the root `package.json` (it could differ from the files released).
- [install] «Released versions»: they are read from the tags on `origin`, not from local tags — a CI checkout has no tags by default. Change it in `scripts/release.mjs`. Other options: local tags (they need a full fetch in the workflow).
- [install] «Tags that count»: only `vX.Y.Z` tags are releases, and any other tag is ignored — only `X.Y.Z` is ever released. Change it in `scripts/release.mjs`.
- [install] «An older released version»: `0.9.0` after `0.10.0` fails as a lower version, although `v0.9.0` exists — it is lower than the newest release. Change it in `scripts/release.mjs`. Other options: treat it as the same version (a mistaken downgrade would pass unnoticed).
- [install] «First dist commit»: it has no parent — `dist` then holds built files only, without the source history. Change it in `scripts/release.mjs`. Other options: start from `master` (installs download more history).
- [install] «Commit identity»: the script sets its own author, `github-actions[bot]` — a CI machine has no git identity. Change it in `scripts/release.mjs`. Other options: set it in the workflow (the script would fail elsewhere).
- [install] «Missing build»: `scripts/build-package.mjs` does not build, and fails when `dist/` is missing — the workflow builds first. Change it in `scripts/build-package.mjs`. Other options: build inside the script (it hides which step failed).

## Checked at acceptance

- «Source install still works»: T1.5 covers the build during packing. A real install from the repository link downloads the development tools, so it needs the network.
