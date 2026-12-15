# config Specification

## REMOVED Requirements

### Requirement: One config
**Reason**: Types, variants, events, modifiers, fields, and the practice list leave the config. Blocks are rendered by theme templates.
**Migration**: Use «Settings config» and the `themes` capability.

### Requirement: Legend
**Reason**: The legend now comes from the theme, with descriptions, and no longer lists modifiers or fields.
**Migration**: Use «Theme legend».

## ADDED Requirements

### Requirement: Settings config
One JSON config SHALL define the mode, the framework, the watch patterns, the page assets, the trusted sources, and the theme. The framework SHALL be absent when none is chosen.
- `theme` SHALL name a theme folder. With no `theme`, the theme SHALL be `default`.
- A `theme` value that does not match `^[a-z][a-z0-9-]*$` SHALL be reported with its config line, and the theme SHALL be `default`.
- A config that still holds `types` or `practice` SHALL stay usable. Each of those keys SHALL print one warning line and SHALL NOT be read.

#### Scenario: Theme is read from the config
- **WHEN** the config holds `"theme": "docs"` and a build runs
- **THEN** the blocks render through the templates in the `docs` theme folder

#### Scenario: No theme means default
- **WHEN** the config has no `theme` and a build runs
- **THEN** the blocks render through the `default` theme

#### Scenario: Old keys are ignored
- **WHEN** the config still holds `types` and `practice`, and a build runs
- **THEN** one warning line names each key, the page is written, and neither key changes the page

### Requirement: Theme legend
The parser SHALL generate a legend from the theme, so the agent picks a type and a variation for every block.
- It SHALL list each type once, with the description from its `default.html`.
- Under each type, it SHALL list each other variation once, with its description.
- A type or variation with no description SHALL be listed by name only.
- It SHALL tell the agent to write a type hint on every block and an id only on a block it cites.

#### Scenario: Legend lists types and variations
- **WHEN** the theme has `req` with `default.html` described as `A requirement.` and `steps.html` described as `Steps as tabs.`, and the legend command runs
- **THEN** one line names `req` with `A requirement.`, and the line under it names `steps` with `Steps as tabs.`

#### Scenario: Legend tells the hint rule
- **WHEN** the legend command runs
- **THEN** the output tells the agent to write a type hint on every block and an id only on a block it cites
