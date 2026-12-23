# wizard Specification

## Purpose
Init detects a framework by its folder, confirms the framework and the mode, and writes the config, the default theme, the skills, the always-on line, and the hooks.

## Requirements

### Requirement: Detect framework
Init SHALL detect a framework by its folder, ask to confirm the framework or none, ask the mode, and then write the config, the skill, the always-on line, and the hooks. Init SHALL write only the files the design lists. It SHALL add to a file that already exists and SHALL NOT replace what that file holds, except the two skill files, which beautifact owns and rewrites. It SHALL NOT write through a symlink.

#### Scenario: Framework folder is proposed
- **WHEN** init runs in a project that contains a framework folder
- **THEN** it proposes that framework and writes that adapter's watch list

#### Scenario: Init keeps what a settings file already holds
- **WHEN** init runs in a project whose agent settings file and always-loaded file already have content
- **THEN** that content is still there, byte for byte, next to what init added

#### Scenario: Init writes only its listed files
- **WHEN** init finishes
- **THEN** no file outside the design's list was created or changed

#### Scenario: Init refuses a symlinked target
- **WHEN** a file init would write is a symlink, or sits under one
- **THEN** that file is not written, one warning line is printed, and the other files are written

#### Scenario: Init leaves a target it cannot add to unchanged
- **WHEN** a file init writes is a folder or a pipe, is over 5 MB, is JSON that is broken or not UTF-8, or holds another kind of value where the entry goes
- **THEN** that file is unchanged, one warning line names it, the other files are written, and the command exits with code 0
- **AND** on Windows a pipe cannot be created at a file path, so the pipe case is not verified

#### Scenario: Init leaves a hard-linked target unchanged
- **WHEN** a file init writes has more than one hard link
- **THEN** that file is unchanged under every name, one warning line names it, the other files are written, and the command exits with code 0

#### Scenario: Unusable config stops init
- **WHEN** `beautifact/config.json` exists and is a folder or broken JSON
- **THEN** init writes nothing, prints one config error line, and exits with code 0

#### Scenario: Invalid tag shows as div in the skill
- **WHEN** a type in the config has a tag that is not an allowed element name
- **THEN** both skill files show `div` for that type and hold none of the tag's text, and the config is unchanged

### Requirement: Two modes
Auto mode SHALL rebuild a watched artifact on every write. Manual mode SHALL build a page only on request and SHALL flag a stale page.

#### Scenario: Auto rebuilds a watched write
- **WHEN** the mode is auto and a watched file is written
- **THEN** the page is rebuilt

#### Scenario: Manual flags a stale page
- **WHEN** the mode is manual and a built source is edited without a build
- **THEN** status lists the page as stale

### Requirement: Framework files unchanged
When a framework is found, init SHALL state that the tool never changes that framework's files, so its commands and validation keep working.

#### Scenario: Init states the files stay untouched
- **WHEN** init finds a framework
- **THEN** its message says the framework files will not be changed

### Requirement: Non-interactive init
Init SHALL accept a framework flag, a mode flag, and a yes flag for non-interactive use. Init SHALL write the config, both skills, the always-on line, the hooks, the default theme, and a `package.json` in the tool directory. A theme file or a `package.json` that already exists SHALL be kept unchanged. Running it again SHALL re-sync the skills and the legend with the theme.

#### Scenario: Yes flag writes without questions
- **WHEN** init runs with a framework, a mode, and yes
- **THEN** it writes the config, both skills, the line, the hooks, the default theme, and `beautifact/package.json` without asking

#### Scenario: Second run re-syncs the legend
- **WHEN** init runs again after the theme gains a type
- **THEN** the skill and the legend list that type

#### Scenario: Existing theme files are kept
- **WHEN** `beautifact/themes/default/req/default.html` and `beautifact/package.json` were edited, and init runs again
- **THEN** both files are byte-identical to before
