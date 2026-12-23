# hints Specification

## MODIFIED Requirements

### Requirement: Hint types the block
A hint on its own line SHALL type the next element, unless that element is a heading. A heading SHALL take a hint only as the first line under it, and that hint SHALL type the section through the next heading of the same or higher level, heading included. A hint above a heading SHALL be ignored, unless it is also the first line under another heading, and then it SHALL type that other section. A closing hint SHALL end a block earlier or later, as «Closing hint» says. The hint SHALL read `bf:type/variation`, and the variation marker `/` selects a variation. The id is optional. When the hint has one, it is the block's id. One hint per block on the reference spec SHALL cost at most 10% extra tokens over the same plain Markdown, and SHALL stay within 110% of that plain count.

#### Scenario: Hint under a heading types the section
- **WHEN** a hint with a type, a variation, and an id is the first line under a heading
- **THEN** the section is that type, uses that variation, and uses that id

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

### Requirement: Gherkin fields
A list item that starts with a bold label SHALL take that label, in any case and with any word, as the Gherkin labels Given, When, Then, And, and But do. The default theme SHALL render an acceptance block's items as fields: a description list with a field attribute, in source order. The block SHALL accept any mix of labels, in any order and any count, as the Gherkin standard does. The build SHALL NOT report an error for the block's Gherkin shape, including a missing When, a missing Then, more than one When, an unusual order, And or But as the first step, and a block with no steps.

#### Scenario: Given When two Then and But
- **WHEN** an acceptance block lists Given, When, two Then, and But
- **THEN** the page is a description list whose fields are Given, When, Then, Then, and But

#### Scenario: Missing When or Then is reported
- **WHEN** an acceptance block has no When or no Then
- **THEN** the page shows the fields that are present, and the build does not report that shape

#### Scenario: Missing When is not reported
- **WHEN** an acceptance block lists Given and Then and has no When
- **THEN** the page shows those fields in source order, and the build does not report a missing When

#### Scenario: Missing Then is not reported
- **WHEN** an acceptance block lists Given and When and has no Then
- **THEN** the page shows those fields in source order, and the build does not report a missing Then

#### Scenario: More than one When is not reported
- **WHEN** an acceptance block lists two When steps
- **THEN** both When fields appear in source order, and the build does not report the extra When

#### Scenario: Unusual order is not reported
- **WHEN** an acceptance block lists Then, then When, then And
- **THEN** the page shows those fields in that source order, and the build does not report the order

#### Scenario: And or But first is not reported
- **WHEN** an acceptance block starts with And
- **THEN** the page shows that And field, and the build does not report the first step

#### Scenario: No steps is not reported
- **WHEN** an acceptance block has no Given, When, Then, And, or But step
- **THEN** the build does not report a missing When or a missing Then

#### Scenario: Custom type with fields is not reported
- **WHEN** a type other than acceptance has a template that loops over bold-label items, and its block lists Given and Then and has no When
- **THEN** the page shows those items in source order, and the build does not report a missing When

#### Scenario: Other lint still reports
- **WHEN** an acceptance block has no When, and a heading in the same file has no hint
- **THEN** the build reports the missing hint, and does not report a missing When

## REMOVED Requirements

### Requirement: Modifiers
**Reason**: Classes and attributes now come from the template and from hint variables.
**Migration**: Use a hint variable, such as `$priority:must`, and «Hint variables».

### Requirement: Variant events
**Reason**: Events now live in theme templates and theme scripts.
**Migration**: Use «Theme events» in the `themes` capability.

## ADDED Requirements

### Requirement: Hint variables
A hint SHALL pass variables to its template.
- `$name:value` SHALL set `name` to a value with no spaces.
- `$name:"text"` SHALL set `name` to the text between the quotes. `\"` SHALL stand for a quote inside it.
- `$name` alone SHALL set `name` to true.
- A variable name SHALL match `^[a-zA-Z][a-zA-Z0-9-]*$`. A token that starts with `$` and does not fit these forms SHALL be reported, and the rest of the hint SHALL still be read.
- After `type/variation`, the id, citations, slot, and variables SHALL be separated by spaces, in any order.

#### Scenario: Three variable forms
- **WHEN** a hint is `<!-- bf:req/card $tone:danger $title:"Export the spec" $elevated -->`
- **THEN** the template gets `tone` as `danger`, `title` as `Export the spec`, and `elevated` as true

#### Scenario: Quote inside a value
- **WHEN** a hint has `$label:"Say \"hi\""`
- **THEN** the template gets `label` as `Say "hi"`

#### Scenario: Bad variable token
- **WHEN** a hint has `$:x` and an id
- **THEN** the build reports `$:x`, and the block still uses that id

### Requirement: Slot hint
A hint token `#name`, with `name` matching `^[a-z][a-z0-9-]*$`, SHALL send that hint's content to the slot `name` of the nearest hinted block around it.
- A hint MAY carry only a slot, as `<!-- bf:#name -->`. That content SHALL NOT be a typed block and SHALL NOT be reported as missing a type.
- A hint with a type and a slot SHALL render as its own block, in that slot.
- A slot hint with no hinted block around it SHALL print one warning line, and its content SHALL render where it stands.

#### Scenario: Slot-only hint
- **WHEN** inside block `k5my`, a hint `<!-- bf:#priority -->` sits above the paragraph `Priority: must`
- **THEN** that paragraph goes to the slot `priority` of block `k5my`, and no missing type is reported

#### Scenario: Typed block in a slot
- **WHEN** inside block `k5my`, a hint `<!-- bf:note #priority -->` sits above a paragraph
- **THEN** the note renders through its own template, in the slot `priority` of block `k5my`

#### Scenario: Slot with no block around it
- **WHEN** a hint `<!-- bf:#priority -->` has no hinted block around it
- **THEN** one warning line names `priority`, and the paragraph renders where it stands

### Requirement: Closing hint
A closing hint SHALL be `<!-- /bf -->` or `<!-- /bf id -->`, on its own line.
- Closed ranges SHALL nest to any depth. A block SHALL cover everything from its hint to its closing hint, and the hinted blocks inside it SHALL render inside it.
- `<!-- /bf -->` SHALL close the nearest earlier hint that is still open.
- `<!-- /bf id -->` SHALL close the open hint with that id. Every hint opened inside it and still open SHALL end there too.
- An opening hint with no closing hint SHALL cover what «Hint types the block» says.
- A heading inside a closed range SHALL NOT end an unclosed section that began before that range; that section SHALL continue after the closing hint.
- A closing hint that finds no open hint to close, including a close by id whose hint has already ended, SHALL be reported and ignored.
- A closing hint with extra text, such as `<!-- /bf n1a2 extra -->`, SHALL be reported with that full text and SHALL close nothing.
- A line that is not one complete closing-hint comment (such as an unterminated `<!-- /bf zz99` or a line holding a second `<!--`) SHALL NOT be treated as a closing hint and SHALL close nothing. It SHALL be read as any other HTML comment: on its own after a blank line, the page does not show it, up to the line that holds `-->`; directly under a paragraph line, it stays in that paragraph as escaped text.
- The skill SHALL tell the agent to write the id in the opening hint, and the same id in the closing hint, whenever the range holds other hints.

#### Scenario: Bare close covers two paragraphs
- **WHEN** `<!-- bf:#priority -->` sits above two paragraphs, followed by `<!-- /bf -->`
- **THEN** both paragraphs go to the slot `priority`

#### Scenario: Close by id holds a nested block
- **WHEN** `<!-- bf:#priority p1 -->` is followed by a paragraph, then `<!-- bf:note -->` and a paragraph, then `<!-- /bf p1 -->`
- **THEN** the first paragraph and the note block both go to the slot `priority`, and the note renders through its own template

#### Scenario: Close with an unknown id
- **WHEN** `<!-- /bf zz99 -->` appears and no open hint has the id `zz99`
- **THEN** the build reports that closing hint and ignores it, and the page is written

#### Scenario: Bare close after a nested hint
- **WHEN** `<!-- bf:#priority -->` is followed by `<!-- bf:note -->`, a paragraph, and `<!-- /bf -->`
- **THEN** the closing hint closes the note, and the slot hint covers only the element right after it

#### Scenario: Bare closes nest
- **WHEN** `<!-- bf:#priority -->` is followed by a paragraph, `<!-- bf:note -->`, a paragraph, `<!-- /bf -->`, a paragraph, and `<!-- /bf -->`
- **THEN** the first closing hint closes the note, the second closes the slot, and the slot holds both paragraphs and the note

#### Scenario: Close by id ends the hints inside it
- **WHEN** `<!-- bf:#priority p1 -->` is followed by `<!-- bf:note n1 -->`, a paragraph, `<!-- /bf p1 -->`, and `<!-- /bf n1 -->`
- **THEN** the note ends with the slot at `/bf p1`, and `/bf n1` is reported and ignored
