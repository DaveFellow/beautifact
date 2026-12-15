# Design

## What to check

- D4 and D5: the shape of *«assets»* entries, and where a relative path starts.
- D7 and D8: what *«trustedSources»* does, and what its policy still allows.
- The Security section: script from a diagram block and from assets now runs in the page.
- D10 and D11: six locked tests from change 001 are rewritten in slice 1, and keep their ids.

## Context

- The stack, layers, and allowed dependencies stay as `CLAUDE.md` and `.claude/rules/` set them.
- This file records only the choices this change adds.
- There is no design file.

## Decisions

### «Tags and diagrams»

- [x] D1 🧭 «No forbidden tags»
  - 📌 **Decision:** a tag only has to match `^[a-z][a-z0-9-]*$`. The list of five forbidden names is removed.
  - ❌ **Rejected:** keeping a shorter forbidden list.
  - 💡 **Why:** each web component library handles its own safety, and any list can block a library.
- [x] D2 🧭 «Live diagram»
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
- [x] D3 🧭 «Raw HTML stays text»
  - 📌 **Decision:** an SVG or HTML outside a diagram block, code fences, and inline code stay escaped.
  - ❌ **Rejected:** live raw HTML everywhere.
  - 💡 **Why:** the config picks each block's tag, so a design system needs no raw HTML. The hint system will be redesigned later.

### «Assets»

- [x] D4 🧭 «Asset entry shape»
  - 📌 **Decision:** `assets` holds strings and objects.
    - A string ending in `.css` is a stylesheet link. Any other string is a module script.
    - An object with `src` is a `<script>`, and an object with `href` is a `<link>`. Every key is copied as an escaped attribute.
    - A missing `type` becomes `module`, and a missing `rel` becomes `stylesheet`.
  - ❌ **Rejected:** strings only, which cannot carry `integrity`, `crossorigin`, or a classic script. Objects only, which is longer for the common case.
  - 💡 **Why:** most libraries ship one stylesheet and one module script. An object covers every other case with no limit.
- [x] D5 🧭 «Relative paths start at `beautifact/`»
  - 📌 **Decision:** a relative asset path is written once, relative to `beautifact/`. Each page gets the path that reaches the same file from its own folder.
  - 📌 **Decision:** a history page counts as its own page. The copy saved as `beautifact/history/<source path>/vNNNN.html` gets asset paths computed for that location, not the paths of the page under `beautifact/docs/`.
    - Example: for `assets/start.js` and the source `a.md`, `beautifact/docs/a.html` gets `../assets/start.js`, and `beautifact/history/a.md/v0001.html` gets `../../assets/start.js`.
    - The saved history page differs from the page under `beautifact/docs/` only in those paths.
  - ❌ **Rejected:** paths relative to each page, which break for pages at different depths.
  - ❌ **Rejected:** saving the `beautifact/docs/` page unchanged in the history, which makes every relative asset in a history page load the wrong file, or no file.
  - 💡 **Why:** you write the path once and every page works.
- [x] D6 🧭 «Warnings, not checks»
  - 📌 **Decision:** an odd entry is still written, with one warning line. Only an entry whose tag is unclear, or whose value has the wrong shape, is skipped.
  - ❌ **Rejected:** refusing an attribute the tag does not use.
  - 💡 **Why:** a refusal is a limit. A warning tells you about a likely mistake and still lets the library decide.

### «Trusted sources»

- [x] D7 🧭 «One list, two jobs»
  - 📌 **Decision:** `trustedSources` skips an untrusted asset, and a restrictive list also becomes each page's Content-Security-Policy. `["*"]` is the default and writes no policy.
  - ❌ **Rejected:** a filter only, which cannot stop a library from loading files on its own. A policy only, which writes a tag the browser then refuses.
  - 💡 **Why:** the filter catches your own mistakes at build time, and the policy is the only limit on what a page loads.
- [x] D8 🧭 «The policy limits origins only»
  - 📌 **Decision:** the policy lists the trusted origins and the page's own files. It also allows inline scripts, inline styles, `eval`, `data:`, and `blob:`.
  - ❌ **Rejected:** a strict policy, which breaks live SVG, Mermaid, and many libraries.
  - 💡 **Why:** the list says where files come from. It is not meant to limit how a library runs.

### «Product surface»

- [x] D9 🧭 «Two config fields, nothing else»
  - 📌 **Decision:** the change adds `assets` and `trustedSources` to `beautifact/config.json`. When they are absent, a page has no assets and no policy. There is no new command and no new dependency.
  - ❌ **Rejected:** writing both fields into a new config at init.
  - 💡 **Why:** absent fields already mean the defaults. The install helper (`INS-9`) will fill them later.

### «Locked tests from change 001»

- [ ] D10 🧭 «Six reversed tests are rewritten in place»
  - 📌 **Decision:** the slice 1 red round rewrites only six locked tests from change 001, slice 2: T4.6, T4.8, T18.1, T18.2, T18.3, and T35.36.
  - 📌 **Decision:** each test keeps its legacy id. Its corrected entry replaces the old entry in `openspec/changes/archive/2026-12-12-001-beautifact-v1/test-plans/slice-02-parser.md`.
  - 📌 **Decision:** the slice 1 plan does not copy these entries. Its T1.4, T1.5, and T2.1–T2.3 pin the new behavior with new ids.
  - ❌ **Rejected:** new ids in the slice 1 plan for the corrected tests, which leaves the six old tests failing. Deleting the six tests, which drops checks that still apply, such as the report for a tag that does not match.
  - 💡 **Why:** red rewrites a test only from a plan entry. The slice 1 plan names the reversal under «What to check», but holds no entry to rewrite these tests from.
- [ ] D11 🧭 «Legacy entries cite this change's scenarios»
  - 📌 **Decision:** the corrected entries cite scenarios of change 003:
    - T4.6, T4.8, and T35.36 cite «SVG renders live».
    - T18.1 and T18.3 cite «Any matching tag is accepted».
    - T18.2 keeps «Invalid tag is refused».
  - 📌 **Decision:** T4.7 also cited «Diagram source is copied». Its entry now cites «Mermaid source is handed to Mermaid», and its test is not rewritten.
  - 📌 **Decision:** the coverage check needs no map from legacy ids. It reads only the slice 1 plan, and every name above is a scenario of a requirement slice 1 delivers.
  - ❌ **Rejected:** a map from legacy ids to new names inside the coverage check, which is engine code and has nothing to map today. Keeping the old names, which belong to the removed requirement «Diagram source».
  - 💡 **Why:** «Diagram source is copied» and «Diagram script stays text» no longer exist, so an entry that cites them points at nothing.
  - ⚠️ **Known limit:** no tool checks the scenario name of an entry in an archived plan. The test-auditor checks it when it reviews the rewritten tests. See `ENG-1` in `BACKLOG.md`.

## Security

- The trust model changes. Script in an SVG in a diagram block, and every configured asset, run when a page opens. You approved this, and each library handles its own safety.
- Markdown stays untrusted input everywhere else. Raw HTML, code fences, and inline code stay escaped.
- The live SVG is exactly the block D2 defines. An unclosed SVG, and a tag such as `<svg-chart>`, stay escaped.
- A code fence between the `<svg` line and the first `</svg>` line is part of the live SVG, and is written live.
  - This is accepted. The diagram author can already run script in the page.
  - A hint line inside that fence still keeps the `<svg` line escaped, so a fence cannot hide a later block's hint.
- A nested hint between the `<svg` line and the first `</svg>` line does not end the live SVG (D2). It is written live, with the block that follows it.
  - A nested hint sits in a list item, or is indented 4 or more spaces.
  - This is accepted. The diagram author can already run script in the page, so a nested hint adds no new power.
- The diagram author is often an AI agent. Script in a live SVG from agent-written Markdown is accepted under the same approval as any other diagram author.
  - In `"mode": "auto"`, `bf hook` and `bf watch` rebuild a page on every write, with no human step.
  - Text that reaches the agent through prompt injection can therefore write a diagram block with an SVG `<script>`. That script runs when you open the page.
  - `"mode": "manual"` in `beautifact/config.json` is how you review a source before its page is built. A page is then built only when you, or the agent on your request, run `bf build`.
- Mermaid turns the escaped source in `<pre class="mermaid">` into markup when the page opens.
  - The parser does not set Mermaid's `securityLevel`. The Mermaid asset you configure in slice 2 owns that choice, because each library handles its own safety.
  - Mermaid's default level, `strict`, is what keeps click callbacks and HTML labels in the source from running script.
- The search from a `<svg` line to its `</svg>` line, or to a hint line, runs in one pass over the file. Its time grows in step with the file size, so a 5 MB source cannot stall the build (RNF-07).
- A live SVG with unbalanced markup can still change the page after it. An unclosed `<g>` or `<script>` inside it can make the browser nest, or even run, the escaped blocks that follow.
  - This is accepted. The diagram author can already run script in the page, and the parser does not balance or check live markup (D2).
  - D2's promise is about the source text: every later block is still written escaped. It does not cover how the browser reads that text.
- A type or child tag of `script` or `style` holds the block's rendered Markdown as its body, as is. The browser reads that body as script or CSS.
  - The config chooses that tag, and you approved any tag in D1, so this is accepted like the live SVG.
  - The parser adds no check to that body. A restrictive `trustedSources` policy still allows inline script and inline style (D8), so it limits only where that script loads files from.
- The parser still makes no network call, and it never reads or fetches an asset file.
- Every attribute value from the config is escaped, so a value cannot break out of its tag.
- An attribute name must be a valid HTML attribute name, or the entry has the wrong shape and is skipped.
- The build-time `trustedSources` filter only catches your own mistakes. The Content-Security-Policy is the only thing that enforces origins (D7).
  - The filter reads only the `src` or `href` value of an entry.
  - ⚠️ **Known limit:** it does not read other URL attributes, such as `imagesrcset`. See `AST-1` in `BACKLOG.md`.
  - A path with a control character or whitespace has the wrong shape and is skipped. A browser drops a leading tab or space, so ` //host/x.js` would load from another host.
  - An object with two keys that differ only in case, such as `src` and `SRC`, has the wrong shape and is skipped. The browser would use the first of the two, which the filter may not have read.
  - A file name with a space is written with `%20`, such as `assets/my%20theme.css`.
  - A relative asset path is always written into a page as a relative reference. When the path a page gets has `:` in its first segment, it starts with `./`.
    - Without it, `docs/https:evil.example/x.js` becomes `https:evil.example/x.js` in a page under `beautifact/docs/`. A page opened from disk loads that from `https://evil.example`, and the filter read it as a trusted relative path.
    - This adds one case to the shortest-path form that the slice 2 test plan assumes. The `./` appears only on those paths.
  - A history page, `beautifact/history/<source path>/vNNNN.html`, sits deeper than its page under `beautifact/docs/`. It gets relative asset paths computed for its own location (D5), so it reaches the same configured file.
- The policy limits where a page loads files from. It does not limit where page data can be sent (D7, D8).
  - The policy holds one `default-src` directive. `default-src` does not cover `base-uri`, `form-action`, or navigation.
  - A live SVG or a configured asset can still post a form to any origin, or add a `<base>` that points at any origin.
  - Script in a live SVG or an asset can also move the page to any origin, with page data in the URL. No Content-Security-Policy directive limits navigation.
  - ⚠️ **Known limit:** a restrictive `trustedSources` limits where files load from, not where page data goes. See `AST-2` in `BACKLOG.md`.
  - `base-uri 'self'; form-action 'self'` would close the form and `<base>` paths, and breaks no live SVG, Mermaid, or module script. They wait for a later change.
  - Six locked tests of this slice pin a policy with exactly one directive: T6.1, T6.2, T6.4, T6.5, T6.6, and T8.7. Adding a directive now would change them.
- The path and symlink rules stay as they are. They cover the files the parser reads and writes, and an asset is neither.
- `.claude/rules/security.md` and `.claude/rules/ui.md` record the live SVG and the config assets for the security-auditor.
  - ⚠️ **Known limit:** `security.md` does not yet list the third approved path, a `script` or `style` tag from the config. This Security section is the record of it until then. See `RUL-1` in `BACKLOG.md`.
  - The security-auditor treats that path as approved (change 003, D1), and does not flag it.

## Assumptions

Recorded in `decisions/config.md`: D1 origin match, D2 asset URL shapes, D3 boolean attributes, D4 standard attribute lists, D5 policy for pages on disk, D6 tag order in the head.

Slice 2 size limits. Going over one is reported with its config line, and the page is still written. They go to `decisions/config.md` when slice 2 is accepted.

- [config] «Asset list length»: 1000 entries; one report line names the list, and the entries after the first 1000 are skipped — far above any design system, and it keeps the build fast. Matches the list limit already in `src/config.ts`. Change it in `MAX_ASSETS` in `src/assets.ts`. Other options: no limit (a huge list slows every page build).
- [config] «Asset value length»: 2048 characters for a path or an attribute value; a longer one makes its entry the wrong shape — fits a long CDN URL with an `integrity` hash. Change it in `MAX_VALUE` in `src/assets.ts`. Other options: no limit (one huge value is copied into every page).
- [config] «Asset object keys»: 64 keys in one object entry; more keys make the entry the wrong shape — far above the attributes a `<script>` or `<link>` uses. Change it in `MAX_KEYS` in `src/assets.ts`. Other options: no limit (one huge entry is copied into every page).

## Summary

- [x] «Tags and diagrams»: D1–D3
- [x] «Assets»: D4–D6
- [x] «Trusted sources»: D7–D8
- [x] «Product surface»: D9
- [ ] «Locked tests from change 001»: D10–D11
- [x] «Security»
