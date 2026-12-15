# hints Specification

## Purpose
Hints name the type, variant, modifiers, id, events, and citations of a Markdown block without making the file invalid Markdown.

## Requirements

### Requirement: Plain Markdown
The source SHALL stay valid Markdown for any reader. A command SHALL NOT change the source bytes, except the identify command, which adds ids to hints only.

#### Scenario: Source bytes survive a build
- **WHEN** a build runs on a hinted Markdown file
- **THEN** the file's bytes are identical to the bytes from before the command

### Requirement: Hint types the block
A hint on its own line SHALL type the next element, unless that element is a heading. A heading SHALL take a hint only as the first line under it, and that hint SHALL type the section through the next heading of the same or higher level, heading included. A hint above a heading SHALL be ignored, unless it is also the first line under another heading, and then it SHALL type that other section. The variant marker selects a variant. The id is optional. When the hint has one, it is the block's id. One hint per block on the reference spec SHALL cost at most 10% extra tokens over the same plain Markdown, and SHALL stay within 110% of that plain count.

#### Scenario: Hint under a heading types the section
- **WHEN** a hint with a type, a modifier, and an id is the first line under a heading
- **THEN** the section is that type, carries that modifier, and uses that id

#### Scenario: Hint above a heading is ignored
- **WHEN** a hint sits on its own line above a heading and is not the first line under another heading
- **THEN** the heading stays untyped and the hint types nothing

#### Scenario: Hint above a heading counts for the heading above it
- **WHEN** a hint is the first line under one heading and sits directly above the next heading
- **THEN** it types the first heading's section and the next heading is reported as missing a hint

#### Scenario: Hint above another element types it
- **WHEN** a hint sits on its own line above a paragraph, a list, or a fence
- **THEN** that element is typed

#### Scenario: Hint under a heading includes the heading
- **WHEN** the hint is the first line under a heading
- **THEN** the typed section includes that heading

#### Scenario: Hint cost on the reference spec
- **WHEN** the reference spec is token-counted with and without one hint per block
- **THEN** the hinted count is at most 110% of the plain count

### Requirement: Modifiers
A modifier SHALL add a class only when that modifier is allowed for the type. A hint that carries only a modifier SHALL style the element and SHALL NOT change its type. It SHALL work only inside a typed block, against that block's allowed modifiers. Outside a block it SHALL be reported as a warning and nothing SHALL be applied. That warning SHALL NOT fail the build. A requirement SHALL carry at most one priority: must, should, could, or wont. When a hint carries several, the highest in that order SHALL win and only its class SHALL be applied, with no report. A requirement with no priority SHALL be allowed. The default practice check SHALL apply to must only.

#### Scenario: Allowed modifier becomes a class
- **WHEN** a hint uses a modifier the type allows
- **THEN** the page element has that class

#### Scenario: Highest priority wins
- **WHEN** a hint carries two priorities, such as must and should
- **THEN** the element carries only the class of the higher one and nothing is reported

#### Scenario: Modifier-only hint keeps the type
- **WHEN** a hint carries a modifier and no type, inside a typed block
- **THEN** the element's type is unchanged and the class is applied

#### Scenario: Modifier-only hint outside a block
- **WHEN** a hint carries a modifier and no type, outside any typed block
- **THEN** the build reports it, applies nothing, and succeeds

### Requirement: Variant events
Each variant SHALL carry its own events. An event SHALL have a name, a trigger, and an action. A child function SHALL have no trigger. A half pair or an ambiguous action SHALL be reported and SHALL NOT be guessed. The hint SHALL select a variant with the variant marker, not a modifier dot. The page SHALL record the trigger and the action on the block, and the part and the function on the child.

#### Scenario: One named action copies its trigger
- **WHEN** a hint names one action and that action belongs to one event
- **THEN** the block records that event's trigger and action

#### Scenario: Half pair is not guessed
- **WHEN** a hint names an action that matches no event or more than one event
- **THEN** the build reports the miss and does not invent a trigger

### Requirement: Block nesting
Every hinted element SHALL be its own block. A block SHALL nest inside the nearest hinted block that contains it, by heading level or by containment (such as inside a list item), and the page SHALL render it inside that block. A block that no hinted block contains SHALL be top-level. The parser SHALL NOT require an extra nesting marker.

#### Scenario: Deeper heading is a child
- **WHEN** a hinted heading contains a deeper hinted heading
- **THEN** the deeper block is a child of the outer block

#### Scenario: Element inside a section is a child
- **WHEN** a hinted element that is not a heading sits inside a hinted section
- **THEN** it is its own block and the page renders it inside that section

#### Scenario: Element outside any block is top-level
- **WHEN** a hinted element has no hinted block around it
- **THEN** it is its own top-level block

#### Scenario: Hint inside a list item nests
- **WHEN** a hint sits inside a list item of a hinted block
- **THEN** the hinted element is a child of that block

### Requirement: Gherkin fields
In a block whose type has fields, a list item that starts with a bold Given, When, Then, And, or But label, any case, SHALL fill that field. The page SHALL render the fields as a description list with a field attribute, in source order. The block SHALL accept any mix of those labels, in any order and any count, as the Gherkin standard does. The build SHALL NOT report an error for the block's Gherkin shape, including a missing When, a missing Then, more than one When, an unusual order, And or But as the first step, and a block with no steps.

#### Scenario: Given When two Then and But
- **WHEN** a fields block lists Given, When, two Then, and But
- **THEN** the page is a description list whose fields are Given, When, Then, Then, and But

#### Scenario: Missing When or Then is reported
- **WHEN** an acceptance block has no When or no Then
- **THEN** the page shows the fields that are present, and the build does not report that shape

#### Scenario: Missing When is not reported
- **WHEN** a fields block lists Given and Then and has no When
- **THEN** the page shows those fields in source order, and the build does not report a missing When

#### Scenario: Missing Then is not reported
- **WHEN** a fields block lists Given and When and has no Then
- **THEN** the page shows those fields in source order, and the build does not report a missing Then

#### Scenario: More than one When is not reported
- **WHEN** a fields block lists two When steps
- **THEN** both When fields appear in source order, and the build does not report the extra When

#### Scenario: Unusual order is not reported
- **WHEN** a fields block lists Then, then When, then And
- **THEN** the page shows those fields in that source order, and the build does not report the order

#### Scenario: And or But first is not reported
- **WHEN** a fields block starts with And
- **THEN** the page shows that And field, and the build does not report the first step

#### Scenario: No steps is not reported
- **WHEN** a fields block has no Given, When, Then, And, or But step
- **THEN** the build does not report a missing When or a missing Then

#### Scenario: Custom type with fields is not reported
- **WHEN** a type other than acceptance has fields, and its block lists Given and Then and has no When
- **THEN** the page shows those fields in source order, and the build does not report a missing When

#### Scenario: Other lint still reports
- **WHEN** a fields block has no When, and a heading in the same file has no hint
- **THEN** the build reports the missing hint, and does not report a missing When

### Requirement: Citations
A citation in the hint, separated by a space, SHALL be a dependency when marked as depends, a mention when marked as mentions, or a builds relation when marked as builds. The marks are `^` for depends, `~` for mentions, and `>` for builds. A token with no mark SHALL be the block's own id, never a citation. The page SHALL record each citation as a data attribute for depends, mentions, or builds, and SHALL NOT add a visible sentence. The prose SHALL NOT carry those relation words. A citation to an id that matches no block SHALL be reported.

#### Scenario: Depends and mentions
- **WHEN** a hint cites one id as depends and another as mentions
- **THEN** the page records a dependency on the first and a mention of the second, as data attributes with no visible sentence

#### Scenario: Builds mark
- **WHEN** a task hint cites a requirement id with the builds mark
- **THEN** the page records that the task builds that requirement, as a data attribute with no visible sentence

#### Scenario: Citation to an unknown id
- **WHEN** a hint cites an id that no block has
- **THEN** the build reports the unknown id

### Requirement: Literal hint
A hint inside a code fence, in inline code, or not on its own line SHALL stay plain text.

#### Scenario: Fenced hint is not a hint
- **WHEN** a fence contains a line that looks like a hint
- **THEN** the page shows that line as text and does not type a block from it

### Requirement: No inferred type
Every block SHALL have a type hint. A block with no hint SHALL stay untyped and SHALL be reported. The parser SHALL NOT infer a type. A typed block with no id SHALL NOT be an error.

#### Scenario: Untyped block is reported
- **WHEN** a block has no hint
- **THEN** the page leaves it untyped and the report names the miss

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
