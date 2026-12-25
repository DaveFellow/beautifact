# Hints
<!-- bf:sec -->

## Behavior
<!-- bf:sec -->

### Plain Markdown
<!-- bf:req -->

- The source SHALL stay valid Markdown for any reader.
- A command SHALL NOT change the source bytes, except the identify command, which adds ids to hints only.

#### Source bytes survive a build
<!-- bf:ac -->

- **When:** a build runs on a hinted Markdown file
- **Then:** the file's bytes are identical to the bytes from before the command

### Hint types the block
<!-- bf:req -->

- A hint on its own line SHALL type the next element, unless that element is a heading.
- A heading SHALL take a hint only as the first line under it, and that hint SHALL type the section through the next heading of the same or higher level, heading included.
- A hint above a heading SHALL be ignored, unless it is also the first line under another heading, and then it SHALL type that other section.
- A closing hint SHALL end a block earlier or later, as «Closing hint» says.
- The hint SHALL read `bf:type/variation`, and the variation marker `/` selects a variation.
- The id is optional.
- When the hint has one, it is the block's id.
- One hint per block on the reference spec SHALL cost at most 10% extra tokens over the same plain Markdown, and SHALL stay within 110% of that plain count.

#### Hint under a heading types the section
<!-- bf:ac -->

- **When:** a hint with a type, a variation, and an id is the first line under a heading
- **Then:** the section is that type, uses that variation, and uses that id

#### Hint above a heading is ignored
<!-- bf:ac -->

- **When:** a hint sits on its own line above a heading and is not the first line under another heading
- **Then:** the heading stays untyped and the hint types nothing

#### Hint above a heading counts for the heading above it
<!-- bf:ac -->

- **When:** a hint is the first line under one heading and sits directly above the next heading
- **Then:** it types the first heading's section and the next heading is reported as missing a hint

#### Hint above another element types it
<!-- bf:ac -->

- **When:** a hint sits on its own line above a paragraph, a list, or a fence
- **Then:** that element is typed

#### Hint under a heading includes the heading
<!-- bf:ac -->

- **When:** the hint is the first line under a heading
- **Then:** the typed section includes that heading

#### Hint cost on the reference spec
<!-- bf:ac -->

- **When:** the reference spec is token-counted with and without one hint per block
- **Then:** the hinted count is at most 110% of the plain count

### Block nesting
<!-- bf:req -->

- Every hinted element SHALL be its own block.
- A block SHALL nest inside the nearest hinted block that contains it, by heading level or by containment (such as inside a list item), and the page SHALL render it inside that block.
- A block that no hinted block contains SHALL be top-level.
- The parser SHALL NOT require an extra nesting marker.

#### Deeper heading is a child
<!-- bf:ac -->

- **When:** a hinted heading contains a deeper hinted heading
- **Then:** the deeper block is a child of the outer block

#### Element inside a section is a child
<!-- bf:ac -->

- **When:** a hinted element that is not a heading sits inside a hinted section
- **Then:** it is its own block and the page renders it inside that section

#### Element outside any block is top-level
<!-- bf:ac -->

- **When:** a hinted element has no hinted block around it
- **Then:** it is its own top-level block

#### Hint inside a list item nests
<!-- bf:ac -->

- **When:** a hint sits inside a list item of a hinted block
- **Then:** the hinted element is a child of that block

### Gherkin fields
<!-- bf:req -->

- A list item that starts with a bold label SHALL take that label, in any case and with any word, as the Gherkin labels Given, When, Then, And, and But do.
- The default theme SHALL render an acceptance block's items as fields: a description list with a field attribute, in source order.
- The block SHALL accept any mix of labels, in any order and any count, as the Gherkin standard does.
- The build SHALL NOT report an error for the block's Gherkin shape, including a missing When, a missing Then, more than one When, an unusual order, And or But as the first step, and a block with no steps.

#### Given When two Then and But
<!-- bf:ac -->

- **When:** an acceptance block lists Given, When, two Then, and But
- **Then:** the page is a description list whose fields are Given, When, Then, Then, and But

#### Missing When or Then is reported
<!-- bf:ac -->

- **When:** an acceptance block has no When or no Then
- **Then:** the page shows the fields that are present, and the build does not report that shape

#### Missing When is not reported
<!-- bf:ac -->

- **When:** an acceptance block lists Given and Then and has no When
- **Then:** the page shows those fields in source order, and the build does not report a missing When

#### Missing Then is not reported
<!-- bf:ac -->

- **When:** an acceptance block lists Given and When and has no Then
- **Then:** the page shows those fields in source order, and the build does not report a missing Then

#### More than one When is not reported
<!-- bf:ac -->

- **When:** an acceptance block lists two When steps
- **Then:** both When fields appear in source order, and the build does not report the extra When

#### Unusual order is not reported
<!-- bf:ac -->

- **When:** an acceptance block lists Then, then When, then And
- **Then:** the page shows those fields in that source order, and the build does not report the order

#### And or But first is not reported
<!-- bf:ac -->

- **When:** an acceptance block starts with And
- **Then:** the page shows that And field, and the build does not report the first step

#### No steps is not reported
<!-- bf:ac -->

- **When:** an acceptance block has no Given, When, Then, And, or But step
- **Then:** the build does not report a missing When or a missing Then

#### Custom type with fields is not reported
<!-- bf:ac -->

- **When:** a type other than acceptance has a template that loops over bold-label items, and its block lists Given and Then and has no When
- **Then:** the page shows those items in source order, and the build does not report a missing When

#### Other lint still reports
<!-- bf:ac -->

- **When:** an acceptance block has no When, and a heading in the same file has no hint
- **Then:** the build reports the missing hint, and does not report a missing When

### Citations
<!-- bf:req -->

- A citation in the hint, separated by a space, SHALL be a dependency when marked as depends, a mention when marked as mentions, or a builds relation when marked as builds.
- The marks are `^` for depends, `~` for mentions, and `>` for builds.
- A token with no mark SHALL be the block's own id, never a citation.
- The page SHALL record each citation as a data attribute for depends, mentions, or builds, and SHALL NOT add a visible sentence.
- The prose SHALL NOT carry those relation words.
- A citation to an id that matches no block SHALL be reported.

#### Depends and mentions
<!-- bf:ac -->

- **When:** a hint cites one id as depends and another as mentions
- **Then:** the page records a dependency on the first and a mention of the second, as data attributes with no visible sentence

#### Builds mark
<!-- bf:ac -->

- **When:** a task hint cites a requirement id with the builds mark
- **Then:** the page records that the task builds that requirement, as a data attribute with no visible sentence

#### Citation to an unknown id
<!-- bf:ac -->

- **When:** a hint cites an id that no block has
- **Then:** the build reports the unknown id

### Literal hint
<!-- bf:req -->

- A hint inside a code fence, in inline code, or not on its own line SHALL stay plain text.

#### Fenced hint is not a hint
<!-- bf:ac -->

- **When:** a fence contains a line that looks like a hint
- **Then:** the page shows that line as text and does not type a block from it

### No inferred type
<!-- bf:req -->

- Every block SHALL have a type hint.
- A block with no hint SHALL stay untyped and SHALL be reported.
- The parser SHALL NOT infer a type.
- A typed block with no id SHALL NOT be an error.

#### Untyped block is reported
<!-- bf:ac -->

- **When:** a block has no hint
- **Then:** the page leaves it untyped and the report names the miss

### Live diagram
<!-- bf:req -->

- A diagram block SHALL hold Mermaid or SVG source as written, and the parser SHALL NOT check anything in it.

- An SVG in a diagram block SHALL be written to the page as live markup, exactly as the source holds it, including script elements and event-handler attributes.
- A `mermaid` code fence in a diagram block SHALL be written as its source text inside `<pre class="mermaid">`, escaped so that the text reads the same as the source.
- Other content in a diagram block SHALL render as it does outside a diagram block.
- An SVG or HTML outside a diagram block SHALL stay escaped text.

#### SVG renders live
<!-- bf:ac -->

- **When:** a diagram block holds `<svg><circle onclick="go()" r="4"/></svg>` and a build runs
- **Then:** the page holds that SVG as live markup, with its `onclick` attribute

#### Mermaid source is handed to Mermaid
<!-- bf:ac -->

- **When:** a diagram block holds a `mermaid` fence with `graph TD; A-->B` and a build runs
- **Then:** the page holds `<pre class="mermaid">` whose text is `graph TD; A-->B`

#### SVG outside a diagram stays text
<!-- bf:ac -->

- **When:** an SVG sits in a block that is not a diagram block
- **Then:** the page shows the SVG source as text and has no live SVG from it

#### Code stays escaped
<!-- bf:ac -->

- **When:** a code fence or inline code holds `<script>go()</script>`
- **Then:** the page shows that text, and has no script element from it

### Live SVG bounds
<!-- bf:req -->

- A live SVG SHALL be every line from its `<svg` line through the first `</svg>` line, fence lines included.

- Only `<svg` followed by a space, `>`, `/`, or the line end SHALL start it.
- A hint line at the SVG's own level, even in a fence, or the file end before `</svg>` SHALL leave the `<svg` line as escaped raw HTML.
- Raw HTML SHALL end at a blank line or a hint line, whichever comes first. A hint line in a fence in it stays text (RF-08).

#### Only an svg element renders live
<!-- bf:ac -->

- **When:** a diagram block holds `<svg-chart onclick="go()"></svg-chart>` and a build runs
- **Then:** the page shows that source as text and has no live `svg-chart` element from it

#### Unclosed SVG stays text
<!-- bf:ac -->

- **When:** a diagram block holds the line `<svg onclick="go()">`, no line holds `</svg>`, and a hinted block follows it
- **Then:** the page shows `<svg onclick="go()">` as text, has no live SVG from it, and the following hinted block renders as its own block

#### Hint line right after an unclosed SVG
<!-- bf:ac -->

- **When:** diagram block `d3k8` holds the line `<svg onclick="go()">`, the very next line is `<!-- bf:sec x8r5 -->` with no blank line between, and `Users sign in with email.` follows the hint
- **Then:** block `x8r5` renders as a `section` outside block `d3k8`, its text holds `Users sign in with email.`, and the page has no `svg` element

#### Hint line in a fence inside raw HTML stays text
<!-- bf:ac -->

- **When:** a block holds the lines `<div>`, `~~~`, `<!-- bf:sec x8r5 -->`, `Users sign in with email.`, `~~~`, and `</div>`, with no blank line between them, and a build runs
- **Then:** the page shows `<!-- bf:sec x8r5 -->` as escaped text inside that raw HTML, and has no block `x8r5`

### Hint variables
<!-- bf:req -->

- A hint SHALL pass variables to its template.

- `$name:value` SHALL set `name` to a value with no spaces.
- `$name:"text"` SHALL set `name` to the text between the quotes. `\"` SHALL stand for a quote inside it.
- `$name` alone SHALL set `name` to true.
- A variable name SHALL match `^[a-zA-Z][a-zA-Z0-9-]*$`. A token that starts with `$` and does not fit these forms SHALL be reported, and the rest of the hint SHALL still be read.
- After `type/variation`, the id, citations, slot, and variables SHALL be separated by spaces, in any order.

#### Three variable forms
<!-- bf:ac -->

- **When:** a hint is `<!-- bf:req/card $tone:danger $title:"Export the spec" $elevated -->`
- **Then:** the template gets `tone` as `danger`, `title` as `Export the spec`, and `elevated` as true

#### Quote inside a value
<!-- bf:ac -->

- **When:** a hint has `$label:"Say \"hi\""`
- **Then:** the template gets `label` as `Say "hi"`

#### Bad variable token
<!-- bf:ac -->

- **When:** a hint has `$:x` and an id
- **Then:** the build reports `$:x`, and the block still uses that id

### Slot hint
<!-- bf:req -->

- A hint token `#name`, with `name` matching `^[a-z][a-z0-9-]*$`, SHALL send that hint's content to the slot `name` of the nearest hinted block around it.

- A hint MAY carry only a slot, as `<!-- bf:#name -->`. That content SHALL NOT be a typed block and SHALL NOT be reported as missing a type.
- A hint with a type and a slot SHALL render as its own block, in that slot.
- A slot hint with no hinted block around it SHALL print one warning line, and its content SHALL render where it stands.

#### Slot-only hint
<!-- bf:ac -->

- **When:** inside block `k5my`, a hint `<!-- bf:#priority -->` sits above the paragraph `Priority: must`
- **Then:** that paragraph goes to the slot `priority` of block `k5my`, and no missing type is reported

#### Typed block in a slot
<!-- bf:ac -->

- **When:** inside block `k5my`, a hint `<!-- bf:note #priority -->` sits above a paragraph
- **Then:** the note renders through its own template, in the slot `priority` of block `k5my`

#### Slot with no block around it
<!-- bf:ac -->

- **When:** a hint `<!-- bf:#priority -->` has no hinted block around it
- **Then:** one warning line names `priority`, and the paragraph renders where it stands

### Closing hint
<!-- bf:req -->

- A closing hint SHALL be `<!-- /bf -->` or `<!-- /bf id -->`, on its own line.

- Closed ranges SHALL nest to any depth. A block SHALL cover everything from its hint to its closing hint, and the hinted blocks inside it SHALL render inside it.
- `<!-- /bf -->` SHALL close the nearest earlier hint that is still open.
- `<!-- /bf id -->` SHALL close the open hint with that id. Every hint opened inside it and still open SHALL end there too.
- An opening hint with no closing hint SHALL cover what «Hint types the block» says.
- A heading inside a closed range SHALL NOT end an unclosed section that began before that range; that section SHALL continue after the closing hint.
- A closing hint that finds no open hint to close, including a close by id whose hint has already ended, SHALL be reported and ignored.
- A closing hint with extra text, such as `<!-- /bf n1a2 extra -->`, SHALL be reported with that full text and SHALL close nothing.
- A line that is not one complete closing-hint comment (such as an unterminated `<!-- /bf zz99` or a line holding a second `<!--`) SHALL NOT be treated as a closing hint and SHALL close nothing. It SHALL be read as any other HTML comment: on its own after a blank line, the page does not show it, up to the line that holds `-->`; directly under a paragraph line, it stays in that paragraph as escaped text.
- The skill SHALL tell the agent to write the id in the opening hint, and the same id in the closing hint, whenever the range holds other hints.

#### Bare close covers two paragraphs
<!-- bf:ac -->

- **When:** `<!-- bf:#priority -->` sits above two paragraphs, followed by `<!-- /bf -->`
- **Then:** both paragraphs go to the slot `priority`

#### Close by id holds a nested block
<!-- bf:ac -->

- **When:** `<!-- bf:#priority p1 -->` is followed by a paragraph, then `<!-- bf:note -->` and a paragraph, then `<!-- /bf p1 -->`
- **Then:** the first paragraph and the note block both go to the slot `priority`, and the note renders through its own template

#### Close with an unknown id
<!-- bf:ac -->

- **When:** `<!-- /bf zz99 -->` appears and no open hint has the id `zz99`
- **Then:** the build reports that closing hint and ignores it, and the page is written

#### Bare close after a nested hint
<!-- bf:ac -->

- **When:** `<!-- bf:#priority -->` is followed by `<!-- bf:note -->`, a paragraph, and `<!-- /bf -->`
- **Then:** the closing hint closes the note, and the slot hint covers only the element right after it

#### Bare closes nest
<!-- bf:ac -->

- **When:** `<!-- bf:#priority -->` is followed by a paragraph, `<!-- bf:note -->`, a paragraph, `<!-- /bf -->`, a paragraph, and `<!-- /bf -->`
- **Then:** the first closing hint closes the note, the second closes the slot, and the slot holds both paragraphs and the note

#### Close by id ends the hints inside it
<!-- bf:ac -->

- **When:** `<!-- bf:#priority p1 -->` is followed by `<!-- bf:note n1 -->`, a paragraph, `<!-- /bf p1 -->`, and `<!-- /bf n1 -->`
- **Then:** the note ends with the slot at `/bf p1`, and `/bf n1` is reported and ignored
