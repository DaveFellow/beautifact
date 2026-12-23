# Design

The stack, the layers, and the allowed dependencies stay as `AGENTS.md` and `.claude/rules/` define them. This change adds no dependency.

## Decisions

### D1 «Channel»
- 📌 **Decision:** a `dist` branch in this repository holds the *«built package»*.
- ❌ **Rejected:** a `.tgz` on each GitHub release, because npm 12 blocks remote files too and the update steps get longer. Publishing to npm, because the user does not want it yet.
- 💡 **Why:** the repository link stays enough, and no account or secret is needed.

### D2 «Built package»
- 📌 **Decision:** `scripts/build-package.mjs <folder>` writes the files that `npm pack` lists. Its `package.json` has no `scripts` and no `devDependencies`.
- ❌ **Rejected:** keeping the scripts, because npm prepares a git package that has a `build` or `prepare` script.
- 💡 **Why:** the `files` list in `package.json` stays the only list of what ships.

### D3 «Release script»
- 📌 **Decision:** `scripts/release.mjs` compares the version with the `v*` tags, commits the *«built package»* on top of `dist`, and pushes the branch and the tag with `git push --atomic`.
- ❌ **Rejected:** a third-party release action, because it would run with write access.
- 💡 **Why:** tests can run the script against a temporary git repository.

### D4 «Workflow»
- 📌 **Decision:** `.github/workflows/install.yml` has the jobs `package`, `check`, `check-macos`, and `release`. `release` needs `package` and `check` only.
- `check` covers Linux and Windows on Node 22, 24, and 26, plus npm 12 on both systems. It installs the uploaded package from a temporary local git repository.
- Releases run one at a time, and a running one is never canceled.
- ❌ **Rejected:** a separate release workflow, because it would not test the same files it releases.
- 💡 **Why:** what passes the check is exactly what is released.

### D5 «npm setting»
- 📌 **Decision:** `INSTALL.md` has one `node -e` command that adds `allow-git=root` to `.npmrc`. It works in every shell and leaves an existing `allow-git` line alone.
- ❌ **Rejected:** only the `--allow-git=root` flag, because `npm ci` would fail later on npm 12.
- 💡 **Why:** `root` allows only the git packages that the project's own `package.json` names.

## Security

- The workflow is read-only by default. Only `release` has `contents: write`, through the token GitHub gives each run.
- `release` runs only for a push to `master` in this repository. It installs no npm package and runs no script from one.
- The version must match `X.Y.Z` before it is used in a git command, and git is called without a shell.
- The script never force-pushes, and never moves or deletes a tag.
