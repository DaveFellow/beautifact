# Interview

AI-facing. The user does not review this file.

- **Step:** handoff
- **Feature:** INS-13 Faster install
- **Approved:** intent, scope, spec, design, slices, handoff

## Settled

- «Intent»: install takes seconds, not minutes. A ready-built package, no runtime dependencies, no build step, still installable from the repository link alone.
- «Channel»: a `dist` branch that holds the built package. Rejected: a `.tgz` per GitHub release, npm. No npm publishing yet.
- «Release trigger»: a push to `master` whose `package.json` version has no tag yet. Any other push releases nothing. First version `0.1.0`.
- «Release result»: the `dist` branch updates, and the built commit is tagged `vX.Y.Z`. `#dist` is the newest release, `#v0.1.0` stays fixed.
- «Gate»: the install check must pass on Linux and Windows. macOS runs and reports, but does not block. On failure the last good release stays.
- «npm 12»: `INSTALL.md` adds `allow-git=root` to the project's `.npmrc`, to be committed. The install check also runs on npm 12.
- «Docs»: install and update commands in `INSTALL.md` and `README.md` end in `#dist`. The "`bf` is not found" workaround is removed.
- «Unchanged»: installing without `#dist` still builds during the install. What `bf` does stays the same.
- «Spec»: new capability `install`, in `specs/install/spec.md`. A lower version fails and releases nothing. `dist` and the tag change together. An existing `allow-git=none` needs the user's consent.
- «Design»: one workflow, write access for the release job only, no force push, no dependency, `0.1.0` set here. See `design.md`.
- «Slices»: 1 package and release, 2 checks and install guide.
- «Out»: npm publishing, GitHub release pages.

## Evidence

- pacote prepares a git package when its manifest has any of `postinstall`, `build`, `preinstall`, `install`, `prepack`, `prepare`. The built manifest needs none of these scripts.
- Tried with a local git repository on Windows: npm 10.9.11, 11.19.1, and 12.2.3 install a built copy in 3 to 4 s. npm 11.19.1 picks up a new branch commit when the same command runs again.
- npm 12.2.3 defaults to `allow-git=none` and `allow-remote=none`. Install and `npm ci` fail with `EALLOWGIT`. `--allow-git=root` fixes install, and `.npmrc` fixes `npm ci`. npm 10 works with both.
- Run 51433990272: both macOS jobs failed because no runner was acquired. Linux and Windows passed.

## Open

- nothing

## Assumptions

- «Version format»: only `X.Y.Z` is released, and `0.2.0-beta.1` fails with a message — `#dist` should never serve a test version.
- «macOS failure»: the run shows as failed on GitHub although the release went out — the failure stays visible.
- «Node versions»: the check runs on Node 22, 24, and 26 — 26 is the newest LTS (checked 2026-12-23), and no Node LTS includes npm 12 yet, so npm 12 is installed separately.
