# 007 Faster install

**Status:** next · **Depends on:** nothing

## Why

- Installing beautifact took 2 to 4 minutes on GitHub's Windows machines, because npm downloads every development tool to build `dist/`.
- npm 12 refuses git packages by default, so an install from the repository fails there with `EALLOWGIT`.

## What changes

- A `dist` branch holds the *«built package»*, which installs with no build step.
- A push to `master` with a higher version releases it: `dist` moves forward, and the built commit gets a tag such as `v0.1.0`.
- A release waits for the install check on Linux and Windows. macOS reports only.
- `INSTALL.md` and `README.md` install from `#dist`, and `INSTALL.md` adds `allow-git=root` to the project's `.npmrc`.
- The version goes from `0.0.0` to `0.1.0`.

## Capabilities

- **New:** `install`

## Impact

- New: `scripts/build-package.mjs`, `scripts/release.mjs`
- Changed: `.github/workflows/install.yml`, `scripts/check-install.mjs`, `INSTALL.md`, `README.md`, `package.json`, `package-lock.json`
- Unchanged: `src/`, and installing without `#dist`

## Out of scope

- Publishing to npm
- GitHub release pages
- Any change to what `bf` does
