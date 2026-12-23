# Design

## What to check

- D1 and D2: themes replace the config `types`, and the build only reads theme files as text.
- D5: the `{{ }}` template language and its escaping rules.
- D8: closing hints, and why the agent must write the id first.
- D10: `bf serve`, and the eslint exception you approved.
- D12: the locked tests this change rewrites.

## Context

- The stack, layers, and allowed dependencies stay as `CLAUDE.md` and `.claude/rules/` set them.
- This change depends on change 003. It keeps `assets`, `trustedSources`, and the live diagram from 003.
- There is no design file.

## Decisions

### «Themes»

- [ ] D1 🧭 «Theme folders replace types»
  - 📌 **Decision:** `beautifact/themes/<theme>/<type>/<variation>.html`. The folder is the type, and the file name is the variation. `config.json` names the theme.
  - ❌ **Rejected:** an `elements` property in a JS or TS config, which runs project code and needs Node 22.18 to read TS. JSX, which needs a new runtime dependency.
  - 💡 **Why:** HTML files are easy to edit, need no escaping, and the agent opens only the template it needs.
- [ ] D2 🧭 «Theme files are text»
  - 📌 **Decision:** the build reads theme files and never runs them. Theme scripts run only in the browser.
  - ❌ **Rejected:** a config that exports functions.
  - 💡 **Why:** a build runs no project code, so `npm run verify` keeps its ban on `eval` and `Function`.
- [ ] D3 🧭 «Default variation is the fallback»
  - 📌 **Decision:** `default.html` is used for a hint with no variation, for an unknown variation, and for a broken one. Its metadata holds the type's description. With no `default.html`, the block is a plain `div`.
  - ❌ **Rejected:** the first file in alphabetical order, which changes when a file is added.
  - 💡 **Why:** one fixed name is easy to find, and a typo never loses content.
- [ ] D4 🧭 «Mandatory page shell»
  - 📌 **Decision:** `theme.html` is required, as a WordPress theme requires its main file. It holds `{{page.content}}` once, and links the theme's `assets/` files through `{{theme.path}}` and npm files through `{{root}}`.
  - ❌ **Rejected:** `theme.json`, `theme.css`, and `theme.js` loaded by name, which limits what a theme can put in its head. A root `index.html`, which static pages do not need.
  - 💡 **Why:** each theme controls its own head and layout, and the build picks the theme at build time.

### «Templates»

- [ ] D5 🧭 «Template language»
  - 📌 **Decision:** `{{ }}` placeholders: variables, `title`, `body`, `rest`, slots, `{{#if}}` with `{{:else}}` and `!`, and `{{#each items}}`. `\{{` writes a literal. Script content is raw.
  - 📌 **Decision:** each placeholder is escaped for its position. HTML content becomes plain text inside an attribute. Only `{{#if}}` may sit inside a tag outside a value.
  - ❌ **Rejected:** single braces, which collide with CSS, JSON, and JavaScript. Raw `<style>`, which blocks `--accent: {{$color}}`.
  - 💡 **Why:** `{{ }}` is what Mustache, Handlebars, Vue, and Angular use. Escaping by position keeps hint text from breaking the markup.
  - 📌 **Decision:** `{{rest}}` writes the content that no other placeholder of the template writes, in a template of any type. The default `ac` and `steps` templates use it.
  - 💡 **Why:** without it, text beside the list of an `ac` or `steps` block disappears from the page with no report line.
- [ ] D6 🧭 «Items replace fields»
  - 📌 **Decision:** an item's label is its leading bold text, or else the first line of a longer item. `{{items.when}}` finds an item by name. The type's `fields` list goes away.
  - ❌ **Rejected:** a separate `{{#each fields}}` loop, which repeats the item loop.
  - 💡 **Why:** Gherkin steps and other labeled lists use one rule, and no keyword list is needed.
- [ ] D7 🧭 «One root element»
  - 📌 **Decision:** the build adds `id`, `data-type`, `data-variant`, the route, and the citation attributes to the template's root. The hidden citation links are dropped.
  - ❌ **Rejected:** hidden `<a data-ref>` children, which land in a web component's slots.
  - 💡 **Why:** the build always knows where its hooks go, and templates cannot forget them.

### «Hints»

- [ ] D8 🧭 «Closing hint»
  - 📌 **Decision:** closed ranges nest like HTML elements. `<!-- /bf -->` closes the nearest earlier hint that is still open. `<!-- /bf id -->` closes the hint with that id, and ends every hint still open inside it.
  - 📌 **Decision:** the skill tells the agent to write the id in the opening hint before closing by id.
  - ❌ **Rejected:** a bare close that only closes the hint right before it, which cannot nest.
  - 💡 **Why:** the user wants nestable closes. Ids make a long range clear, because `bf identify` adds ids later but cannot know which close belongs to which hint.
- [ ] D9 🧭 «Slots and variables»
  - 📌 **Decision:** `#name` sends content to `{{slot.name}}` in the parent's template. `$name:value` passes a variable. Modifiers and `|event` are removed.
  - ❌ **Rejected:** a `slot` attribute added by the build, which only works for web components.
  - 💡 **Why:** a beautifact slot works for plain HTML and for web components, and the template decides the web component slot.

### «Events and serving»

- [ ] D10 🧭 «Local server»
  - 📌 **Decision:** `bf serve` serves `beautifact/` on `127.0.0.1:9562` with `--port`. `src/serve.ts` is the only file that may import `node:http`, and only `src/cli.ts` imports it. You approved that change to the locked `eslint.config.js`. It is already made.
  - ❌ **Rejected:** dropping the network rule for all of `src/`, which lets the parser call out.
  - 💡 **Why:** Chrome does not load local module scripts into a page opened from disk. A local server fixes that, and the parser stays offline.
- [ ] D11 🧭 «Event delegation»
  - 📌 **Decision:** `on:click="name"` becomes `data-on-click="name"`. One built-in script per page listens on the document and calls handlers that theme scripts register with `beautifact.on`.
  - ❌ **Rejected:** inline `onclick` calls to global functions. One `addEventListener` per element written by the build.
  - 💡 **Why:** each handler exists once per page, nested blocks work, and handlers get values through `data-` attributes instead of JavaScript built from hint text.

### «Tests»

- [ ] D12 🧭 «Locked tests that change»
  - 📌 **Decision:** this change rewrites the locked tests for modifiers, variant events, the near-modifier fix, practice checks and prompts, the `types` config and its tag rules, the hidden citation links, the legend, and the generated skill.
  - 📌 **Decision:** Slices 1 to 6 stay additive (the theme engine runs when `beautifact/themes/<theme>/` exists or `theme` is set in `config.json`, while projects with neither keep the legacy `types`/`practice` path temporarily). Slice 7 performs the cutover, updates `tests/support/project.ts`, and rewrites or retires the D12 locked tests in one pass.
  - 💡 **Why:** you approved the new behavior, so the tests follow it, as in changes 002 and 003.

## Security

- **Theme files:** the build reads them as text, skips symlinks, and never runs them. A theme can add any script to the page. That follows the trust model of change 003: you choose your theme and its libraries.
  - ⚠️ **Known limit:** the generated `beautifact` skill and `bf legend` carry each theme description as text of any length, without hidden characters or line breaks. A theme you did not write can therefore give your agent instructions. Read its descriptions before you run `bf init`. See `INS-1` in `BACKLOG.md`.
- **Read guard:** the Claude Code deny rules list the places where the tool writes: files at the top of `beautifact/`, `docs/`, `history/`, `features/`, and `node_modules/`.
  - ⚠️ **Known limit:** another folder that you add under `beautifact/`, or a top-level file with no dot in its name, stays readable in Claude Code. Cursor blocks both. A later change that adds an output folder must add its deny rule.
- **Hint values:** every variable is escaped for the place where it lands. A handler gets values through `data-` attributes, never from JavaScript built from hint text.
  - Placeholders inside inline `on*` attributes (`/^on[a-z]+$/i`, excluding delegated `on:<event>`) and `srcdoc` are template errors. Placeholders at the start of URL attributes (`href`, `src`, `action`, `formaction`, `xlink:href`, `data`, `poster`) allow only `#`, `http(s)://`, empty, or relative paths without interior ASCII tabs or newlines.
  - Bare `<` outside tags (and outside `<script>`/`<style>`) is written as `&lt;`. Inside `<style>`, a literal `<` must be followed by HTML whitespace (`[ \t\n\f\r]`), `=`, or a digit; anything else is a template error.
  - ⚠️ **Known limit:** HTML escaping inside `<style>` elements and `style` attributes leaves CSS syntax (`;`, `{`, `}`, `url(...)`) intact. Untrusted hint values interpolated directly into CSS can inject CSS rules or external URLs when `trustedSources` is `["*"]`. Prefer `data-*` attributes with static CSS selectors over raw variable interpolation in CSS. See `THM-1` in `BACKLOG.md`.
  - ⚠️ **Known limit:** A literal `:` immediately following a URL-start placeholder (such as `href="{{slot.scheme}}://{{slot.host}}"`) is not rejected, so two placeholders can assemble a disallowed scheme across the colon. See `THM-4` in `BACKLOG.md`.
  - ⚠️ **Known limit:** a placeholder in a handler name, such as `on:click="{{$action}}"`, lets the Markdown choose any handler registered on that page, and it runs when the reader clicks. The Markdown cannot add code. Prefer a fixed handler name, and pass hint values through `data-*` attributes that the handler checks. See `THM-9` in `BACKLOG.md`.
- **Render work and page size:** each block renders at most once per page, and tag stripping uses a linear scan that stops when no `>` remains.
  - ⚠️ **Known limit:** caching limits rendering work, not output size. A custom theme that writes nested content more than once per block (such as both `{{body}}` and `{{item}}`, or `{{body}}` inside `{{#each items}}`) can multiply page output size across deeply nested lists or unbounded closed ranges until a page-size cap is added. See `THM-2` in `BACKLOG.md`.
  - ⚠️ **Known limit:** each nesting level joins its children's full HTML into a new string, so CPU time grows with depth × page size on multi-megabyte sources while closed ranges nest to any depth without a depth cap. See `THM-7` in `BACKLOG.md`.
- **Server:** it listens on `127.0.0.1` only, answers `GET` and `HEAD`, refuses paths outside `beautifact/` and through symlinks, lists no folders, and writes nothing. It answers 404 when the `Host` header is not `127.0.0.1` or `localhost` with its own port, so a website open in the browser cannot read the pages through DNS rebinding.
  - ⚠️ **Known limit:** every file under `bf serve` shares one address, so script in any served page can read everything in `beautifact/`, history and config included. Set `trustedSources` to the origins you use, and serve only pages whose diagrams, theme, and libraries you trust. The list blocks a direct `fetch` to other origins, but not a link or a form that carries the data out. See `SRV-1` in `BACKLOG.md`.
  - ⚠️ **Known limit:** every user and program on this computer can reach the server while it runs, even when file permissions deny them `beautifact/`. See `SRV-2` in `BACKLOG.md`.
- **Read guard:** the agent may read `beautifact/themes/` only. Pages, history, and the id registry stay denied.

## Summary

- [ ] «Themes»
- [ ] «Templates»
- [ ] «Hints»
- [ ] «Events and serving»
- [ ] «Tests»
