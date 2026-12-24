# install Specification

## Purpose
A project installs a ready-built beautifact from the `dist` branch, and a new version is released only after the install checks pass.

## Requirements

### Requirement: Ready-built package
<!-- bf:req $op:modified -->

The *«built package»* SHALL hold only the built tool, the shipped themes, `package.json`, `README.md`, and `LICENSE`. It SHALL install without a build step. The only other packages it adds SHALL be `parse5` and the packages `parse5` needs.

#### Scenario: Package contents
<!-- bf:ac -->

- **WHEN** the *«built package»* is made from the repository
- **THEN** it holds `dist/`, `themes/`, `package.json`, `README.md`, and `LICENSE`, and nothing else

#### Scenario: Nothing to build or download
<!-- bf:ac -->

- **WHEN** a project installs the *«built package»* from a git branch
- **THEN** only beautifact, `parse5`, and `entities` are added, no build script runs, and `bf` runs

#### Scenario: Source install still works
<!-- bf:ac -->

- **WHEN** a project installs from the repository link without `#dist`
- **THEN** beautifact is built during the install, as before

### Requirement: Release on a new version
A push to `master` SHALL release only when the version in `package.json` is higher than every released version. A release SHALL update the `dist` branch and add the tag `v<version>` on the same built commit, both or neither.

#### Scenario: First release
- **WHEN** version `0.1.0` is pushed, no version is released yet, and the required checks pass
- **THEN** `dist` holds the *«built package»* of `0.1.0`, and `v0.1.0` points to the same commit

#### Scenario: Next release
- **WHEN** version `0.2.0` is pushed after `0.1.0`, and the required checks pass
- **THEN** `dist` and `v0.2.0` point to the new built commit, and `v0.1.0` still points to the old one

#### Scenario: Version compared by number
- **WHEN** version `0.10.0` is pushed after `0.9.0`
- **THEN** it counts as higher and is released

#### Scenario: Same version
- **WHEN** a push keeps the version `0.1.0`, and `v0.1.0` exists
- **THEN** nothing is released, and the job succeeds

#### Scenario: Lower version
- **WHEN** version `0.0.9` is pushed after `0.1.0`
- **THEN** the job fails with a message that names both versions, and `dist` and the tags do not change

#### Scenario: Version with a suffix
- **WHEN** version `0.2.0-beta.1` is pushed
- **THEN** the job fails with a message that names the version, and nothing is released

#### Scenario: Release cannot be written
- **WHEN** the repository refuses the new tag or the new `dist` commit
- **THEN** neither one changes, and the job fails

### Requirement: Checks before a release
A release SHALL wait until the *«built package»* passes the install check on Linux and Windows, including on npm 12. The macOS check SHALL run and report its result, and SHALL NOT hold back a release.

#### Scenario: Required check fails
- **WHEN** the Windows check fails for `0.2.0`
- **THEN** `dist` stays on `0.1.0`, and no tag is added

#### Scenario: macOS is not available
- **WHEN** Linux and Windows pass, and the macOS check fails or never starts
- **THEN** the release goes ahead

### Requirement: Install guide
`INSTALL.md` and `README.md` SHALL install and update from `#dist`. `INSTALL.md` SHALL have the agent allow git packages in the project's `.npmrc` before it installs or updates.

#### Scenario: Newest release
- **WHEN** a project on `0.1.0` runs the update command after `0.2.0` is released
- **THEN** the project has `0.2.0`

#### Scenario: Exact release
- **WHEN** a project installs with `#v0.1.0` after `0.2.0` is released
- **THEN** the project has `0.1.0`

#### Scenario: Install on npm 12
- **WHEN** the agent follows the guide in a project that uses npm 12
- **THEN** the install works, and `npm ci` works later with the same `.npmrc`

#### Scenario: Existing npm settings
- **WHEN** the project's `.npmrc` already has other settings
- **THEN** the guide's command adds `allow-git=root` on its own line and keeps the other settings

#### Scenario: Git packages already allowed
- **WHEN** `.npmrc` already has `allow-git=root` or `allow-git=all`
- **THEN** the guide's command leaves the file unchanged

#### Scenario: Git packages blocked on purpose
- **WHEN** `.npmrc` already has `allow-git=none`
- **THEN** the guide's command leaves the file unchanged, and the guide tells the agent to ask the user before changing it
