# wizard Specification Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Framework files unchanged
<!-- bf:req $op:modified -->

When a framework is found, init SHALL state that builds never change that framework's files, so its commands and validation keep working. The next line SHALL state that `bf patch` changes one block only when you run it.

#### Scenario: Init states the files stay untouched
<!-- bf:ac -->

- **WHEN** init finds a framework
- **THEN** its message says that builds never change the framework files
- **AND** it says that `bf patch` changes one block only when you run it
