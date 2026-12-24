# themes Specification

## Purpose
A theme is a folder of HTML templates that decides how each block and each page looks, with no change to the source.

## Requirements

### Requirement: Theme folder
The config SHALL name one theme, with `default` as its default. The theme SHALL be the folder of that name in the tool directory's themes folder.
- Each folder in the theme whose name matches `^[a-z][a-z0-9-]*$` SHALL be one block type.
- Each `.html` file in a type folder whose name, without `.html`, matches `^[a-z][a-z0-9-]*$` SHALL be one variation of that type.
- Any other file or folder in the theme SHALL be ignored by block rendering.
- The build SHALL read theme files as text and SHALL NOT run them.
- A theme file or folder that is a symlink SHALL be skipped with one warning line.
- When the named theme has no folder, the build SHALL print one report line, render every block as a plain `div` that holds its body, use the built-in page shell, and still write the page.
- A hint whose type has no folder in the theme SHALL be reported as an unknown type.

#### Scenario: Type folder and variation file
- **WHEN** the theme `docs` holds `req/default.html` and `req/steps.html`, and the config names `docs`
- **THEN** a build knows the type `req` with the variations `default` and `steps`

#### Scenario: Missing theme folder
- **WHEN** the config names the theme `missing` and no such folder exists
- **THEN** one report line names `missing`, every block is a plain `div` holding its body, and the page is written

#### Scenario: Theme files are not run
- **WHEN** a variation file holds `<script>alert(1)</script>` inside its root element and a build runs
- **THEN** the page holds that script element, and the build itself runs nothing from the theme

### Requirement: Default variation
A type's `default.html` SHALL be its default and fallback variation.
- A hint with no variation SHALL use `default.html`.
- A hint whose variation has no file SHALL use the variation one edit away when exactly one exists, and print one fixed line that names the old and new names.
- When no variation, or more than one, is one edit away, the block SHALL use `default.html`, and one warning line SHALL name the variation and any candidates.
- When the type has no `default.html`, those blocks SHALL render as a plain `div` that holds the body.

#### Scenario: Hint with no variation
- **WHEN** a hint is `<!-- bf:req -->` and `req/default.html` exists
- **THEN** the block renders through `req/default.html`

#### Scenario: Near variation is fixed in the page
- **WHEN** a hint is `<!-- bf:req/stesp -->` and `req/steps.html` exists
- **THEN** the block renders through `req/steps.html`, one fixed line names `stesp` and `steps`, and the source is unchanged

#### Scenario: Unknown variation falls back
- **WHEN** a hint is `<!-- bf:req/gallery -->` and no variation is one edit from `gallery`
- **THEN** the block renders through `req/default.html` and one warning line names `gallery`

#### Scenario: Type with no default
- **WHEN** the type folder `note` holds only `side.html`, and a hint is `<!-- bf:note -->`
- **THEN** the block renders as a plain `div` that holds its body

### Requirement: Variation metadata
An HTML comment at the top of a variation file, before anything but whitespace, SHALL hold metadata as `key: value` lines.
- The `description` key SHALL hold one line of text.
- In `default.html` it SHALL describe the type. In any other file it SHALL describe that variation.
- An unknown key SHALL print one warning line that names the file and the key.
- The metadata comment SHALL NOT appear in any page.

#### Scenario: Description is read and not written
- **WHEN** `req/default.html` starts with a comment holding `description: A requirement.`, and a build runs
- **THEN** no page holds that comment or its text

#### Scenario: Unknown metadata key
- **WHEN** a variation's metadata holds `colour: red`
- **THEN** one warning line names that file and `colour`, and the variation still renders

### Requirement: Page shell
<!-- bf:req $op:modified -->

Each theme SHALL have a `theme.html` page shell, and every page SHALL be built through it.
- The shell SHALL hold `{{page.content}}` exactly once. The build SHALL write the page's blocks there, inside a `main` element with the page's route attribute.
- `{{page.title}}` SHALL write the artifact's title.
- `{{root}}` SHALL write the relative path from the page to the tool directory, and `{{theme.path}}` the relative path from the page to the theme folder.
- The build SHALL put its own head items at the start of the shell's `head`: the charset, the Content-Security-Policy when there is one, the event script, and the config's assets.
  - They SHALL come before every script and stylesheet of the shell, also when the shell writes one before its `<head>`, or before `<body>` with no `<head>`.
- A theme with no `theme.html`, or with a shell that does not hold `{{page.content}}` exactly once, SHALL print one report line, and its pages SHALL use the built-in shell.

#### Scenario: Shell wraps every page
<!-- bf:ac -->

- **WHEN** `theme.html` holds `<body><wa-page>{{page.content}}</wa-page></body>` and a build runs
- **THEN** the page's blocks sit inside a `main` element inside `wa-page`

#### Scenario: Paths per page
<!-- bf:ac -->

- **WHEN** the shell links `{{theme.path}}/assets/theme.css`, and a build writes `beautifact/docs/a.html` and `beautifact/docs/specs/auth/spec.html`
- **THEN** both pages link the same file, `beautifact/themes/default/assets/theme.css`, each through its own relative path

#### Scenario: Build head items come first
<!-- bf:ac -->

- **WHEN** the shell's head holds a stylesheet link and the config has one asset
- **THEN** the charset, the asset tag, and the event script come before the shell's stylesheet link

#### Scenario: Script before the head
<!-- bf:ac -->

- **WHEN** `theme.html` holds a `<script>` before its `<head>` that calls `beautifact.on`, and the config has a restrictive trusted sources list
- **THEN** the policy and the event script come before that script, and its handler is registered

#### Scenario: Missing shell
<!-- bf:ac -->

- **WHEN** the theme has no `theme.html`
- **THEN** one report line names the theme, and the page is written with the built-in shell

### Requirement: Template placeholders
A variation's template SHALL write values through `{{ }}` placeholders.
- `{{$name}}` SHALL write the value of the hint variable `$name`. `{{$name = text}}` SHALL write the trimmed `text` when the hint has no `$name`.
- `{{title}}` SHALL write the inline content of the block's heading, and nothing when the hint is not under a heading.
- `{{body}}` SHALL write the rendered block content after its heading. A hinted block inside it SHALL render through its own template.
- `\{{` SHALL write a literal `{{`.
- The content of a `script` element in a template SHALL be written as it is, with no placeholder read in it.

#### Scenario: Variable and default
- **WHEN** a template holds `<bf-card variant="{{$tone = neutral}}">` and one hint has `$tone:danger` and another has no `$tone`
- **THEN** the first block has `variant="danger"` and the second has `variant="neutral"`

#### Scenario: Title and body
- **WHEN** a hint is the first line under `### Export the spec`, followed by the paragraph `The user runs bf export.`, and the template is `<article><h3>{{title}}</h3>{{body}}</article>`
- **THEN** the block is `<article>` holding `<h3>Export the spec</h3>` and that paragraph as a `p` element

#### Scenario: Literal braces
- **WHEN** a template holds `<span>\{{ count }}</span>`
- **THEN** the page holds `<span>{{ count }}</span>`

#### Scenario: Script content is raw
- **WHEN** a template holds `<script>let a = "{{$tone}}"</script>` inside its root element
- **THEN** the page holds that script text unchanged

### Requirement: Template conditions
`{{#if x}}…{{/if}}` SHALL write its content only when `x` is true, and `{{#if x}}…{{:else}}…{{/if}}` SHALL write the else part otherwise. `{{#if !x}}` SHALL negate the test.
- `x` SHALL be a hint variable `$name`, `title`, `body`, `rest`, `items`, or `slot.name`.
- A variable SHALL be true when the hint has it and its value is neither empty nor `false`.
- `title`, `body`, `rest`, `items`, and a slot SHALL be true when they are not empty.

#### Scenario: Boolean attribute
- **WHEN** a template holds `<bf-card {{#if $elevated}}elevated{{/if}}>`, one hint has `$elevated` and another has `$elevated:false`
- **THEN** the first block has the `elevated` attribute and the second does not

#### Scenario: Else branch
- **WHEN** a template holds `{{#if title}}<h3>{{title}}</h3>{{:else}}<hr>{{/if}}` and the hint is not under a heading
- **THEN** the block holds `<hr>` and no `h3`

### Requirement: Placeholder escaping
Each placeholder SHALL be written in the form its position needs.
- Between tags, a variable SHALL be escaped as text, and `title`, `body`, `rest`, items, and slots SHALL be written as HTML.
- Inside a quoted attribute value, every placeholder SHALL be escaped for the attribute, and HTML content SHALL become its plain text.
- Inside a tag but outside an attribute value, only `{{#if}}` SHALL be allowed, to write attribute names.
- A placeholder in an unquoted attribute value, or any other placeholder inside a tag outside a value, SHALL be a template error.

#### Scenario: Variable between tags is escaped
- **WHEN** a hint has `$label:"<b>x</b>"` and the template holds `<span>{{$label}}</span>`
- **THEN** the page shows the text `<b>x</b>` and has no `b` element from it

#### Scenario: Content in an attribute becomes plain text
- **WHEN** the title is `Export the` followed by inline code `spec`, and the template holds `<bf-card label="{{title}}">`
- **THEN** the attribute is `label="Export the spec"`

#### Scenario: Unquoted placeholder is an error
- **WHEN** a template holds `<bf-card variant={{$tone}}>`
- **THEN** the build reports a template error for that file and line

### Requirement: Root element
A template SHALL have exactly one root element after its metadata comment, with no condition around it.
- The build SHALL add to the root the block's `id` when it has one, `data-type`, `data-variant`, the route attribute for a top-level block, and one data attribute each for its depends, mentions, and builds citations.
- A template that writes one of those attributes itself SHALL be a template error.

#### Scenario: Build attributes on the root
- **WHEN** the hint is `<!-- bf:req/card k5my ^a1b2 -->` and the template's root is `bf-card`
- **THEN** the `bf-card` element has `id="k5my"`, `data-type="req"`, `data-variant="card"`, and `data-depends="a1b2"`

#### Scenario: Two root elements
- **WHEN** a template holds `<h3>{{title}}</h3><div>{{body}}</div>` with no element around them
- **THEN** the build reports a template error for that file

### Requirement: Template errors
A template with an error SHALL be reported once per build, with its file and line, and SHALL NOT be used.
- Errors SHALL include an unclosed or unknown `{{#…}}` block, a block that closes out of order, an unknown placeholder, a loop inside a loop, a misplaced placeholder, a wrong root, and a build attribute written by the template.
- A block whose variation has an error SHALL use `default.html`. When `default.html` has an error, the block SHALL render as a plain `div` that holds the body.
- A hint variable that the variation does not use SHALL print one warning line.
- A variable the template uses with no default, that the hint leaves out, SHALL be written as empty with one warning line.
- A hint that gives one variable twice SHALL use the last value, with one warning line.
- None of these SHALL stop the build. The page SHALL be written and the command SHALL exit with code 0.

#### Scenario: Broken variation falls back
- **WHEN** `req/card.html` holds `{{#if title}}` with no `{{/if}}`, and a hint uses `req/card`
- **THEN** one report line names `req/card.html` and its line, the block renders through `req/default.html`, and the command exits with code 0

#### Scenario: Unused variable
- **WHEN** a hint has `$colour:red` and its variation never uses `$colour`
- **THEN** one warning line names `$colour`, and the block renders

#### Scenario: Missing variable with no default
- **WHEN** a template holds `<bf-badge>{{$priority}}</bf-badge>` and the hint has no `$priority`
- **THEN** the badge is empty and one warning line names `$priority`

### Requirement: Template loops
`{{#each items}}…{{/each}}` SHALL repeat its content once for each item of the first list at the top level of the block's content.
- Inside the loop, `{{item}}` SHALL write the whole item, `{{item.label}}` its label, `{{item.name}}` its label in lowercase, `{{item.body}}` the rest, and `{{index}}` its position from 1.
- `{{id}}` SHALL write the block's id or route, a dash, and the index, so two loops over the same items give each item the same value.
- `{{items.<name>}}` SHALL write the body of the first item whose name is `<name>`, and nothing when no item has it.
- An item's label SHALL be its leading bold text. Without one, an item of more than one line SHALL take its first line as the label. A one-line item without bold text SHALL have an empty label, and its whole text SHALL be its body.
- With no list, the loop SHALL write nothing.

#### Scenario: Paired tabs share an id
- **WHEN** block `k5my` lists `Given` and `When`, and the template has one loop writing `<bf-tab panel="{{id}}">` and a second writing `<bf-tab-panel name="{{id}}">`
- **THEN** the page holds tabs with `panel` values `k5my-1` and `k5my-2`, and panels with the same `name` values

#### Scenario: Bold label
- **WHEN** an item is `**When** the user runs bf build`
- **THEN** its label is `When`, its name is `when`, and its body is `the user runs bf build` with `bf build` as written

#### Scenario: Two-line item
- **WHEN** an item's first line is `Given` and its second line is `A config with two types.`
- **THEN** its label is `Given` and its body is `A config with two types.`

#### Scenario: One-line item
- **WHEN** an item is `Export the spec`
- **THEN** its label is empty and its body is `Export the spec`

#### Scenario: Item lookup by name
- **WHEN** the items are `**Given** a config` and `**When** the user runs it`, and the template holds `{{items.when}}`
- **THEN** the page holds `the user runs it` there

### Requirement: Default theme
The default theme SHALL render each default type with today's element.
- `req` SHALL render as an `article` with class `card`, `ac` as a `dl`, `sec` as a `section`, `steps` as an `ol`, and `diagram` as a `figure`.
- `ac` SHALL render each item as a field: a `div` with the field attribute set to the item's name, holding a `dt` with the label and a `dd` with the body, in source order.
- `steps` SHALL render each item of its list as an `li`.
- `ac` and `steps` SHALL write the heading when there is one, then `{{rest}}`, then the list items.
- The `diagram` type SHALL keep the live diagram behavior.
- Each default type and its default variation SHALL carry a description.

#### Scenario: Acceptance block in the default theme
- **WHEN** an `ac` block lists `**Given** a config` and `**When** the user runs bf build`, with the default theme
- **THEN** the block is a `dl` holding a `when` field after a `given` field, each with its `dt` and `dd`

#### Scenario: Requirement card in the default theme
- **WHEN** a `req` hint sits under `### Export the spec`, with the default theme
- **THEN** the block is an `article` with class `card` that holds the heading and its content

### Requirement: Template slots
`{{slot.name}}` SHALL write the content that hints send to the slot `name`, in source order.
- That content SHALL be taken out of `{{body}}`.
- When the template has no `{{slot.name}}`, that content SHALL stay in `{{body}}`, with one warning line that names the slot.
- A template slot SHALL work the same in plain HTML and in a web component. A web component slot SHALL be written by the template, with a `slot` attribute around `{{slot.name}}`.

#### Scenario: Content moves to the slot
- **WHEN** a `req/card` block holds `<!-- bf:#priority -->` above the paragraph `Priority: must`, and the template holds `<span slot="footer">{{slot.priority}}</span>` and `{{body}}`
- **THEN** that paragraph sits inside the `span` with `slot="footer"`, and `{{body}}` does not hold it

#### Scenario: Two parts keep their order
- **WHEN** two paragraphs in one block are each hinted `#priority`
- **THEN** both are written at `{{slot.priority}}`, in source order

#### Scenario: Template without that slot
- **WHEN** a block sends a paragraph to `#notes` and its template has no `{{slot.notes}}`
- **THEN** the paragraph stays in `{{body}}` and one warning line names `notes`

### Requirement: Rest of the content
`{{rest}}` SHALL write, in source order, the block's content that no other placeholder of the template writes. It SHALL work in a template of any type.
- The heading SHALL be left out when the template has `{{title}}`. Otherwise `{{rest}}` SHALL write the heading too.
- When the template has `{{body}}`, everything after the heading SHALL be left out.
- When the template has `{{#each items}}`, the list it loops over SHALL be left out. `{{items.<name>}}` SHALL leave out only the item it writes, and the other items SHALL stay in their list.
- Content sent to a slot SHALL be left out when the template has that `{{slot.name}}`. Otherwise it SHALL stay in `{{rest}}`, with the warning line that names the slot.
- A name used only in an `{{#if}}` test SHALL NOT count as written.
- A hinted block inside it SHALL render through its own template.
- With nothing left, `{{rest}}` SHALL write nothing.

#### Scenario: Text beside the list is kept
- **WHEN** a block holds an intro paragraph, a list, a closing paragraph, and a second list, and its template holds `{{rest}}` and `{{#each items}}`
- **THEN** `{{rest}}` writes both paragraphs and the second list in source order, and not the first list

#### Scenario: Rest works in any type
- **WHEN** a custom type `note` has a template with only `{{slot.owner}}` and `{{rest}}`, and its block has a heading, a paragraph, and a paragraph sent to `#owner`
- **THEN** `{{rest}}` writes the heading and the first paragraph, and the owner paragraph is only in the slot

#### Scenario: Nothing left
- **WHEN** a template holds `{{title}}`, `{{body}}`, and `{{#if rest}}<hr>{{/if}}{{rest}}`
- **THEN** `{{rest}}` writes nothing and the block has no `hr`

#### Scenario: Default theme keeps all content
- **WHEN** an `ac` block and a `steps` block each have a heading, an intro paragraph, and a list, with the default theme
- **THEN** each block holds its heading, its intro paragraph, and its items, each once

### Requirement: Theme events
A template SHALL attach an event with an `on:<event>="<handler>"` attribute, where `<event>` and `<handler>` match `^[a-zA-Z][a-zA-Z0-9-]*$`.
- The build SHALL write that attribute as `data-on-<event>="<handler>"`.
- Every page SHALL load one built-in event script first in its head. It SHALL define `beautifact.on(handlers)`, which registers named handler functions for the page.
- The event script SHALL listen once on the document for each event type. On an event, it SHALL find the nearest element with the matching `data-on-<event>` attribute, from the target upward, and call that handler with the event and that element.
- A handler name that is not registered SHALL print one warning in the browser console and SHALL NOT stop the page.
- The build SHALL NOT read or check theme scripts.

#### Scenario: Handler runs once per click
- **WHEN** a template button has `on:click="copyLink"`, a theme script calls `beautifact.on({ copyLink })`, and the user clicks the button
- **THEN** `copyLink` runs once with the click event and that button

#### Scenario: Many blocks share one handler
- **WHEN** ten blocks on one page use `on:click="copyLink"`
- **THEN** the page defines `copyLink` once and each block's button calls it

#### Scenario: Unknown handler
- **WHEN** a button has `on:click="missing"` and no script registers `missing`, and the user clicks it
- **THEN** the browser console shows one warning that names `missing`, and the page keeps working

### Requirement: Templates read as a browser reads them
<!-- bf:req $op:added -->

The build SHALL find the tags, attributes, and elements of a template the way the HTML standard defines them.
- A template that built with no error before this change SHALL give a byte-identical page, unless it breaks «Values inside CSS» or «Fixed URL scheme», or a browser could read its markup differently.
- Every check on a placeholder's position SHALL use that reading, so unusual spelling of a tag SHALL NOT avoid a check.

#### Scenario: Shipped themes are unchanged
<!-- bf:ac -->

- **WHEN** the demo pages are built with the `default` theme and with the `webawesome` theme
- **THEN** each page is byte-identical to the page built before this change

#### Scenario: Unusual spelling is still checked
<!-- bf:ac -->

- **WHEN** a template holds `<a/HREF = "{{$url}}">`, and the hint has `$url:"javascript:alert(1)"`
- **THEN** the link has an empty `href`

### Requirement: Values inside CSS
<!-- bf:req $op:added -->

A value that a placeholder writes inside a `style` attribute or a `style` element SHALL hold only letters, digits, spaces, and `# . % - _`.
- Any other value SHALL be written as empty, with one warning line that names the placeholder.
- A default that the template itself writes SHALL NOT be checked.

#### Scenario: Simple value is written
<!-- bf:ac -->

- **WHEN** a template holds `<div style="width: {{$size}}">` and the hint has `$size:40%`
- **THEN** the block has `style="width: 40%"`

#### Scenario: Value with CSS syntax is dropped
<!-- bf:ac -->

- **WHEN** the hint has `$size:"1px; background: url(https://evil.example)"`
- **THEN** the block has `style="width: "`, and one warning line names `$size`

### Requirement: Fixed URL scheme
<!-- bf:req $op:added -->

In a URL attribute, a literal `:` after a placeholder that starts the value, with no literal `/`, `?`, or `#` between them, SHALL be a template error.

#### Scenario: Scheme from a value is refused
<!-- bf:ac -->

- **WHEN** a template holds `<a href="{{slot.scheme}}://{{slot.host}}">`
- **THEN** the build reports a template error for that file and line

#### Scenario: Host and port need a scheme
<!-- bf:ac -->

- **WHEN** a template holds `<a href="{{$host}}:8080">`
- **THEN** the build reports a template error for that file and line

#### Scenario: Written scheme is allowed
<!-- bf:ac -->

- **WHEN** a template holds `<a href="https://{{$host}}:8080">` or `<a href="{{$url}}">`
- **THEN** the build reports no template error

In a URL attribute, a placeholder after a literal `javascript:`, `vbscript:`, or `data:` scheme SHALL be a template error. A `data:image/` URL is allowed. A placeholder's default counts as text the template writes. These two rules also cover URL lists, the `content` of `meta`, and the values of `animate` and `set`; the literal `:` rule covers only attributes that hold one URL.

#### Scenario: Value inside a script URL is refused
<!-- bf:ac -->

- **WHEN** a template holds `<a href="javascript:f('{{$x}}')">`
- **THEN** the build reports a template error for that file and line

### Requirement: Values stay values
<!-- bf:req $op:added -->

For every template the build accepts, and for every hint value, the value SHALL NOT add an element, an attribute, an event handler, or a URL scheme other than `http` and `https` to the page. Content placeholders, which write the block's own rendered HTML between tags, SHALL add only that HTML.

#### Scenario: Random templates and values
<!-- bf:ac -->

- **WHEN** a test builds random templates, with odd tags, quotes, conditions, spaces, and placeholders, and gives them hostile values
- **THEN** no accepted template lets a value break this rule
- **AND** a failing case is printed with the seed that repeats it

### Requirement: Distinct file names in the side menu
<!-- bf:req $op:added -->

In the `webawesome` theme, two files in the side menu SHALL NOT show the same name. Files whose short names match SHALL each show more of their folders until the names differ. No file SHALL be left out.

#### Scenario: Two spec files with the same folder name
<!-- bf:ac -->

- **WHEN** the index names `openspec/specs/auth/spec.md` and `openspec/changes/008-x/specs/auth/spec.md`
- **THEN** the side menu lists both, and their names differ

#### Scenario: Different names stay short
<!-- bf:ac -->

- **WHEN** the index names `backlog/BACKLOG.md` and `docs/usage.md`
- **THEN** the side menu shows `backlog / BACKLOG` and `docs / usage`
