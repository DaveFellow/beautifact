# parser Specification Delta

## ADDED Requirements

### Requirement: History limit
<!-- bf:req $op:added -->

The config SHALL accept `history`, the number of versions to keep for each source.
- After a build saves a version, the oldest versions above that number SHALL be deleted, the `.md` and the `.html` of each.
- Version numbers SHALL keep counting up, and a number SHALL NOT be used again.
- With no `history`, every version SHALL be kept.
- A `history` that is not a whole number of 1 or more SHALL be reported with its config line, and every version SHALL be kept.
- Init SHALL write `"history": 15` in a new config, and SHALL NOT add it to a config that already exists.
- A version that is, or sits under, a symlink SHALL NOT be deleted.

#### Scenario: Oldest version is deleted
<!-- bf:ac -->

- **WHEN** `history` is 15, a source has the versions `v0001` to `v0015`, and a build saves a new one
- **THEN** the history holds `v0002` to `v0016`, and both files of `v0001` are gone

#### Scenario: A lower limit applies at the next save
<!-- bf:ac -->

- **WHEN** a source has 20 versions, `history` is set to 5, and a build saves a new one
- **THEN** the history holds `v0017` to `v0021`

#### Scenario: No limit keeps every version
<!-- bf:ac -->

- **WHEN** the config has no `history`, and a source with 30 versions is built after an edit
- **THEN** the history holds 31 versions

#### Scenario: Unusable limit deletes nothing
<!-- bf:ac -->

- **WHEN** `history` is `0`, `-1`, `2.5`, or `"15"`, and a build saves a version
- **THEN** one report line names that config line, and no version is deleted

#### Scenario: New project gets a limit
<!-- bf:ac -->

- **WHEN** init writes a new config
- **THEN** it holds `"history": 15`

#### Scenario: Deleted version cannot be compared
<!-- bf:ac -->

- **WHEN** `v0001` was deleted, and `bf diff docs/login.md --from v0001` runs
- **THEN** it prints one error line and exits with code 1

### Requirement: Show command
<!-- bf:req $op:added -->

`bf show <id>` SHALL print the Markdown of the one block that owns that id, byte for byte, and nothing else.
- A block SHALL be its hint and the content that hint types. For a section, it SHALL start at the heading. For a closed range, it SHALL include the closing hint.
- The id SHALL be looked up in the id registry and confirmed in the source. An id that no watched source owns, or that two blocks have, SHALL print one error line and exit with code 1.
- It SHALL write no file.

#### Scenario: One block is printed
<!-- bf:ac -->

- **WHEN** `docs/login.md` holds the block `k7m2`, and `bf show k7m2` runs
- **THEN** the output is that block's Markdown, with its hint, and holds no text of any other block

#### Scenario: Section block starts at its heading
<!-- bf:ac -->

- **WHEN** the hint with the id `k7m2` is the first line under `### Log in`
- **THEN** the output starts with `### Log in` and ends where that section ends

#### Scenario: Unknown id
<!-- bf:ac -->

- **WHEN** `bf show zzzz` runs and no block has that id
- **THEN** one line on the error stream names `zzzz`, and the command exits with code 1

### Requirement: Patch command
<!-- bf:req $op:added -->

`bf patch <id>` SHALL replace the block that owns that id with the Markdown it reads from standard input, and then build that source's page.
- A block SHALL cover the same text that `bf show` prints.
- Every byte of the source outside the block SHALL stay the same. The new text SHALL get the line endings of the source.
- The new text SHALL hold the same id, on its first block, once. The rest of the source SHALL still hold the same blocks after the change.
- When the id is unknown or is on two blocks, when the new text is empty, breaks one of these rules, or makes the source larger than 5 MB, nothing SHALL be written. One error line SHALL say why and what to fix, and the command SHALL exit with code 1.
- It SHALL follow the same path and symlink rules as identify, and the same lock.
- Started at a terminal with no pipe, it SHALL print one error line and exit with code 1, and SHALL NOT wait for typed text.

#### Scenario: One block is replaced
<!-- bf:ac -->

- **WHEN** `docs/login.md` holds the block `k7m2`, and `bf patch k7m2` receives a new version of it with the same id
- **THEN** the source holds the new block, every byte outside it is unchanged, and the page shows the new text

#### Scenario: Changed id is refused
<!-- bf:ac -->

- **WHEN** the new text has the id `k7m3`, or has no id
- **THEN** the source is unchanged, one line on the error stream says that the id must stay `k7m2`, and the command exits with code 1

#### Scenario: Unknown or repeated id is refused
<!-- bf:ac -->

- **WHEN** no block has the id, or two blocks have it
- **THEN** no file changes, one line on the error stream names the id, and the command exits with code 1

#### Scenario: Text that swallows the next block is refused
<!-- bf:ac -->

- **WHEN** the new text opens a code fence and never closes it, and another block follows
- **THEN** the source is unchanged, one line on the error stream names `k7m2` and the open fence, and the command exits with code 1

#### Scenario: Line endings are kept
<!-- bf:ac -->

- **WHEN** the source uses CRLF and the new text uses LF
- **THEN** the new block is written with CRLF

### Requirement: Page size limit
<!-- bf:req $op:added -->

A page SHALL hold at most 50,000,000 bytes.
- When a page would be larger, the build SHALL stop rendering it, SHALL NOT write it or save a version, and SHALL print one `E-` line that names the source.
- The previous page SHALL stay, the other files SHALL still build, and the command SHALL exit with code 0.

#### Scenario: Theme that multiplies content
<!-- bf:ac -->

- **WHEN** a theme writes `{{body}}` twice in a template, and a source nests that block 30 times
- **THEN** the build ends with one `E-` line that names the source, the previous page is unchanged, and another source still builds

#### Scenario: Large normal page is written
<!-- bf:ac -->

- **WHEN** a 4 MB source is built with the `default` theme
- **THEN** its page is written and no line names the limit

### Requirement: Deep nesting builds in time
<!-- bf:req $op:added -->

The build time of nested closed ranges SHALL grow with the size of the source, not with the depth times the size. Nesting of closed ranges SHALL have no depth limit.

#### Scenario: Deeply nested ranges
<!-- bf:ac -->

- **WHEN** a source nests 20,000 closed ranges, each with one paragraph, and a build runs
- **THEN** the page is written within 3 s, and holds all 20,000 paragraphs

### Requirement: Failed link check
<!-- bf:req $op:added -->

When the tool cannot tell whether a path is a symlink, it SHALL treat the path as blocked, unless the path does not exist.
- A build SHALL skip a blocked source or tool file with one warning line, and the other files SHALL still build.
- The serve command SHALL answer a blocked path with status 404.
- The history cleanup SHALL keep a version whose path is blocked, with one warning line.

#### Scenario: Link check is denied
<!-- bf:ac -->

- **WHEN** the system denies the check of one folder on the path of a file, and a build runs
- **THEN** that file is not read or written, one warning line names it, and the other files build
- **AND** on Windows `chmod` cannot deny a check, so the test makes the check fail there instead

#### Scenario: Missing path is not blocked
<!-- bf:ac -->

- **WHEN** a page is built for the first time, so its folder does not exist
- **THEN** the folder and the page are written, with no warning

## MODIFIED Requirements

### Requirement: Paths stay in the project
<!-- bf:req $op:modified -->

The tool SHALL write only under the tool directory, except that the identify command edits hints in the source, and the patch command replaces one block of a source. A source path that resolves outside the project root SHALL be refused with one error line, nothing SHALL be written, and the command SHALL exit with code 1. An absolute path inside the root SHALL be accepted. A backslash in a source path SHALL count as a folder separator for these checks, and a path that still holds a `.` or `..` segment after them SHALL be refused, absolute paths and the source path a page stores included, so no path can skip the symlink checks below. A watched file these checks refuse SHALL be skipped with one warning line on the standard output while the other files build, and the command SHALL exit with code 0; a path the person names SHALL be refused with one error line and exit code 1. A page whose stored source path these checks refuse SHALL be skipped with one warning, and that path SHALL NOT be checked for existence. A history version given to the diff command SHALL look like v0001, or v10000 past v9999. A source that is a symlink SHALL be built when its real path is inside the project root, and SHALL be skipped with one warning line when its real path is outside it; the other files SHALL still build. The identify, diff, export, and status commands SHALL apply the same rule to a symlinked source, and identify SHALL NOT write a skipped source. When a symlinked source's real path is inside the project root, identify SHALL write the ids into that real file, also when the source sits under a symlinked folder inside the root. A source whose real path cannot be resolved SHALL be skipped the same way. A write under the tool directory SHALL be skipped with one warning line when its target, or any folder on its path below the project root (the tool directory itself included), is a symlink, including a symlink whose target does not exist. This covers every file the tool writes: pages, history, the id registry, the config, feature files, and the build log. The other writes SHALL still happen. A file under the tool directory that is, or sits under, a symlink SHALL NOT be read either, and SHALL be skipped with one warning line. A path that is both read and written in one command SHALL get one warning line, not one per skipped read and write. A symlinked id registry SHALL be treated as empty, and a symlinked config SHALL be treated as absent (see «Bad input never stops a command»). A history folder that is, or sits under, a symlink SHALL NOT be listed. The feature owner record `feature-sources.json` SHALL follow the same rules as the id registry: when it is linked, larger than 5 MB, malformed, or not an object whose values are all strings, it SHALL be treated as empty with one warning line, and SHALL NOT be followed. These warnings SHALL exit with code 0.

#### Scenario: Symlink outside the root is skipped
<!-- bf:ac -->

- **WHEN** a watched source is a symlink to a file outside the project root and a build of all files runs
- **THEN** that file is skipped with one warning line, the other files build, and the command exits with code 0

#### Scenario: Symlink inside the root is built
<!-- bf:ac -->

- **WHEN** a source is a symlink to a file inside the project root and a build runs
- **THEN** its page is built as it is for the target file

#### Scenario: Write through a symlink is skipped
<!-- bf:ac -->

- **WHEN** the build log is a symlink and a build runs
- **THEN** the link's target is unchanged, the page is written, and one warning line is printed

#### Scenario: Identify skips a symlink outside the root
<!-- bf:ac -->

- **WHEN** a source is a symlink to a file outside the project root and identify runs on it
- **THEN** the target file is unchanged, one warning line is printed, and the command exits with code 0

#### Scenario: Export skips a symlink outside the root
<!-- bf:ac -->

- **WHEN** a source is a symlink to a file outside the project root and export runs on it
- **THEN** no feature file is written for it, one warning line is printed, and the command exits with code 0

#### Scenario: Diff skips a symlink outside the root
<!-- bf:ac -->

- **WHEN** a source is a symlink to a file outside the project root and diff runs on it
- **THEN** no history file is written, one warning line is printed, and the command exits with code 0

#### Scenario: Status skips a symlink outside the root
<!-- bf:ac -->

- **WHEN** a page's stored source path is a symlink to a file outside the project root and status runs
- **THEN** status does not read the target, prints one warning line, and exits with code 0

#### Scenario: Dangling symlink in the tool directory is not followed
<!-- bf:ac -->

- **WHEN** the id registry is a symlink to a path that does not exist and a build runs
- **THEN** nothing is created at the link's target, the page is written, and one warning line is printed

#### Scenario: Symlinked tool folder is not followed
<!-- bf:ac -->

- **WHEN** the history folder is a symlink to a folder outside the project root and a built file is built again
- **THEN** nothing is written into the link's target, the page is written, and one warning line is printed

#### Scenario: Symlinked page still records ids
<!-- bf:ac -->

- **WHEN** a page path is a symlink and a build runs
- **THEN** the link's target is unchanged, the id registry still lists the file's ids, and one warning line is printed

#### Scenario: Identify writes through an inside symlink
<!-- bf:ac -->

- **WHEN** a source is a symlink to a file inside the project root, its blocks have no ids, and identify runs on it
- **THEN** the target file's hints gain the ids, the id registry lists them, and the link is still a symlink
- **AND** on Linux the link target keeps `/` separators, as in `../notes/login.md`
- **AND** on Windows the link target keeps `\` separators, as in `..\notes\login.md`

#### Scenario: Symlinked history is not read
<!-- bf:ac -->

- **WHEN** a history version file is a symlink to a file outside the project root and diff runs on that source
- **THEN** the link's target is not read, one warning line is printed, and the command exits with code 0

#### Scenario: Symlinked id registry is not read
<!-- bf:ac -->

- **WHEN** the id registry is a symlink to a registry file outside the project root and the index command runs
- **THEN** no id or title from that file is printed, one warning line is printed, and the command exits with code 0

#### Scenario: Symlinked config is not read
<!-- bf:ac -->

- **WHEN** the config is a symlink to a config file outside the project root with a different watch list, and a build of all files runs
- **THEN** that file's watch list is not used, one warning line is printed, and the command exits with code 0

#### Scenario: Symlinked feature owner record is not read
<!-- bf:ac -->

- **WHEN** `beautifact/feature-sources.json` is a symlink to a file outside the project root and export runs
- **THEN** that file is not read, it counts as empty, one warning line is printed, and the command exits with code 0

#### Scenario: Backslash path cannot skip the symlink check
<!-- bf:ac -->

- **WHEN** a watched file is named `n\..\L\x.md`, `beautifact/docs/L` is a symlink to a folder outside the project root, and a build of all files runs
- **THEN** nothing is written outside the project root, one warning line on the standard output names that file, the other files build, and the command exits with code 0
- **AND** this applies on Linux, where a file name can hold a backslash
- **AND** on Windows a backslash always separates folders, so this behavior is not verified

#### Scenario: Absolute path with a dot segment is refused
<!-- bf:ac -->

- **WHEN** a command is given the absolute path `<root>/a/../docs/login.md`, where `docs/login.md` exists
- **THEN** it prints one error line on the error stream, writes nothing, and exits with code 1

#### Scenario: Stored page source with a backslash dot segment is not checked
<!-- bf:ac -->

- **WHEN** a page under the tool directory stores the source path `<root>/a\..\..\outside.md` and status runs
- **THEN** status prints one warning line for that page, never checks whether that path exists, and exits with code 0

#### Scenario: Path outside the root is refused
<!-- bf:ac -->

- **WHEN** a command is given a source path that resolves outside the project root
- **THEN** it prints one error line, writes nothing, and exits with code 1

#### Scenario: Absolute path inside the root is accepted
<!-- bf:ac -->

- **WHEN** a command is given an absolute path to a source inside the project root
- **THEN** it runs as it does for the relative path
