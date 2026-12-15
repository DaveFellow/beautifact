# parser Specification

## MODIFIED Requirements

### Requirement: Page hooks
The page SHALL put a route attribute on each top-level block and artifact, an id on every block that has one, and the block's citations as data attributes on that block's root element. The page SHALL NOT add a hidden link element for a citation.

#### Scenario: Routes ids and references
- **WHEN** a spec with nested sections and citations is built
- **THEN** every block that has an id carries it, each citation is a data attribute on its block's root element, every top-level block has a route attribute, and the page holds no hidden citation link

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

## REMOVED Requirements

### Requirement: Auto-fix
**Reason**: Modifiers are removed, so the near-modifier fix goes. The other checks move to «Page-only fixes».
**Migration**: Use «Page-only fixes» and «Default variation» in the `themes` capability.

### Requirement: Ambiguous issue
**Reason**: Its only case was two equally close modifiers. An ambiguous variation now falls back to the default variation.
**Migration**: Use «Default variation» in the `themes` capability.

### Requirement: Practice warnings
**Reason**: Practice checks are removed (`SET-3`).
**Migration**: None.

## ADDED Requirements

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
