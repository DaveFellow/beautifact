# hints Specification

## REMOVED Requirements

### Requirement: Diagram source
**Reason**: A diagram block now renders live SVG and hands Mermaid source to Mermaid, so the source is no longer only escaped text.
**Migration**: Use «Live diagram».

## ADDED Requirements

### Requirement: Live diagram
A diagram block SHALL hold Mermaid or SVG source as written, and the parser SHALL NOT check anything in it.
- An SVG in a diagram block SHALL be written to the page as live markup, exactly as the source holds it, including script elements and event-handler attributes.
- A `mermaid` code fence in a diagram block SHALL be written as its source text inside `<pre class="mermaid">`, escaped so that the text reads the same as the source.
- Other content in a diagram block SHALL render as it does outside a diagram block.
- An SVG or HTML outside a diagram block SHALL stay escaped text.

#### Scenario: SVG renders live
- **WHEN** a diagram block holds `<svg><circle onclick="go()" r="4"/></svg>` and a build runs
- **THEN** the page holds that SVG as live markup, with its `onclick` attribute

#### Scenario: Mermaid source is handed to Mermaid
- **WHEN** a diagram block holds a `mermaid` fence with `graph TD; A-->B` and a build runs
- **THEN** the page holds `<pre class="mermaid">` whose text is `graph TD; A-->B`

#### Scenario: SVG outside a diagram stays text
- **WHEN** an SVG sits in a block that is not a diagram block
- **THEN** the page shows the SVG source as text and has no live SVG from it

#### Scenario: Code stays escaped
- **WHEN** a code fence or inline code holds `<script>go()</script>`
- **THEN** the page shows that text, and has no script element from it

### Requirement: Live SVG bounds
A live SVG SHALL be every line from its `<svg` line through the first `</svg>` line, fence lines included.
- Only `<svg` followed by a space, `>`, `/`, or the line end SHALL start it.
- A hint line at the SVG's own level, even in a fence, or the file end before `</svg>` SHALL leave the `<svg` line as escaped raw HTML.
- Raw HTML SHALL end at a blank line or a hint line, whichever comes first. A hint line in a fence in it stays text (RF-08).

#### Scenario: Only an svg element renders live
- **WHEN** a diagram block holds `<svg-chart onclick="go()"></svg-chart>` and a build runs
- **THEN** the page shows that source as text and has no live `svg-chart` element from it

#### Scenario: Unclosed SVG stays text
- **WHEN** a diagram block holds the line `<svg onclick="go()">`, no line holds `</svg>`, and a hinted block follows it
- **THEN** the page shows `<svg onclick="go()">` as text, has no live SVG from it, and the following hinted block renders as its own block

#### Scenario: Hint line right after an unclosed SVG
- **WHEN** diagram block `d3k8` holds the line `<svg onclick="go()">`, the very next line is `<!-- bf:sec x8r5 -->` with no blank line between, and `Users sign in with email.` follows the hint
- **THEN** block `x8r5` renders as a `section` outside block `d3k8`, its text holds `Users sign in with email.`, and the page has no `svg` element

#### Scenario: Hint line in a fence inside raw HTML stays text
- **WHEN** a block holds the lines `<div>`, `~~~`, `<!-- bf:sec x8r5 -->`, `Users sign in with email.`, `~~~`, and `</div>`, with no blank line between them, and a build runs
- **THEN** the page shows `<!-- bf:sec x8r5 -->` as escaped text inside that raw HTML, and has no block `x8r5`
