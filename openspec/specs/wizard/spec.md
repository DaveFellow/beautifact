# wizard Specification

## Purpose
Init detects a framework by its folder, confirms the framework and the mode, and writes the config, the default theme, the skills, the always-on line, and the hooks.

## Requirements

### Requirement: Detect framework
Init SHALL detect a framework by its folder, ask to confirm the framework or none, ask the mode, and then write the config, the skill, the always-on line, and the hooks. Init SHALL write only the files the design lists. It SHALL add to a file that already exists and SHALL NOT replace what that file holds, except the skill and module files, which beautifact owns, rewrites, and removes. It SHALL NOT write through a symlink.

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

### Requirement: Two modes
Auto mode SHALL rebuild a watched artifact on every write. Manual mode SHALL build a page only on request and SHALL flag a stale page.

#### Scenario: Auto rebuilds a watched write
- **WHEN** the mode is auto and a watched file is written
- **THEN** the page is rebuilt

#### Scenario: Manual flags a stale page
- **WHEN** the mode is manual and a built source is edited without a build
- **THEN** status lists the page as stale

### Requirement: Framework files unchanged
<!-- bf:req $op:modified -->

When a framework is found, init SHALL state that builds never change that framework's files, so its commands and validation keep working. The next line SHALL state that `bf patch` changes one block only when you run it.

#### Scenario: Init states the files stay untouched
<!-- bf:ac -->

- **WHEN** init finds a framework
- **THEN** its message says that builds never change the framework files
- **AND** it says that `bf patch` changes one block only when you run it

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

### Requirement: Agent choice
Init SHALL install only for the agents you choose: Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, OpenCode, or Antigravity.
- With no saved choice, init SHALL ask which agent you use, suggesting the one it finds in the project, and then which others you want.
- Init SHALL save the choice in `beautifact/config.json`, and SHALL NOT ask again while it is saved.
- `--agents` SHALL set the list without questions. An unknown name SHALL write nothing and exit with code 1.
- With `--yes`, no `--agents`, and no saved choice, init SHALL install for Claude Code and Cursor.
- When you drop an agent, init SHALL delete the skill and module files it generated for that agent only, and print each one.
- Init SHALL NOT delete a file that a chosen agent still uses.
- Init SHALL leave the settings and instruction files of a dropped agent unchanged, and SHALL print which of them still hold what init added.
- With no saved choice, no agent counts as dropped. When the new choice cannot be saved, init SHALL delete nothing.
- Automatic rebuild SHALL be installed for Claude Code and Cursor only. The skill of another agent SHALL tell it to run `bf build` after it writes a watched file.

#### Scenario: Only the chosen agent is installed
- **WHEN** init runs with `--agents codex`
- **THEN** it writes the skills under `.agents/skills/`, and writes nothing under `.claude/` or `.cursor/`

#### Scenario: The choice is remembered
- **WHEN** init ran with `--agents claude,codex` and runs again with no flag
- **THEN** it asks no agent question and updates both

#### Scenario: A dropped agent loses its skills
- **WHEN** `claude,cursor` is saved and init runs with `--agents claude`
- **THEN** the generated skills under `.cursor/skills/` are deleted and named, and `.cursor/hooks.json` is unchanged

#### Scenario: A shared folder is kept
- **WHEN** `codex,copilot` is saved and init runs with `--agents codex`
- **THEN** the skills under `.agents/skills/` are still there

#### Scenario: Unknown agent name
- **WHEN** init runs with `--agents foo`
- **THEN** it writes nothing, prints one line that names `foo`, and exits with code 1

### Requirement: Read blocks
For Gemini CLI, OpenCode, and Antigravity, init SHALL add a block that stops the agent from reading `beautifact/`, except `beautifact/themes/`.
- For Gemini CLI, init SHALL add lines to `.geminiignore`.
- For OpenCode, init SHALL add rules to `opencode.json`.
- For Antigravity, init SHALL add a hook to `.agents/hooks.json` that runs `bf guard` before a read.
- For Codex and GitHub Copilot, init SHALL print one line that says how to block the folder yourself.
- `bf guard` SHALL refuse a read inside `beautifact/` outside `themes/`, and SHALL allow every other read.
- `bf guard` SHALL allow the read when it cannot understand its input.

#### Scenario: A built page is refused
- **WHEN** `bf guard` receives an Antigravity read of `beautifact/docs/a.html`
- **THEN** it answers deny with a short reason

#### Scenario: A theme file is allowed
- **WHEN** `bf guard` receives a read of `beautifact/themes/default/theme.html`
- **THEN** it answers allow

#### Scenario: Gemini CLI gets ignore lines
- **WHEN** init runs with `--agents gemini`
- **THEN** `.geminiignore` blocks `beautifact/` and keeps `beautifact/themes/` readable

#### Scenario: Codex gets a hint
- **WHEN** init runs with `--agents codex`
- **THEN** it prints one line that says how to block `beautifact/`

### Requirement: Safe init writes
<!-- bf:req $op:added -->

Init SHALL NOT write or delete a file outside the project when a path changes between its check and its write.
- After init opens or creates a target, it SHALL check that the real path is inside the project before it writes any content. Otherwise it SHALL leave the outside file unchanged and print one warning line.
- Before it deletes a file, init SHALL check the real path of its folder again.
- A Windows junction SHALL count as a symlink.
- Before init writes a settings file it edited, it SHALL parse the new text. When that text is not valid, the file SHALL stay unchanged, with one warning line.

#### Scenario: Target swapped after the check
<!-- bf:ac -->

- **WHEN** a settings file, or its folder, is replaced by a link to the outside after the check and before the write
- **THEN** the outside file keeps its content, and one warning line names the target

#### Scenario: Folder swapped before a delete
<!-- bf:ac -->

- **WHEN** init drops an agent, and its skills folder is replaced by a link to the outside after the check
- **THEN** no file outside the project is deleted, and one warning line is printed

#### Scenario: Tool folder is a junction
<!-- bf:ac -->

- **WHEN** `.claude` is a Windows junction to a folder outside the project, and init runs
- **THEN** nothing is written in that folder, one warning line is printed, and the other files are written
- **AND** on other systems a junction does not exist, so this case runs on Windows only

#### Scenario: Edited settings stay valid
<!-- bf:ac -->

- **WHEN** init adds its entries to a valid settings file
- **THEN** the file is still valid JSON and holds every entry it had

### Requirement: Limits on piped answers
<!-- bf:req $op:added -->

When its answers come from a pipe, init SHALL read at most 64 KB and SHALL wait at most 30 seconds with no new input.
- The wait SHALL start again each time input arrives.
- Init SHALL continue as soon as it has the answers it needs, also when the pipe stays open.
- Past either limit, init SHALL write nothing, print one error line that names the flags that answer the questions, and exit with code 1.
- A person who answers at a terminal SHALL have no limit. When flags or the saved config answer every question, init SHALL NOT read the pipe.

#### Scenario: Pipe that stays open
<!-- bf:ac -->

- **WHEN** a pipe sends every answer and does not close
- **THEN** init finishes and exits with code 0, without waiting for the pipe

#### Scenario: Silent pipe
<!-- bf:ac -->

- **WHEN** a pipe sends nothing for 30 seconds
- **THEN** nothing is written, one line on the error stream names `--framework`, `--mode`, `--agents`, and `--yes`, and init exits with code 1

#### Scenario: Slow answers
<!-- bf:ac -->

- **WHEN** a pipe sends one answer every 20 seconds
- **THEN** init finishes with those answers

#### Scenario: Endless input
<!-- bf:ac -->

- **WHEN** a pipe sends more than 64 KB with no line end
- **THEN** nothing is written, and init exits with code 1

#### Scenario: Flags skip the pipe
<!-- bf:ac -->

- **WHEN** init runs with `--yes` and an open, silent pipe
- **THEN** it finishes without waiting

### Requirement: Leftover skills
<!-- bf:req $op:added -->

When a project has a config with no saved agents, init SHALL name the skill folders that an earlier version wrote for agents you did not choose. It SHALL print one line for them, and SHALL NOT delete them.

#### Scenario: Old skills are named
<!-- bf:ac -->

- **WHEN** a config has no saved agents, `.claude/skills/beautifact/` and `.cursor/skills/beautifact/` exist, and init runs with `--agents codex`
- **THEN** one line names both folders and says that you can delete them, and both are unchanged

#### Scenario: Nothing left over
<!-- bf:ac -->

- **WHEN** the same project has neither folder
- **THEN** init prints no such line
