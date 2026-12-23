# wizard Specification

## MODIFIED Requirements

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
