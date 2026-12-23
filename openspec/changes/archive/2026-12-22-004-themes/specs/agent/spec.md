# agent Specification

## MODIFIED Requirements

### Requirement: Always-on line
One always-loaded line SHALL tell the agent to put a type hint on every block, an id only on a block it cites, and to never read the tool directory except its themes folder. The line SHALL be at most 40 tokens.

#### Scenario: Line is present and short
- **WHEN** init finishes
- **THEN** the always-loaded agent file contains that one line and the line is at most 40 tokens

### Requirement: Read guard
Where the agent supports a deny rule, a read of the tool directory SHALL be denied, except a read inside its themes folder. This phase SHALL install that rule for Claude Code and for Cursor.

#### Scenario: Read of the tool directory is denied
- **WHEN** the agent tries to read a file in the tool directory outside its themes folder
- **THEN** the read is denied

#### Scenario: Theme files are readable
- **WHEN** the agent reads `beautifact/themes/default/req/default.html`
- **THEN** the read is allowed

## REMOVED Requirements

### Requirement: Generated skill
**Reason**: Practice sentences are removed, and the legend now comes from the theme.
**Migration**: Use «Main skill».

### Requirement: Silent hook
**Reason**: Practice checks are removed, so the hook no longer prints a practice prompt.
**Migration**: Use «Silent rebuild».

### Requirement: Practice fix prompt
**Reason**: Practice checks are removed (`SET-3`).
**Migration**: None.

## ADDED Requirements

### Requirement: Main skill
A skill generated from the theme SHALL load when the agent writes an SDD artifact.
- It SHALL hold the hint grammar, the hint rules, the closing hint rule, and the theme legend.
- It SHALL tell the agent to write the id in an opening hint, and the same id in its closing hint, whenever the range holds other hints, because the build cannot add it later.
- It SHALL tell the agent to run the watch-add command for an approval file that no pattern matches.
- It SHALL hold no practice sentence.
- The skill text outside the legend SHALL be at most 1000 tokens.
- Text from theme files SHALL be cleaned before it goes into the skill, as report lines are cleaned.

#### Scenario: Skill carries the hint rules and the legend
- **WHEN** the skill is generated
- **THEN** it tells the agent to hint every block, to write an id only on a block it cites, to put the id in an opening hint that is closed by id, and it lists every type and variation in the theme

#### Scenario: Hidden characters stay out of the skill
- **WHEN** a description in a theme file holds invisible characters, such as tag characters or variation selectors, and the skill is generated
- **THEN** neither skill file holds any of those characters

#### Scenario: Skill token cap
- **WHEN** the generated skill is token-counted without its legend
- **THEN** the count is at most 1000

### Requirement: Themes skill
Init SHALL write a second skill, `beautifact-themes`, that loads when the agent creates or edits a file in the themes folder.
- It SHALL explain the theme folder layout, the metadata comment, the page shell, the template language, slots, and events.
- It SHALL tell the agent to write each description as what the variation is for and where it works better than the others.
- It SHALL be at most 1500 tokens.

#### Scenario: Themes skill is written
- **WHEN** init finishes
- **THEN** the `beautifact-themes` skill exists for each agent and names `{{body}}`, `{{rest}}`, `{{#each items}}`, `{{slot.name}}`, and `on:click`

#### Scenario: Themes skill token cap
- **WHEN** the themes skill is token-counted
- **THEN** the count is at most 1500

### Requirement: Silent rebuild
After a watched write in auto mode, a build SHALL run. The hook SHALL print nothing, and neither the page nor any issue SHALL return to the parent. An unwatched write SHALL build nothing. This phase SHALL hook Claude Code and Cursor. The hook SHALL add at most 1 s per write.

#### Scenario: Watched write rebuilds with no agent output
- **WHEN** auto mode writes a watched file
- **THEN** the page is rebuilt and the agent receives no build output

#### Scenario: Unwatched write builds nothing
- **WHEN** auto mode writes a file outside the watch list
- **THEN** nothing is built and no source file is read

#### Scenario: Hook input that is not a tool call builds nothing
- **WHEN** the hook receives input that is empty, is not valid JSON, or names a path outside the project root
- **THEN** nothing is built, nothing is printed for the agent, and the hook exits with code 0
