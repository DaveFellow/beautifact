# Parser
<!-- bf:sec -->

## Behavior
<!-- bf:sec -->

### Build writes a page
<!-- bf:req -->

- A build SHALL write one HTML page under `beautifact/docs/`, in the same folders as the source, with the source's `.md` replaced by `.html` (`specs/auth/spec.md` becomes `beautifact/docs/specs/auth/spec.html`).
- It SHALL NOT write the source, and lint SHALL NOT either.
- The same source and the same config SHALL produce byte-identical HTML.
- A build of 1000 blocks SHALL finish within 500 ms.
- A source with one line of 100,000 characters SHALL also build within 500 ms, whatever the line holds, including a line that starts like a hint, a heading, or a code fence.
- A source of 100,000 characters made of any lines SHALL also build within 500 ms.
- List nesting SHALL stop at 32 levels, and deeper list markers SHALL stay text.
- No source content SHALL make a build fail: the page SHALL be written and the command SHALL exit with code 0.
- The hook that calls a build SHALL add at most 1 s per write.
- Every file the tool creates SHALL live in the tool directory.

#### Mirrored page and unchanged source
<!-- bf:ac -->

- **When:** a build runs on hinted Markdown
- **Then:** the page exists under `beautifact/docs/` at the source's folders with a `.html` name, and the source bytes are unchanged

#### Same input same page
<!-- bf:ac -->

- **When:** a build runs twice on the same source and the same config
- **Then:** the two pages are byte-identical

#### Long line builds in time
<!-- bf:ac -->

- **When:** a source has one 100,000-character line that starts like a hint, a heading, or a code fence, and a build runs
- **Then:** the build finishes within 500 ms

#### Large source builds in time
<!-- bf:ac -->

- **When:** a 100,000-character source made of many short lines, such as lines that each start with `[`, `- `, or `[a](//`, is built
- **Then:** the build finishes within 500 ms

#### Deeply nested list line still builds
<!-- bf:ac -->

- **When:** a source has one 100,000-character line of repeated `- ` or `1. ` markers and a build runs
- **Then:** the page is written within 500 ms and the command exits with code 0

### Paths stay in the project
<!-- bf:req -->

- The tool SHALL write only under the tool directory, except that the identify command edits hints in the source, and the patch command replaces one block of a source.
- A source path that resolves outside the project root SHALL be refused with one error line, nothing SHALL be written, and the command SHALL exit with code 1.
- An absolute path inside the root SHALL be accepted.
- A backslash in a source path SHALL count as a folder separator for these checks, and a path that still holds a `.` or `..` segment after them SHALL be refused, absolute paths and the source path a page stores included, so no path can skip the symlink checks below.
- A watched file these checks refuse SHALL be skipped with one warning line on the standard output while the other files build, and the command SHALL exit with code 0; a path the person names SHALL be refused with one error line and exit code 1.
- A page whose stored source path these checks refuse SHALL be skipped with one warning, and that path SHALL NOT be checked for existence.
- A history version given to the diff command SHALL look like v0001, or v10000 past v9999.
- A source that is a symlink SHALL be built when its real path is inside the project root, and SHALL be skipped with one warning line when its real path is outside it; the other files SHALL still build.
- The identify, diff, export, and status commands SHALL apply the same rule to a symlinked source, and identify SHALL NOT write a skipped source.
- When a symlinked source's real path is inside the project root, identify SHALL write the ids into that real file, also when the source sits under a symlinked folder inside the root.
- A source whose real path cannot be resolved SHALL be skipped the same way.
- A write under the tool directory SHALL be skipped with one warning line when its target, or any folder on its path below the project root (the tool directory itself included), is a symlink, including a symlink whose target does not exist.
- This covers every file the tool writes: pages, history, the id registry, the config, feature files, and the build log.
- The other writes SHALL still happen.
- A file under the tool directory that is, or sits under, a symlink SHALL NOT be read either, and SHALL be skipped with one warning line.
- A path that is both read and written in one command SHALL get one warning line, not one per skipped read and write.
- A symlinked id registry SHALL be treated as empty, and a symlinked config SHALL be treated as absent (see «Bad input never stops a command»).
- A history folder that is, or sits under, a symlink SHALL NOT be listed.
- The feature owner record `feature-sources.json` SHALL follow the same rules as the id registry: when it is linked, larger than 5 MB, malformed, or not an object whose values are all strings, it SHALL be treated as empty with one warning line, and SHALL NOT be followed.
- These warnings SHALL exit with code 0.

#### Symlink outside the root is skipped
<!-- bf:ac -->

- **When:** a watched source is a symlink to a file outside the project root and a build of all files runs
- **Then:** that file is skipped with one warning line, the other files build, and the command exits with code 0

#### Symlink inside the root is built
<!-- bf:ac -->

- **When:** a source is a symlink to a file inside the project root and a build runs
- **Then:** its page is built as it is for the target file

#### Write through a symlink is skipped
<!-- bf:ac -->

- **When:** the build log is a symlink and a build runs
- **Then:** the link's target is unchanged, the page is written, and one warning line is printed

#### Identify skips a symlink outside the root
<!-- bf:ac -->

- **When:** a source is a symlink to a file outside the project root and identify runs on it
- **Then:** the target file is unchanged, one warning line is printed, and the command exits with code 0

#### Export skips a symlink outside the root
<!-- bf:ac -->

- **When:** a source is a symlink to a file outside the project root and export runs on it
- **Then:** no feature file is written for it, one warning line is printed, and the command exits with code 0

#### Diff skips a symlink outside the root
<!-- bf:ac -->

- **When:** a source is a symlink to a file outside the project root and diff runs on it
- **Then:** no history file is written, one warning line is printed, and the command exits with code 0

#### Status skips a symlink outside the root
<!-- bf:ac -->

- **When:** a page's stored source path is a symlink to a file outside the project root and status runs
- **Then:** status does not read the target, prints one warning line, and exits with code 0

#### Dangling symlink in the tool directory is not followed
<!-- bf:ac -->

- **When:** the id registry is a symlink to a path that does not exist and a build runs
- **Then:** nothing is created at the link's target, the page is written, and one warning line is printed

#### Symlinked tool folder is not followed
<!-- bf:ac -->

- **When:** the history folder is a symlink to a folder outside the project root and a built file is built again
- **Then:** nothing is written into the link's target, the page is written, and one warning line is printed

#### Symlinked page still records ids
<!-- bf:ac -->

- **When:** a page path is a symlink and a build runs
- **Then:** the link's target is unchanged, the id registry still lists the file's ids, and one warning line is printed

#### Identify writes through an inside symlink
<!-- bf:ac -->

- **When:** a source is a symlink to a file inside the project root, its blocks have no ids, and identify runs on it
- **Then:** the target file's hints gain the ids, the id registry lists them, and the link is still a symlink
- **And:** on Linux the link target keeps `/` separators, as in `../notes/login.md`
- **And:** on Windows the link target keeps `\` separators, as in `..\notes\login.md`

#### Symlinked history is not read
<!-- bf:ac -->

- **When:** a history version file is a symlink to a file outside the project root and diff runs on that source
- **Then:** the link's target is not read, one warning line is printed, and the command exits with code 0

#### Symlinked id registry is not read
<!-- bf:ac -->

- **When:** the id registry is a symlink to a registry file outside the project root and the index command runs
- **Then:** no id or title from that file is printed, one warning line is printed, and the command exits with code 0

#### Symlinked config is not read
<!-- bf:ac -->

- **When:** the config is a symlink to a config file outside the project root with a different watch list, and a build of all files runs
- **Then:** that file's watch list is not used, one warning line is printed, and the command exits with code 0

#### Symlinked feature owner record is not read
<!-- bf:ac -->

- **When:** `beautifact/feature-sources.json` is a symlink to a file outside the project root and export runs
- **Then:** that file is not read, it counts as empty, one warning line is printed, and the command exits with code 0

#### Backslash path cannot skip the symlink check
<!-- bf:ac -->

- **When:** a watched file is named `n\..\L\x.md`, `beautifact/docs/L` is a symlink to a folder outside the project root, and a build of all files runs
- **Then:** nothing is written outside the project root, one warning line on the standard output names that file, the other files build, and the command exits with code 0
- **And:** this applies on Linux, where a file name can hold a backslash
- **And:** on Windows a backslash always separates folders, so this behavior is not verified

#### Absolute path with a dot segment is refused
<!-- bf:ac -->

- **When:** a command is given the absolute path `<root>/a/../docs/login.md`, where `docs/login.md` exists
- **Then:** it prints one error line on the error stream, writes nothing, and exits with code 1

#### Stored page source with a backslash dot segment is not checked
<!-- bf:ac -->

- **When:** a page under the tool directory stores the source path `<root>/a\..\..\outside.md` and status runs
- **Then:** status prints one warning line for that page, never checks whether that path exists, and exits with code 0

#### Path outside the root is refused
<!-- bf:ac -->

- **When:** a command is given a source path that resolves outside the project root
- **Then:** it prints one error line, writes nothing, and exits with code 1

#### Absolute path inside the root is accepted
<!-- bf:ac -->

- **When:** a command is given an absolute path to a source inside the project root
- **Then:** it runs as it does for the relative path

### Stable ids
<!-- bf:req -->

- The block id SHALL be the id in the hint, when the hint has one, and SHALL NOT be matched by title or content.
- The first use of an id SHALL be kept.
- A later duplicate, including a retired id, SHALL be replaced on the page only with a free id, and that replacement SHALL be reused.
- A block with no id SHALL NOT be an error and SHALL get no id attribute.
- An id SHALL be retired only when it is the own id of no block in any watched file, and SHALL NOT be issued again.
- A citation of an id SHALL NOT keep it alive.

#### Edit keeps the hint id
<!-- bf:ac -->

- **When:** a block's title and body change and the hint id stays
- **Then:** the page id stays that id and a diff marks the block changed

#### Duplicate id is replaced only on the page
<!-- bf:ac -->

- **When:** two blocks are hinted with the same id
- **Then:** the first keeps it, the second gets an id that is not active or retired, and both source hints still show the original id

#### Typed block without an id is normal
<!-- bf:ac -->

- **When:** a hint has a type and no id
- **Then:** the build reports no error, the block has no id attribute, and the source is unchanged

#### Id is retired only when no watched file has it
<!-- bf:ac -->

- **When:** an id disappears from one watched file but is still the own id of a block in another
- **Then:** the id is not retired

#### Id gone from every watched file
<!-- bf:ac -->

- **When:** an id is the own id of no block in any watched file
- **Then:** the id is retired and a later build never issues it again

#### Citation does not keep an id
<!-- bf:ac -->

- **When:** an id is no block's own id but a hint still cites it
- **Then:** the id is retired and the citation is reported as unknown

### History
<!-- bf:req -->

- Before every rebuild, the previous source and the previous page SHALL be saved in the tool history.
- A build whose source equals the latest saved version SHALL save no new version.

#### Rebuild keeps the previous pair
<!-- bf:ac -->

- **When:** a built file is built again
- **Then:** the history holds the previous source and the previous page

#### Unchanged rebuild saves no version
<!-- bf:ac -->

- **When:** a built file is built again with no change to its source
- **Then:** the history holds no new version

### Diff by id
<!-- bf:req -->

- A diff of two versions SHALL compare blocks by id and SHALL classify each as added, changed, removed, or style-only.
- When `--from` is left out, the diff SHALL compare the source with the version before the latest saved one when the source equals the latest saved version, and with the latest saved version when the source differs from it.
- When only one version exists, it SHALL compare with that version, so an unchanged source shows no added block.

#### Style-only change
<!-- bf:ac -->

- **When:** a block's variation changes and its text does not
- **Then:** the diff classifies that id as style-only

#### Diff with no --from
<!-- bf:ac -->

- **When:** the history holds v0001 to v0003, the source equals v0003, and `bf diff docs/login.md` runs
- **Then:** it compares with v0002

#### Diff with no --from after an edit
<!-- bf:ac -->

- **When:** the history holds v0001 and v0002, the source was edited after v0002, and `bf diff docs/login.md` runs
- **Then:** it compares with v0002

#### Diff with one version
<!-- bf:ac -->

- **When:** the history holds only v0001, the source equals it, and `bf diff docs/login.md` runs
- **Then:** no id is classified as added, changed, removed, or style-only

### Embedded index
<!-- bf:req -->

- Each page SHALL embed a JSON index from id to title, file, and status, covering other artifacts and removed ids.

#### Index includes a removed id
<!-- bf:ac -->

- **When:** a page is built after a block was removed from another artifact
- **Then:** the embedded index lists that id as removed

### Page hooks
<!-- bf:req -->

- The page SHALL put a route attribute on each top-level block and artifact, an id on every block that has one, and the block's citations as data attributes on that block's root element.
- The page SHALL NOT add a hidden link element for a citation.

#### Routes ids and references
<!-- bf:ac -->

- **When:** a spec with nested sections and citations is built
- **Then:** every block that has an id carries it, each citation is a data attribute on its block's root element, every top-level block has a route attribute, and the page holds no hidden citation link

### Stale page
<!-- bf:req -->

- Each page SHALL store its source hash.
- Status SHALL list pages older than their source.
- Status SHALL print one `orphan:` line for a page whose source file no longer exists.
- Status SHALL skip, with one warning line, a page whose stored source path resolves outside the project root or that has no stored source path, Status SHALL also skip, with one warning line, a page file that is or sits under a symlink, and a page that stores a source path but no source hash.
- When the pages folder or the tool directory is itself a symlink, status SHALL read no page and SHALL print one warning line.
- It SHALL exit with code 0.

#### Manual edit is listed stale
<!-- bf:ac -->

- **When:** manual mode has a built page and the source is edited
- **Then:** status lists that page as stale

#### Page with an outside source path is skipped
<!-- bf:ac -->

- **When:** a page's stored source path points outside the project root and status runs
- **Then:** status does not read that file, prints one warning line, and exits with code 0

#### Symlinked page is not read by status
<!-- bf:ac -->

- **When:** a page file under the tool directory is a symlink to a file outside the project root and status runs
- **Then:** status does not read the target, prints one warning line, and exits with code 0

#### Symlinked pages folder is not read by status
<!-- bf:ac -->

- **When:** the pages folder is a symlink to a folder outside the project root that holds pages, and status runs
- **Then:** status reads no file in that folder, prints one warning line, and exits with code 0

#### Page without a source hash is skipped
<!-- bf:ac -->

- **When:** a page stores a source path but no source hash and status runs
- **Then:** status skips that page with one warning line, lists the other stale pages, and exits with code 0

#### Page whose source was deleted is listed
<!-- bf:ac -->

- **When:** a built page's source file is deleted and status runs
- **Then:** status prints one line that starts with `orphan:` and names that page, and exits with code 0

### Index command
<!-- bf:req -->

- The index command SHALL print one line per block, the id and then the title, for the agent.

#### One line per block
<!-- bf:ac -->

- **When:** the index command runs after a build
- **Then:** each line is an id followed by that block's title

### Feature export
<!-- bf:req -->

- The export command SHALL write the acceptance blocks as a Gherkin feature file in the tool directory's features folder.
- The file name SHALL be the source path without `.md`, with its folders joined by a dash.
- The tool SHALL record the source that wrote each feature file in `feature-sources.json` in the tool directory, and SHALL record none when the feature file's write was skipped.
- When that file was already written for another source, export SHALL leave it byte-identical and print one line that names both sources.
- Export SHALL write the steps that are present, in source order, and SHALL NOT invent a missing When or Then.

#### Acceptance blocks become a feature file
<!-- bf:ac -->

- **When:** export runs on a file with two acceptance blocks
- **Then:** the feature file contains those two scenarios and their Given, When, and Then lines

#### Feature file name comes from the path
<!-- bf:ac -->

- **When:** export runs on `openspec/changes/001-demo/specs/auth/spec.md`
- **Then:** the file is `openspec-changes-001-demo-specs-auth-spec.feature` in the features folder

#### Two sources with the same feature file name
<!-- bf:ac -->

- **When:** export ran on `docs/a-b.md`, and then runs on `docs/a/b.md`
- **Then:** `docs-a-b.feature` is byte-identical, one line names both sources, and the command exits with code 0

#### Export writes the steps that are present
<!-- bf:ac -->

- **When:** export runs on a fields block that lists Given and Then and has no When
- **Then:** the feature file contains those Given and Then lines, and does not contain a When line for that scenario

#### Export writes an unusual order as written
<!-- bf:ac -->

- **When:** export runs on a fields block that lists Then, then When, then And
- **Then:** the feature file contains those three steps in that source order

### Identify command
<!-- bf:req -->

- The identify command SHALL give every typed block with no id a free random id, write it into that block's hint, and register all ids.
- It SHALL print one wrote line per change.
- It SHALL edit hints only.
- A build and lint SHALL NOT edit the source.

#### Typed blocks get ids
<!-- bf:ac -->

- **When:** identify runs on a file with two typed blocks that have no id
- **Then:** each hint gains a free id, the id registry lists both, and one wrote line is printed per change

#### Only hints change
<!-- bf:ac -->

- **When:** identify runs on a file
- **Then:** every byte outside the changed hints is identical to before

#### Existing ids are kept
<!-- bf:ac -->

- **When:** identify runs on a file whose blocks already have ids
- **Then:** no hint changes and no line is printed

#### Cited block keeps the agent's id
<!-- bf:ac -->

- **When:** a block has the id a citation uses and identify runs
- **Then:** that id is unchanged

### Command line
<!-- bf:req -->

- An unknown verb, or no verb, SHALL print the usage line and exit with code 1.
- The diff command SHALL take its version only as `--from <version>`, and a second file argument SHALL be a usage mistake.
- The usage line SHALL name every verb and flag the command accepts, including `serve [--port <n>]`.
- A line that comes with exit code 1 SHALL go to the error stream, and every other line SHALL go to the standard output.

#### Unknown verb prints the usage line
<!-- bf:ac -->

- **When:** `bf nope` runs, and then `bf` with no verb
- **Then:** each prints the usage line to the error stream, prints nothing to the standard output, and exits with code 1

#### Diff takes its version only through the flag
<!-- bf:ac -->

- **When:** `bf diff docs/login.md v0001` runs
- **Then:** it prints the usage line to the error stream, compares nothing, and exits with code 1

#### Usage line names the from flag
<!-- bf:ac -->

- **When:** the usage line is printed
- **Then:** it holds `diff <file> [--from <version>]`

#### Warnings go to the standard output
<!-- bf:ac -->

- **When:** a build reports a warning and exits with code 0
- **Then:** the warning line is on the standard output and the error stream is empty

#### Usage line names serve
<!-- bf:ac -->

- **When:** the usage line is printed
- **Then:** it holds `serve [--port <n>]`

### Offline build
<!-- bf:req -->

- The parser SHALL make no network call.
- A URL or a script inside the Markdown SHALL NOT be fetched or evaluated by the parser.
- A page MAY load its configured assets from the network when it is opened.
- A page opened from disk with no network SHALL still show its content.
- A link or image target that starts with `//` SHALL render as plain text, not a link or image, with one warning line that names the target.
- Only the serve command SHALL open a socket, and it SHALL only listen on `127.0.0.1`.

#### Protocol-relative link stays text
<!-- bf:ac -->

- **When:** a source has the link `[x](//host/path)` and a build runs
- **Then:** the page has no link to `//host/path`, the text `x` is shown, and one warning line is printed

#### A URL inside a diagram is not fetched
<!-- bf:ac -->

- **When:** a diagram block contains an image URL and a build runs
- **Then:** the build opens no network connection and the source is unchanged

#### Assets are not fetched by the build
<!-- bf:ac -->

- **When:** the assets list holds `https://cdn.example/lib.js` and a build runs
- **Then:** the build opens no network connection, and the page holds the script tag for that URL

#### Page opens from disk
<!-- bf:ac -->

- **When:** a page is opened from disk with no network
- **Then:** the page shows its blocks and its hooks

#### Server makes no outgoing call
<!-- bf:ac -->

- **When:** `bf serve` runs and answers a request
- **Then:** it opens no outgoing connection and listens only on `127.0.0.1`

### Clean report lines
<!-- bf:req -->

- Every report line and build-log line SHALL be one line with no control characters except tab, counting C0 controls, DEL, C1 controls (U+0080 to U+009F), bidi controls (U+061C, U+200E, U+200F, U+202A to U+202E, and U+2066 to U+2069), zero-width characters (U+200B to U+200D and U+FEFF), and the line and paragraph separators U+2028 and U+2029.
- Lines written to an exported feature file SHALL follow the same rule.
- Text taken from a source or a path, such as a heading, an id, or a file name, SHALL have control characters and terminal escape sequences removed before it is printed or logged.

#### Escape sequence in a heading is removed
<!-- bf:ac -->

- **When:** a heading with no hint contains a terminal color escape sequence and a build runs
- **Then:** the report line and the build-log line that name the heading contain no escape character and still show the heading's visible text

#### Newline in a file name stays on one line
<!-- bf:ac -->

- **When:** a watched source's file name contains a newline and a build reports a warning for it
- **Then:** that warning is a single line in the output and in the build log
- **And:** this applies on Linux, where a file name can hold a newline or control character
- **And:** on Windows no file can have such a name, so this behavior is not verified

#### Bidi control in a file name is removed
<!-- bf:ac -->

- **When:** a watched source's file name contains U+202E and a build reports a warning for it
- **Then:** the warning line and the build-log line contain no bidi control

#### Control character stays out of the feature file
<!-- bf:ac -->

- **When:** an acceptance block's step text contains a terminal escape sequence and export runs
- **Then:** the feature file contains no escape character and still shows the step's visible text

### Bad input never stops a command
<!-- bf:req -->

- No content of a source, a page, the id registry, or the config SHALL make a command throw or exit with a code other than 0.
- A file that cannot be processed SHALL be reported with one line, and the other files SHALL still be processed.
- A watched or named source that is not a regular file, or that is larger than 5 MB, SHALL be skipped with one warning line.
- An id registry that is malformed or larger than 5 MB SHALL be treated as empty with one warning line, and SHALL be left byte-identical.
- When the config is absent, malformed, or a symlink, the command SHALL print one warning line that names the config, SHALL write nothing, and SHALL exit with code 0.
- Identify SHALL still save the registry for the files it changed when another file is skipped.
- The config and the id registry SHALL count as malformed when they break their schema or nest deeper than 64 levels, and a watch pattern that is not a valid glob SHALL make the config malformed.
- The watch add command SHALL refuse such a pattern with one line and leave the config byte-identical.
- Fields the id registry schema does not name SHALL be dropped when it is read.
- A history version that is unreadable, not a regular file, or larger than 5 MB SHALL be skipped with one warning line.
- A `--from` version that does not exist SHALL be a bad `--from` and SHALL exit with code 1.
- A watch pattern SHALL be valid when it is 1 to 256 characters, holds no `?`, and its braces are paired and not nested; only `*`, `**/`, and `{a,b}` SHALL be special, and matching SHALL take time linear in the path length.
- A string the config schema names that is longer than 256 characters SHALL make the config malformed; keys outside the schema SHALL be ignored.

#### Empty list item in an acceptance block builds
<!-- bf:ac -->

- **When:** an acceptance block holds a list item with no text and a build of that file and two others runs
- **Then:** all three pages are written and the command exits with code 0

#### Huge counts still build
<!-- bf:ac -->

- **When:** a source holds a list item followed by 1,000,000 blank lines, or 500,000 empty headings, and a build runs
- **Then:** the page is written and the command exits with code 0

#### Source that is not a regular file is skipped
<!-- bf:ac -->

- **When:** a watched source is a symlink to a folder inside the project root and a build of another file runs
- **Then:** that other file's page is written, and a build of all files prints one warning line for the folder link and exits with code 0

#### Oversized source is skipped
<!-- bf:ac -->

- **When:** a watched source is larger than 5 MB and a build of all files runs
- **Then:** that file gets no page and one warning line, the other files build, and the command exits with code 0

#### Malformed id registry is ignored
<!-- bf:ac -->

- **When:** the id registry holds text that is not valid JSON, or valid JSON of the wrong shape, and a build runs
- **Then:** the page is written, one warning line is printed, the registry file's bytes are unchanged, and the command exits with code 0

#### Unusable config stops quietly
<!-- bf:ac -->

- **When:** the config is absent or is not valid JSON, and a build runs
- **Then:** one warning line names the config, nothing is written, and the command exits with code 0

#### Status goes on after an unreadable page source
<!-- bf:ac -->

- **When:** one page's stored source path is a folder, another page is stale, and status runs
- **Then:** status prints one line for the first page, lists the second as stale, and exits with code 0
- **And:** on Linux the same holds for a page file made unreadable with `chmod`
- **And:** on Windows `chmod` cannot make a file unreadable, so the unreadable page file case is not verified

#### Identify keeps the registry when one file is skipped
<!-- bf:ac -->

- **When:** identify runs on two files and the second is a symlink to a folder
- **Then:** the first file's new ids are in its hints and in the id registry, one warning line is printed, and the command exits with code 0

### Page-only fixes
<!-- bf:req -->

- Lint SHALL check a missing hint, an unknown type, a dangling hint, and a broken reference.
- Lint SHALL NOT check an acceptance block for its Gherkin shape.
- An unambiguous issue SHALL be fixed in the page only, reported as a fixed line, and the source SHALL stay untouched.
- A duplicate id SHALL be one of those fixes.
- A missing hint SHALL NOT be guessed.
- A build that reports warnings or issues SHALL exit with code 0.

#### Duplicate id is fixed in the page
<!-- bf:ac -->

- **When:** two blocks in one file have the id `k5my`
- **Then:** the second block gets another id in the page only, one fixed line names both ids, and the source is unchanged

#### Dangling hint is reported
<!-- bf:ac -->

- **When:** a hint is followed by nothing
- **Then:** the report calls it dangling and the source is unchanged

#### Acceptance block shape is not linted
<!-- bf:ac -->

- **When:** an acceptance block has no When, no Then, or more than one When
- **Then:** the build does not report that shape, the page is written, and the source is unchanged

### History limit
<!-- bf:req -->

- The config SHALL accept `history`, the number of versions to keep for each source.

- After a build saves a version, the oldest versions above that number SHALL be deleted, the `.md` and the `.html` of each.
- Version numbers SHALL keep counting up, and a number SHALL NOT be used again.
- With no `history`, every version SHALL be kept.
- A `history` that is not a whole number of 1 or more SHALL be reported with its config line, and every version SHALL be kept.
- Init SHALL write `"history": 15` in a new config, and SHALL NOT add it to a config that already exists.
- A version that is, or sits under, a symlink SHALL NOT be deleted.

#### Oldest version is deleted
<!-- bf:ac -->

- **When:** `history` is 15, a source has the versions `v0001` to `v0015`, and a build saves a new one
- **Then:** the history holds `v0002` to `v0016`, and both files of `v0001` are gone

#### A lower limit applies at the next save
<!-- bf:ac -->

- **When:** a source has 20 versions, `history` is set to 5, and a build saves a new one
- **Then:** the history holds `v0017` to `v0021`

#### No limit keeps every version
<!-- bf:ac -->

- **When:** the config has no `history`, and a source with 30 versions is built after an edit
- **Then:** the history holds 31 versions

#### Unusable limit deletes nothing
<!-- bf:ac -->

- **When:** `history` is `0`, `-1`, `2.5`, or `"15"`, and a build saves a version
- **Then:** one report line names that config line, and no version is deleted

#### New project gets a limit
<!-- bf:ac -->

- **When:** init writes a new config
- **Then:** it holds `"history": 15`

#### Deleted version cannot be compared
<!-- bf:ac -->

- **When:** `v0001` was deleted, and `bf diff docs/login.md --from v0001` runs
- **Then:** it prints one error line and exits with code 1

### Show command
<!-- bf:req -->

- `bf show <id>` SHALL print the Markdown of the one block that owns that id, byte for byte, and nothing else.

- A block SHALL be its hint and the content that hint types. For a section, it SHALL start at the heading. For a closed range, it SHALL include the closing hint.
- The id SHALL be looked up in the id registry and confirmed in the source. An id that no watched source owns, or that two blocks have, SHALL print one error line and exit with code 1.
- It SHALL write no file.

#### One block is printed
<!-- bf:ac -->

- **When:** `docs/login.md` holds the block `k7m2`, and `bf show k7m2` runs
- **Then:** the output is that block's Markdown, with its hint, and holds no text of any other block

#### Section block starts at its heading
<!-- bf:ac -->

- **When:** the hint with the id `k7m2` is the first line under `### Log in`
- **Then:** the output starts with `### Log in` and ends where that section ends

#### Unknown id
<!-- bf:ac -->

- **When:** `bf show zzzz` runs and no block has that id
- **Then:** one line on the error stream names `zzzz`, and the command exits with code 1

### Patch command
<!-- bf:req -->

- `bf patch <id>` SHALL replace the block that owns that id with the Markdown it reads from standard input, and then build that source's page.

- A block SHALL cover the same text that `bf show` prints.
- Every byte of the source outside the block SHALL stay the same. The new text SHALL get the line endings of the source.
- The new text SHALL hold the same id, on its first block, once. The rest of the source SHALL still hold the same blocks after the change.
- When the id is unknown or is on two blocks, when the new text is empty, breaks one of these rules, or makes the source larger than 5 MB, nothing SHALL be written. One error line SHALL say why and what to fix, and the command SHALL exit with code 1.
- It SHALL follow the same path and symlink rules as identify, and the same lock.
- Started at a terminal with no pipe, it SHALL print one error line and exit with code 1, and SHALL NOT wait for typed text.

#### One block is replaced
<!-- bf:ac -->

- **When:** `docs/login.md` holds the block `k7m2`, and `bf patch k7m2` receives a new version of it with the same id
- **Then:** the source holds the new block, every byte outside it is unchanged, and the page shows the new text

#### Changed id is refused
<!-- bf:ac -->

- **When:** the new text has the id `k7m3`, or has no id
- **Then:** the source is unchanged, one line on the error stream says that the id must stay `k7m2`, and the command exits with code 1

#### Unknown or repeated id is refused
<!-- bf:ac -->

- **When:** no block has the id, or two blocks have it
- **Then:** no file changes, one line on the error stream names the id, and the command exits with code 1

#### Text that swallows the next block is refused
<!-- bf:ac -->

- **When:** the new text opens a code fence and never closes it, and another block follows
- **Then:** the source is unchanged, one line on the error stream names `k7m2` and the open fence, and the command exits with code 1

#### Line endings are kept
<!-- bf:ac -->

- **When:** the source uses CRLF and the new text uses LF
- **Then:** the new block is written with CRLF

### Page size limit
<!-- bf:req -->

- A page SHALL hold at most 50,000,000 bytes.

- When a page would be larger, the build SHALL stop rendering it, SHALL NOT write it or save a version, and SHALL print one `E-` line that names the source.
- The previous page SHALL stay, the other files SHALL still build, and the command SHALL exit with code 0.

#### Theme that multiplies content
<!-- bf:ac -->

- **When:** a theme writes `{{body}}` twice in a template, and a source nests that block 30 times
- **Then:** the build ends with one `E-` line that names the source, the previous page is unchanged, and another source still builds

#### Large normal page is written
<!-- bf:ac -->

- **When:** a 4 MB source is built with the `default` theme
- **Then:** its page is written and no line names the limit

### Deep nesting builds in time
<!-- bf:req -->

- The build time of nested closed ranges SHALL grow with the size of the source, not with the depth times the size.
- Nesting of closed ranges SHALL have no depth limit.

#### Deeply nested ranges
<!-- bf:ac -->

- **When:** a source nests 20,000 closed ranges, each with one paragraph, and a build runs
- **Then:** the page is written within 3 s, and holds all 20,000 paragraphs

### Failed link check
<!-- bf:req -->

- When the tool cannot tell whether a path is a symlink, it SHALL treat the path as blocked, unless the path does not exist.

- A build SHALL skip a blocked source or tool file with one warning line, and the other files SHALL still build.
- The serve command SHALL answer a blocked path with status 404.
- The history cleanup SHALL keep a version whose path is blocked, with one warning line.

#### Link check is denied
<!-- bf:ac -->

- **When:** the system denies the check of one folder on the path of a file, and a build runs
- **Then:** that file is not read or written, one warning line names it, and the other files build
- **And:** on Windows `chmod` cannot deny a check, so the test makes the check fail there instead

#### Missing path is not blocked
<!-- bf:ac -->

- **When:** a page is built for the first time, so its folder does not exist
- **Then:** the folder and the page are written, with no warning
