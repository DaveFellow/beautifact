## MODIFIED Requirements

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

#### Scenario: Invalid tag shows as div in the skill
- **WHEN** a type in the config has a tag that is not an allowed element name
- **THEN** every skill file shows `div` for that type and hold none of the tag's text, and the config is unchanged

## ADDED Requirements

### Requirement: Agent choice
Init SHALL install only for the agents you choose: Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, OpenCode, or Antigravity.
- With no saved choice, init SHALL ask which agent you use, suggesting the one it finds in the project, and then which others you want.
- Init SHALL save the choice in `beautifact/config.json`, and SHALL NOT ask again while it is saved.
- `--agents` SHALL set the list without questions. An unknown name SHALL write nothing and exit with code 1.
- With `--yes`, no `--agents`, and no saved choice, init SHALL install for Claude Code and Cursor.
- When you drop an agent, init SHALL delete the skill and module files it generated for that agent only, and print each one.
- Init SHALL NOT delete a file that a chosen agent still uses.
- Init SHALL leave the settings and instruction files of a dropped agent unchanged, and SHALL print what they still hold.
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
