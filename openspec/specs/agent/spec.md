# agent Specification

## Purpose
The agent receives two generated skills and one short always-on line. A watched write rebuilds the page without sending the HTML or the structural issues back to the parent.

## Requirements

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

### Requirement: File watcher
A file watcher SHALL rebuild watched files written outside the agent hook, including a framework archive command. The watcher SHALL ignore writes inside the tool directory. It SHALL read a symlinked file only under the rule a build follows. Several writes to one file in a short burst SHALL rebuild it once.

#### Scenario: Archive is rebuilt by the watcher
- **WHEN** a framework archive writes a watched file without going through the agent hook
- **THEN** the watcher rebuilds that file

#### Scenario: Watcher ignores the tool directory
- **WHEN** a rebuild writes a page, an id registry, or a log line in the tool directory
- **THEN** the watcher starts no rebuild for it

#### Scenario: Watcher skips a symlink that leaves the project
- **WHEN** a watched path is a symlink whose real path is outside the project root and it is written
- **THEN** nothing is built and one warning line is logged

#### Scenario: A burst of writes rebuilds once
- **WHEN** one watched file is written five times in a short burst
- **THEN** its page is rebuilt once, from the last content

### Requirement: Rebuilds at the same time
Two or more rebuilds or identify commands that run at the same time SHALL each keep the other's work. No id, history version, or log line SHALL be lost.

#### Scenario: Two rebuilds at once keep both ids
- **WHEN** eight identify commands run at the same time, each on its own file
- **THEN** the id registry holds all eight ids

#### Scenario: Two rebuilds at once keep both history versions
- **WHEN** two rebuilds of the same changed file run at the same time
- **THEN** the history holds one new version, and no version is overwritten
- **AND** on Linux, a lock that is a named pipe, or a tool folder made read-only with `chmod`, never makes a build hang
- **AND** on Windows, those two setups cannot be created, so that behavior is not verified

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

### Requirement: Themes skill
Init SHALL write a second skill, `beautifact-themes`, that loads when the agent creates or edits a file in the themes folder.
- It SHALL explain the theme folder layout, the metadata comment, the page shell, the template language, slots, and events.
- It SHALL tell the agent to write each description as what the variation is for and where it works better than the others.
- It SHALL tell the agent to give a new theme many variations, each with its own job, and to add the types the content needs.
- It SHALL tell the agent to say in each description what Markdown the variation needs, and to name Mermaid in the diagram description only when it is loaded.
- It SHALL tell the agent to warn the user in the chat about a theme problem it could not fix.
- It SHALL tell the agent to split a theme into modules of at most 200 lines, with a main file that maps them, and SHALL NOT limit how much a theme holds.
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
