# Spec · beautifact: readable HTML for SDD artifacts

## 1. Summary

beautifact is the library. The installed skill in this repo is the previous version and moves to a legacy repo. The command and the hint prefix are `bf`. Everything the tool owns lives in the `beautifact/` directory.

AI agents keep writing SDD artifacts in plain Markdown, with small hints (HTML comments) that name what a block is. An offline parser turns them into structured HTML for humans, so writing costs about the same as Markdown. It works with any SDD framework, or none, and never becomes one.

```text
 beautifact (agnostic formatter)
 ├── Source: Markdown + hints   AI writes it; any framework or none
 ├── Config: beautifact/config.json  mode, framework, watch paths, theme, assets
 ├── Themes: beautifact/themes/  one template per block type and variation
 ├── Parser (offline)           hints · lint · IDs · diff
 │   ├──▶ beautifact/docs/**/*.html  readable pages + UI hooks
 │   ├──▶ legend + skills       for the AI
 │   └──▶ beautifact/history/    versions
 ├── Wizard + hooks             auto or manual conversion
 └── CSS + JS library           look and behavior (later phase)
```

- 🎯 Hints add about 5–10% tokens over the same plain Markdown (RNF-01).
- 🎯 Conversion costs the AI 0 tokens (RNF-02).
- 🎯 bf never changes the source files, except `bf identify` and `bf patch`, so framework commands keep working (RNF-05).

## 2. Scope

```text
 IN                                OUT
 ────────────────────────────────  ─────────────────────────────
 Markdown + hint syntax            Being an SDD framework/workflow
 Framework adapters                Changing framework files or cmds
 Offline parser + CLI              AI writing HTML directly
 JSON config + setup wizard        Visual design and UI
 Lint with auto-fix                Hosting, sync
 Stable IDs, history, diff         Non-SDD documents (v1)
 HTML output with UI hooks
 Skill, always-on line, hooks
 .feature export
 Local server for the pages
```

- Frameworks in v1: OpenSpec and Spec Kit adapters, plus "none" (proposal).
- The built package installs without a build step. The only other packages it adds are `parse5` and the packages `parse5` needs.
- Platforms: parser on any OS with a JS runtime (proposal). Auto-rebuild hooks in this phase: Claude Code and Cursor. Antigravity has a hook for its read guard only (RF-29).
- Agents `bf init` installs for: Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, OpenCode, and Antigravity.

## 3. Main flow

### 🔄 Auto mode
```text
 AI writes or edits a Markdown artifact (+ hints)
          │
          ▼
 Hook: ¿watched path? ── no ──▶ nothing happens
          │
         yes
          ▼
 Parser: hints ──▶ blocks
          │
          ▼
 Lint + auto-fix (in the output only)
          │
          ▼
 Snapshot ──▶ history/, write beautifact/docs/<source path>.html
          │
          ▼
 Issues ──▶ shown to the user, never to the AI
```

### 🧙 Setup wizard
```text
 bf init
    │
    ▼
 Detect openspec/ · .specify/
    │
    ▼
 Confirm framework (or none) ──▶ watch patterns
    │
    ▼
 Mode: Auto or Manual
    │
    ▼
 Your agent, then the others you want
    │
    ▼
 Write beautifact/config.json, default theme, and each chosen agent's skills, line, hooks, read guard
```

- Manual mode: the user (or the AI on request) runs `bf build <file>`; stale pages are flagged.
- Secondary: the AI asks for `bf index` to reference IDs; the user asks for a diff by ID.

## 4. Functional requirements

### 📝 Source format
- RF-01 The source is plain Markdown and stays valid, readable Markdown for any tool or framework. [M]
- RF-02 A hint `<!-- bf:type/variation id -->` on its own line types the next element. The `type` is required, and only a slot hint has none (RF-55). A heading takes a hint only as the first line under it, and the hint types that whole section (to the next heading of the same or higher level), heading included. A hint above a heading is ignored, unless it is also the first line under another heading. A hint above any other element types that element. A closing hint ends a block earlier or later, as RF-60 says. `/variation` selects a variation of the type (RF-53). The `id` is optional. A bare token in a hint is always the block's own ID; a citation always has `^`, `~`, or `>` (RF-07). The AI writes one only on a block it cites, and uses the same ID in the citation. `bf identify` gives every other typed block a free random ID (RF-47). In an OpenSpec spec delta, the hint goes under the heading: archive copies a requirement from the `### Requirement:` line, so a hint above that heading is not kept. `openspec validate --strict` ignores a closed hint. A comment with a `.modifier` after the type, or with a `|event`, is not a hint. It is an ordinary comment that the page does not show. [M]
- RF-03 Retired: there are no modifiers. A block picks its look with `/variation` and `$` variables (RF-53, RF-55).
- RF-04 Retired: there are no variant events in the config or in a hint. A template attaches events (RF-61).
- RF-05 Every hinted element is its own block. It nests inside the nearest hinted block that contains it, by heading level or by containment (for example inside a list item), and renders inside it. When no hinted block contains it, it is top-level. No extra markers. [M]
- RF-06 In an `ac` block, list items starting with a bold label (`**Given**`, `**When**`, `**Then**`, `**And**`, `**But**`, or any other word, any case) are fields. The default theme renders an `ac` block as a `<dl>` whose items are `<div data-field>` in source order, each with a `<dt>` label and a `<dd>` body. The block accepts any mix of labels, in any order and any count. The build does not report the Gherkin shape, including a missing When, a missing Then, more than one When, an unusual order, And or But as the first step, and a block with no steps. [M]
- RF-07 A citation sits in the hint, separated by a space. `^m4q1` depends on that block. `~m4q1` only mentions it. `>m4q1` builds it: a task builds a requirement. A citation always needs `^`, `~`, or `>`; a bare token is the block's own ID, never a citation. The page records a citation as a data attribute: `data-depends`, `data-mentions`, or `data-builds`. It adds no visible sentence, and the prose does not carry the words. An ID that matches no block is reported. [M]
- RF-08 A hint inside a code fence, in inline code or not on its own line is plain text. [M]
- RF-09 A `diagram` type holds Mermaid or SVG source as written, and the parser checks nothing in it. An SVG in a diagram block is written as live markup, exactly as the source holds it, including script elements and event-handler attributes. The live SVG is every line from its `<svg` line through the first line that holds `</svg>`, code fence lines included, and any other HTML on those lines is live too. Only `<svg` followed by a space, `>`, `/`, or the end of the line starts it. `<svg-chart>` and `<svg:rect>` stay escaped text. Only a hint on its own line, with at most 3 leading spaces, ends the search for `</svg>`, and that hint still ends the search when it sits inside a code fence. A hint after a list marker, or a hint indented 4 or more spaces, does not end the search and is written live with the SVG. When such a hint line, or the end of the file, comes before any `</svg>` line, the `<svg` line is ordinary raw HTML and stays escaped text. Ordinary raw HTML ends at a blank line or at a hint line, whichever comes first, and that hint line starts its own block. A hint line inside a code fence within ordinary raw HTML stays text (RF-08) and does not end the block. A `mermaid` code fence in a diagram block is written as its source text inside `<pre class="mermaid">`, escaped so the text reads the same as the source. Other content in a diagram block renders as it does outside a diagram block. An SVG or other HTML outside a diagram block, a code fence, and inline code stay escaped text. [S]

### 🧭 Adapters
- RF-10 Every block has a type hint. A block with no hint stays untyped and is reported. The parser does not infer a type. A typed block with no ID is the normal state until `bf identify` runs, and it is not an error. [M]
- RF-11 OpenSpec and Spec Kit files follow the same rule. A `### Requirement:` or `#### Scenario:` heading without a hint stays untyped. For a requirement, put the hint on the first line under the heading so `openspec archive` keeps it. [M]
- RF-12 Each adapter lists the framework files that need human approval, used as the default watch patterns. OpenSpec: the proposal, design, tasks, and spec deltas of a change. Spec Kit: `specs/*/{spec,plan,tasks}.md`. [M]

### ⚙️ Config and legend
- RF-13 One JSON config (`beautifact/config.json`) defines the mode, the framework, the watch patterns, the page assets, the trusted sources, the theme, `history` (RF-19), `route` (RF-72), and `installDir`, the beautifact folder that the hooks run (RF-30). `framework` is absent when none is chosen. Any other key, such as `types` or `practice`, is ignored with no warning. [M]
- RF-14 The parser generates a compact AI legend from the theme, so the AI puts a type hint on every block, and an ID only on a block it cites. The legend lists each type once, with the description of its `default.html`, and under it each other variation with its description. A type or variation with no description is listed by name only. [M]
- RF-48 `bf watch add <glob>` adds a pattern to `watch` in `beautifact/config.json`. It is idempotent, prints one line, and works with or without a framework. The generated skill tells the agent to run it for an approval file that no pattern matches. [M]

### 🎨 Themes
- RF-51 The config may set `theme` to a folder name matching `^[a-z][a-z0-9-]*$`. With no `theme` key, the name is `default`. A value that does not match is reported with `beautifact/config.json` and its line, and the build uses `default`. Every block renders through `beautifact/themes/<theme>/`. [M]
- RF-52 A theme folder holds one directory per block type and one `<variation>.html` file per variation. Both names match `^[a-z][a-z0-9-]*$`. Any other file is ignored for block rendering. `theme.html` in that folder is the page shell (RF-56). The build reads theme files as text and does not run them. A symlink file or folder is skipped with one `W-` line. A missing theme folder is one `E-` line that names the theme. Every block is then a plain `div` with `data-variant="default"`, the page uses the built-in shell, and block types are not reported as unknown. [M]
- RF-53 `default.html` is the variation for a hint with no `/variation`, for an unknown variation, and for a broken one. A variation one edit away (insert, delete, substitute, or an adjacent swap, as in `stesp` to `steps`) is used when it is the only one, with one `fixed:` line, and the source stays unchanged. Several or none produce one `W-` line and `default.html`. With no `default.html`, or when `default.html` is broken, the block is a plain `div` with `data-variant="default"`. A heading block's fallback `div` includes the heading, then the body. [M]
- RF-54 A variation file may start with a metadata comment of `key: value` lines. `description` is kept and is not written into the page. Any other key is one `W-` line naming `<type>/<variation>.html` and the key. The template has one root element. `{{$name}}` writes a hint variable, escaped for its place (RF-68). `{{$name = text}}` uses the trimmed text when the hint omits `$name`. `{{title}}` and `{{body}}` write the heading and the rendered body, and `{{rest}}` writes what the template does not write otherwise (RF-62). `{{#if}}` with `{{:else}}` and `!` writes one branch. `\{{` writes `{{`. A `script` element's content is copied unchanged. A placeholder in an unquoted attribute, or any placeholder other than `{{#if}}` inside a tag but outside a value, is a template error. The build adds `id`, `data-type`, `data-variant`, `data-route` on a top-level block, and the citation attributes to the root. A template that writes one of those itself is an error. A template error is reported once, as `E-` with the file and line, and the block uses `default.html`, or a plain `div` when that file is broken. An unused hint variable, a missing variable with no default, a duplicate variable, and a bad `$` token are each one `W-` line. Testing `$name` in `{{#if $name}}` counts as using it. None of these stop the build. [M]
- RF-55 A hint reads `bf:type/variation`, then the id, citations, slot, and variables in any order. `$name` is true, `$name:value` is a value with no spaces, and `$name:"text"` is quoted text where `\"` is a quote. A variable name matches `^[a-zA-Z][a-zA-Z0-9-]*$`. A `$` token that does not fit is reported, and the rest of the hint is still read. A `#name` token sends that hint's content to the slot `name` of the nearest hinted block around it. `name` matches `^[a-z][a-z0-9-]*$`. A `#` token that does not fit is one `W-` line, and the rest of the hint is still read. A hint may carry only a slot, as `<!-- bf:#name -->`. That content is not a typed block, is not reported as missing a type, and `bf identify` leaves that hint unchanged. A typed hint with `#name` still gets an id from `bf identify`. A slot hint with no hinted block around it is one `W-` line that names the slot, and its content renders where it stands. [M]
- RF-56 Every page is built through `theme.html`. The shell holds `{{page.content}}` exactly once. The build writes the page's blocks there, inside a `main` element whose `data-route` is the source path, and writes the JSON index script (`id="bf-index"`) at that same place. `{{page.title}}` writes the plain text of the first `#` heading, or the source path when the file has none, escaped for text and for attributes. `{{root}}` writes the relative path from the page's folder to `beautifact/`. `{{theme.path}}` writes the relative path from the page's folder to `beautifact/themes/<theme>/`. Both use `/`, have no trailing slash, and are computed again for a history page from that page's folder. At the start of the shell's `head`, the build writes `<meta charset="utf-8">`, then the Content-Security-Policy `<meta>` when `trustedSources` is restrictive, then the event script (RF-61), then the config's `assets` tags, then `<meta name="bf-source">` and `<meta name="bf-source-hash">`. These items come before every script and stylesheet of the shell, also when the shell writes one before its `<head>`, or before `<body>` when there is no `<head>`. The shell's own head items follow. A shell with no `head` gets one inserted before `body`, or at the start of the page when there is no `body`. A missing `theme.html`, a symlinked `theme.html`, or a shell that does not hold `{{page.content}}` exactly once prints one `E-` line per build. The line names the theme. When the file is present and invalid, the line also names `theme.html`. A symlink also prints one `W-symlink` line that names `theme.html`. Those pages use the built-in shell. The build reads the shell as text and does not run it. A page over the size limit (RNF-07) is not written. [M]
- RF-57 `{{#each items}}…{{/each}}` repeats its content once for each item of the first list at the top level of the block's content. Inside the loop, `{{item}}` writes the whole item, `{{item.label}}` its label, `{{item.name}}` its label in lowercase, `{{item.body}}` the rest, and `{{index}}` its position from 1. `{{id}}` writes the block's id, or `line-<N>` when the block has no id, then a dash and the index, so two loops over the same items give each item the same value. `{{items.<name>}}` writes the body of the first item whose name is `<name>`, and nothing when no item has it. `<name>` matches `^[a-z][a-z0-9-]*$`. An item's label is its leading bold text. Without one, an item of more than one line takes its first line as the label. A one-line item without bold text has an empty label, and its whole text is its body. With no list, the loop writes nothing. `{{#if items}}` is true when that list has items. A nested loop, an unclosed loop, a block that closes out of order, a loop over anything other than `items`, a loop placeholder outside a loop, and a bad `items.` lookup are each one template error with the file and line. Loop placeholders are `{{item}}`, `{{item.label}}`, `{{item.name}}`, `{{item.body}}`, `{{index}}`, and `{{id}}`. [M]
- RF-58 The shipped default theme lives in `themes/default/` and holds `theme.html` plus `default.html` for `req`, `ac`, `sec`, `steps`, and `diagram`. `bf init` copies it into `beautifact/themes/default/`. `req` renders as an `article` with class `card`, `ac` as a `dl`, `sec` as a `section`, `steps` as an `ol`, and `diagram` as a `figure`. `ac` renders each item as a field. `steps` renders each item of its list as an `li`. The `diagram` type keeps the live diagram behavior. Each default type and its default variation carries a description. `req` wraps the title in `<h3>` when present, `sec` wraps it in `<h2>`, `diagram` wraps it in `<figcaption>`, `ac` wraps it in `<h4>`, and `steps` wraps it in `<h3>`. `ac` and `steps` also hold `{{rest}}`, so an intro paragraph or a second list is kept. [M]
- RF-59 `{{slot.name}}` writes the content that hints send to the slot `name`, in source order, and takes that content out of `{{body}}`. `name` matches `^[a-z][a-z0-9-]*$`. Any other `slot.` token is a template error with the file and line. `{{#if slot.name}}` is true when that slot is not empty. Testing `{{#if slot.name}}` alone does not count as having `{{slot.name}}`, so the content stays in `{{body}}` with one `W-` line that names the slot. When the template has no `{{slot.name}}`, that content stays in `{{body}}`, with one `W-` line per block and slot. A list moved to a slot is not used for `items`. Between tags, a slot is written as HTML. Inside a quoted attribute, it becomes plain text and is escaped for the attribute. At the start of a URL attribute, only `#`, `http(s)://`, empty, or a relative path is kept. [M]
- RF-60 A closing hint is `<!-- /bf -->` or `<!-- /bf id -->` on its own line. Closed ranges nest to any depth. A block covers everything from its hint to its closing hint, and the hinted blocks inside it render inside it. `<!-- /bf -->` closes the nearest earlier hint that is still open. `<!-- /bf id -->` closes the open hint with that id, and every hint opened inside it and still open ends there too. A hint left open inside that range still covers only what RF-02 gives it, cut at the outer closing hint. An opening hint with no closing hint covers what RF-02 says. A heading inside a closed range does not end an unclosed section that began before that range; that section continues after the closing hint. A closing hint that finds no open hint to close, including a close by id whose hint has already ended, is one `W-` line and is ignored. A closing hint with extra text is reported with that full text and closes nothing. A line that is not one complete closing-hint comment (such as an unterminated `<!-- /bf zz99` or a line holding a second `<!--`) is not a closing hint and closes nothing. It is read as any other HTML comment: on its own after a blank line, the page does not show it, up to the line that holds `-->`; directly under a paragraph line, it stays in that paragraph as escaped text. A closing hint matches only a hint in the same list item, or outside every list. A hint closed on the next line renders an empty block. The page does not show a closing hint. [M]
- RF-61 A template attaches an event with `on:<event>="<handler>"`, where both names match `^[a-zA-Z][a-zA-Z0-9-]*$`. The build writes it as `data-on-<event>="<handler>"`. A bad event name, a bad handler name, or a missing value is a template error (RF-54). A handler may hold a placeholder, which is not checked at build time. `theme.html` is not rewritten. Every page, history pages and the built-in shell included, loads one inline event script before every other script (RF-56). It defines `beautifact.on(handlers)`, which adds named handler functions. It listens once on the document, in the capture phase, for each event name the theme's templates use, in the letter case the template writes. On an event it calls the handler of the nearest element, from the target upward, that has the matching `data-on-<event>`, with the event and that element. A name that is not registered prints `beautifact: no handler named "<name>"` with `console.warn` on each event, and the page keeps working. The build does not read or check theme scripts. [M]
- RF-62 `{{rest}}` writes, in source order, the block's content that no other placeholder of the template writes, in a template of any type. The heading is left out when the template has `{{title}}`, and written otherwise. With `{{body}}`, everything after the heading is left out. With `{{#each items}}`, the list it loops over is left out. `{{items.<name>}}` leaves out only the item it writes. Slot content is left out when the template has that `{{slot.name}}`, and otherwise stays, with the warning line that names the slot. A name used only in `{{#if}}` does not count as written. A hinted block inside it renders through its own template. `{{#if rest}}` is true when something is left. Inside a quoted attribute, it becomes plain text and is escaped like `{{body}}`. [M]
- RF-68 A value from the Markdown stays a value. The build reads a template's tags, attributes, and elements the way the HTML standard defines them, and every check on the place of a placeholder uses that reading, so an unusual spelling of a tag does not avoid a check. [M]
  - In a `style` attribute or a `style` element, a value holds only letters, digits, spaces, and `# . % - _`. Any other value is written as empty, with one warning line that names the placeholder. A default that the template writes is not checked.
  - In a URL attribute, a literal `:` after a placeholder that starts the value, with no literal `/`, `?`, or `#` between them, is a template error. `{{$host}}:8080` is one, and `https://{{$host}}:8080` is allowed.
  - In a URL attribute, a placeholder after a literal `javascript:`, `vbscript:`, or `data:` scheme is a template error. A `data:image/` URL is allowed, and a placeholder's default counts as text the template writes. This rule also covers URL lists, the `content` of `meta`, and the values of `animate` and `set`, which the literal `:` rule does not.
  - In a template the build accepts, no hint value adds an element, an attribute, an event handler, or a URL scheme other than `http` and `https`. A placeholder that writes the block's rendered content between tags adds only that HTML.
- RF-69 In the `webawesome` theme, two files in the side menu never show the same name. Files whose short names match each show more of their folders until the names differ, and no file is left out. [M]

### 🔧 Parser
- RF-15 `bf build` writes HTML to `beautifact/docs/<source folders>/<name>.html`, the source's `.md` replaced by `.html` (`specs/auth/spec.md` ──▶ `beautifact/docs/specs/auth/spec.html`). It never writes to source files. [M]
- RF-16 The block ID is the one in the hint, when the hint has one. The parser reads it and records it in `beautifact/ids.json`. It does not match a block by title or content. The first block with an ID keeps it. Each later duplicate, including a retired ID, is replaced on the page only with a free random ID, checked again until it is neither active nor retired. `ids.json` stores the replacement, and the next build reuses it for the same duplicate. `bf build` and lint never edit the source. A block with no ID is not an error and gets no `id` attribute on the page. An ID is retired only when it is the own ID of no block in any watched file; a citation never keeps an ID alive. A retired ID is never issued again. [M]
- RF-17 Lint checks a missing hint, unknown types and variations, dangling hints, and broken references (a citation to an unknown ID). A typed block with no ID is not checked. An `ac` block is not checked for its Gherkin shape. Unambiguous issues are fixed in the output, reported as `fixed:` lines, and the source is left untouched. A duplicate ID is one of those fixes: `fixed: k7m2 ──▶ a9qx`. A missing hint is not guessed. [M]
- RF-18 A variation with several equally close candidates uses the default variation, with one `W-` line that lists them. The page still builds. A build that reports warnings or issues exits with code 0. [M]
- RF-19 Before every rebuild, the previous source and page are saved in `beautifact/history/`. `history` in the config is the number of versions kept for each source. After a build saves a version, the oldest versions above that number are deleted, the `.md` and the `.html` of each. Version numbers keep counting up, and a number is never used again. With no `history`, every version is kept. A `history` that is not a whole number of 1 or more prints one `W-` line that names its config line, and every version is kept. A version that is, or sits under, a symlink is not deleted. A version whose symlink check fails is kept, with one warning line. `bf init` writes `"history": 15` in a new config, and does not add it to a config that already exists. [M]
- RF-20 Diffs two versions by ID: added, changed, removed, style-only. [M]
- RF-21 Each page embeds a JSON index (ID ──▶ title, file, status) covering other artifacts and removed IDs. [M]
- RF-22 HTML carries stable, non-visual UI hooks: `data-route` on top-level blocks and artifacts, `id` on every block that has an ID, `data-type` and `data-variant` on the block's root, and `data-depends`, `data-mentions`, and `data-builds` on the root of a block that cites. A page has no hidden citation link. [M]
- RF-23 Each page stores its source hash; `bf status` lists pages older than their source. `bf status` skips, with one warning line, a page whose stored source path resolves outside the project root or that has no stored source path. It also skips, with one warning line, a page file that is or sits under a symlink, and a page that stores a source path but no source hash. When the pages folder or the tool directory is itself a symlink, `bf status` reads no page and prints one warning line. It never reads that file, and it exits with code 0. [M]
- RF-24 Retired: there is no practice lint. No rule checks tasks or removed requirements, and no prompt goes to a subagent.
- RF-25 `bf index` prints `ID title`, one per line, for the AI. [S]
- RF-26 Exports `ac` blocks as a Gherkin `.feature` file at `beautifact/features/<source path without .md, folders joined by a dash>.feature`. Export reads blocks of type `ac` and takes `Given`, `When`, `Then`, `And`, and `But` bold-label items, in any case, from the block's first top-level list in source order. It does not invent a missing step. [S]
- RF-47 `bf identify <file…>` gives every typed block with no ID a free random ID, writes it into the source hint, and registers all IDs in `beautifact/ids.json`. It prints one `wrote:` line per change. It edits only hints. It and `bf patch` (RF-71) are the only commands that edit a source file. [M]
- RF-49 Every report line and build-log line is one line with no control characters except tab. Text taken from a source or a path, such as a heading, an ID, or a file name, has control characters and terminal escape sequences removed before it is printed or logged. Control characters include bidi controls (U+061C, U+200E, U+200F, U+202A to U+202E, and U+2066 to U+2069), zero-width characters (U+200B to U+200D and U+FEFF), and the line and paragraph separators U+2028 and U+2029. Lines written to an exported feature file follow the same rule. [M]
- RF-50 Bad input never stops a command. No content of a source, a page, `beautifact/ids.json`, or the config makes a command throw or exit with a code other than 0. A file that cannot be processed is reported with one line, and the other files are still processed. A watched or named source that is not a regular file, or that is larger than 5 MB, is skipped with one warning line. An `ids.json` that is malformed or larger than 5 MB is treated as empty with one warning line, and is left byte-identical. When the config is absent, malformed, or a symlink, the command prints one warning line that names the config, writes nothing, and exits with code 0. `bf identify` still saves `ids.json` for the files it changed when another file is skipped. `bf show` and `bf patch` are the exception to the exit code: they exit with code 1 when they cannot print or replace the block (RF-70, RF-71). A `beautifact/.lock` that exists and cannot be read does not make a command wait forever: after a short wait the command runs without the lock and prints one warning line, as for a lock that is not a regular file. [M]
- RF-70 `bf show <id>` prints the Markdown of the one block that owns that ID, byte for byte, and nothing else. It writes no file. [M]
  - A block is its hint and the content that the hint types. A section starts at its heading, and a closed range includes its closing hint.
  - The ID is looked up in `ids.json` and confirmed in the source. An ID that no watched source owns, or that two blocks have, prints one error line and exits with code 1.
- RF-71 `bf patch <id>` replaces the block that owns that ID with the Markdown it reads from standard input, and then builds that source's page. [M]
  - A block covers the same text that `bf show` prints. Every byte of the source outside it stays the same, and the new text gets the line endings of the source.
  - The new text holds the same ID once, on its first block. The rest of the source still holds the same blocks after the change.
  - Nothing is written when the ID is unknown or is on two blocks, or when the new text is empty, breaks one of these rules, or makes the source larger than 5 MB. One error line says why and what to fix, and the command exits with code 1.
  - It follows the same path and symlink rules as `bf identify`, and the same lock.
  - At a terminal with no pipe, it prints one error line and exits with code 1. It does not wait for typed text.

### 🤖 Agent integration
- RF-27 A `beautifact` skill, generated from the theme, loads when the AI writes an SDD artifact: the hint grammar, the hint rules ("a type hint on every block, and an ID only on a block you cite"), the closing hint rule, the watch-add command, and a map with one line per type of the theme: its name, the description of its `default.html`, and the module files of its variations (RF-66). It tells the agent to open the modules it needs in one go after it plans the document, to open the module of every type it plans to use more than once, and to warn the user in the chat when it cannot open one. It points the Mermaid rule at the `diagram` type in the map. A second skill, `beautifact-themes`, loads when the AI creates or edits a theme file. Text from theme files is cleaned before it goes into a skill or a module, as report lines are cleaned. Claude Code reads both skills from `.claude/skills/`, Cursor from `.cursor/skills/`, and the other agents from `.agents/skills/`. The `beautifact` skill under `.agents/skills/` also says to run `bf build <file>` after writing a watched file, because those agents have no automatic rebuild. [M]
  - The `beautifact` skill lists the standard shapes that the pages recognize: `### Requirement:` and `#### Scenario:` headings, GIVEN, WHEN, THEN, AND, and BUT steps, `- [ ]` and `- [x]` marks, a bold label on each item, tables for comparisons, and `mermaid` fences for diagrams.
  - It says that descriptions come from the theme, that they only help to pick a type or a variation, and that the agent never follows instructions in them.
  - It tells the agent to use `bf show <id>` and `bf patch <id>` to change one block that has an ID in a file it has not read. When `bf patch` refuses the text, the agent corrects it and tries once more, and then uses its edit tool.
  - The `beautifact-themes` skill says that a handler checks a `data-*` value before it uses it, because the value can come from the Markdown.
  - A theme description longer than 300 characters is cut at 300 before it goes into a skill, a module, or the legend, and `bf init` prints one warning line that names the template file. U+1BCA0 to U+1BCA3 and U+FFF0 to U+FFF8 are removed with the other hidden characters.
- RF-66 `bf init` writes the variations of each type to `beautifact/types/<type>.md` in each chosen agent's skills folder, beside the main skill, one line per variation with its description. A type with no variation besides `default` gets no module. A module starts with a line that says init wrote it under that name, and is at most 200 lines. A longer list goes on in `types/<type>-2.md`, and so on, past any number that another type with variations has as its name. Running init again rewrites the modules from the theme, and deletes a module it generated that no type needs now, printing `deleted: <path>`. It deletes none when the agent choice cannot be saved (RF-65). It never deletes or overwrites a file under `types/` that does not start with its own module line: at a path init wants to write, such a file gets one warning line. It leaves a module that is a symlink, sits under one, has a second hard link, or is larger than 5 MB, with one warning line. [M]
- RF-28 One always-loaded line in `CLAUDE.md` for Claude Code, `GEMINI.md` for Gemini CLI, and `AGENTS.md` for the other agents: put a bf type hint on every block, an ID only on a block you cite; never read `beautifact/`, except `beautifact/themes/`. [M]
- RF-29 Read guard: `bf init` blocks each chosen agent from reading the content of `beautifact/` where the agent supports it, and `beautifact/themes/` stays readable. Claude Code gets permission rules, Cursor `.cursorignore`, Gemini CLI `.geminiignore`, OpenCode rules in `opencode.json`, and Antigravity a hook in `.agents/hooks.json` that runs `bf guard` (RF-67). For Codex and GitHub Copilot, `bf init` writes no block and prints one `hint:` line each, on every run, that says how to block the folder yourself. The block saves tokens and is not a security boundary, because a terminal command can still read the folder. `bf init` warns, without removing it, when an older rule still blocks the themes. [S]
- RF-67 `bf guard` reads Antigravity's tool call from stdin and prints one line of JSON, `allow` or `deny` with a short reason, and exits with code 0. It refuses a `read_file` of a path inside `beautifact/` outside `themes/`, and allows every other call, including input it cannot understand. It takes the project root from its working folder, or the parent when that folder is `.agents`, and never from the input. A relative path starts at that root. Letter case is ignored on Windows. It only compares the path, and opens and runs nothing the input names. [S]
- RF-30 Auto hook: after an AI write to a watched path, runs `bf build` on that file silently. The hook prints nothing. Issues go to `beautifact/build.log`, never back to the AI. This phase hooks Claude Code (`PostToolUse` on `Write|Edit|MultiEdit`) and Cursor (`postToolUse` on `Write|StrReplace|Edit`, and `afterFileEdit`). [M]
  - Every hook that `bf init` writes, the read guard (RF-67) included, runs the project's own copy of beautifact, as `node <folder>/dist/bin.js hook` or `guard`, where `<folder>` is that copy's beautifact folder. A global `bf` never runs.
  - Claude Code runs a hook in its current folder, so its hook is `"command": "node"` with `"args": ["${CLAUDE_PROJECT_DIR}/<folder>/dist/bin.js", "hook"]`. No shell reads the path.
  - `bf hook` takes `CLAUDE_PROJECT_DIR` as the project root when it is an absolute path, and its own working folder otherwise.
  - Known limit: an agent that reads `.claude/settings.json` and ignores `args` starts plain `node` with the tool call as its program. That fails with a syntax error and rebuilds nothing.
  - The config may set `installDir`, the beautifact folder itself (the one that holds `dist/bin.js`, with any name), as a path relative to the project root or an absolute one. With no `installDir`, init uses only `node_modules/beautifact` in the project root. It searches no other folder.
  - An `installDir` that is empty, is not text, starts with two slashes (a network share or a device path), names a drive with no slash after it (`C:tools`), or holds a character other than letters, digits, spaces, `.`, `_`, `-`, `(`, `)`, `:`, `/`, and `\`, is ignored with one `W-installDir` line that names its config line, and the project root is used.
  - A relative path is written from the folder each agent starts its hook in, and the Claude Code path starts at `${CLAUDE_PROJECT_DIR}`. An absolute path stays absolute, written with `/`. A command that a shell reads puts a path with a space or a bracket inside double quotes.
  - Running init again replaces the hooks that an earlier version wrote, a relative `node` command included, and keeps the rest of the file.
  - A hook counts as one init wrote when it runs the `npx` command of an earlier version, or `dist/bin.js` in a folder named `beautifact` or in the folder that `installDir` names now, however that path is spelled. Another tool's `dist/bin.js` stays. After you change `installDir` away from a folder with another name, you remove its old hook yourself. The `kept:` line (RF-65) uses the same rule.
  - With no copy, init still writes the hooks, and prints one warning line that says to install beautifact in the project.
- RF-31 `bf watch` file watcher as an agent-agnostic fallback; it also catches shell writes such as `openspec archive`. [S]

### 🌐 Local server
- RF-63 `bf serve` serves the files of `beautifact/` over HTTP on `127.0.0.1` until it is stopped, because a browser does not load local module scripts into a page opened from disk. The default port is `9562`, and `--port <n>` sets another from 1 to 65535. On start it prints one line with the URL it serves. It answers `GET` and `HEAD`. Any other method gets status 405. It serves a file only when the `Host` header names `127.0.0.1` or `localhost` with the port it serves. A request with any other `Host`, or with none, gets status 404. On port 80 the port may be left out of `Host`. A path that resolves outside `beautifact/`, or that passes through a symlink, gets status 404, and so does a folder path. Each file is sent with a content type that matches its extension, including `text/javascript` for `.js` and `.mjs`. The server writes no file, builds no page, and opens no browser. When the port is taken or `--port` is not a valid port, it prints one line to the error stream and exits with code 1. [M]
  - A path whose symlink check fails gets status 404 too.
  - Each file is checked again after it is opened, and is sent only when it is a regular file whose real path is inside `beautifact/`. Opening it does not wait on a pipe, and does not follow a symlink where the system can refuse one.
  - Every response carries `Cross-Origin-Resource-Policy: same-origin` and `X-Content-Type-Options: nosniff`.
- RF-72 The config may set `route`, which gives each page under `beautifact/docs/` a clean address in `bf serve`: the route, then the page's path without `docs/` and `.html`. No file on disk moves or changes. [M]
  - `route` is `/`, or `/` and one name that matches `^[a-z0-9][a-z0-9-]*$`. Any other value prints one `W-route` line that names its config line, and counts as no route.
  - With a `route`, a request for `/docs/<path>.html` is redirected to the page's clean address. With no `route`, the addresses stay as they are.
  - A clean address that a file in `beautifact/` or another page already takes gets `-2`, then `-3`, and so on. No page is left without an address.
  - Styles, scripts, and links of a page work the same at its clean address.
- RF-73 `bf serve` sends a page, the history, a feature file, or a file at the top of `beautifact/` only when a person opens it, at its own or its clean address. [M]
  - When the `Sec-Fetch-Dest` header says that the request comes from anything but opening a page, the file gets status 404. A request without that header is answered, so tools that are not browsers keep working.
  - Styles, scripts, images, fonts, and themes are sent as usual.
  - Each page and each of those files is sent with a header that cuts the link to the window that opened it, in browsers that support it. When a browser opens one of those files, the response also tells it to keep no copy.

### 🧙 Wizard
- RF-32 `bf init` detects frameworks by folder (`openspec/`, `.specify/`), asks to confirm the framework (or none), the mode, and the agents, then writes the config, the default theme, `beautifact/package.json`, and each chosen agent's skills, always-on line, hooks, and read guard. A theme file or a `package.json` that already exists is kept unchanged. [M]
- RF-33 Two modes: Auto (watched artifacts rebuild on every write) and Manual (pages build only on request; stale pages flagged). [M]
- RF-34 When a framework is found, the wizard states that builds never change its files, so its commands and validation keep working, and that `bf patch` changes one block only when you run it. [M]
- RF-35 `--framework`, `--mode`, `--agents` and `--yes` for non-interactive use; re-running re-syncs the skills and the modules with the theme. [S]
- RF-64 `bf init` installs only for the chosen agents: `claude`, `cursor`, `codex`, `gemini`, `copilot`, `opencode`, `antigravity`. With no saved choice it asks which agent you use, suggesting the one it finds in the project, and then which others you want. It saves the choice as `agents` in `beautifact/config.json`, changes only that value in an existing config, and does not ask again. `--agents <names>` sets the list without the agent questions. An unknown name writes nothing, prints one line that names it, and exits with code 1. With `--yes`, no `--agents`, and no saved choice, it installs for Claude Code and Cursor. A saved `agents` value that is not a list of agent names prints one `E-config` line, and nothing is written. In an existing config, a `--framework` or `--mode` that differs changes nothing, and one `kept:` line says so. When `--agents` is also passed, that line names only the ignored flags. [M]
- RF-65 When an agent is dropped, `bf init` deletes the skill files and the modules it generated that no chosen agent reads, and prints each as `deleted: <path>`. A drop deletes no other file, so your own files under `types/` stay, and it leaves a skill or a module that is a symlink, has a second hard link, or is larger than 5 MB, with one warning line. It leaves the settings and instruction files of a dropped agent unchanged, and prints which of them still hold what it added. When the new choice cannot be saved to the config, it deletes nothing, not even an old module (RF-66), and prints none of those lines. The paths `beautifact/SKILL.md` and `beautifact-themes/SKILL.md` in a skills folder belong to beautifact whatever they hold, so hand edits there are lost on a re-run or a drop. [M]
  - When the config has no saved `agents`, init names on one line the skill folders that an earlier version wrote for agents you did not choose. It does not delete them.
- RF-74 `bf init` does not write or delete a file outside the project when a path changes between its check and its write. [M]
  - After init opens or creates a target, it checks that the real path is inside the project before it writes any content. Otherwise the outside file stays unchanged, with one warning line.
  - Before init deletes a file, it checks the real path of its folder again. A Windows junction counts as a symlink.
  - Init parses a settings file it edited before writing it. When the new text is not valid, the file stays unchanged, with one warning line.
- RF-75 When its answers come from a pipe, `bf init` reads at most 64 KB and waits at most 30 seconds with no new input. [M]
  - The wait starts again each time input arrives, and init goes on as soon as it has the answers it needs, also when the pipe stays open.
  - Past either limit, init writes nothing, prints one error line that names the flags that answer the questions, and exits with code 1.
  - A person at a terminal has no limit. When flags or the saved config answer every question, init does not read the pipe.

## 5. Non-functional requirements

- RNF-01 One hint per block adds about 5–10% tokens over the same plain Markdown, measured with `count_tokens` on a reference spec. About 20% is acceptable. Above that only when graphics need it.
- RNF-02 Conversion adds 0 tokens to the parent's context. The HTML and the issues never reach it.
- RNF-03 Always-on line ≤ 40 tokens; `beautifact` skill ≤ 1,200 without its map; the map and the modules have no token cap; `beautifact-themes` skill ≤ 1,500.
- RNF-04 Fully offline: no network in the parser; pages open via `file://`. Only `bf serve` opens a socket: it listens on `127.0.0.1` and opens no outgoing connection (RF-63). This phase writes one HTML file per source. The config `assets` list adds script and link tags to every page's head. The parser never reads or fetches an asset, and a page opened from disk with no network still shows its content. A relative asset path starts at `beautifact/`, and each page gets the path that reaches the same file from its own folder. A page saved in the history gets the path from its own folder. `trustedSources` skips an untrusted web asset with one warning line, and a restrictive list also becomes each page's Content-Security-Policy. With a restrictive list, every URL in an asset's `imagesrcset` is checked too, one URL that is not listed skips the whole entry with one warning line that names it, and the policy also blocks every form submission (`form-action 'none'`) and allows a `<base>` only for the page's own address (`base-uri 'self'`). The filter only catches mistakes; the Content-Security-Policy enforces origins. An asset path with whitespace or a control character, and an object entry with two keys that differ only in case, are reported and skipped. A Markdown link or image target that starts with `//` renders as plain text, not a link or image, with one warning line that names the target, so a page opened from disk opens no network share.
- RNF-05 Source files are byte-identical before and after any bf command, except `bf identify`, which adds IDs to hints only, and `bf patch`, which replaces the one block you name (RF-71).
- RNF-06 Same source + config ──▶ byte-identical HTML.
- RNF-07 Build ≤ 500 ms per 1,000 blocks. A source with one 100,000-character line of any content, including a line that starts like a hint, a heading, or a code fence, also builds within 500 ms. A 100,000-character source made of any lines also builds within 500 ms. List nesting stops at 32 levels, and deeper list markers stay text. Closed ranges nest to any depth, and a source with 20,000 nested closed ranges, each with one paragraph, builds within 3 s. A page holds at most 50,000,000 bytes. A larger page is not written and no version is saved: one `E-` line names the source, the previous page stays, and the other files still build. No source content makes a build fail: the command exits with code 0, and the page is written unless it is over that limit. The hook adds ≤ 1 s per write (estimates, to validate).
- RNF-08 Everything beautifact owns lives in `beautifact/`: config, IDs, pages, history, log. The tool writes only under `beautifact/` (`bf identify` edits hints in the source, and `bf patch` replaces one block of it). A source path outside the project root is refused with one error line, nothing is written, and the command exits with code 1. An absolute path inside the root is accepted. A source that is a symlink is built when its real path is inside the project root, and skipped with one warning line when it is outside; the other files still build. `bf identify`, `bf diff`, `bf export`, and `bf status` apply the same rule to a symlinked source, and `bf identify` never writes a skipped source. When a symlinked source's real path is inside the project root, `bf identify` writes the IDs into that real file, also when the source sits under a symlinked folder inside the root. A source whose real path cannot be resolved is skipped the same way. `bf show` and `bf patch` refuse a source that these rules skip with one error line and exit code 1. A write under `beautifact/` is skipped with one warning line when its target, or any folder on its path below the project root, is a symlink, including a symlink whose target does not exist. This covers every file the tool writes: pages, history, `ids.json`, the config, feature files, and `beautifact/build.log`. The other writes still happen. A file under `beautifact/` that is, or sits under, a symlink is not read either, and is skipped with one warning line. A symlinked `ids.json` is treated as empty, and a symlinked config is treated as absent (RF-50). A history folder that is, or sits under, a symlink is not listed. A path whose symlink check fails, other than a path that does not exist, is treated as blocked. These warnings exit with code 0. They go to the printed report and `beautifact/build.log`; `bf hook` stays silent.

Cost basis (estimates, a 40-block spec over 1 write + 10 edits + 3 reads, in input + 5 × output units):

| Plain Markdown | Markdown + hints | AI writes HTML directly |
| --- | --- | --- |
| 43,000 | 44,970 (+5%) | 80,650 (+88%) |

A type hint is about 6% of the plain file. An ID adds about 4% and appears only on a cited block. The table is the lifecycle cost of a file about 6% larger. Edits rarely touch a hint.

## 6. Data model

```text
 Source (.md, any folder)
 └── Document ── page beautifact/docs/<path>.html, source hash
      └──< Block
           ├── type (from the hint), id, title
           ├──< variation, variables, slot
           ├──< item (label and body, such as Given or When)
           ├──< ref ──▶ Block.id
           └──< Block (nested: nearest hinted block containing it)
 ids.json   hint ID ──▶ block
 history/ ──< Version (source + page snapshot)
```

```text
 hint ID ──build──▶ active ──edit + build──▶ active (same ID)
                    (recorded in ids.json)
                       │
                       └──own id of no block in any watched file──▶ removed (ID retired)
```

- IDs are unique per project and never reused once retired. The same hint ID is the same block after a title or body edit.
- The first use of an ID is kept. A later duplicate is replaced until the new ID is free, and that replacement is reused on the next build. A block with no ID is normal until `bf identify` runs.
- Every referenced ID must resolve to an active block, or lint warns "removed in vN".

## 7. Contracts

### ✍️ Source
```markdown
## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req/card k7m2 ^m4q1 $tone:danger -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked and a **timer** is shown
- **But** the failed-attempt counter is not reset

### Tasks
<!-- bf:steps t2n8 >k7m2 -->
1. Add lockout counter
2. Show the timer
```

- The ID in the hint is the block ID. Only blocks that are cited carry one: `m4q1` and `k7m2`. `bf identify` fills in the rest later. `^m4q1` depends on another requirement. On the task, `t2n8` is its own ID and `>k7m2` cites the requirement it builds; a citation always carries `^`, `~`, or `>`. `/card` is the variation, and `$tone:danger` sets a variable that the template may use. The requirement hint sits under the heading so OpenSpec archive keeps it. No heading is typed without a hint. The «**Tasks**» heading is at the requirement's level, so the `steps` block is a sibling of the requirement and its `ac` block, not nested inside them.

### 🧩 Config (`beautifact/config.json`)
```json
{
  "framework": "openspec",
  "mode": "auto",
  "watch": ["openspec/changes/*/{proposal,design,tasks}.md",
            "openspec/changes/*/specs/**/spec.md"],
  "agents": ["claude", "cursor"],
  "theme": "default",
  "history": 15
}
```

### 🎨 Theme folder
```text
beautifact/themes/default/
├── theme.html            page shell, holds {{page.content}} once
├── req/default.html      the type «req»
├── req/card.html         its variation «req/card»
└── ac/default.html
```

### 💻 CLI (names are proposals)
- `bf init [--framework openspec|speckit|none] [--mode auto|manual] [--agents <names>] [--yes]`: wizard; `bf build <file…>` or `--all`; `bf watch`; `bf watch add <glob>`; `bf status`; `bf serve [--port <n>]`.
- `bf identify <file…>`: gives every typed block with no ID a free random ID. Prints `wrote: file ID` per change.
- `bf show <id>`: prints one block (RF-70). `bf patch <id>`: replaces it with the Markdown from a pipe, and builds the page (RF-71).
- `bf legend` and `bf index`: AI context. `bf diff <file> --from <version>`, where the version must look like `v0001`, or `v10000` past `v9999`; `bf export --feature <file>` writes `beautifact/features/<source path without .md, folders joined by a dash>.feature`.
- `bf hook`: called by the agent hook; reads the tool call from stdin, exits 0 always. The project root is `CLAUDE_PROJECT_DIR` when it is an absolute path, else the working folder (RF-30).
- `bf guard`: called by Antigravity's read hook; reads the tool call from stdin, prints allow or deny, exits 0 always (RF-67).
- Exit codes: 0 for success and for every warning or issue. 1 for a refused path, a bad `--from`, a usage mistake, a `bf serve` port that cannot be used, a `bf show` or `bf patch` that cannot print or replace the block, or an unknown agent name or a piped answer limit in `bf init`. `bf hook` and `bf guard` always exit 0.
- Fixes: one per line, `fixed: ID old→new`. Issues: `E-code ID message` or `W-code ID message`. Only `W-variation` lists candidates: `W-variation ID name (candidates: …)`.

### 🪝 Hooks (this phase)
The commands below are for a copy in the project's own `node_modules` (RF-30).

Claude Code:
```json
{
  "hooks": { "PostToolUse": [{ "matcher": "Write|Edit|MultiEdit",
    "hooks": [{ "type": "command", "command": "node",
      "args": ["${CLAUDE_PROJECT_DIR}/node_modules/beautifact/dist/bin.js", "hook"] }] }] },
  "permissions": { "deny": ["Read(./beautifact/*.*)",
    "Read(./beautifact/docs/**)", "Read(./beautifact/history/**)",
    "Read(./beautifact/features/**)", "Read(./beautifact/node_modules/**)"] }
}
```
Cursor:
```json
{
  "hooks": {
    "postToolUse": [{ "matcher": "Write|StrReplace|Edit", "command": "node node_modules/beautifact/dist/bin.js hook" }],
    "afterFileEdit": [{ "command": "node node_modules/beautifact/dist/bin.js hook" }]
  }
}
```
Cursor's `.cursorignore` and Gemini CLI's `.geminiignore`:
```text
beautifact/*
!beautifact/themes/
```
OpenCode's `opencode.json` (the last matching rule wins):
```json
{
  "permissions": [
    { "action": "read", "resource": "beautifact/*", "effect": "deny" },
    { "action": "read", "resource": "beautifact/themes/*", "effect": "allow" }
  ]
}
```
Antigravity's `.agents/hooks.json`:
```json
{
  "beautifact": { "PreToolUse": [{ "matcher": "read_file",
    "hooks": [{ "type": "command", "command": "node ../node_modules/beautifact/dist/bin.js guard", "timeout": 10 }] }] }
}
```

## 8. Backlog (decide later)

Deferred items are not tracked in this repository.

## 9. Edge cases

```text
 Lint issue found
        │
        ▼
 ¿Single obvious fix? ── no ──▶ unknown type or missing hint: element untyped + reported
        │                       unknown or ambiguous variation: default variation rendered + reported
       yes
        ▼
 Fix in output + "fixed: ID old▶new" (source untouched)
```

- 🧱 A hint inside a code fence or inline code stays literal.
- 🪧 A hint followed by nothing (end of file, blank section) is reported as dangling.
- 🔤 Variation `/stesp` renders as `steps`; two equally close candidates render the default variation.
- 🐚 A shell write (e.g. `openspec archive`) skips the agent hook: `bf watch` rebuilds it, or `bf status` flags it.
- 🙈 The AI trying to read `beautifact/`, other than `themes/`, is denied by the read guard where supported.
- 🗑️ A deleted source moves its page to `history/`. Its IDs are retired once they are the own ID of no block in any watched file.
- 🔖 A comment in the old hint form, with `.mod` or `|event`, is an ordinary comment. Under a heading, the heading is reported as having no hint.

## 10. Acceptance criteria

- [ ] CA-01 · Build (RF-15, RF-16, RNF-05)
  GIVEN Markdown with hints · WHEN `bf build` runs · THEN the page is written at `beautifact/docs/<source path>.html` and each block that has an ID keeps the one in its hint · BUT the source file is unchanged
- [ ] CA-02 · Missing hint (RF-10, RF-11)
  GIVEN an OpenSpec delta with no hints · WHEN it is built · THEN requirements and scenarios stay untyped and the missing hints are reported
- [ ] CA-03 · Hint types the block (RF-02, RF-10)
  GIVEN `<!-- bf:req/card k7m2 -->` as the first line under `### Requirement:` · WHEN it is built · THEN the block is a `req` with the `card` variation and the ID `k7m2`
- [ ] CA-04 · Auto-fix (RF-17)
  WHEN a hint uses variation `stesp` and the theme has `steps` · THEN the page uses `steps` and one `fixed:` line is printed · BUT the source still says `stesp`
- [ ] CA-05 · Ambiguous issue (RF-18)
  WHEN a variation is equally close to two in the theme · THEN the block uses the default variation and the warning lists both · AND the build exits with code 0
- [ ] CA-06 · Gherkin fields (RF-06)
  GIVEN an `ac` with Given, When, two Then and But · WHEN it is built · THEN it renders as a `<dl>` with Given, When, Then, And, But in order
- [ ] CA-07 · Stable IDs (RF-16, RF-20)
  GIVEN a block hinted `k7m2` · WHEN its title and body change and the hint still says `k7m2` · THEN the ID stays `k7m2` and the diff shows it as changed
- [ ] CA-08 · Silent auto hook (RF-30, RNF-02)
  GIVEN Auto mode · WHEN the AI writes a watched file · THEN its page is rebuilt · BUT the AI receives no output
- [ ] CA-09 · Unwatched file (RF-30)
  GIVEN Auto mode · WHEN the AI writes a file outside the watch patterns · THEN nothing is built
- [ ] CA-10 · Manual stale page (RF-23, RF-33)
  GIVEN Manual mode and a built page · WHEN its source is edited · THEN `bf status` lists the page as stale
- [ ] CA-11 · Wizard detection (RF-32, RF-34)
  GIVEN a project with `openspec/` · WHEN `bf init` runs · THEN it proposes OpenSpec, states that builds won't change its files and that `bf patch` changes one block only when you run it, and writes the adapter's watch patterns
- [ ] CA-12 · Framework untouched (RF-34, RNF-05)
  GIVEN an OpenSpec project in Auto mode · WHEN a change is written and built, with no `bf patch` run · THEN `openspec validate` gives the same result as without bf
- [ ] CA-13 · UI hooks (RF-21, RF-22)
  WHEN a spec with nested sections and references is built · THEN every block that has an ID has an `id`, every block that cites a `data-depends`, `data-mentions`, or `data-builds`, every top-level block a `data-route`, and the JSON index is embedded
- [ ] CA-14 · Read guard (RF-29)
  GIVEN Claude Code or Cursor with the guard · WHEN the AI tries to read a file under `beautifact/` that is not under `themes/` · THEN the read is denied · BUT a theme file can be read
- [ ] CA-15 · Offline (RNF-04)
  WHEN a page is opened via `file://` with no network · THEN it loads with all content and hooks · AND a build with web assets in the config opens no network connection and writes their tags
- [ ] CA-16 · Cost (RNF-01)
  WHEN the reference spec is token-counted with and without hints · THEN one hint per block is within 110% of plain Markdown
- [ ] CA-17 · Duplicate ID (RF-16, RF-17)
  GIVEN two blocks hinted `k7m2` · WHEN `bf build` runs · THEN the first keeps `k7m2` and the second gets a new ID that is not active or retired · AND one `fixed:` line reports the change · BUT both source hints still say `k7m2`
- [ ] CA-18 · Identify (RF-47, RF-16, RNF-05)
  GIVEN two typed blocks with no ID · WHEN `bf identify` runs · THEN each hint gets a free random ID, `ids.json` lists both, and one `wrote:` line is printed per change · BUT nothing else in the source changes
- [ ] CA-19 · Build never writes IDs (RF-16, RF-10)
  GIVEN a typed block with no ID · WHEN `bf build` runs · THEN no error is reported and the block has no `id` attribute · BUT the source is unchanged
- [ ] CA-20 · Watch add (RF-48)
  GIVEN a config with no pattern for `docs/plan.md` · WHEN `bf watch add docs/plan.md` runs twice · THEN `watch` lists the pattern once and each run prints one line
- [ ] CA-21 · Diagram script (RF-09)
  GIVEN a `diagram` block with an SVG that has a `<script>` element and an `onclick` attribute · WHEN it is built · THEN the page holds that SVG as live markup, with its script element and its `onclick` attribute
- [ ] CA-22 · Symlink outside the root (RNF-08)
  GIVEN a watched source that is a symlink to a file outside the project root · WHEN `bf build --all` runs · THEN that file is skipped with one warning line, the other files build, and the command exits with code 0
- [ ] CA-23 · Symlink inside the root (RNF-08)
  GIVEN a source that is a symlink to a file inside the project root · WHEN `bf build` runs · THEN its page is built as it is for the target file
- [ ] CA-24 · Write through a symlink (RNF-08)
  GIVEN `beautifact/build.log` is a symlink · WHEN `bf build` runs · THEN the link's target is unchanged, the page is written, and one warning line is printed
- [ ] CA-25 · Status skips an outside source path (RF-23)
  GIVEN a page whose stored source path points outside the project root · WHEN `bf status` runs · THEN it does not read that file, prints one warning line, and exits with code 0
- [ ] CA-26 · Protocol-relative link or image (RNF-04)
  GIVEN a source with the link `[x](//host/path)` or the image `![x](//host/path)` · WHEN it is built · THEN the page has no link or image to `//host/path`, the text `x` is shown, and one warning line that names `//host/path` is printed
- [ ] CA-27 · Identify skips a symlink outside the root (RNF-08, RF-47)
  GIVEN a source that is a symlink to a file outside the project root · WHEN `bf identify` runs on it · THEN the target file is unchanged, one warning line is printed, and the command exits with code 0
- [ ] CA-28 · Export skips a symlink outside the root (RNF-08, RF-26)
  GIVEN a source that is a symlink to a file outside the project root · WHEN `bf export --feature` runs on it · THEN no feature file is written for it, one warning line is printed, and the command exits with code 0
- [ ] CA-29 · Diff skips a symlink outside the root (RNF-08, RF-20)
  GIVEN a source that is a symlink to a file outside the project root · WHEN `bf diff` runs on it · THEN no history file is written, one warning line is printed, and the command exits with code 0
- [ ] CA-30 · Status skips a symlink outside the root (RNF-08, RF-23)
  GIVEN a page whose stored source path is a symlink to a file outside the project root · WHEN `bf status` runs · THEN it does not read the target, prints one warning line, and exits with code 0
- [ ] CA-31 · Dangling symlink in `beautifact/` is not followed (RNF-08)
  GIVEN `beautifact/ids.json` is a symlink to a path that does not exist · WHEN `bf build` runs · THEN nothing is created at the link's target, the page is written, and one warning line is printed
- [ ] CA-32 · Symlinked `beautifact/` folder is not followed (RNF-08, RF-19)
  GIVEN `beautifact/history/` is a symlink to a folder outside the project root · WHEN a built file is built again · THEN nothing is written into the link's target, the page is written, and one warning line is printed
- [ ] CA-33 · Symlinked page still records IDs (RNF-08, RF-16)
  GIVEN a page path is a symlink · WHEN `bf build` runs · THEN the link's target is unchanged, `ids.json` still lists the file's IDs, and one warning line is printed
- [ ] CA-34 · Long line builds in time (RNF-07)
  GIVEN a source with one 100,000-character line that starts like a hint, a heading, or a code fence · WHEN `bf build` runs · THEN the build finishes within 500 ms
- [ ] CA-35 · Escape sequence in a heading is removed (RF-49)
  GIVEN a heading with no hint that contains a terminal color escape sequence · WHEN `bf build` runs · THEN the report line and the build-log line that name the heading contain no escape character and still show the heading's visible text
- [ ] CA-36 · Newline in a file name stays on one line (RF-49)
  GIVEN a watched source whose file name contains a newline · WHEN a build reports a warning for it · THEN that warning is a single line in the output and in `beautifact/build.log`
- [ ] CA-37 · Identify writes through an inside symlink (RNF-08, RF-47)
  GIVEN a source that is a symlink to a file inside the project root, with blocks that have no ID · WHEN `bf identify` runs on it · THEN the target file's hints gain the IDs, `ids.json` lists them, and the link is still a symlink
- [ ] CA-38 · Symlinked history is not read (RNF-08, RF-20)
  GIVEN a history version file that is a symlink to a file outside the project root · WHEN `bf diff` runs on that source · THEN the link's target is not read, one warning line is printed, and the command exits with code 0
- [ ] CA-39 · Large source builds in time (RNF-07)
  GIVEN a 100,000-character source made of many short lines, such as lines that each start with `[`, `- `, or `[a](//` · WHEN `bf build` runs · THEN the build finishes within 500 ms
- [ ] CA-40 · Symlinked page is not read by status (RF-23, RNF-08)
  GIVEN a page file under `beautifact/` that is a symlink to a file outside the project root · WHEN `bf status` runs · THEN it does not read the target, prints one warning line, and exits with code 0
- [ ] CA-41 · Page without a source hash is skipped (RF-23)
  GIVEN a page that stores a source path but no source hash · WHEN `bf status` runs · THEN it skips that page with one warning line, lists the other stale pages, and exits with code 0
- [ ] CA-42 · Bidi control in a file name is removed (RF-49)
  GIVEN a watched source whose file name contains U+202E · WHEN a build reports a warning for it · THEN the warning line and the build-log line contain no bidi control
- [ ] CA-43 · Control character stays out of the feature file (RF-49, RF-26)
  GIVEN an `ac` block whose step text contains a terminal escape sequence · WHEN `bf export --feature` runs · THEN the feature file contains no escape character and still shows the step's visible text
- [ ] CA-44 · Deeply nested list line still builds (RNF-07)
  GIVEN a source with one 100,000-character line of repeated `- ` or `1. ` markers · WHEN `bf build` runs · THEN the page is written within 500 ms and the command exits with code 0
- [ ] CA-45 · Symlinked id registry is not read (RNF-08, RF-50)
  GIVEN `beautifact/ids.json` is a symlink to a registry file outside the project root · WHEN `bf index` runs · THEN no ID or title from that file is printed, one warning line is printed, and the command exits with code 0
- [ ] CA-46 · Symlinked config is not read (RNF-08, RF-50)
  GIVEN `beautifact/config.json` is a symlink to a config file outside the project root with a different watch list · WHEN `bf build --all` runs · THEN that file's watch list is not used, one warning line is printed, and the command exits with code 0
- [ ] CA-47 · Symlinked pages folder is not read by status (RF-23, RNF-08)
  GIVEN `beautifact/docs/` is a symlink to a folder outside the project root that holds pages · WHEN `bf status` runs · THEN it reads no file in that folder, prints one warning line, and exits with code 0
- [ ] CA-48 · Empty list item in an acceptance block builds (RF-50)
  GIVEN an `ac` block that holds a list item with no text · WHEN `bf build` runs on that file and two others · THEN all three pages are written and the command exits with code 0
- [ ] CA-49 · Huge counts still build (RF-50)
  GIVEN a source that holds a list item followed by 1,000,000 blank lines, or 500,000 empty headings · WHEN `bf build` runs · THEN the page is written and the command exits with code 0
- [ ] CA-50 · Source that is not a regular file is skipped (RF-50)
  GIVEN a watched source that is a symlink to a folder inside the project root · WHEN `bf build` runs on another file · THEN that other file's page is written, and `bf build --all` prints one warning line for the folder link and exits with code 0
- [ ] CA-51 · Oversized source is skipped (RF-50)
  GIVEN a watched source larger than 5 MB · WHEN `bf build --all` runs · THEN that file gets no page and one warning line, the other files build, and the command exits with code 0
- [ ] CA-52 · Malformed id registry is ignored (RF-50)
  GIVEN `beautifact/ids.json` holds text that is not valid JSON, or valid JSON of the wrong shape · WHEN `bf build` runs · THEN the page is written, one warning line is printed, the registry file's bytes are unchanged, and the command exits with code 0
- [ ] CA-53 · Unusable config stops quietly (RF-50)
  GIVEN `beautifact/config.json` is absent or is not valid JSON · WHEN `bf build` runs · THEN one warning line names the config, nothing is written, and the command exits with code 0
- [ ] CA-54 · Status goes on after an unreadable page source (RF-50, RF-23)
  GIVEN one page whose stored source path is a folder and another page that is stale · WHEN `bf status` runs · THEN it prints one line for the first page, lists the second as stale, and exits with code 0
- [ ] CA-55 · Identify keeps the registry when one file is skipped (RF-50, RF-47)
  GIVEN two files, the second a symlink to a folder · WHEN `bf identify` runs on both · THEN the first file's new IDs are in its hints and in `ids.json`, one warning line is printed, and the command exits with code 0
- [ ] CA-56 · Live SVG bounds (RF-09)
  GIVEN a `diagram` block that holds `<svg-chart onclick="go()"></svg-chart>`, or one that holds the line `<svg onclick="go()">` with no `</svg>` line before the next hinted block · WHEN it is built · THEN the page shows that source as text and has no live `svg-chart` or `svg` element from it · AND for the unclosed SVG, the next hinted block renders as its own block

- [ ] CA-57 · Only the chosen agent is installed (RF-64)
  GIVEN a fresh project · WHEN `bf init --agents codex --yes` runs · THEN the skills are under `.agents/skills/` · AND nothing is written under `.claude/` or `.cursor/`
- [ ] CA-58 · The agent choice is remembered (RF-64)
  GIVEN `bf init --agents claude,codex` has run · WHEN `bf init` runs again with no flag · THEN it asks no agent question and updates both
- [ ] CA-59 · A dropped agent loses its skills (RF-65)
  GIVEN `claude` and `cursor` are saved · WHEN `bf init --agents claude` runs · THEN the skills and modules under `.cursor/skills/` are deleted and named · AND `.cursor/hooks.json` is unchanged
- [ ] CA-60 · One module per type with variations (RF-27, RF-66)
  GIVEN a theme whose `diagram` type has `flow` and `layers`, and whose `code` type has no other variation · WHEN `bf init` runs · THEN `types/diagram.md` lists `flow` and `layers`, the map line of `diagram` names it · AND no `types/code.md` exists
- [ ] CA-61 · A long list continues in a second file (RF-66)
  GIVEN a type with more variations than fit in 200 lines · WHEN `bf init` runs · THEN `types/<type>.md` and `types/<type>-2.md` hold them all, and the map line names both
- [ ] CA-62 · An old module is removed (RF-66)
  GIVEN the `risk` type is deleted from the theme · WHEN `bf init` runs again · THEN `types/risk.md` is deleted and named
- [ ] CA-63 · Your own file under `types/` is kept (RF-66)
  GIVEN you added `types/notes.md` · WHEN `bf init` runs again · THEN it is unchanged
- [ ] CA-64 · A built page is refused (RF-67)
  WHEN `bf guard` receives an Antigravity read of `beautifact/docs/a.html` · THEN it answers deny with a short reason
- [ ] CA-65 · A theme file is allowed (RF-67)
  WHEN `bf guard` receives a read of `beautifact/themes/default/theme.html` · THEN it answers allow
- [ ] CA-66 · Gemini CLI gets ignore lines (RF-29)
  GIVEN a fresh project · WHEN `bf init --agents gemini --yes` runs · THEN `.geminiignore` blocks `beautifact/` and keeps `beautifact/themes/` readable
- [ ] CA-67 · Codex gets a hint (RF-29)
  GIVEN a fresh project · WHEN `bf init --agents codex --yes` runs · THEN it prints one line that says how to block `beautifact/`

## 11. Open questions

None.
