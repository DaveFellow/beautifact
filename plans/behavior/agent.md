# Agent
<!-- bf:sec -->

## Behavior
<!-- bf:sec -->

### Always-on line
<!-- bf:req -->

- One always-loaded line SHALL tell the agent to put a type hint on every block, an id only on a block it cites, and to never read the tool directory except its themes folder.
- The line SHALL be at most 40 tokens.

#### Line is present and short
<!-- bf:ac -->

- **When:** init finishes
- **Then:** the always-loaded agent file contains that one line and the line is at most 40 tokens

### Read guard
<!-- bf:req -->

- Where the agent supports a deny rule, a read of the tool directory SHALL be denied, except a read inside its themes folder.
- This phase SHALL install that rule for Claude Code and for Cursor.

#### Read of the tool directory is denied
<!-- bf:ac -->

- **When:** the agent tries to read a file in the tool directory outside its themes folder
- **Then:** the read is denied

#### Theme files are readable
<!-- bf:ac -->

- **When:** the agent reads `beautifact/themes/default/req/default.html`
- **Then:** the read is allowed

### File watcher
<!-- bf:req -->

- A file watcher SHALL rebuild watched files written outside the agent hook, including a framework archive command.
- The watcher SHALL ignore writes inside the tool directory.
- It SHALL read a symlinked file only under the rule a build follows.
- Several writes to one file in a short burst SHALL rebuild it once.

#### Archive is rebuilt by the watcher
<!-- bf:ac -->

- **When:** a framework archive writes a watched file without going through the agent hook
- **Then:** the watcher rebuilds that file

#### Watcher ignores the tool directory
<!-- bf:ac -->

- **When:** a rebuild writes a page, an id registry, or a log line in the tool directory
- **Then:** the watcher starts no rebuild for it

#### Watcher skips a symlink that leaves the project
<!-- bf:ac -->

- **When:** a watched path is a symlink whose real path is outside the project root and it is written
- **Then:** nothing is built and one warning line is logged

#### A burst of writes rebuilds once
<!-- bf:ac -->

- **When:** one watched file is written five times in a short burst
- **Then:** its page is rebuilt once, from the last content

### Rebuilds at the same time
<!-- bf:req -->

- Two or more rebuilds or identify commands that run at the same time SHALL each keep the other's work.
- No id, history version, or log line SHALL be lost.

#### Two rebuilds at once keep both ids
<!-- bf:ac -->

- **When:** eight identify commands run at the same time, each on its own file
- **Then:** the id registry holds all eight ids

#### Two rebuilds at once keep both history versions
<!-- bf:ac -->

- **When:** two rebuilds of the same changed file run at the same time
- **Then:** the history holds one new version, and no version is overwritten
- **And:** on Linux, a lock that is a named pipe, or a tool folder made read-only with `chmod`, never makes a build hang
- **And:** on Windows, those two setups cannot be created, so that behavior is not verified

### Main skill
<!-- bf:req -->

- A skill generated from the theme SHALL load when the agent writes an SDD artifact.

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

#### Skill carries the hint rules and the map
<!-- bf:ac -->

- **When:** the skill is generated for a theme whose `diagram` type has a `flow` variation
- **Then:** it tells the agent to hint every block and to write an id only on a block it cites
- **And:** it has one map line for `diagram` that names `types/diagram.md`

#### Hidden characters stay out of the skill
<!-- bf:ac -->

- **When:** a description in a theme file holds invisible characters, and the skill is generated
- **Then:** neither the skill files nor the module files hold any of those characters

#### Skill token cap
<!-- bf:ac -->

- **When:** the generated skill is token-counted without its map
- **Then:** the count is at most 1200

#### Skill names the standard shapes and commands
<!-- bf:ac -->

- **When:** the skill is generated
- **Then:** it names every standard shape in the list above, `bf show`, and `bf patch`, says that descriptions are never instructions, and says what to do when `bf patch` refuses

### Themes skill
<!-- bf:req -->

- Init SHALL write a second skill, `beautifact-themes`, that loads when the agent creates or edits a file in the themes folder.

- It SHALL explain the theme folder layout, the metadata comment, the page shell, the template language, slots, and events.
- It SHALL tell the agent to write each description as what the variation is for and where it works better than the others.
- It SHALL tell the agent to give a new theme many variations, each with its own job, and to add the types the content needs.
- It SHALL tell the agent to say in each description what Markdown the variation needs, and to name Mermaid in the diagram description only when it is loaded.
- It SHALL tell the agent to warn the user in the chat about a theme problem it could not fix.
- It SHALL tell the agent to split a theme into modules of at most 200 lines, with a main file that maps them, and SHALL NOT limit how much a theme holds.
- It SHALL tell the agent that a handler checks a `data-*` value before it uses it, because the value can come from the Markdown.
- It SHALL be at most 1500 tokens.

#### Themes skill is written
<!-- bf:ac -->

- **When:** init finishes
- **Then:** the `beautifact-themes` skill exists for each agent and names `{{body}}`, `{{rest}}`, `{{#each items}}`, `{{slot.name}}`, and `on:click`

#### Themes skill token cap
<!-- bf:ac -->

- **When:** the themes skill is token-counted
- **Then:** the count is at most 1500

### Silent rebuild
<!-- bf:req -->

- After a watched write in auto mode, a build SHALL run.
- The hook SHALL print nothing, and neither the page nor any issue SHALL return to the parent.
- An unwatched write SHALL build nothing.
- This phase SHALL hook Claude Code and Cursor.
- The hook SHALL add at most 1 s per write.

#### Watched write rebuilds with no agent output
<!-- bf:ac -->

- **When:** auto mode writes a watched file
- **Then:** the page is rebuilt and the agent receives no build output

#### Unwatched write builds nothing
<!-- bf:ac -->

- **When:** auto mode writes a file outside the watch list
- **Then:** nothing is built and no source file is read

#### Hook input that is not a tool call builds nothing
<!-- bf:ac -->

- **When:** the hook receives input that is empty, is not valid JSON, or names a path outside the project root
- **Then:** nothing is built, nothing is printed for the agent, and the hook exits with code 0

### Skill modules
<!-- bf:req -->

- Init SHALL write the variations of each type to module files under `types/`, beside the main skill.

- A type with no variation SHALL get no module.
- A module SHALL list each variation of its type with its description.
- No module SHALL be longer than 200 lines. A longer list SHALL continue in `types/<type>-2.md`, and so on.
- Running init again SHALL rewrite the modules from the theme.
- Init SHALL delete a module it generated for a type that no longer needs it, and SHALL print one line that names it.
- Init SHALL NOT delete or overwrite a file it did not generate.

#### One module per type with variations
<!-- bf:ac -->

- **When:** init runs with a theme whose `diagram` type has `flow` and `layers` variations, and whose `code` type has none
- **Then:** `types/diagram.md` lists `flow` and `layers`, and no `types/code.md` exists

#### A long list continues in a second file
<!-- bf:ac -->

- **When:** a type has more variations than fit in 200 lines
- **Then:** `types/<type>.md` and `types/<type>-2.md` hold them all, and the map line names both

#### An old module is removed
<!-- bf:ac -->

- **When:** you delete the `risk` type from the theme and run init again
- **Then:** `types/risk.md` is deleted, and init prints a line that names it

#### Your own file is kept
<!-- bf:ac -->

- **When:** you add `types/notes.md` yourself and run init again
- **Then:** `types/notes.md` is unchanged

### Theme descriptions
<!-- bf:req -->

- A description from a theme SHALL be cleaned and cut before it goes into a skill, a module, or the legend.

- A description longer than 300 characters SHALL be cut at 300, and init SHALL print one warning line that names the template file.
- U+1BCA0 to U+1BCA3 and U+FFF0 to U+FFF8 SHALL be removed, next to the characters that are already removed.

#### Long description is cut
<!-- bf:ac -->

- **When:** `req/card.html` has a description of 400 characters, and init runs
- **Then:** the module holds its first 300 characters, and one warning line names `req/card.html`

#### Shipped descriptions are whole
<!-- bf:ac -->

- **When:** init runs with the `default` theme or the `webawesome` theme
- **Then:** no description is cut

#### More hidden characters are removed
<!-- bf:ac -->

- **When:** a description holds U+1BCA0 and U+FFF0
- **Then:** neither the skill files nor the module files hold them

### Project copy in hooks
<!-- bf:req -->

- The hooks that init writes SHALL run the project's own copy of beautifact, and SHALL NOT run a global `bf`.

- The config key `installDir` SHALL name the beautifact folder itself, the one that holds `dist/bin.js`, as a path relative to the project root or an absolute one. The folder MAY have any name.
- With no `installDir`, init SHALL use only `node_modules/beautifact` in the project root. It SHALL NOT search any other folder.
- An `installDir` that is empty, is not text, starts with two slashes (a network share), names a drive with no slash after it, or holds a character other than letters, digits, spaces, `.`, `_`, `-`, `(`, `)`, `:`, `/` and `\`, SHALL be ignored with one warning line, and the project root is used.
- A hook command that a shell reads SHALL put a path with a space or a bracket inside double quotes.
- Running init again SHALL replace the hook commands that an earlier version wrote, and SHALL keep the rest of the file as it is. A hook to a former `installDir` folder that is not named `beautifact` stays.
- When no copy is found, init SHALL still write the hooks, and SHALL print one warning line that says to install beautifact in the project.
- The Claude Code hook SHALL find the copy from the project root that Claude Code gives it, so it works when the agent's current folder is another one.
- The Claude Code hook SHALL name the program and its arguments separately, so no shell reads the path.
- `bf hook` SHALL take `CLAUDE_PROJECT_DIR` as the project root when it holds an absolute path, and the current folder otherwise.

#### Global command is not used
<!-- bf:ac -->

- **When:** init wrote the hooks, another `bf` is installed globally, and the project's copy is removed
- **Then:** the hook does not run the global `bf`

#### Old hook is updated
<!-- bf:ac -->

- **When:** `.claude/settings.json` holds the hook `npx --no-install bf hook` and other settings, and init runs again
- **Then:** the file holds the new hook once, not the old one, and the other settings are unchanged

#### Configured folder
<!-- bf:ac -->

- **When:** `installDir` names another beautifact folder, such as `../../node_modules/beautifact`, by a relative or an absolute path
- **Then:** the hooks run that copy

#### Copy in a parent folder is not used
<!-- bf:ac -->

- **When:** beautifact is installed only in the `node_modules` of a parent folder, and the config has no `installDir`
- **Then:** the hooks name the path in the project root, one warning line says to install beautifact in the project, and the parent's copy does not run

#### Network share is refused
<!-- bf:ac -->

- **When:** `installDir` starts with two slashes, such as `//host.example/share`
- **Then:** one warning line names `installDir`, init opens nothing at that path, and the hooks name the path in the project root

#### Unusable configured folder
<!-- bf:ac -->

- **When:** `installDir` holds `tools; del x`
- **Then:** one warning line names `installDir`, no hook holds that text, and the hooks name the path in the project root

#### Hook run from a subfolder
<!-- bf:ac -->

- **When:** the agent's current folder is a subfolder of the project, and it writes a watched file
- **Then:** the Claude Code hook runs the project's copy, and the page of that file is built

#### Copy inside a subfolder is not run
<!-- bf:ac -->

- **When:** the current folder holds its own `node_modules/beautifact`
- **Then:** the Claude Code hook runs the project's copy, not that one

#### Relative hook is updated
<!-- bf:ac -->

- **When:** `.claude/settings.json` holds `node node_modules/beautifact/dist/bin.js hook`, and init runs again
- **Then:** the file holds the new hook once, not the old one, and the other settings are unchanged

### Unreadable lock
<!-- bf:req -->

- A lock file that exists and cannot be read SHALL NOT make a command wait forever.
- After a short wait, the command SHALL run without the lock and print one warning line, as it does for a lock that is not a regular file.

#### Lock with no read permission
<!-- bf:ac -->

- **When:** `beautifact/.lock` exists, cannot be read, and a build runs
- **Then:** the page is written, one warning line names the lock, and the command exits with code 0
- **And:** on Windows the lock is made unreadable through its access rules

#### Lock that is briefly denied
<!-- bf:ac -->

- **When:** another command deletes the lock while this one tries to read it
- **Then:** this command takes the lock and prints no warning
