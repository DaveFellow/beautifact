# parser Specification

## MODIFIED Requirements

### Requirement: Offline build
The parser SHALL make no network call. A URL or a script inside the Markdown SHALL NOT be fetched or evaluated by the parser. A page MAY load its configured assets from the network when it is opened. A page opened from disk with no network SHALL still show its content. A link or image target that starts with `//` SHALL render as plain text, not a link or image, with one warning line that names the target.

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
