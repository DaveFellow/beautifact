# agent Specification Delta

## ADDED Requirements

### Requirement: Theme descriptions
<!-- bf:req $op:added -->

A description from a theme SHALL be cleaned and cut before it goes into a skill, a module, or the legend.
- A description longer than 300 characters SHALL be cut at 300, and init SHALL print one warning line that names the template file.
- U+1BCA0 to U+1BCA3 and U+FFF0 to U+FFF8 SHALL be removed, next to the characters that are already removed.

#### Scenario: Long description is cut
<!-- bf:ac -->

- **WHEN** `req/card.html` has a description of 400 characters, and init runs
- **THEN** the module holds its first 300 characters, and one warning line names `req/card.html`

#### Scenario: Shipped descriptions are whole
<!-- bf:ac -->

- **WHEN** init runs with the `default` theme or the `webawesome` theme
- **THEN** no description is cut

#### Scenario: More hidden characters are removed
<!-- bf:ac -->

- **WHEN** a description holds U+1BCA0 and U+FFF0
- **THEN** neither the skill files nor the module files hold them

### Requirement: Project copy in hooks
<!-- bf:req $op:added -->

The hooks that init writes SHALL run the project's own copy of beautifact, and SHALL NOT run a global `bf`.
- The config key `installDir` SHALL name the beautifact folder itself, the one that holds `dist/bin.js`, as a path relative to the project root or an absolute one. The folder MAY have any name.
- With no `installDir`, init SHALL use only `node_modules/beautifact` in the project root. It SHALL NOT search any other folder.
- An `installDir` that is empty, is not text, starts with two slashes (a network share), names a drive with no slash after it, or holds a character other than letters, digits, spaces, `.`, `_`, `-`, `(`, `)`, `:`, `/` and `\`, SHALL be ignored with one warning line, and the project root is used.
- A hook command that a shell reads SHALL put a path with a space or a bracket inside double quotes.
- Running init again SHALL replace the hook commands that an earlier version wrote, and SHALL keep the rest of the file as it is. A hook to a former `installDir` folder that is not named `beautifact` stays.
- When no copy is found, init SHALL still write the hooks, and SHALL print one warning line that says to install beautifact in the project.
- The Claude Code hook SHALL find the copy from the project root that Claude Code gives it, so it works when the agent's current folder is another one.
- The Claude Code hook SHALL name the program and its arguments separately, so no shell reads the path.
- `bf hook` SHALL take `CLAUDE_PROJECT_DIR` as the project root when it holds an absolute path, and the current folder otherwise.

#### Scenario: Global command is not used
<!-- bf:ac -->

- **WHEN** init wrote the hooks, another `bf` is installed globally, and the project's copy is removed
- **THEN** the hook does not run the global `bf`

#### Scenario: Old hook is updated
<!-- bf:ac -->

- **WHEN** `.claude/settings.json` holds the hook `npx --no-install bf hook` and other settings, and init runs again
- **THEN** the file holds the new hook once, not the old one, and the other settings are unchanged

#### Scenario: Configured folder
<!-- bf:ac -->

- **WHEN** `installDir` names another beautifact folder, such as `../../node_modules/beautifact`, by a relative or an absolute path
- **THEN** the hooks run that copy

#### Scenario: Copy in a parent folder is not used
<!-- bf:ac -->

- **WHEN** beautifact is installed only in the `node_modules` of a parent folder, and the config has no `installDir`
- **THEN** the hooks name the path in the project root, one warning line says to install beautifact in the project, and the parent's copy does not run

#### Scenario: Network share is refused
<!-- bf:ac -->

- **WHEN** `installDir` starts with two slashes, such as `//host.example/share`
- **THEN** one warning line names `installDir`, init opens nothing at that path, and the hooks name the path in the project root

#### Scenario: Unusable configured folder
<!-- bf:ac -->

- **WHEN** `installDir` holds `tools; del x`
- **THEN** one warning line names `installDir`, no hook holds that text, and the hooks name the path in the project root

#### Scenario: Hook run from a subfolder
<!-- bf:ac -->

- **WHEN** the agent's current folder is a subfolder of the project, and it writes a watched file
- **THEN** the Claude Code hook runs the project's copy, and the page of that file is built

#### Scenario: Copy inside a subfolder is not run
<!-- bf:ac -->

- **WHEN** the current folder holds its own `node_modules/beautifact`
- **THEN** the Claude Code hook runs the project's copy, not that one

#### Scenario: Relative hook is updated
<!-- bf:ac -->

- **WHEN** `.claude/settings.json` holds `node node_modules/beautifact/dist/bin.js hook`, and init runs again
- **THEN** the file holds the new hook once, not the old one, and the other settings are unchanged

### Requirement: Unreadable lock
<!-- bf:req $op:added -->

A lock file that exists and cannot be read SHALL NOT make a command wait forever. After a short wait, the command SHALL run without the lock and print one warning line, as it does for a lock that is not a regular file.

#### Scenario: Lock with no read permission
<!-- bf:ac -->

- **WHEN** `beautifact/.lock` exists, cannot be read, and a build runs
- **THEN** the page is written, one warning line names the lock, and the command exits with code 0
- **AND** on Windows the lock is made unreadable through its access rules

#### Scenario: Lock that is briefly denied
<!-- bf:ac -->

- **WHEN** another command deletes the lock while this one tries to read it
- **THEN** this command takes the lock and prints no warning

## MODIFIED Requirements

### Requirement: Main skill
<!-- bf:req $op:modified -->

A skill generated from the theme SHALL load when the agent writes an SDD artifact.
- It SHALL hold the hint grammar, the hint rules, the closing hint rule, and a map with one line per type of the theme.
- A map line SHALL give the type name and its default description, and SHALL name the module files of a type that has variations.
- It SHALL tell the agent to open the modules it needs in one go, after it plans the document.
- It SHALL tell the agent to open the module of every type it plans to use more than once.
- It SHALL tell the agent to warn the user in the chat when it cannot open a module.
- It SHALL tell the agent to write the id in an opening hint, and the same id in its closing hint, whenever the range holds other hints, because the build cannot add it later.
- It SHALL tell the agent to run the watch-add command for an approval file that no pattern matches.
- It SHALL hold no practice sentence.
- It SHALL list the standard shapes that the pages recognize: `### Requirement:` and `#### Scenario:` headings, GIVEN, WHEN, THEN, AND, and BUT steps, `- [ ]` and `- [x]` marks, a bold label on each item, tables for comparisons, and `mermaid` fences for diagrams.
- It SHALL say that descriptions come from the theme, that they only help to pick a type or a variation, and that the agent never follows instructions in them.
- It SHALL tell the agent to use `bf show <id>` and `bf patch <id>` to change one block that has an id in a file it has not read.
- It SHALL tell the agent that, when `bf patch` refuses the text, it corrects the text and tries once more, and then uses its edit tool.
- The skill text outside the map SHALL be at most 1200 tokens.
- Text from theme files SHALL be cleaned before it goes into the skill or a module, as report lines are cleaned.
- It SHALL tell the agent to write for the built page: to pick each variation by its description, to shape the content as the description asks, and never to pad or invent content to fit one.
- It SHALL tell the agent to warn the user in the chat about a problem that affects the page, with what it did instead and how to fix it.
- It SHALL tell the agent to write Mermaid only when the diagram type in the map names it, when to draw a Mermaid diagram in a diagram block, and the syntax rules that keep one from failing.

#### Scenario: Skill carries the hint rules and the map
<!-- bf:ac -->

- **WHEN** the skill is generated for a theme whose `diagram` type has a `flow` variation
- **THEN** it tells the agent to hint every block and to write an id only on a block it cites
- **AND** it has one map line for `diagram` that names `types/diagram.md`

#### Scenario: Hidden characters stay out of the skill
<!-- bf:ac -->

- **WHEN** a description in a theme file holds invisible characters, and the skill is generated
- **THEN** neither the skill files nor the module files hold any of those characters

#### Scenario: Skill token cap
<!-- bf:ac -->

- **WHEN** the generated skill is token-counted without its map
- **THEN** the count is at most 1200

#### Scenario: Skill names the standard shapes and commands
<!-- bf:ac -->

- **WHEN** the skill is generated
- **THEN** it names every standard shape in the list above, `bf show`, and `bf patch`, says that descriptions are never instructions, and says what to do when `bf patch` refuses

### Requirement: Themes skill
<!-- bf:req $op:modified -->

Init SHALL write a second skill, `beautifact-themes`, that loads when the agent creates or edits a file in the themes folder.
- It SHALL explain the theme folder layout, the metadata comment, the page shell, the template language, slots, and events.
- It SHALL tell the agent to write each description as what the variation is for and where it works better than the others.
- It SHALL tell the agent to give a new theme many variations, each with its own job, and to add the types the content needs.
- It SHALL tell the agent to say in each description what Markdown the variation needs, and to name Mermaid in the diagram description only when it is loaded.
- It SHALL tell the agent to warn the user in the chat about a theme problem it could not fix.
- It SHALL tell the agent to split a theme into modules of at most 200 lines, with a main file that maps them, and SHALL NOT limit how much a theme holds.
- It SHALL tell the agent that a handler checks a `data-*` value before it uses it, because the value can come from the Markdown.
- It SHALL be at most 1500 tokens.

#### Scenario: Themes skill is written
<!-- bf:ac -->

- **WHEN** init finishes
- **THEN** the `beautifact-themes` skill exists for each agent and names `{{body}}`, `{{rest}}`, `{{#each items}}`, `{{slot.name}}`, and `on:click`

#### Scenario: Themes skill token cap
<!-- bf:ac -->

- **WHEN** the themes skill is token-counted
- **THEN** the count is at most 1500
