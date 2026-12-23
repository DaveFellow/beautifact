# Tasks

## 1. Slice 1 · Package and release

- **Status:** accepted
- **Delivers:** `install` › «Ready-built package», `install` › «Release on a new version»
- **Depends on:** nothing

- [x] 1.1 Add `scripts/build-package.mjs`, which writes the built package to a folder
- [x] 1.2 Add `scripts/release.mjs`, which decides, commits, tags, and pushes atomically
- [x] 1.3 Test both scripts against temporary local git repositories, with no network
- [x] 1.4 Set the version to `0.1.0` in `package.json` and `package-lock.json`

## 2. Slice 2 · Checks and install guide

- **Status:** in progress
- **Delivers:** `install` › «Checks before a release», `install` › «Install guide»
- **Depends on:** slice 1

- [ ] 2.1 Split `.github/workflows/install.yml` into `package`, `check`, `check-macos`, and `release`
- [ ] 2.2 Make `scripts/check-install.mjs` install the built package, run the `.npmrc` step, and run `npm ci`
- [ ] 2.3 Update `INSTALL.md`: the `.npmrc` step, `#dist`, and the update steps; remove the "`bf` is not found" workaround
- [ ] 2.4 Update `README.md`: `#dist`, the version, the install time, and how to install an exact release
- [ ] 2.5 Document in `README.md` how the maintainer releases a version
- [ ] 2.6 Remove INS-13 from `backlog/BACKLOG.md`

The job order can be tested by reading the workflow file. The real run on GitHub is checked after the user pushes.
