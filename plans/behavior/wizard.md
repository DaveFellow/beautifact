# Wizard
<!-- bf:sec -->

## Behavior
<!-- bf:sec -->

### Detect framework
<!-- bf:req -->

- Init SHALL detect a framework by its folder, ask to confirm the framework or none, ask the mode, and then write the config, the skill, the always-on line, and the hooks.
- Init SHALL write only the files the design lists.
- It SHALL add to a file that already exists and SHALL NOT replace what that file holds, except the skill and module files, which beautifact owns, rewrites, and removes.
- It SHALL NOT write through a symlink.

#### Framework folder is proposed
<!-- bf:ac -->

- **When:** init runs in a project that contains a framework folder
- **Then:** it proposes that framework and writes that adapter's watch list

#### Init keeps what a settings file already holds
<!-- bf:ac -->

- **When:** init runs in a project whose agent settings file and always-loaded file already have content
- **Then:** that content is still there, byte for byte, next to what init added

#### Init writes only its listed files
<!-- bf:ac -->

- **When:** init finishes
- **Then:** no file outside the design's list was created or changed

#### Init refuses a symlinked target
<!-- bf:ac -->

- **When:** a file init would write is a symlink, or sits under one
- **Then:** that file is not written, one warning line is printed, and the other files are written

#### Init leaves a target it cannot add to unchanged
<!-- bf:ac -->

- **When:** a file init writes is a folder or a pipe, is over 5 MB, is JSON that is broken or not UTF-8, or holds another kind of value where the entry goes
- **Then:** that file is unchanged, one warning line names it, the other files are written, and the command exits with code 0
- **And:** on Windows a pipe cannot be created at a file path, so the pipe case is not verified

#### Init leaves a hard-linked target unchanged
<!-- bf:ac -->

- **When:** a file init writes has more than one hard link
- **Then:** that file is unchanged under every name, one warning line names it, the other files are written, and the command exits with code 0

#### Unusable config stops init
<!-- bf:ac -->

- **When:** `beautifact/config.json` exists and is a folder or broken JSON
- **Then:** init writes nothing, prints one config error line, and exits with code 0

### Two modes
<!-- bf:req -->

- Auto mode SHALL rebuild a watched artifact on every write.
- Manual mode SHALL build a page only on request and SHALL flag a stale page.

#### Auto rebuilds a watched write
<!-- bf:ac -->

- **When:** the mode is auto and a watched file is written
- **Then:** the page is rebuilt

#### Manual flags a stale page
<!-- bf:ac -->

- **When:** the mode is manual and a built source is edited without a build
- **Then:** status lists the page as stale

### Framework files unchanged
<!-- bf:req -->

- When a framework is found, init SHALL state that builds never change that framework's files, so its commands and validation keep working.
- The next line SHALL state that `bf patch` changes one block only when you run it.

#### Init states the files stay untouched
<!-- bf:ac -->

- **When:** init finds a framework
- **Then:** its message says that builds never change the framework files
- **And:** it says that `bf patch` changes one block only when you run it

### Non-interactive init
<!-- bf:req -->

- Init SHALL accept a framework flag, a mode flag, and a yes flag for non-interactive use.
- Init SHALL write the config, both skills, the always-on line, the hooks, the default theme, and a `package.json` in the tool directory.
- A theme file or a `package.json` that already exists SHALL be kept unchanged.
- Running it again SHALL re-sync the skills and the legend with the theme.

#### Yes flag writes without questions
<!-- bf:ac -->

- **When:** init runs with a framework, a mode, and yes
- **Then:** it writes the config, both skills, the line, the hooks, the default theme, and `beautifact/package.json` without asking

#### Second run re-syncs the legend
<!-- bf:ac -->

- **When:** init runs again after the theme gains a type
- **Then:** the skill and the legend list that type

#### Existing theme files are kept
<!-- bf:ac -->

- **When:** `beautifact/themes/default/req/default.html` and `beautifact/package.json` were edited, and init runs again
- **Then:** both files are byte-identical to before

### Agent choice
<!-- bf:req -->

- Init SHALL install only for the agents you choose: Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, OpenCode, or Antigravity.

- With no saved choice, init SHALL ask which agent you use, suggesting the one it finds in the project, and then which others you want.
- Init SHALL save the choice in `beautifact/config.json`, and SHALL NOT ask again while it is saved.
- `--agents` SHALL set the list without questions. An unknown name SHALL write nothing and exit with code 1.
- With `--yes`, no `--agents`, and no saved choice, init SHALL install for Claude Code and Cursor.
- When you drop an agent, init SHALL delete the skill and module files it generated for that agent only, and print each one.
- Init SHALL NOT delete a file that a chosen agent still uses.
- Init SHALL leave the settings and instruction files of a dropped agent unchanged, and SHALL print which of them still hold what init added.
- With no saved choice, no agent counts as dropped. When the new choice cannot be saved, init SHALL delete nothing.
- Automatic rebuild SHALL be installed for Claude Code and Cursor only. The skill of another agent SHALL tell it to run `bf build` after it writes a watched file.

#### Only the chosen agent is installed
<!-- bf:ac -->

- **When:** init runs with `--agents codex`
- **Then:** it writes the skills under `.agents/skills/`, and writes nothing under `.claude/` or `.cursor/`

#### The choice is remembered
<!-- bf:ac -->

- **When:** init ran with `--agents claude,codex` and runs again with no flag
- **Then:** it asks no agent question and updates both

#### A dropped agent loses its skills
<!-- bf:ac -->

- **When:** `claude,cursor` is saved and init runs with `--agents claude`
- **Then:** the generated skills under `.cursor/skills/` are deleted and named, and `.cursor/hooks.json` is unchanged

#### A shared folder is kept
<!-- bf:ac -->

- **When:** `codex,copilot` is saved and init runs with `--agents codex`
- **Then:** the skills under `.agents/skills/` are still there

#### Unknown agent name
<!-- bf:ac -->

- **When:** init runs with `--agents foo`
- **Then:** it writes nothing, prints one line that names `foo`, and exits with code 1

### Read blocks
<!-- bf:req -->

- For Gemini CLI, OpenCode, and Antigravity, init SHALL add a block that stops the agent from reading `beautifact/`, except `beautifact/themes/`.

- For Gemini CLI, init SHALL add lines to `.geminiignore`.
- For OpenCode, init SHALL add rules to `opencode.json`.
- For Antigravity, init SHALL add a hook to `.agents/hooks.json` that runs `bf guard` before a read.
- For Codex and GitHub Copilot, init SHALL print one line that says how to block the folder yourself.
- `bf guard` SHALL refuse a read inside `beautifact/` outside `themes/`, and SHALL allow every other read.
- `bf guard` SHALL allow the read when it cannot understand its input.

#### A built page is refused
<!-- bf:ac -->

- **When:** `bf guard` receives an Antigravity read of `beautifact/docs/a.html`
- **Then:** it answers deny with a short reason

#### A theme file is allowed
<!-- bf:ac -->

- **When:** `bf guard` receives a read of `beautifact/themes/default/theme.html`
- **Then:** it answers allow

#### Gemini CLI gets ignore lines
<!-- bf:ac -->

- **When:** init runs with `--agents gemini`
- **Then:** `.geminiignore` blocks `beautifact/` and keeps `beautifact/themes/` readable

#### Codex gets a hint
<!-- bf:ac -->

- **When:** init runs with `--agents codex`
- **Then:** it prints one line that says how to block `beautifact/`

### Safe init writes
<!-- bf:req -->

- Init SHALL NOT write or delete a file outside the project when a path changes between its check and its write.

- After init opens or creates a target, it SHALL check that the real path is inside the project before it writes any content. Otherwise it SHALL leave the outside file unchanged and print one warning line.
- Before it deletes a file, init SHALL check the real path of its folder again.
- A Windows junction SHALL count as a symlink.
- Before init writes a settings file it edited, it SHALL parse the new text. When that text is not valid, the file SHALL stay unchanged, with one warning line.

#### Target swapped after the check
<!-- bf:ac -->

- **When:** a settings file, or its folder, is replaced by a link to the outside after the check and before the write
- **Then:** the outside file keeps its content, and one warning line names the target

#### Folder swapped before a delete
<!-- bf:ac -->

- **When:** init drops an agent, and its skills folder is replaced by a link to the outside after the check
- **Then:** no file outside the project is deleted, and one warning line is printed

#### Tool folder is a junction
<!-- bf:ac -->

- **When:** `.claude` is a Windows junction to a folder outside the project, and init runs
- **Then:** nothing is written in that folder, one warning line is printed, and the other files are written
- **And:** on other systems a junction does not exist, so this case runs on Windows only

#### Edited settings stay valid
<!-- bf:ac -->

- **When:** init adds its entries to a valid settings file
- **Then:** the file is still valid JSON and holds every entry it had

### Limits on piped answers
<!-- bf:req -->

- When its answers come from a pipe, init SHALL read at most 64 KB and SHALL wait at most 30 seconds with no new input.

- The wait SHALL start again each time input arrives.
- Init SHALL continue as soon as it has the answers it needs, also when the pipe stays open.
- Past either limit, init SHALL write nothing, print one error line that names the flags that answer the questions, and exit with code 1.
- A person who answers at a terminal SHALL have no limit. When flags or the saved config answer every question, init SHALL NOT read the pipe.

#### Pipe that stays open
<!-- bf:ac -->

- **When:** a pipe sends every answer and does not close
- **Then:** init finishes and exits with code 0, without waiting for the pipe

#### Silent pipe
<!-- bf:ac -->

- **When:** a pipe sends nothing for 30 seconds
- **Then:** nothing is written, one line on the error stream names `--framework`, `--mode`, `--agents`, and `--yes`, and init exits with code 1

#### Slow answers
<!-- bf:ac -->

- **When:** a pipe sends one answer every 20 seconds
- **Then:** init finishes with those answers

#### Endless input
<!-- bf:ac -->

- **When:** a pipe sends more than 64 KB with no line end
- **Then:** nothing is written, and init exits with code 1

#### Flags skip the pipe
<!-- bf:ac -->

- **When:** init runs with `--yes` and an open, silent pipe
- **Then:** it finishes without waiting

### Leftover skills
<!-- bf:req -->

- When a project has a config with no saved agents, init SHALL name the skill folders that an earlier version wrote for agents you did not choose.
- It SHALL print one line for them, and SHALL NOT delete them.

#### Old skills are named
<!-- bf:ac -->

- **When:** a config has no saved agents, `.claude/skills/beautifact/` and `.cursor/skills/beautifact/` exist, and init runs with `--agents codex`
- **Then:** one line names both folders and says that you can delete them, and both are unchanged

#### Nothing left over
<!-- bf:ac -->

- **When:** the same project has neither folder
- **Then:** init prints no such line
