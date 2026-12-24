# parser Specification

## Purpose
The parser turns hinted Markdown into one HTML page, with stable ids, lint, history, diff, and an index, and it makes no network call.

## Requirements

### Requirement: Build writes a page
A build SHALL write one HTML page under `beautifact/docs/`, in the same folders as the source, with the source's `.md` replaced by `.html` (`specs/auth/spec.md` becomes `beautifact/docs/specs/auth/spec.html`). It SHALL NOT write the source, and lint SHALL NOT either. The same source and the same config SHALL produce byte-identical HTML. A build of 1000 blocks SHALL finish within 500 ms. A source with one line of 100,000 characters SHALL also build within 500 ms, whatever the line holds, including a line that starts like a hint, a heading, or a code fence. A source of 100,000 characters made of any lines SHALL also build within 500 ms. List nesting SHALL stop at 32 levels, and deeper list markers SHALL stay text. No source content SHALL make a build fail: the page SHALL be written and the command SHALL exit with code 0. The hook that calls a build SHALL add at most 1 s per write. Every file the tool creates SHALL live in the tool directory.

#### Scenario: Mirrored page and unchanged source
- **WHEN** a build runs on hinted Markdown
- **THEN** the page exists under `beautifact/docs/` at the source's folders with a `.html` name, and the source bytes are unchanged

#### Scenario: Same input same page
- **WHEN** a build runs twice on the same source and the same config
- **THEN** the two pages are byte-identical

#### Scenario: Long line builds in time
- **WHEN** a source has one 100,000-character line that starts like a hint, a heading, or a code fence, and a build runs
- **THEN** the build finishes within 500 ms

#### Scenario: Large source builds in time
- **WHEN** a 100,000-character source made of many short lines, such as lines that each start with `[`, `- `, or `[a](//`, is built
- **THEN** the build finishes within 500 ms

#### Scenario: Deeply nested list line still builds
- **WHEN** a source has one 100,000-character line of repeated `- ` or `1. ` markers and a build runs
- **THEN** the page is written within 500 ms and the command exits with code 0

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

### Requirement: Stable ids
The block id SHALL be the id in the hint, when the hint has one, and SHALL NOT be matched by title or content. The first use of an id SHALL be kept. A later duplicate, including a retired id, SHALL be replaced on the page only with a free id, and that replacement SHALL be reused. A block with no id SHALL NOT be an error and SHALL get no id attribute. An id SHALL be retired only when it is the own id of no block in any watched file, and SHALL NOT be issued again. A citation of an id SHALL NOT keep it alive.

#### Scenario: Edit keeps the hint id
- **WHEN** a block's title and body change and the hint id stays
- **THEN** the page id stays that id and a diff marks the block changed

#### Scenario: Duplicate id is replaced only on the page
- **WHEN** two blocks are hinted with the same id
- **THEN** the first keeps it, the second gets an id that is not active or retired, and both source hints still show the original id

#### Scenario: Typed block without an id is normal
- **WHEN** a hint has a type and no id
- **THEN** the build reports no error, the block has no id attribute, and the source is unchanged

#### Scenario: Id is retired only when no watched file has it
- **WHEN** an id disappears from one watched file but is still the own id of a block in another
- **THEN** the id is not retired

#### Scenario: Id gone from every watched file
- **WHEN** an id is the own id of no block in any watched file
- **THEN** the id is retired and a later build never issues it again

#### Scenario: Citation does not keep an id
- **WHEN** an id is no block's own id but a hint still cites it
- **THEN** the id is retired and the citation is reported as unknown

### Requirement: History
Before every rebuild, the previous source and the previous page SHALL be saved in the tool history. A build whose source equals the latest saved version SHALL save no new version.

#### Scenario: Rebuild keeps the previous pair
- **WHEN** a built file is built again
- **THEN** the history holds the previous source and the previous page

#### Scenario: Unchanged rebuild saves no version
- **WHEN** a built file is built again with no change to its source
- **THEN** the history holds no new version

### Requirement: Diff by id
A diff of two versions SHALL compare blocks by id and SHALL classify each as added, changed, removed, or style-only. When `--from` is left out, the diff SHALL compare the source with the version before the latest saved one when the source equals the latest saved version, and with the latest saved version when the source differs from it. When only one version exists, it SHALL compare with that version, so an unchanged source shows no added block.

#### Scenario: Style-only change
- **WHEN** a block's variation changes and its text does not
- **THEN** the diff classifies that id as style-only

#### Scenario: Diff with no --from
- **WHEN** the history holds v0001 to v0003, the source equals v0003, and `bf diff docs/login.md` runs
- **THEN** it compares with v0002

#### Scenario: Diff with no --from after an edit
- **WHEN** the history holds v0001 and v0002, the source was edited after v0002, and `bf diff docs/login.md` runs
- **THEN** it compares with v0002

#### Scenario: Diff with one version
- **WHEN** the history holds only v0001, the source equals it, and `bf diff docs/login.md` runs
- **THEN** no id is classified as added, changed, removed, or style-only

### Requirement: Embedded index
Each page SHALL embed a JSON index from id to title, file, and status, covering other artifacts and removed ids.

#### Scenario: Index includes a removed id
- **WHEN** a page is built after a block was removed from another artifact
- **THEN** the embedded index lists that id as removed

### Requirement: Page hooks
The page SHALL put a route attribute on each top-level block and artifact, an id on every block that has one, and the block's citations as data attributes on that block's root element. The page SHALL NOT add a hidden link element for a citation.

#### Scenario: Routes ids and references
- **WHEN** a spec with nested sections and citations is built
- **THEN** every block that has an id carries it, each citation is a data attribute on its block's root element, every top-level block has a route attribute, and the page holds no hidden citation link

### Requirement: Stale page
Each page SHALL store its source hash. Status SHALL list pages older than their source. Status SHALL print one `orphan:` line for a page whose source file no longer exists. Status SHALL skip, with one warning line, a page whose stored source path resolves outside the project root or that has no stored source path, Status SHALL also skip, with one warning line, a page file that is or sits under a symlink, and a page that stores a source path but no source hash. When the pages folder or the tool directory is itself a symlink, status SHALL read no page and SHALL print one warning line. It SHALL exit with code 0.

#### Scenario: Manual edit is listed stale
- **WHEN** manual mode has a built page and the source is edited
- **THEN** status lists that page as stale

#### Scenario: Page with an outside source path is skipped
- **WHEN** a page's stored source path points outside the project root and status runs
- **THEN** status does not read that file, prints one warning line, and exits with code 0

#### Scenario: Symlinked page is not read by status
- **WHEN** a page file under the tool directory is a symlink to a file outside the project root and status runs
- **THEN** status does not read the target, prints one warning line, and exits with code 0

#### Scenario: Symlinked pages folder is not read by status
- **WHEN** the pages folder is a symlink to a folder outside the project root that holds pages, and status runs
- **THEN** status reads no file in that folder, prints one warning line, and exits with code 0

#### Scenario: Page without a source hash is skipped
- **WHEN** a page stores a source path but no source hash and status runs
- **THEN** status skips that page with one warning line, lists the other stale pages, and exits with code 0

#### Scenario: Page whose source was deleted is listed
- **WHEN** a built page's source file is deleted and status runs
- **THEN** status prints one line that starts with `orphan:` and names that page, and exits with code 0

### Requirement: Index command
The index command SHALL print one line per block, the id and then the title, for the agent.

#### Scenario: One line per block
- **WHEN** the index command runs after a build
- **THEN** each line is an id followed by that block's title

### Requirement: Feature export
The export command SHALL write the acceptance blocks as a Gherkin feature file in the tool directory's features folder. The file name SHALL be the source path without `.md`, with its folders joined by a dash. The tool SHALL record the source that wrote each feature file in `feature-sources.json` in the tool directory, and SHALL record none when the feature file's write was skipped. When that file was already written for another source, export SHALL leave it byte-identical and print one line that names both sources. Export SHALL write the steps that are present, in source order, and SHALL NOT invent a missing When or Then.

#### Scenario: Acceptance blocks become a feature file
- **WHEN** export runs on a file with two acceptance blocks
- **THEN** the feature file contains those two scenarios and their Given, When, and Then lines

#### Scenario: Feature file name comes from the path
- **WHEN** export runs on `openspec/changes/001-demo/specs/auth/spec.md`
- **THEN** the file is `openspec-changes-001-demo-specs-auth-spec.feature` in the features folder

#### Scenario: Two sources with the same feature file name
- **WHEN** export ran on `docs/a-b.md`, and then runs on `docs/a/b.md`
- **THEN** `docs-a-b.feature` is byte-identical, one line names both sources, and the command exits with code 0

#### Scenario: Export writes the steps that are present
- **WHEN** export runs on a fields block that lists Given and Then and has no When
- **THEN** the feature file contains those Given and Then lines, and does not contain a When line for that scenario

#### Scenario: Export writes an unusual order as written
- **WHEN** export runs on a fields block that lists Then, then When, then And
- **THEN** the feature file contains those three steps in that source order

### Requirement: Identify command
The identify command SHALL give every typed block with no id a free random id, write it into that block's hint, and register all ids. It SHALL print one wrote line per change. It SHALL edit hints only. A build and lint SHALL NOT edit the source.

#### Scenario: Typed blocks get ids
- **WHEN** identify runs on a file with two typed blocks that have no id
- **THEN** each hint gains a free id, the id registry lists both, and one wrote line is printed per change

#### Scenario: Only hints change
- **WHEN** identify runs on a file
- **THEN** every byte outside the changed hints is identical to before

#### Scenario: Existing ids are kept
- **WHEN** identify runs on a file whose blocks already have ids
- **THEN** no hint changes and no line is printed

#### Scenario: Cited block keeps the agent's id
- **WHEN** a block has the id a citation uses and identify runs
- **THEN** that id is unchanged

### Requirement: Command line
An unknown verb, or no verb, SHALL print the usage line and exit with code 1. The diff command SHALL take its version only as `--from <version>`, and a second file argument SHALL be a usage mistake. The usage line SHALL name every verb and flag the command accepts, including `serve [--port <n>]`. A line that comes with exit code 1 SHALL go to the error stream, and every other line SHALL go to the standard output.

#### Scenario: Unknown verb prints the usage line
- **WHEN** `bf nope` runs, and then `bf` with no verb
- **THEN** each prints the usage line to the error stream, prints nothing to the standard output, and exits with code 1

#### Scenario: Diff takes its version only through the flag
- **WHEN** `bf diff docs/login.md v0001` runs
- **THEN** it prints the usage line to the error stream, compares nothing, and exits with code 1

#### Scenario: Usage line names the from flag
- **WHEN** the usage line is printed
- **THEN** it holds `diff <file> [--from <version>]`

#### Scenario: Warnings go to the standard output
- **WHEN** a build reports a warning and exits with code 0
- **THEN** the warning line is on the standard output and the error stream is empty

#### Scenario: Usage line names serve
- **WHEN** the usage line is printed
- **THEN** it holds `serve [--port <n>]`

### Requirement: Offline build
The parser SHALL make no network call. A URL or a script inside the Markdown SHALL NOT be fetched or evaluated by the parser. A page MAY load its configured assets from the network when it is opened. A page opened from disk with no network SHALL still show its content. A link or image target that starts with `//` SHALL render as plain text, not a link or image, with one warning line that names the target. Only the serve command SHALL open a socket, and it SHALL only listen on `127.0.0.1`.

#### Scenario: Protocol-relative link stays text
- **WHEN** a source has the link `[x](//host/path)` and a build runs
- **THEN** the page has no link to `//host/path`, the text `x` is shown, and one warning line is printed

#### Scenario: A URL inside a diagram is not fetched
- **WHEN** a diagram block contains an image URL and a build runs
- **THEN** the build opens no network connection and the source is unchanged

#### Scenario: Assets are not fetched by the build
- **WHEN** the assets list holds `https://cdn.example/lib.js` and a build runs
- **THEN** the build opens no network connection, and the page holds the script tag for that URL

#### Scenario: Page opens from disk
- **WHEN** a page is opened from disk with no network
- **THEN** the page shows its blocks and its hooks

#### Scenario: Server makes no outgoing call
- **WHEN** `bf serve` runs and answers a request
- **THEN** it opens no outgoing connection and listens only on `127.0.0.1`

### Requirement: Clean report lines
Every report line and build-log line SHALL be one line with no control characters except tab, counting C0 controls, DEL, C1 controls (U+0080 to U+009F), bidi controls (U+061C, U+200E, U+200F, U+202A to U+202E, and U+2066 to U+2069), zero-width characters (U+200B to U+200D and U+FEFF), and the line and paragraph separators U+2028 and U+2029. Lines written to an exported feature file SHALL follow the same rule. Text taken from a source or a path, such as a heading, an id, or a file name, SHALL have control characters and terminal escape sequences removed before it is printed or logged.

#### Scenario: Escape sequence in a heading is removed
- **WHEN** a heading with no hint contains a terminal color escape sequence and a build runs
- **THEN** the report line and the build-log line that name the heading contain no escape character and still show the heading's visible text

#### Scenario: Newline in a file name stays on one line
- **WHEN** a watched source's file name contains a newline and a build reports a warning for it
- **THEN** that warning is a single line in the output and in the build log
- **AND** this applies on Linux, where a file name can hold a newline or control character
- **AND** on Windows no file can have such a name, so this behavior is not verified

#### Scenario: Bidi control in a file name is removed
- **WHEN** a watched source's file name contains U+202E and a build reports a warning for it
- **THEN** the warning line and the build-log line contain no bidi control

#### Scenario: Control character stays out of the feature file
- **WHEN** an acceptance block's step text contains a terminal escape sequence and export runs
- **THEN** the feature file contains no escape character and still shows the step's visible text

### Requirement: Bad input never stops a command
No content of a source, a page, the id registry, or the config SHALL make a command throw or exit with a code other than 0. A file that cannot be processed SHALL be reported with one line, and the other files SHALL still be processed. A watched or named source that is not a regular file, or that is larger than 5 MB, SHALL be skipped with one warning line. An id registry that is malformed or larger than 5 MB SHALL be treated as empty with one warning line, and SHALL be left byte-identical. When the config is absent, malformed, or a symlink, the command SHALL print one warning line that names the config, SHALL write nothing, and SHALL exit with code 0. Identify SHALL still save the registry for the files it changed when another file is skipped. The config and the id registry SHALL count as malformed when they break their schema or nest deeper than 64 levels, and a watch pattern that is not a valid glob SHALL make the config malformed. The watch add command SHALL refuse such a pattern with one line and leave the config byte-identical. Fields the id registry schema does not name SHALL be dropped when it is read. A history version that is unreadable, not a regular file, or larger than 5 MB SHALL be skipped with one warning line. A `--from` version that does not exist SHALL be a bad `--from` and SHALL exit with code 1. A watch pattern SHALL be valid when it is 1 to 256 characters, holds no `?`, and its braces are paired and not nested; only `*`, `**/`, and `{a,b}` SHALL be special, and matching SHALL take time linear in the path length. A string the config schema names that is longer than 256 characters SHALL make the config malformed; keys outside the schema SHALL be ignored.

#### Scenario: Empty list item in an acceptance block builds
- **WHEN** an acceptance block holds a list item with no text and a build of that file and two others runs
- **THEN** all three pages are written and the command exits with code 0

#### Scenario: Huge counts still build
- **WHEN** a source holds a list item followed by 1,000,000 blank lines, or 500,000 empty headings, and a build runs
- **THEN** the page is written and the command exits with code 0

#### Scenario: Source that is not a regular file is skipped
- **WHEN** a watched source is a symlink to a folder inside the project root and a build of another file runs
- **THEN** that other file's page is written, and a build of all files prints one warning line for the folder link and exits with code 0

#### Scenario: Oversized source is skipped
- **WHEN** a watched source is larger than 5 MB and a build of all files runs
- **THEN** that file gets no page and one warning line, the other files build, and the command exits with code 0

#### Scenario: Malformed id registry is ignored
- **WHEN** the id registry holds text that is not valid JSON, or valid JSON of the wrong shape, and a build runs
- **THEN** the page is written, one warning line is printed, the registry file's bytes are unchanged, and the command exits with code 0

#### Scenario: Unusable config stops quietly
- **WHEN** the config is absent or is not valid JSON, and a build runs
- **THEN** one warning line names the config, nothing is written, and the command exits with code 0

#### Scenario: Status goes on after an unreadable page source
- **WHEN** one page's stored source path is a folder, another page is stale, and status runs
- **THEN** status prints one line for the first page, lists the second as stale, and exits with code 0
- **AND** on Linux the same holds for a page file made unreadable with `chmod`
- **AND** on Windows `chmod` cannot make a file unreadable, so the unreadable page file case is not verified

#### Scenario: Identify keeps the registry when one file is skipped
- **WHEN** identify runs on two files and the second is a symlink to a folder
- **THEN** the first file's new ids are in its hints and in the id registry, one warning line is printed, and the command exits with code 0

### Requirement: Page-only fixes
Lint SHALL check a missing hint, an unknown type, a dangling hint, and a broken reference. Lint SHALL NOT check an acceptance block for its Gherkin shape. An unambiguous issue SHALL be fixed in the page only, reported as a fixed line, and the source SHALL stay untouched. A duplicate id SHALL be one of those fixes. A missing hint SHALL NOT be guessed. A build that reports warnings or issues SHALL exit with code 0.

#### Scenario: Duplicate id is fixed in the page
- **WHEN** two blocks in one file have the id `k5my`
- **THEN** the second block gets another id in the page only, one fixed line names both ids, and the source is unchanged

#### Scenario: Dangling hint is reported
- **WHEN** a hint is followed by nothing
- **THEN** the report calls it dangling and the source is unchanged

#### Scenario: Acceptance block shape is not linted
- **WHEN** an acceptance block has no When, no Then, or more than one When
- **THEN** the build does not report that shape, the page is written, and the source is unchanged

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
