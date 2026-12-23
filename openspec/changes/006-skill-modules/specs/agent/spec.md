## MODIFIED Requirements

### Requirement: Main skill
A skill generated from the theme SHALL load when the agent writes an SDD artifact.
- It SHALL hold the hint grammar, the hint rules, the closing hint rule, and a map with one line per type of the theme.
- A map line SHALL give the type name and its default description, and SHALL name the module files of a type that has variations.
- It SHALL tell the agent to open the modules it needs in one go, after it plans the document.
- It SHALL tell the agent to open the module of every type it plans to use more than once.
- It SHALL tell the agent to warn the user in the chat when it cannot open a module.
- It SHALL tell the agent to write the id in an opening hint, and the same id in its closing hint, whenever the range holds other hints, because the build cannot add it later.
- It SHALL tell the agent to run the watch-add command for an approval file that no pattern matches.
- It SHALL hold no practice sentence.
- The skill text outside the map SHALL be at most 1000 tokens.
- Text from theme files SHALL be cleaned before it goes into the skill or a module, as report lines are cleaned.
- It SHALL tell the agent to write for the built page: to pick each variation by its description, to shape the content as the description asks, and never to pad or invent content to fit one.
- It SHALL tell the agent to warn the user in the chat about a problem that affects the page, with what it did instead and how to fix it.
- It SHALL tell the agent to write Mermaid only when the diagram type in the map names it, when to draw a Mermaid diagram in a diagram block, and the syntax rules that keep one from failing.

#### Scenario: Skill carries the hint rules and the map
- **WHEN** the skill is generated for a theme whose `diagram` type has a `flow` variation
- **THEN** it tells the agent to hint every block and to write an id only on a block it cites
- **AND** it has one map line for `diagram` that names `types/diagram.md`

#### Scenario: Hidden characters stay out of the skill
- **WHEN** a description in a theme file holds invisible characters, and the skill is generated
- **THEN** neither the skill files nor the module files hold any of those characters

#### Scenario: Skill token cap
- **WHEN** the generated skill is token-counted without its map
- **THEN** the count is at most 1000

## ADDED Requirements

### Requirement: Skill modules
Init SHALL write the variations of each type to module files under `types/`, beside the main skill.
- A type with no variation SHALL get no module.
- A module SHALL list each variation of its type with its description.
- No module SHALL be longer than 200 lines. A longer list SHALL continue in `types/<type>-2.md`, and so on.
- Running init again SHALL rewrite the modules from the theme.
- Init SHALL delete a module it generated for a type that no longer needs it, and SHALL print one line that names it.
- Init SHALL NOT delete or overwrite a file it did not generate.

#### Scenario: One module per type with variations
- **WHEN** init runs with a theme whose `diagram` type has `flow` and `layers` variations, and whose `code` type has none
- **THEN** `types/diagram.md` lists `flow` and `layers`, and no `types/code.md` exists

#### Scenario: A long list continues in a second file
- **WHEN** a type has more variations than fit in 200 lines
- **THEN** `types/<type>.md` and `types/<type>-2.md` hold them all, and the map line names both

#### Scenario: An old module is removed
- **WHEN** you delete the `risk` type from the theme and run init again
- **THEN** `types/risk.md` is deleted, and init prints a line that names it

#### Scenario: Your own file is kept
- **WHEN** you add `types/notes.md` yourself and run init again
- **THEN** `types/notes.md` is unchanged
