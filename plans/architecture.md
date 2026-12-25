# Architecture
<!-- bf:sec -->

## Folder structure
<!-- bf:sec -->

- `src/`: the parser and the `bf` command, in TypeScript
- `tests/`: the Vitest tests, and the only place tests live
  - `parser/`, `agent/`, `wizard/`, `release/`: tests by part
  - `e2e/`: tests that run the built `dist/bin.js`
  - `support/`: shared helpers
- `themes/default/`: the theme that `bf init` copies
- `themes/webawesome/`: the larger theme that you can copy into a project
- `scripts/`: the package build, the release, the install check, `verify`, and the demo build
- `demo/`: the Markdown files and the viewer of the demo site
- `docs/`: the token and cost comparison
- `plans/`: what the product does and how it is organized now, and the open changes
- `implementation/`: how each change was built, and in `decisions/` the small choices the AI made without asking
- `.workflow/`: the settings, the rules, and the scripts of `/tdd`
- `dist/`: the built package. Git ignores it here, and the `dist` branch holds the released copy.
- `beautifact/`: the config, the pages, the ids, the history, and the log, when the tool runs. Library source never lives here.

## Parts
<!-- bf:sec -->

### Command
<!-- bf:sec -->

- **`bin.ts`, `cli.ts`:** the entry point and the `bf` command. Only `cli.ts` imports the server.
- **`commands.ts`, `show.ts`, `patch.ts`, `watch.ts`:** the commands other than build.
- **`config.ts`:** the one JSON config, the watch lists of the adapters, and the legend.
- **`index.ts`, `types.ts`:** the public surface of the library.

### Parser
<!-- bf:sec -->

- **Reading:** `markdown.ts` reads the blocks, `hint.ts` reads the hints, and `document.ts` matches both, nests the blocks, and lints them. `model.ts` is the tree they build.
- **Ids:** `ids.ts` gives them out, `registry.ts` stores them, and `scan.ts` finds the ids other files own.
- **Writing:** `build.ts` runs a build, `render.ts` and `page-parts.ts` write the page, `assets.ts` writes its head tags, and `events.ts` its event script.
- **Safety:** `files.ts` keeps paths inside the project, `lock.ts` lets one command write at a time, and `history.ts` keeps the versions.

### Themes
<!-- bf:sec -->

- **`theme.ts`:** finds the templates in the theme folder.
- **`template.ts`, `items.ts`:** the template language, and the list items it loops over.
- **`template-html.ts`, `template-values.ts`:** how a browser reads a template, and what a value may add to a page.

### Agent integration
<!-- bf:sec -->

- **`init.ts`, `install-files.ts`, `agents.ts`:** the setup, and the files it writes for each agent.
- **`skills.ts`:** the text of the generated skills.
- **`json-hooks.ts`, `json-insert.ts`:** add hooks to a settings file without changing the rest of it.
- **`hook.ts`, `guard.ts`:** rebuild a page after a write, and block reads of `beautifact/`.

### Page server
<!-- bf:sec -->

- **`serve.ts`, `route.ts`:** `bf serve` and its clean addresses.

### Rules between the parts
<!-- bf:sec -->

- **The command calls the parser,** and never the other way around.
- **The parser opens no network connection.** `src/serve.ts` is the only file that may import `node:http`.
- **Block rules live in the parser,** so a test can call the public build and see the page.
- **Allowed dependencies** and what `npm run verify` enforces are in [Stack and architecture](../.workflow/rules/architecture.md).

## Data
<!-- bf:sec -->

### Document and blocks
<!-- bf:sec -->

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

### Life of an id
<!-- bf:sec -->

```text
 hint ID ──build──▶ active ──edit + build──▶ active (same ID)
                    (recorded in ids.json)
                       │
                       └──own id of no block in any watched file──▶ removed (ID retired)
```

- **An id is unique in the project,** and is never used again once it is retired.
- **The same id is the same block** after you edit its title or its body.

## Contracts
<!-- bf:sec -->

These are the exact names and formats that agents, themes, and other tools rely on. Changing one is a breaking change.

### Command line
<!-- bf:sec -->

- **Set up:** `bf init [--framework openspec|speckit|none] [--mode auto|manual] [--agents <names>] [--yes]`
- **Build:** `bf build <file…>`, `bf build --all`, `bf watch`, `bf watch add <glob>`, and `bf status`
- **Read the pages:** `bf serve [--port <n>]`
- **Edit a source:** `bf identify <file…>` prints `wrote: file ID` for each change. `bf show <id>` prints one block, and `bf patch <id>` replaces it with the Markdown from a pipe.
- **Context for an agent:** `bf legend`, and `bf index`, which prints `ID title` on each line.
- **Compare and export:** `bf diff <file> --from <version>`, where the version looks like `v0001`, or `v10000` past `v9999`. `bf export --feature <file>` writes `beautifact/features/<source path without .md, folders joined by a dash>.feature`.
- **For hooks only:** `bf hook` and `bf guard` read the tool call from stdin and always exit with 0.
- **Exit codes** are in [Product rules](../.workflow/rules/product.md).

### Report lines
<!-- bf:sec -->

- **A fix** is `fixed: ID old→new`.
- **An issue** is `E-code ID message` or `W-code ID message`.
- **Only `W-variation` lists candidates:** `W-variation ID name (candidates: …)`.
- **A setting that is wrong** has its own code: `E-config`, `W-installDir`, or `W-route`. A link that is skipped is `W-symlink`.
- **Init** prints `kept:` for a value or file it left alone, `deleted: <path>` for a file it removed, and `hint:` for a step you do yourself.
- **`bf status`** prints `orphan:` for a page whose source is gone.

### Hints in a source
<!-- bf:sec -->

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

- `m4q1` and `k7m2` are the ids of their blocks. Only a cited block needs one.
- **A citation starts with a sign:** `^m4q1` depends on that block, `~m4q1` only mentions it, and `>k7m2` builds it.
- `/card` is the variation, and `$tone:danger` sets a variable that the template may use.
- **The hint of a requirement sits under its heading,** so that `openspec archive` keeps it. `openspec validate --strict` ignores a closing hint.
- **A comment in the old form,** with `.modifier` or `|event`, is an ordinary comment.

### Page markup
<!-- bf:sec -->

- **On the root of a block:** `id`, `data-type`, `data-variant`, and `data-route` when it is top-level.
- **For its citations:** `data-depends`, `data-mentions`, and `data-builds`.
- **A block with no usable template** is a `div` with `data-variant="default"`.
- **In the head:** `<meta name="bf-source">` and `<meta name="bf-source-hash">`.
- **The index** is a JSON script with `id="bf-index"`, next to the blocks in `main`.
- **An event** is `data-on-<event>="<handler>"`. A name nobody registered prints `beautifact: no handler named "<name>"` with `console.warn`.
- **`{{id}}` in a template** is the block's id, or `line-<N>` when it has none, then a dash and the index.

### Elements of the default theme
<!-- bf:sec -->

| Type | Element | Title |
|---|---|---|
| `req` | `article` with class `card` | `<h3>` |
| `ac` | `dl`, with a `<div data-field>` that holds a `<dt>` and a `<dd>` for each item | `<h4>` |
| `sec` | `section` | `<h2>` |
| `steps` | `ol`, with an `li` for each item | `<h3>` |
| `diagram` | `figure` | `<figcaption>` |

### Config file
<!-- bf:sec -->

`beautifact/config.json` can also hold `assets`, `trustedSources`, `route`, and `installDir`.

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

- **OpenSpec** watches the two patterns above. **Spec Kit** watches `specs/*/{spec,plan,tasks}.md`.
- **`bf init` finds a framework by its folder:** `openspec/` or `.specify/`.

### Theme files
<!-- bf:sec -->

```text
beautifact/themes/default/
├── theme.html            page shell, holds {{page.content}} once
├── req/default.html      the type «req»
├── req/card.html         its variation «req/card»
└── ac/default.html
```

### Agent hooks and read guards
<!-- bf:sec -->

These are for a copy in the project's own `node_modules`. [Hook command](#hook-command) says how another copy is named.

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

### Token targets
<!-- bf:sec -->

- **One hint per block** adds about 5–10% to the plain Markdown. About 20% is acceptable, and more only when graphics need it.
- **Building a page** adds nothing to the agent's context, and neither do its issues.
- **Measured costs** are in [the usage analysis](../docs/usage-analysis.md).

## Security
<!-- bf:sec -->

The baseline that every change is checked against is in [Security baseline](../.workflow/rules/security.md).

### Untrusted input
<!-- bf:sec -->

- Hint values, theme descriptions, piped answers, and the text for `bf patch` are untrusted.
- `bf patch` writes one source inside the project, with the same path and symlink rules as `bf identify`.
- A template that puts a value inside its own `javascript:`, `vbscript:`, or `data:` URL is a template error, because HTML escaping does not protect code inside a URL. `data:image/` is allowed.
- `parse5` only parses text. The parser still makes no network call.
- `bf serve` still listens on `127.0.0.1` only. Other users of the same computer can reach it, and that stays accepted.

### Release rights
<!-- bf:sec -->

- The workflow is read-only by default. Only `release` has `contents: write`, through the token GitHub gives each run.
- `release` runs only for a push to `master` in this repository. It installs no npm package and runs no script from one.
- The version must match `X.Y.Z` before it is used in a git command, and git is called without a shell.
- The script never force-pushes, and never moves or deletes a tag.

### Agent files
<!-- bf:sec -->

- `bf init` writes only inside your project, and never through a symlink or a hard link.
- It deletes only files it generated.
- To warn you about an old module behind a symlink, it may read that file's first line through the link. It never prints, writes, or deletes it.
- The `SKILL.md` paths it writes belong to beautifact whatever they hold, so hand edits there are lost on a new run or a drop.
- The read blocks save tokens. They are not a security boundary, and a terminal command can still read the folder.
- `bf guard` only compares a path. It never opens or runs what it receives.

### Approved scripts in a page
<!-- bf:sec -->

- **What can run:** script in an SVG of a diagram block, every configured asset, and the theme's own scripts. Each library handles its own safety.
- **An AI agent often writes the diagrams.** With `"mode": "auto"`, a page is rebuilt on every write, so injected text that reaches the agent can put a script in a diagram. It runs when you open the page.
- **To review a source first,** use `"mode": "manual"`. A page is then built only when someone runs `bf build`.
- **Mermaid** gets its source as text. The `webawesome` theme sets its `securityLevel` to `strict`. Another theme chooses for itself.

### Accepted limits
<!-- bf:sec -->

- With `trustedSources` set to `["*"]`, a page has no policy.
- A script can still send data to a trusted source, or in the address of a page it opens.
- A `data:image/` SVG in `iframe`, `embed`, or `object` can run script from a value. It runs isolated, so it cannot read the page.
- `theme.html` only escapes `{{page.title}}`. Use it there only as text or in a plain attribute.
- On Windows, a network link swapped in between the link check and the open could still be opened. Whoever does that can already write in the project.
- With a restrictive list, the policy still allows `file:`, which pages opened from disk need. Unchecked SVG in a diagram block can name a `file:` URL with a host, and Windows could then contact that network share.
- With a restrictive list, every `file:` URL in `imagesrcset` counts as not listed, even a local one.
- A live SVG with unbalanced markup can change how the browser reads the page after it. The text of later blocks is still written escaped.
- A placeholder in a handler name, such as `on:click="{{$action}}"`, lets the Markdown pick any handler registered on that page. It cannot add code. Prefer a fixed handler name.
- A folder you add under `beautifact/`, or a top-level file with no dot in its name, stays readable in Claude Code. A change that adds an output folder must add its deny rule.
- When the lock cannot be created, as on a read-only disk, a command runs without one.
- A write from the terminal skips the agent hook. `bf watch` rebuilds that page, or `bf status` flags it.

## Decisions
<!-- bf:sec -->

Smaller choices, which are easy to change, are in [Decisions](../implementation/decisions/README.md).

### Stack
<!-- bf:sec -->

- 📌 **Decision:** Node, TypeScript, npm, Vitest. `npm test` runs the suite. The short run is `npx vitest run --reporter=dot`.
- ❌ **Rejected:** `node:test` alone, and Bun as the only runtime.
- 💡 **Why:** the later page tests need a DOM the same runner can load.

### Directories
<!-- bf:sec -->

- 📌 **Decision:** source is `src/`. Tests are `tests/`. The tool directory is `beautifact/`. Config is `beautifact/config.json`. Ids are `beautifact/ids.json`. A feature file is `beautifact/features/<name>.feature`, where `<name>` is the source path without `.md`, folders joined by a dash. History is `beautifact/history/`. The log is `beautifact/build.log`. The owner of each feature file is recorded in `beautifact/feature-sources.json`. A page is `beautifact/docs/<source folders>/<name>.html`, the source's `.md` replaced by `.html`.
- ❌ **Rejected:** library source inside `beautifact/`.
- 💡 **Why:** that directory is what the tool owns when it runs.

### Ids
<!-- bf:sec -->

- 📌 **Decision:** the agent hints every block with a type and no id. It writes an id only on a block it cites, and uses the same id in the citation. `bf identify` gives every other typed block a free random id, registers all ids in `ids.json`, and prints one `wrote:` line per change. `bf build` and lint never edit the source. The first use of an id wins. A duplicate is replaced only in the page, remembered in `ids.json`, and reused for that same duplicate. A block with no id gets no `id` attribute. An id is retired only when it is the own id of no block in any watched file, and a retired id is never issued again. A citation never keeps an id alive.
- ❌ **Rejected:** an id on every block from the agent, and matching a block by its title.
- 💡 **Why:** an id costs tokens only where something cites it. A title edit must keep the id. `bf identify` is the one command allowed to edit a source, and only inside hints.

### Watcher
<!-- bf:sec -->

- 📌 **Decision:** `bf watch` uses Node's built-in `fs.watch`. It ignores `beautifact/`.
- ❌ **Rejected:** a file-watching package.
- 💡 **Why:** no such package is in the allowed dependencies, and a watch list is a handful of files.

### Linux and Windows checks
<!-- bf:sec -->

- 📌 **Decision:** the tests run on both. A scenario whose behavior differs has separate Linux and Windows lines. A test whose setup Windows cannot create is skipped there. Linux keeps every check.
- ❌ **Rejected:** running the tests on Linux only, through WSL.
- 💡 **Why:** the user develops on Windows. Behavior that is skipped there is marked not verified, not assumed to work.

### Spec Kit name
<!-- bf:sec -->

- 📌 **Decision:** the framework is written `speckit`, in `--framework` and in `beautifact/config.json`.
- ❌ **Rejected:** `spec-kit`, a second spelling to accept.
- 💡 **Why:** one word, like `openspec`, and the code has used it since slice 2.

### Live diagram
<!-- bf:sec -->

- 📌 **Decision:** an SVG in a diagram block is written live, with no checks. A `mermaid` fence is written as escaped text inside `<pre class="mermaid">`.
- 📌 **Decision:** the live SVG is the whole HTML block, from the `<svg` line through the first line that holds `</svg>`. Other HTML on those two lines is live too.
- 📌 **Decision:** only a real `svg` element starts that block: `<svg` followed by a space, `>`, `/`, or the end of the line. `<svg-chart>` and `<svg:rect>` stay escaped text.
- 📌 **Decision:** when a hint line or the end of the file comes before any `</svg>` line, the `<svg` line is not live. It is read as ordinary raw HTML and stays escaped text.
- 📌 **Decision:** ordinary raw HTML ends at a blank line or at a hint line, whichever comes first. A hint line right after it starts its own block.
- 📌 **Decision:** a hint line inside a code fence within ordinary raw HTML stays text (RF-08) and does not end the block.
- 📌 **Decision:** every line from the `<svg` line through the first `</svg>` line is written live, code fence lines included.
- 📌 **Decision:** a hint line before that `</svg>` line keeps the `<svg` line escaped, even when the hint line sits inside a code fence.
- 📌 **Decision:** only a hint line at the SVG's own level ends that search. That is a line of the container that holds the `<svg` line, which is a hint on its own with at most 3 leading spaces.
  - A hint after a list marker, such as `- <!-- bf:sec x8r5 -->`, is nested, and does not end the search.
  - A hint indented 4 or more spaces is nested too, and does not end the search.
  - A nested hint before the `</svg>` line is part of the live SVG, and is written live with it.
- ❌ **Rejected:** a sanitized SVG, which limits the SVG. Live Mermaid output from the parser, which needs a browser at build time.
- ❌ **Rejected:** an unclosed SVG that stays live up to the end of the file, which turns every later block into live HTML.
- 💡 **Why:** you asked for no limits on SVG and Mermaid. Mermaid reads its source as text, so escaped text loses nothing.
- 💡 **Why:** an exact start and end keeps live markup inside the diagram block. Blocks after it keep the escaping that D3 promises.

### Raw HTML stays text
<!-- bf:sec -->

- 📌 **Decision:** an SVG or HTML outside a diagram block, code fences, and inline code stay escaped.
- ❌ **Rejected:** live raw HTML everywhere.
- 💡 **Why:** a theme template writes each block's markup, so a design system needs no raw HTML.

### Asset entry shape
<!-- bf:sec -->

- 📌 **Decision:** `assets` holds strings and objects.
  - A string ending in `.css` is a stylesheet link. Any other string is a module script.
  - An object with `src` is a `<script>`, and an object with `href` is a `<link>`. Every key is copied as an escaped attribute.
  - A missing `type` becomes `module`, and a missing `rel` becomes `stylesheet`.
- ❌ **Rejected:** strings only, which cannot carry `integrity`, `crossorigin`, or a classic script. Objects only, which is longer for the common case.
- 💡 **Why:** most libraries ship one stylesheet and one module script. An object covers every other case with no limit.

### Relative paths start at `beautifact/`
<!-- bf:sec -->

- 📌 **Decision:** a relative asset path is written once, relative to `beautifact/`. Each page gets the path that reaches the same file from its own folder.
- 📌 **Decision:** a history page counts as its own page. The copy saved as `beautifact/history/<source path>/vNNNN.html` gets asset paths computed for that location, not the paths of the page under `beautifact/docs/`.
  - Example: for `assets/start.js` and the source `a.md`, `beautifact/docs/a.html` gets `../assets/start.js`, and `beautifact/history/a.md/v0001.html` gets `../../assets/start.js`.
  - The saved history page differs from the page under `beautifact/docs/` only in those paths.
- ❌ **Rejected:** paths relative to each page, which break for pages at different depths.
- ❌ **Rejected:** saving the `beautifact/docs/` page unchanged in the history, which makes every relative asset in a history page load the wrong file, or no file.
- 💡 **Why:** you write the path once and every page works.

### Warnings, not checks
<!-- bf:sec -->

- 📌 **Decision:** an odd entry is still written, with one warning line. Only an entry whose tag is unclear, or whose value has the wrong shape, is skipped.
- ❌ **Rejected:** refusing an attribute the tag does not use.
- 💡 **Why:** a refusal is a limit. A warning tells you about a likely mistake and still lets the library decide.

### One list, two jobs
<!-- bf:sec -->

- 📌 **Decision:** `trustedSources` skips an untrusted asset, and a restrictive list also becomes each page's Content-Security-Policy. `["*"]` is the default and writes no policy.
- ❌ **Rejected:** a filter only, which cannot stop a library from loading files on its own. A policy only, which writes a tag the browser then refuses.
- 💡 **Why:** the filter catches your own mistakes at build time, and the policy is the only limit on what a page loads.

### The policy limits origins only
<!-- bf:sec -->

- 📌 **Decision:** the policy lists the trusted origins and the page's own files. It also blocks form submissions, and allows a `<base>` only for the page's own address. It also allows inline scripts, inline styles, `eval`, `data:`, and `blob:`.
- ❌ **Rejected:** a strict policy, which breaks live SVG, Mermaid, and many libraries.
- 💡 **Why:** the list says where files come from. It is not meant to limit how a library runs.

### Theme folders replace types
<!-- bf:sec -->

- 📌 **Decision:** `beautifact/themes/<theme>/<type>/<variation>.html`. The folder is the type, and the file name is the variation. `config.json` names the theme.
- ❌ **Rejected:** an `elements` property in a JS or TS config, which runs project code and needs Node 22.18 to read TS. JSX, which needs a new runtime dependency.
- 💡 **Why:** HTML files are easy to edit, need no escaping, and the agent opens only the template it needs.

### Theme files are text
<!-- bf:sec -->

- 📌 **Decision:** the build reads theme files and never runs them. Theme scripts run only in the browser.
- ❌ **Rejected:** a config that exports functions.
- 💡 **Why:** a build runs no project code, so `npm run verify` keeps its ban on `eval` and `Function`.

### Default variation is the fallback
<!-- bf:sec -->

- 📌 **Decision:** `default.html` is used for a hint with no variation, for an unknown variation, and for a broken one. Its metadata holds the type's description. With no `default.html`, the block is a plain `div`.
- ❌ **Rejected:** the first file in alphabetical order, which changes when a file is added.
- 💡 **Why:** one fixed name is easy to find, and a typo never loses content.

### Mandatory page shell
<!-- bf:sec -->

- 📌 **Decision:** `theme.html` is required, as a WordPress theme requires its main file. It holds `{{page.content}}` once, and links the theme's `assets/` files through `{{theme.path}}` and npm files through `{{root}}`.
- ❌ **Rejected:** `theme.json`, `theme.css`, and `theme.js` loaded by name, which limits what a theme can put in its head. A root `index.html`, which static pages do not need.
- 💡 **Why:** each theme controls its own head and layout, and the build picks the theme at build time.

### Template language
<!-- bf:sec -->

- 📌 **Decision:** `{{ }}` placeholders: variables, `title`, `body`, `rest`, slots, `{{#if}}` with `{{:else}}` and `!`, and `{{#each items}}`. `\{{` writes a literal. Script content is raw.
- 📌 **Decision:** each placeholder is escaped for its position. HTML content becomes plain text inside an attribute. Only `{{#if}}` may sit inside a tag outside a value.
- ❌ **Rejected:** single braces, which collide with CSS, JSON, and JavaScript. Raw `<style>`, which blocks `--accent: {{$color}}`.
- 💡 **Why:** `{{ }}` is what Mustache, Handlebars, Vue, and Angular use. Escaping by position keeps hint text from breaking the markup.
- 📌 **Decision:** `{{rest}}` writes the content that no other placeholder of the template writes, in a template of any type. The default `ac` and `steps` templates use it.
- 💡 **Why:** without it, text beside the list of an `ac` or `steps` block disappears from the page with no report line.

### Items replace fields
<!-- bf:sec -->

- 📌 **Decision:** an item's label is its leading bold text, or else the first line of a longer item. `{{items.when}}` finds an item by name. The type's `fields` list goes away.
- ❌ **Rejected:** a separate `{{#each fields}}` loop, which repeats the item loop.
- 💡 **Why:** Gherkin steps and other labeled lists use one rule, and no keyword list is needed.

### One root element
<!-- bf:sec -->

- 📌 **Decision:** the build adds `id`, `data-type`, `data-variant`, the route, and the citation attributes to the template's root. The hidden citation links are dropped.
- ❌ **Rejected:** hidden `<a data-ref>` children, which land in a web component's slots.
- 💡 **Why:** the build always knows where its hooks go, and templates cannot forget them.

### Closing hint
<!-- bf:sec -->

- 📌 **Decision:** closed ranges nest like HTML elements. `<!-- /bf -->` closes the nearest earlier hint that is still open. `<!-- /bf id -->` closes the hint with that id, and ends every hint still open inside it.
- 📌 **Decision:** the skill tells the agent to write the id in the opening hint before closing by id.
- ❌ **Rejected:** a bare close that only closes the hint right before it, which cannot nest.
- 💡 **Why:** the user wants nestable closes. Ids make a long range clear, because `bf identify` adds ids later but cannot know which close belongs to which hint.

### Slots and variables
<!-- bf:sec -->

- 📌 **Decision:** `#name` sends content to `{{slot.name}}` in the parent's template. `$name:value` passes a variable. Modifiers and `|event` are removed.
- ❌ **Rejected:** a `slot` attribute added by the build, which only works for web components.
- 💡 **Why:** a beautifact slot works for plain HTML and for web components, and the template decides the web component slot.

### Local server
<!-- bf:sec -->

- 📌 **Decision:** `bf serve` serves `beautifact/` on `127.0.0.1:9562` with `--port`. `src/serve.ts` is the only file that may import `node:http`, and only `src/cli.ts` imports it.
- ❌ **Rejected:** dropping the network rule for all of `src/`, which lets the parser call out.
- 💡 **Why:** Chrome does not load local module scripts into a page opened from disk. A local server fixes that, and the parser stays offline.

### Event delegation
<!-- bf:sec -->

- 📌 **Decision:** `on:click="name"` becomes `data-on-click="name"`. One built-in script per page listens on the document and calls handlers that theme scripts register with `beautifact.on`.
- ❌ **Rejected:** inline `onclick` calls to global functions. One `addEventListener` per element written by the build.
- 💡 **Why:** each handler exists once per page, nested blocks work, and handlers get values through `data-` attributes instead of JavaScript built from hint text.

### Skill modules
<!-- bf:sec -->

- 📌 **Decision:** one main skill with a map, and one module per type with variations.
- ❌ **Rejected:** modules by group, such as "planning" or "review".
- 💡 **Why:** your theme's types are already folders, so nobody has to define groups.

### Where each agent's files go
<!-- bf:sec -->

- 📌 **Decision:** *«Claude Code»* uses `.claude/skills/` and `CLAUDE.md`.
- 📌 **Decision:** *«Cursor»* uses `.cursor/skills/` and `AGENTS.md`.
- 📌 **Decision:** *«Codex»*, *«GitHub Copilot»*, *«OpenCode»* and *«Antigravity»* share `.agents/skills/` and `AGENTS.md`.
- 📌 **Decision:** *«Gemini CLI»* uses `.agents/skills/` and `GEMINI.md`.
- ❌ **Rejected:** one skill folder of its own for each agent.
- 💡 **Why:** most agents already read the shared folder.

### Saved choice
<!-- bf:sec -->

- 📌 **Decision:** `"agents"` in `beautifact/config.json`, with `claude`, `cursor`, `codex`, `gemini`, `copilot`, `opencode`, `antigravity`.
- ❌ **Rejected:** asking on every run.
- 💡 **Why:** you answer once.

### Read blocks
<!-- bf:sec -->

- 📌 **Decision:** *«Gemini CLI»*, *«OpenCode»* and *«Antigravity»* get a block inside your project.
- ❌ **Rejected:** writing to your personal settings, or to *«Codex»*'s permission setup.
- 💡 **Why:** `bf init` stays inside your project and never takes over your permissions.

### `bf guard`
<!-- bf:sec -->

- 📌 **Decision:** a command that reads the agent's request and answers allow or deny.
- 📌 **Decision:** it allows the read when it cannot understand the request.
- ❌ **Rejected:** refusing on unknown input.
- 💡 **Why:** the block saves tokens. It should never stop your agent's work by mistake.

### Release channel
<!-- bf:sec -->

- 📌 **Decision:** a `dist` branch in this repository holds the *«built package»*.
- ❌ **Rejected:** a `.tgz` on each GitHub release, because npm 12 blocks remote files too and the update steps get longer. Publishing to npm, because the user does not want it yet.
- 💡 **Why:** the repository link stays enough, and no account or secret is needed.

### Built package
<!-- bf:sec -->

- 📌 **Decision:** `scripts/build-package.mjs <folder>` writes the files that `npm pack` lists. Its `package.json` has no `scripts` and no `devDependencies`.
- ❌ **Rejected:** keeping the scripts, because npm prepares a git package that has a `build` or `prepare` script.
- 💡 **Why:** the `files` list in `package.json` stays the only list of what ships.

### Release script
<!-- bf:sec -->

- 📌 **Decision:** `scripts/release.mjs` compares the version with the `v*` tags, commits the *«built package»* on top of `dist`, and pushes the branch and the tag with `git push --atomic`.
- ❌ **Rejected:** a third-party release action, because it would run with write access.
- 💡 **Why:** tests can run the script against a temporary git repository.

### Release workflow
<!-- bf:sec -->

- 📌 **Decision:** `.github/workflows/install.yml` has the jobs `package`, `check`, `check-macos`, and `release`. `release` needs `package` and `check` only.
- `check` covers Linux and Windows on Node 22, 24, and 26, plus npm 12 on both systems. It installs the uploaded package from a temporary local git repository.
- Releases run one at a time, and a running one is never canceled.
- ❌ **Rejected:** a separate release workflow, because it would not test the same files it releases.
- 💡 **Why:** what passes the check is exactly what is released.

### npm setting
<!-- bf:sec -->

- 📌 **Decision:** `INSTALL.md` has one `node -e` command that adds `allow-git=root` to `.npmrc`. It works in every shell and leaves an existing `allow-git` line alone.
- ❌ **Rejected:** only the `--allow-git=root` flag, because `npm ci` would fail later on npm 12.
- 💡 **Why:** `root` allows only the git packages that the project's own `package.json` names.

### Template reader
<!-- bf:decision/card -->

- 📌 **Decision:** `parse5` `8.1.1`, pinned, reads the tags of a template with its source positions. beautifact still reads the `{{ }}` parts and writes the page.
- ❌ **Rejected:** keeping the hand-written tag scanner, because each audit found another HTML spelling it misread.
- 💡 **Why:** the checks then see the same tags as the browser.

### parse5 in the package
<!-- bf:decision/card -->

- 📌 **Decision:** `parse5` is a normal dependency, so npm installs it and `entities` from the registry.
- ❌ **Rejected:** bundling both into `dist/`, because it needs a build tool and hides their versions from `npm audit`.
- 💡 **Why:** two small packages add little to the install, and no build step comes back.

### Value safety test
<!-- bf:decision/card -->

- 📌 **Decision:** a `fast-check` test builds random templates with hostile values and reads the page with `parse5`.
- ❌ **Rejected:** only hand-picked cases, because they repeat what we already thought of.
- 💡 **Why:** it looks for the bugs that audits found one at a time.

### Values inside CSS
<!-- bf:decision/card -->

- 📌 **Decision:** a value may hold letters, digits, spaces, and `# . % - _`. Any other value is written as empty.
- ❌ **Rejected:** escaping CSS, because the right escape depends on the property.
- 💡 **Why:** a short list of allowed characters is easy to check and to explain.

### Page output
<!-- bf:decision/card -->

- 📌 **Decision:** the parts of a page go into one array, joined once, with a running size.
- ❌ **Rejected:** a limit on the nesting depth, because the user wants none.
- 💡 **Why:** it fixes the slow deep nesting and gives the size limit in one place. Today, 20,000 nested ranges take about 7 s.

### History limit
<!-- bf:decision/card -->

- 📌 **Decision:** the files above the limit are deleted after the new version is saved, inside the project lock. The next number comes from the highest version, not from the count.
- ❌ **Rejected:** deleting before the save, because a failed save would lose a version.
- 💡 **Why:** a crash can only leave one version too many.

### Clean addresses
<!-- bf:decision/card -->

- 📌 **Decision:** `bf serve` works out the addresses from the files under `beautifact/docs/`. A `route` has at most one name.
- ❌ **Rejected:** moving the pages on disk, because links from disk would break. Deeper routes, because the relative paths in a page would no longer reach its styles.
- 💡 **Why:** the pages stay the same bytes on disk and in the server.

### Closed pages
<!-- bf:decision/card -->

- 📌 **Decision:** the server reads `Sec-Fetch-Dest`, which a script cannot set, and sends `Cross-Origin-Opener-Policy: noopener-allow-popups` with each page and each closed file. A closed file that a browser opens also gets `Cache-Control: no-store`.
- ❌ **Rejected:** a `sandbox` policy, because it breaks module scripts.
- 💡 **Why:** it stops the easy ways to read another page, and changes nothing for a person.

### File reads in the server
<!-- bf:decision/card -->

- 📌 **Decision:** check for a link, open without waiting on a pipe, check the open file, then read it.
- ❌ **Rejected:** opening first, because opening a network link on Windows can send login data.
- 💡 **Why:** the first check stops the ordinary case, and the second one stops a swap.

### Writes in init
<!-- bf:decision/card -->

- 📌 **Decision:** the same order: check, open, check the real path, then write.
- ❌ **Rejected:** writing to a temporary file and renaming it, because the rename still follows a swapped parent folder.
- 💡 **Why:** no content reaches a file outside the project.

### Hook command
<!-- bf:decision/card hook-command -->

- 📌 **Decision:** `node <path to the project copy>/dist/bin.js hook`, with the path found when init runs and written from the folder each agent starts its hook in.
- 📌 **Where the copy is:** `installDir` in the config names the beautifact folder itself, relative or absolute, such as `../../node_modules/beautifact`. The folder can have any name, so a checkout works too. With no `installDir`, only the project root. There is no search, so nothing runs unless the project names it. Replaces the upward search.
- 📌 **Trust:** `installDir` is trusted to name a local folder, inside or outside the project, whose copy the hooks run. A network path is refused before any file access. A mapped drive, a local link to a share, or an automount folder such as `/net` still works (known limit).
- 📌 **Old hooks:** init replaces a hook that runs `dist/bin.js` in a folder named `beautifact`, or in the folder `installDir` names now. Known limit: after you change `installDir` away from a folder with another name, you remove its old hook yourself.
- 📌 **Safe path:** the path lands in a shell command for Cursor and Antigravity, so only plain characters pass, and a path with a space or a bracket is quoted.
- 📌 **Claude Code:** it runs hooks in the current folder, so its hook is `"command": "node"` with `"args": ["${CLAUDE_PROJECT_DIR}/<path to the copy>/dist/bin.js", "hook"]`, and `bf hook` takes `CLAUDE_PROJECT_DIR` as the project root. No shell reads the path.
- 📌 **Known limit:** another agent that reads `.claude/settings.json` and ignores `args` starts plain `node` with the tool call as its program. It fails with a syntax error, runs nothing, and rebuilds nothing through that hook.
- 📌 **Trust:** `CLAUDE_PROJECT_DIR` is trusted, because the agent's process sets it. A field of the tool call never sets the root.
- ❌ **Rejected:** `npx --no-install bf`, because it falls back to a global `bf`.
- 💡 **Why:** only the version the project installed runs.

### Show and patch
<!-- bf:decision/card -->

- 📌 **Decision:** two commands that share one way to find the range of a block. `bf patch` parses the new source before it writes it.
- ❌ **Rejected:** one command with a flag, because reading and writing should be easy to allow separately in an agent.
- 💡 **Why:** a bad patch is refused before the file changes.
