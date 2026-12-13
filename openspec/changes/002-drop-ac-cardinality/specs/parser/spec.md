# parser Specification

## MODIFIED Requirements

### Requirement: Auto-fix
Lint SHALL check a missing hint, an unknown type, an unknown modifier, a dangling hint, and a broken reference. Lint SHALL NOT check a fields block for its Gherkin shape, including a missing When, a missing Then, more than one When, an unusual order, And or But as the first step, and a block with no steps. An unambiguous issue SHALL be fixed in the page only, reported as a fixed line, and the source SHALL stay untouched. A duplicate id SHALL be one of those fixes. A missing hint SHALL NOT be guessed.

#### Scenario: Near modifier is fixed in the page
- **WHEN** a hint uses a modifier one edit away from exactly one allowed modifier
- **THEN** the page uses the allowed modifier, one fixed line names the old and new values, and the source still has the old modifier

#### Scenario: Dangling hint is reported
- **WHEN** a hint is followed by nothing
- **THEN** the report calls it dangling and the source is unchanged

#### Scenario: Fields block shape is not linted
- **WHEN** a fields block has no When, no Then, or more than one When
- **THEN** the build does not report that shape, the page is written, and the source is unchanged

### Requirement: Feature export
The export command SHALL write the acceptance blocks as a Gherkin feature file in the tool directory's features folder. The file name SHALL be the source path without `.md`, with its folders joined by a dash. The tool SHALL record the source that wrote each feature file in `feature-sources.json` in the tool directory, and SHALL record none when the feature file's write was skipped. When that file was already written for another source, export SHALL leave it byte-identical and print one line that names both sources. Export SHALL write the steps that are present, in source order, and SHALL NOT invent a missing When or Then.

#### Scenario: Acceptance blocks become a feature file
- **WHEN** export runs on a file with two acceptance blocks
- **THEN** the feature file contains those two scenarios and their Given, When, and Then lines

#### Scenario: Feature file name comes from the path
- **WHEN** export runs on `openspec/changes/001-demo/specs/auth/spec.md`
- **THEN** the file is `openspec-changes-001-demo-specs-auth-spec.feature` in the features folder

#### Scenario: Two sources with the same feature file name
- **WHEN** export ran on `docs/a-b.md`, and then runs on `docs/a/b.md`
- **THEN** `docs-a-b.feature` is byte-identical, one line names both sources, and the command exits with code 0

#### Scenario: Export writes the steps that are present
- **WHEN** export runs on a fields block that lists Given and Then and has no When
- **THEN** the feature file contains those Given and Then lines, and does not contain a When line for that scenario

#### Scenario: Export writes an unusual order as written
- **WHEN** export runs on a fields block that lists Then, then When, then And
- **THEN** the feature file contains those three steps in that source order
