# Install
<!-- bf:sec -->

## Behavior
<!-- bf:sec -->

### Ready-built package
<!-- bf:req -->

- The *«built package»* SHALL hold only the built tool, the shipped themes, `package.json`, `README.md`, and `LICENSE`.
- It SHALL install without a build step.
- The only other packages it adds SHALL be `parse5` and the packages `parse5` needs.

#### Package contents
<!-- bf:ac -->

- **When:** the *«built package»* is made from the repository
- **Then:** it holds `dist/`, `themes/`, `package.json`, `README.md`, and `LICENSE`, and nothing else

#### Nothing to build or download
<!-- bf:ac -->

- **When:** a project installs the *«built package»* from a git branch
- **Then:** only beautifact, `parse5`, and `entities` are added, no build script runs, and `bf` runs

#### Source install still works
<!-- bf:ac -->

- **When:** a project installs from the repository link without `#dist`
- **Then:** beautifact is built during the install, as before

### Release on a new version
<!-- bf:req -->

- A push to `master` SHALL release only when the version in `package.json` is higher than every released version.
- A release SHALL update the `dist` branch and add the tag `v<version>` on the same built commit, both or neither.

#### First release
<!-- bf:ac -->

- **When:** version `0.1.0` is pushed, no version is released yet, and the required checks pass
- **Then:** `dist` holds the *«built package»* of `0.1.0`, and `v0.1.0` points to the same commit

#### Next release
<!-- bf:ac -->

- **When:** version `0.2.0` is pushed after `0.1.0`, and the required checks pass
- **Then:** `dist` and `v0.2.0` point to the new built commit, and `v0.1.0` still points to the old one

#### Version compared by number
<!-- bf:ac -->

- **When:** version `0.10.0` is pushed after `0.9.0`
- **Then:** it counts as higher and is released

#### Same version
<!-- bf:ac -->

- **When:** a push keeps the version `0.1.0`, and `v0.1.0` exists
- **Then:** nothing is released, and the job succeeds

#### Lower version
<!-- bf:ac -->

- **When:** version `0.0.9` is pushed after `0.1.0`
- **Then:** the job fails with a message that names both versions, and `dist` and the tags do not change

#### Version with a suffix
<!-- bf:ac -->

- **When:** version `0.2.0-beta.1` is pushed
- **Then:** the job fails with a message that names the version, and nothing is released

#### Release cannot be written
<!-- bf:ac -->

- **When:** the repository refuses the new tag or the new `dist` commit
- **Then:** neither one changes, and the job fails

### Checks before a release
<!-- bf:req -->

- A release SHALL wait until the *«built package»* passes the install check on Linux and Windows, including on npm 12.
- The macOS check SHALL run and report its result, and SHALL NOT hold back a release.

#### Required check fails
<!-- bf:ac -->

- **When:** the Windows check fails for `0.2.0`
- **Then:** `dist` stays on `0.1.0`, and no tag is added

#### macOS is not available
<!-- bf:ac -->

- **When:** Linux and Windows pass, and the macOS check fails or never starts
- **Then:** the release goes ahead

### Install guide
<!-- bf:req -->

- `INSTALL.md` and `README.md` SHALL install and update from `#dist`.
- `INSTALL.md` SHALL have the agent allow git packages in the project's `.npmrc` before it installs or updates.

#### Newest release
<!-- bf:ac -->

- **When:** a project on `0.1.0` runs the update command after `0.2.0` is released
- **Then:** the project has `0.2.0`

#### Exact release
<!-- bf:ac -->

- **When:** a project installs with `#v0.1.0` after `0.2.0` is released
- **Then:** the project has `0.1.0`

#### Install on npm 12
<!-- bf:ac -->

- **When:** the agent follows the guide in a project that uses npm 12
- **Then:** the install works, and `npm ci` works later with the same `.npmrc`

#### Existing npm settings
<!-- bf:ac -->

- **When:** the project's `.npmrc` already has other settings
- **Then:** the guide's command adds `allow-git=root` on its own line and keeps the other settings

#### Git packages already allowed
<!-- bf:ac -->

- **When:** `.npmrc` already has `allow-git=root` or `allow-git=all`
- **Then:** the guide's command leaves the file unchanged

#### Git packages blocked on purpose
<!-- bf:ac -->

- **When:** `.npmrc` already has `allow-git=none`
- **Then:** the guide's command leaves the file unchanged, and the guide tells the agent to ask the user before changing it
