# install Specification Delta

## MODIFIED Requirements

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
