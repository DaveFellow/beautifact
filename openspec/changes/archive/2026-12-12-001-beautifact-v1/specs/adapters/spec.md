<!-- AI-facing. Generated from specs.md. The user reviews review.md. -->

# adapters Specification

## Purpose

Framework files use the same hint rule as any other Markdown. Each adapter supplies the default list of files a person approves.

## ADDED Requirements

### Requirement: Framework heading stays untyped
A requirement heading or a scenario heading with no hint SHALL stay untyped. For a requirement, the hint SHALL sit on the first line under the heading so an archive copy keeps it. A closed hint SHALL NOT change the framework's strict validation result.

#### Scenario: Requirement without a hint stays untyped
- **WHEN** a requirement heading has no hint under it
- **THEN** the block stays untyped and the missing hint is reported

#### Scenario: Hint under the heading survives archive
- **WHEN** the hint is the first line under a requirement heading and the framework archives that requirement
- **THEN** the archived copy still contains the hint

#### Scenario: Validation matches a project without the tool
- **WHEN** a framework project is built
- **THEN** the framework's strict validation result is the same as it was before the tool was added

### Requirement: Default watch list
Each adapter SHALL list the framework files that need human approval, and that list SHALL be the default watch list.

#### Scenario: OpenSpec adapter watch list
- **WHEN** the OpenSpec adapter's list is read
- **THEN** the list is the proposal, the design, the tasks, and the spec deltas of a change

#### Scenario: Spec Kit adapter watch list
- **WHEN** the Spec Kit adapter's list is read
- **THEN** the list is the spec, plan, and tasks files of each feature folder

#### Scenario: No framework
- **WHEN** init selects none
- **THEN** the watch list is the one the person confirms, and no framework adapter is written
