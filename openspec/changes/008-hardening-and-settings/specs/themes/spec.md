# themes Specification Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
