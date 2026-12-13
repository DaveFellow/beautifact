# Test plan · Slice 2 - Parser

## What to check
- Group 38 (11 entries) is new. It comes from decisions 10 to 14 and the audit return round. T1 to T37 are unchanged.
- T38.4 assumes the watch pattern `*.md` matches the root file `n\..\L\x.md`. It does not check the exit code, because no spec says whether a refused watched file exits 1.
- T38.5 expects a named `n\..\L\x.md` to be refused like an outside path: one error line, exit 1.
- T38.7, T38.8, T38.10, and T38.11 have no scenario of their own. They borrow the nearest scenario name.
- T38.11 reads «usage mistake» as T37.12 does: the usage line on the error stream, and exit 1.

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## Shared values
- **Config:** `beautifact/config.json` is the `specs.md` §7 example, with `watch` set to `["docs/*.md"]` unless an entry says otherwise. Without that, every id in `docs/` would count as retired. It adds three test types:
  - `sec`, tag `section`
  - `steps`, tag `ol`
  - `diagram`, tag `figure`
- **Source:** `docs/login.md` is the `specs.md` §7 «Source» example, unless an entry says otherwise. Its page is `beautifact/docs/docs/login.html`.
- **Ids in that source:** `m4q1` «Login», `k7m2` «Login lockout», `t2n8` «Tasks».
- **Other ids:** `p9w3` «Fifth failure», `x8r5` «Session timeout».
- **Hint placement:** a hint for a heading is the first line under that heading. Only group 16 puts a hint above a heading.
- **Gaps:** T3.5, T5.7, T6.6, T10.2, T10.3, T11.1, T11.2, and T19.2 were removed earlier. Their ids are not reused.

## 1. «Hints in the source»

- [x] T1.1 🔵 [logic] «Hint under a heading types the section»
  - 📥 **Input:** `### Requirement: Login lockout`, then `<!-- bf:req.warn k7m2 -->` as the first line under it
  - 🎯 **Expected output:** the section is an `article` with id `k7m2`, which has the class `warn`

- [x] T1.2 🔵 [logic] «Hint under a heading types the section»
  - 📥 **Input:** in order:
    - `### Requirement: Login lockout` with `<!-- bf:req.warn k7m2 -->` under it
    - `#### Scenario: Fifth failure`
    - `### Requirement: Session timeout` with `<!-- bf:req x8r5 -->` under it
  - 🎯 **Expected output:** block `k7m2` contains «Fifth failure» and does not contain «Session timeout»

- [x] T1.3 🔵 [logic] «Hint under a heading includes the heading»
  - 📥 **Input:** `### Requirement: Login lockout`, then `<!-- bf:req k7m2 -->` on the first line under it
  - 🎯 **Expected output:** block `k7m2` contains the heading text «Requirement: Login lockout»

- [x] T1.4 🔵 [logic] «Deeper heading is a child»
  - 📥 **Input:** `## Login` with `<!-- bf:sec m4q1 -->` under it, then `### Requirement: Login lockout` with `<!-- bf:req k7m2 -->` under it
  - 🎯 **Expected output:** element `k7m2` is inside element `m4q1`. No extra nesting marker is in the source.

- [x] T1.5 🔵 [logic] «Fenced hint is not a hint»
  - 📥 **Input:** a fenced code block that holds the line `<!-- bf:req k7m2 -->`
  - 🎯 **Expected output:** the page shows that line as text, and no block has id `k7m2`

- [x] T1.6 🔵 [logic] «Fenced hint is not a hint»
  - 📥 **Input:** property: hints `<!-- bf:<type> <id> -->` with a type from `beautifact/config.json` and a random 4-character id. Each is placed in a fence, in inline code, or after text on the same line.
  - 🎯 **Expected output:** no block on the page has that id or is typed by that hint

- [x] T1.7 🔵 [logic] «Untyped block is reported»
  - 📥 **Input:** `## Login` with `<!-- bf:sec m4q1 -->` under it. Then a top-level `## Notes` heading with the paragraph «Open items» and no hint.
  - 🎯 **Expected output:** the «Notes» block has no type from `beautifact/config.json`. The report has exactly one missing-hint line, and it names «Notes».

## 2. «Modifiers»

- [x] T2.1 🔵 [logic] «Allowed modifier becomes a class»
  - 📥 **Input:** `<!-- bf:req.wide k7m2 -->` as the first line under «Login lockout». `req.mods` includes `wide`.
  - 🎯 **Expected output:** element `k7m2` has the class `wide` and the base class `card`

- [x] T2.2 🔵 [logic] «Modifier-only hint keeps the type»
  - 📥 **Input:** inside block `k7m2`, `<!-- bf:.warn -->` on its own line above a paragraph
  - 🎯 **Expected output:** the paragraph is still a `p` element and has the class `warn`

- [x] T2.3 🔵 [logic] «Config drives the page»
  - 📥 **Input:** `<!-- bf:req.wide.purple k7m2 -->`. `req.mods` includes `wide` and has no modifier near `purple`.
  - 🎯 **Expected output:** element `k7m2` has the class `wide` and no class `purple`

- [x] T2.4 🔵 [logic] «Config drives the page»
  - 📥 **Input:** the same hint, with `req.mods` set to `["warn"]` in `beautifact/config.json`
  - 🎯 **Expected output:** element `k7m2` has no class `wide`

- [x] T2.5 🔵 [logic] «Near modifier is fixed in the page»
  - 📥 **Input:** `<!-- bf:req.wde k7m2 -->`
  - 🎯 **Expected output:**
    - element `k7m2` has the class `wide`
    - the report has exactly one `fixed:` line, and it names `wde` and `wide`
    - the source still says `.wde`

- [x] T2.6 🔵 [logic] «Two equally close modifiers»
  - 📥 **Input:** `<!-- bf:req.hould k7m2 -->`
  - 🎯 **Expected output:**
    - the page is written
    - element `k7m2` has neither the class `should` nor the class `could`
    - the report lists both `should` and `could` as candidates

- [x] T2.7 🔵 [logic] «Modifier-only hint outside a block»
  - 📥 **Input:** `docs/login.md` starts with `<!-- bf:.warn -->` on its own line above the paragraph «Open items». Both come before `## Login` and its `<!-- bf:sec m4q1 -->`, so no typed block holds them.
  - 🎯 **Expected output:**
    - the build succeeds and writes the page
    - the report has a warning that names the `.warn` hint as outside a typed block
    - the «Open items» paragraph has no class `warn` and no type from `beautifact/config.json`
    - the source bytes are unchanged

- [x] T2.8 🔵 [logic] «Modifier-only hint outside a block»
  - 📥 **Input:** the T2.7 source. `bf build docs/login.md` runs. The file has no other issue.
  - 🎯 **Expected output:** the command exits with code 0, and `beautifact/docs/docs/login.html` is written

- [x] T2.9 🔵 [logic] «Highest priority wins»
  - 📥 **Input:** `practice` is `[]`. «Login lockout» has `<!-- bf:req.should.must k7m2 -->` under it.
  - 🎯 **Expected output:**
    - element `k7m2` has the class `must` and no class `should`
    - the report has no line that names `k7m2`, `must`, or `should`

- [x] T2.10 🔵 [logic] «Highest priority wins»
  - 📥 **Input:** property: `practice` is `[]`. Hints `<!-- bf:req.<p1>.<p2>… k7m2 -->` carry 2 to 4 distinct priorities from `must`, `should`, `could`, and `wont`, in random order.
  - 🎯 **Expected output:** element `k7m2` has exactly one priority class: the first of `must`, `should`, `could`, `wont` that the hint carries. The report has no line that names `k7m2`.

- [x] T2.11 🔵 [logic] «Highest priority wins»
  - 📥 **Input:** `practice` is `[]`. «Login lockout» has `<!-- bf:req k7m2 -->` under it, with no priority.
  - 🎯 **Expected output:** element `k7m2` has the class `card` and none of `must`, `should`, `could`, or `wont`. The report has no line that names `k7m2`.

## 3. «Events, citations, and page hooks»

- [x] T3.1 🔵 [logic] «One named action copies its trigger»
  - 📥 **Input:** `<!-- bf:req/card.warn k7m2|openModal -->`. Variant `card` has event `openModal` with `on` set to `click` and `call` set to `button.open`.
  - 🎯 **Expected output:**
    - block `k7m2` has `data-on="click"`, a `data-call` for the event's action, and the class `warn`
    - its `button` child has `data-part="button"` and `data-fn="open"`

- [x] T3.2 🔵 [logic] «Half pair is not guessed»
  - 📥 **Input:** `<!-- bf:req/card k7m2|closeModal -->`. No event in `card` is named `closeModal`.
  - 🎯 **Expected output:** the report names `closeModal` for `k7m2`, and block `k7m2` has no `data-on`

- [x] T3.3 🔵 [logic] «Half pair is not guessed»
  - 📥 **Input:** `<!-- bf:req/card k7m2|openModal -->`. A test config gives `card` two `openModal` events: one with `on` set to `click`, one with `on` set to `hover`.
  - 🎯 **Expected output:** the report names the ambiguous `openModal` for `k7m2`, and block `k7m2` has no `data-on`

- [x] T3.4 🔵 [logic] «Depends and mentions»
  - 📥 **Input:** `<!-- bf:req k7m2 ^m4q1 ~x8r5 -->`. Blocks `m4q1` and `x8r5` are sections in the same file.
  - 🎯 **Expected output:**
    - element `k7m2` has `data-depends="m4q1"` and `data-mentions="x8r5"`
    - the block's visible text shows neither `^m4q1` nor `~x8r5`, and no sentence about depending or mentioning

- [x] T3.6 🔵 [logic] «Routes ids and references»
  - 📥 **Input:**
    - top-level `## Login` with `<!-- bf:sec m4q1 -->` under it, and `## Session timeout` with `<!-- bf:sec x8r5 -->` under it
    - `k7m2` nested in `m4q1`, with `^x8r5`
    - inside section `x8r5`, after its paragraph, `<!-- bf:steps t2n8 >k7m2 -->` above a list
  - 🎯 **Expected output:**
    - elements `m4q1`, `k7m2`, `t2n8`, and `x8r5` each carry their `id`
    - the references carry `data-ref="x8r5"` and `data-ref="k7m2"`
    - top-level `m4q1`, `x8r5`, and the artifact root carry `data-route`. Nested `k7m2` and `t2n8` do not.

- [x] T3.7 🔵 [logic] «Citation to an unknown id»
  - 📥 **Input:** `<!-- bf:req k7m2 ^z5c2 -->` under «Login lockout». No block in `docs/login.md` or any other watched file has id `z5c2`.
  - 🎯 **Expected output:** the report names the unknown id `z5c2` for block `k7m2`, and the source bytes are unchanged

- [x] T3.8 🔵 [logic] «Builds mark»
  - 📥 **Input:** the §7 «Tasks» section: `### Tasks`, with `<!-- bf:steps t2n8 >k7m2 -->` as the first line under it, then `1. Add lockout counter` and `2. Show the timer`. `k7m2` is a `req` in the same file.
  - 🎯 **Expected output:**
    - element `t2n8` has `data-builds="k7m2"`
    - its visible text holds «Add lockout counter» and «Show the timer», with no `>k7m2` and no sentence about building

## 4. «Acceptance blocks and diagrams»

- [x] T4.1 🔵 [logic] «Given When two Then and But»
  - 📥 **Input:** `<!-- bf:ac p9w3 -->` with these list items:
    - `**Given** 4 failed attempts`
    - `**When** the user fails once more`
    - `**Then** login is blocked`
    - `**Then** a timer is shown`
    - `**But** the counter is not reset`
  - 🎯 **Expected output:** block `p9w3` is a `dl`. Its fields carry `data-field` set to `given`, `when`, `then`, `then`, and `but`, in that order.

- [x] T4.2 🔵 [logic] «Given When two Then and But»
  - 📥 **Input:** the same block, labeled `**given**`, `**WHEN**`, `**then**`, `**Then**`, and `**bUT**`
  - 🎯 **Expected output:** the same five `data-field` values, in the same order

- [x] T4.3 🔵 [logic] «Missing When or Then is reported»
  - 📥 **Input:** block `p9w3` with Given and Then items and no When
  - 🎯 **Expected output:** the report names the missing When for `p9w3`

- [x] T4.4 🔵 [logic] «Missing When or Then is reported»
  - 📥 **Input:** block `p9w3` with Given and When items and no Then
  - 🎯 **Expected output:** the report names the missing Then for `p9w3`

- [x] T4.5 🔵 [logic] «Acceptance blocks become a feature file»
  - 📥 **Input:** `bf export --feature docs/login.md`. The file has two acceptance blocks, each hint the first line under its heading:
    - `#### Fifth failure` with `<!-- bf:ac p9w3 -->`, using the T4.1 items without the second Then and the But
    - `#### Lock expires` with `<!-- bf:ac r6v1 -->`: `**Given** the account is locked`, `**When** 15 min pass`, `**Then** login is allowed`
  - 🎯 **Expected output:** the file `beautifact/features/docs-login.feature` contains:
    - `Scenario: Fifth failure` and `Scenario: Lock expires`
    - each scenario's `Given`, `When`, and `Then` lines

- [x] T4.6 🔵 [logic] «Diagram source is copied»
  - 📥 **Input:** `<!-- bf:diagram d3k8 -->` above `<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`
  - 🎯 **Expected output:** when the page is parsed as HTML, the text of block `d3k8` equals that SVG string, and block `d3k8` holds no `svg` element

- [x] T4.7 🔵 [logic] «Diagram source is copied»
  - 📥 **Input:** `<!-- bf:diagram d3k8 -->` above a `mermaid` fence that holds `graph TD; A-->B`
  - 🎯 **Expected output:** the text of block `d3k8` is `graph TD; A-->B`

- [x] T4.8 🔵 [logic] 🔒 «Diagram script stays text»
  - 📥 **Input:** `<!-- bf:diagram d3k8 -->` above `<svg viewBox="0 0 10 10"><script>globalThis.bfRan = 1</script><rect width="10" height="10" onclick="globalThis.bfRan = 2"/></svg>`
  - 🎯 **Expected output:** when the page is parsed as HTML:
    - the text of block `d3k8` holds `<script>globalThis.bfRan = 1</script>` and `onclick="globalThis.bfRan = 2"`
    - every `script` element on the page has `type="application/json"` and is the parser's own JSON index
    - no other `script` element exists
    - no element on the page has an attribute whose name starts with `on`

- [x] T4.9 🔵 [logic] «Feature file name comes from the path»
  - 📥 **Input:** `bf export --feature openspec/changes/001-demo/specs/auth/spec.md`. The file holds `#### Scenario: Fifth failure` with `<!-- bf:ac p9w3 -->` under it, and Given, When, and Then items.
  - 🎯 **Expected output:** the file `beautifact/features/openspec-changes-001-demo-specs-auth-spec.feature` exists, and it is the only file in `beautifact/features/`

## 5. «Block ids»

- [x] T5.1 🔵 [logic] «Edit keeps the hint id»
  - 📥 **Input:** two versions of a block. Both keep the hint `<!-- bf:req k7m2 -->`. The second changes:
    - the title from «Login lockout» to «Account lockout»
    - the body from `15 min` to `30 min`
  - 🎯 **Expected output:** the page id is still `k7m2`, and `bf diff` classifies `k7m2` as changed

- [x] T5.2 🔵 [logic] «Edit keeps the hint id»
  - 📥 **Input:** two versions with the same title «Login lockout» and body. The hint id changes from `k7m2` to `z5c2`.
  - 🎯 **Expected output:** `bf diff` classifies `k7m2` as removed and `z5c2` as added. Nothing is matched by title.

- [x] T5.3 🔵 [logic] «Duplicate id is replaced only on the page»
  - 📥 **Input:**
    - `ids.json` holds retired `q1z9`
    - «Login lockout» and «Session timeout» are both hinted `<!-- bf:req k7m2 -->`
  - 🎯 **Expected output:**
    - «Login lockout» keeps `k7m2`
    - «Session timeout» gets an id that is not `k7m2`, `q1z9`, or any other active or retired id
    - both source hints still say `k7m2`

- [x] T5.4 🔵 [logic] «Duplicate id is replaced only on the page»
  - 📥 **Input:** the T5.3 build
  - 🎯 **Expected output:** the report has exactly one `fixed:` line. It names `k7m2` and the new id of «Session timeout».

- [x] T5.5 🔵 [logic] «Duplicate id is replaced only on the page»
  - 📥 **Input:** the T5.3 source, built a second time with no change
  - 🎯 **Expected output:** «Session timeout» gets the same replacement id as in the first build

- [x] T5.6 🔵 [logic] «Duplicate id is replaced only on the page»
  - 📥 **Input:** in order:
    1. build with block `q1z9` «Session timeout»
    2. remove that block and rebuild
    3. add «Password reset» hinted `<!-- bf:req q1z9 -->` and build again
  - 🎯 **Expected output:** «Password reset» gets an id other than `q1z9`, and the report has a `fixed:` line for `q1z9`

- [x] T5.8 🔵 [logic] «Typed block without an id is normal»
  - 📥 **Input:** `### Requirement: Session timeout`, then `<!-- bf:req -->` on the first line under it. Every other block in the file has a valid hint and id.
  - 🎯 **Expected output:**
    - the report has no error or issue line for «Session timeout»
    - the «Session timeout» `article` has no `id` attribute
    - the source bytes are unchanged

## 6. «Build and history»

- [x] T6.1 🔵 [logic] «Source bytes survive a build»
  - 📥 **Input:** property: generated hinted Markdown files that include:
    - CRLF line endings
    - a byte order mark (BOM)
    - trailing spaces
    - fences that contain hints
  - 🎯 **Expected output:** after a build, each source file's bytes equal its bytes from before the build

- [x] T6.2 🟣 [e2e] «Mirrored page and unchanged source»
  - 📥 **Input:** the built `bf` command runs `bf build docs/login.md`
  - 🎯 **Expected output:** `beautifact/docs/docs/login.html` exists, and the bytes of `docs/login.md` are unchanged

- [x] T6.3 🔵 [logic] «Mirrored page and unchanged source»
  - 📥 **Input:** a build of `docs/login.md` in an empty project
  - 🎯 **Expected output:** the page is `beautifact/docs/docs/login.html`, and every path the build creates or changes is under `beautifact/`

- [x] T6.4 🔵 [logic] «Same input same page»
  - 📥 **Input:** property: generated hinted Markdown, each built twice with the same `beautifact/config.json`
  - 🎯 **Expected output:** the two pages are byte-identical

- [x] T6.5 🔵 [logic] «Rebuild keeps the previous pair»
  - 📥 **Input:** build `docs/login.md`, change `15 min` to `30 min`, and build again
  - 🎯 **Expected output:** `beautifact/history/` holds the first source bytes and the first page bytes

- [x] T6.7 🔵 [logic] «Dangling hint is reported»
  - 📥 **Input:** `docs/login.md` whose last line is `<!-- bf:sec z5c2 -->`
  - 🎯 **Expected output:** the report calls `z5c2` dangling, and the source bytes are unchanged

## 7. «Offline pages»

- [x] T7.1 🔵 [logic] 🔒 «A URL inside a diagram is not fetched»
  - 📥 **Input:** a `diagram` block whose SVG holds `<image href="https://example.com/x.png"/>`. The build runs with every network and DNS entry point trapped.
  - 🎯 **Expected output:** no connection or lookup is attempted, and the source bytes are unchanged

- [x] T7.2 🔵 [logic] 🔒 «A URL inside a diagram is not fetched»
  - 📥 **Input:** Markdown that contains `<script>globalThis.bfRan = 1</script>`
  - 🎯 **Expected output:** after the build, `globalThis.bfRan` is undefined

- [x] T7.3 🟣 [e2e] «Page opens from disk»
  - 📥 **Input:** `bf build docs/login.md`. `beautifact/docs/docs/login.html` is then read from disk with no network.
  - 🎯 **Expected output:**
    - the static HTML holds the ids `m4q1`, `k7m2`, and `t2n8`, plus their `data-route` and `data-ref` hooks
    - no `script` or stylesheet loads from `http:` or `https:`

- [x] T7.4 🔵 [logic] 🔒 «Protocol-relative link stays text»
  - 📥 **Input:** the §7 source plus the paragraph `See [x](//host/path).` inside block `k7m2`. `bf build docs/login.md` runs. A fresh copy builds the §7 source alone.
  - 🎯 **Expected output:**
    - no element on the page has an `href` or `src` whose value starts with `//`
    - the text of that paragraph holds `x`
    - the output has exactly one line more than the build of the §7 source alone, and that line names `//host/path`
    - the command exits with code 0, and the source bytes are unchanged

- [x] T7.5 🔵 [logic] 🔒 «Protocol-relative link stays text»
  - 📥 **Input:** property: one link or image per source, with a generated label and a target that starts with `//`, such as `//host/path`, `//host/a.png`, `//10.0.0.1/share`, or `//a`. Each is written in one of these forms:
    - an inline link `[label](target)` or an inline image `![label](target)`
    - a reference link `[label][r]` or a reference image `![label][r]`, with `[r]: target`
  - 🎯 **Expected output:**
    - no element on the page has an `href` or `src` whose value starts with `//`
    - the page has no `img` element for that target, and the label is in the page text
    - the output has exactly one line more than the same source without the link or image, and that line names the target
    - the command exits with code 0

## 8. «Agent and status commands»

- [x] T8.1 🔵 [logic] «Legend lists every configured type»
  - 📥 **Input:** property: generated `beautifact/config.json` files with 1 to 8 type names
  - 🎯 **Expected output:** `bf legend` output names every configured type

- [x] T8.2 🔵 [logic] «Legend lists every configured type»
  - 📥 **Input:** `bf legend` with the shared `beautifact/config.json`
  - 🎯 **Expected output:**
    - the output names `req`, `ac`, `sec`, `steps`, and `diagram`
    - it tells the agent to write a type hint on every block, and an id only on a block it cites

- [x] T8.3 🔵 [logic] «One line per block»
  - 📥 **Input:** `bf index` after a build of a file with `## Login` and `<!-- bf:sec m4q1 -->` under it, then `## Session timeout` and `<!-- bf:sec x8r5 -->` under it
  - 🎯 **Expected output:** exactly the lines `m4q1 Login` and `x8r5 Session timeout`

- [x] T8.4 🔵 [logic] «Manual edit is listed stale»
  - 📥 **Input:** `"mode": "manual"`. Build `docs/login.md`, then append a line to the source.
  - 🎯 **Expected output:** `bf status` lists the page for `docs/login.md` as stale

- [x] T8.5 🔵 [logic] «Manual edit is listed stale»
  - 📥 **Input:** `"mode": "manual"`. Build `docs/login.md`, and leave the source unchanged.
  - 🎯 **Expected output:** `bf status` does not list that page

- [x] T8.6 🔵 [logic] «Style-only change»
  - 📥 **Input:** two versions of «Login lockout». The hint changes from `req.wide k7m2` to `req.warn k7m2`. The text is the same.
  - 🎯 **Expected output:** `bf diff docs/login.md` classifies `k7m2` as style-only

- [x] T8.7 🔵 [logic] «Index includes a removed id»
  - 📥 **Input:** in order:
    1. build `docs/a.md`, which has `m4q1` «Login» and `k7m2` «Login lockout»
    2. remove `k7m2`, then rebuild `docs/a.md`
    3. build `docs/b.md`
  - 🎯 **Expected output:** the page for `docs/b.md` embeds a JSON index that lists:
    - `k7m2` with file `docs/a.md` and status «removed»
    - `m4q1` with title «Login», file `docs/a.md`, and status «active»

## 9. «Practice warnings»

- [x] T9.1 🔵 [logic] «Must requirement without a task»
  - 📥 **Input:** the default practice list. `<!-- bf:req.must k7m2 -->` has no `steps` block that cites `k7m2`.
  - 🎯 **Expected output:**
    - the page is written
    - the build reports success
    - the report has a `must-task` line that names `k7m2`

- [x] T9.2 🔵 [logic] «Must requirement without a task»
  - 📥 **Input:** the T9.1 source. `bf build docs/login.md` runs.
  - 🎯 **Expected output:** the command exits with code 0, and `beautifact/docs/docs/login.html` is written

- [x] T9.3 🔵 [logic] «Must requirement without a task»
  - 📥 **Input:** the T9.1 build
  - 🎯 **Expected output:** `beautifact/build.log` contains the same `must-task` line as the report

- [x] T9.4 🔵 [logic] «Must requirement without a task»
  - 📥 **Input:** the T9.1 source, with `req.should` in place of `req.must`
  - 🎯 **Expected output:** the report has no `must-task` line

- [x] T9.5 🔵 [logic] «A rule left out of the list does not run»
  - 📥 **Input:**
    - `practice` is `["must-task", "task-done-when"]`
    - an OpenSpec delta's `## REMOVED Requirements` section holds «Login lockout» with `<!-- bf:req k7m2 -->` and no reason
  - 🎯 **Expected output:** the report has no `removed-reason` line

- [x] T9.6 🔵 [logic] «A rule left out of the list does not run»
  - 📥 **Input:** the T9.5 source, with the default practice list
  - 🎯 **Expected output:** the report has a `removed-reason` line that names `k7m2`

## 10. «Framework files»

- [x] T10.1 🔵 [logic] «Requirement without a hint stays untyped»
  - 📥 **Input:** `openspec/changes/001-demo/specs/auth/spec.md` with no hint under either heading:
    - `### Requirement: Login lockout`
    - `#### Scenario: Fifth failure`
  - 🎯 **Expected output:** both blocks have no type, and the report has a missing-hint line for each

- [x] T10.4 🔵 [logic] «OpenSpec adapter watch list»
  - 📥 **Input:** the default watch list of the OpenSpec adapter
  - 🎯 **Expected output:** exactly `openspec/changes/*/{proposal,design,tasks}.md` and `openspec/changes/*/specs/**/spec.md`

- [x] T10.5 🔵 [logic] «Spec Kit adapter watch list»
  - 📥 **Input:** the default watch list of the Spec Kit adapter
  - 🎯 **Expected output:** exactly `specs/*/{spec,plan,tasks}.md`

- [x] T10.6 🔵 [logic] «No framework»
  - 📥 **Input:** framework «none», with the confirmed watch list `["docs/specs/*.md"]`
  - 🎯 **Expected output:** the watch list is exactly `["docs/specs/*.md"]`, and the config names no framework adapter

## 11. «Budgets»

- [x] T11.3 ⚪ [perf] «Mirrored page and unchanged source»
  - 📥 **Input:** a generated `docs/big.md` with `1000` blocks, each hinted `<!-- bf:req.must <id> -->`
  - 🎯 **Expected output:** the build finishes within `500 ms`

## 12. «Watch list command»

- [x] T12.1 🔵 [logic] «Pattern is added once»
  - 📥 **Input:** the §7 config with its two OpenSpec `watch` patterns and no `docs/plan.md`. `bf watch add docs/plan.md` runs twice.
  - 🎯 **Expected output:**
    - `watch` holds `docs/plan.md` exactly once, next to the two OpenSpec patterns
    - the config bytes after the second run equal the bytes after the first run

- [x] T12.2 🔵 [logic] «Pattern is added once»
  - 📥 **Input:** the two `bf watch add docs/plan.md` runs from T12.1
  - 🎯 **Expected output:** each run prints exactly one line

- [x] T12.3 🔵 [logic] «Works with no framework»
  - 📥 **Input:** a config with no `framework` key and `watch` set to `["docs/specs/*.md"]`. `bf watch add docs/plan.md` runs.
  - 🎯 **Expected output:**
    - `watch` holds exactly `docs/specs/*.md` and `docs/plan.md`
    - the config still has no `framework` key

- [x] T12.4 🔵 [logic] «Config has no framework when none is chosen»
  - 📥 **Input:** the library's config writer writes `beautifact/config.json` with framework «none» chosen and `watch` set to `["docs/specs/*.md"]`
  - 🎯 **Expected output:** the written file has no `framework` key: not `null`, not `""`, and not `"none"`

## 13. «Retired ids»

- [x] T13.1 🔵 [logic] «Id is retired only when no watched file has it»
  - 📥 **Input:** `watch` is `["docs/*.md"]`. In order:
    1. build `docs/a.md`, which has `## Session timeout` with `<!-- bf:sec x8r5 -->` under it
    2. move that block, hint included, from `docs/a.md` to `docs/b.md`, so `x8r5` is still a block's own id in `docs/b.md`
    3. rebuild `docs/a.md` only
  - 🎯 **Expected output:** the index embedded in the `docs/a.md` page does not list `x8r5` with status «removed»

- [x] T13.2 🔵 [logic] «Id is retired only when no watched file has it»
  - 📥 **Input:** the T13.1 steps, then a build of `docs/b.md`
  - 🎯 **Expected output:** «Session timeout» keeps id `x8r5` on the `docs/b.md` page, and the report has no `fixed:` line for `x8r5`

- [x] T13.3 🔵 [logic] «Id gone from every watched file»
  - 📥 **Input:** the T13.2 steps, then the `x8r5` block is deleted from `docs/b.md` and `docs/b.md` is rebuilt
  - 🎯 **Expected output:** the index embedded in the `docs/b.md` page lists `x8r5` with status «removed»

- [x] T13.4 🔵 [logic] «Id gone from every watched file»
  - 📥 **Input:** after T13.3, `docs/c.md` has two hints with a type and no id. Identify runs on `docs/c.md` with a seedable random source whose first proposal is `x8r5`.
  - 🎯 **Expected output:** neither hint gains `x8r5`, and no `wrote:` line names `x8r5`

- [x] T13.5 🔵 [logic] «Citation does not keep an id»
  - 📥 **Input:** `watch` is `["docs/*.md"]`. In order:
    1. `docs/a.md` has `## Session timeout` with `<!-- bf:sec x8r5 -->` under it. `docs/b.md` has `<!-- bf:req k7m2 ~x8r5 -->` under `### Requirement: Login lockout`. Build both.
    2. delete the `x8r5` block from `docs/a.md`. `docs/b.md` still cites `~x8r5`.
    3. rebuild `docs/a.md`
  - 🎯 **Expected output:** the index embedded in the `docs/a.md` page lists `x8r5` with status «removed»

- [x] T13.6 🔵 [logic] «Citation does not keep an id»
  - 📥 **Input:** the T13.5 steps, then a build of `docs/b.md`
  - 🎯 **Expected output:** the report names the unknown id `x8r5` for block `k7m2`

## 14. «Identify command»

- [x] T14.1 🔵 [logic] «Typed blocks get ids»
  - 📥 **Input:** `docs/login.md` holds only two typed blocks, neither with an id:
    - `### Requirement: Login lockout` with `<!-- bf:req -->` under it
    - `#### Scenario: Fifth failure` with `<!-- bf:ac -->` under it
    - then `bf identify docs/login.md` runs
  - 🎯 **Expected output:**
    - each hint now holds an id, and the two ids differ
    - `beautifact/ids.json` lists both ids
    - the output is exactly two lines, `wrote: docs/login.md <id>`, one for each new id

- [x] T14.2 🔵 [logic] «Only hints change»
  - 📥 **Input:** property: generated Markdown files with typed hints that lack ids, plus:
    - CRLF line endings
    - a byte order mark (BOM)
    - trailing spaces
    - fences that hold hint-like lines with no id
    - then `bf identify` runs on each file
  - 🎯 **Expected output:** removing each inserted ` <id>` from its hint gives back the original file byte for byte. Fenced lines are unchanged.

- [x] T14.3 🔵 [logic] «Existing ids are kept»
  - 📥 **Input:** `docs/login.md` holds only `## Login` with `<!-- bf:sec m4q1 -->` under it, and `### Requirement: Login lockout` with `<!-- bf:req k7m2 -->` under it. `bf identify docs/login.md` runs.
  - 🎯 **Expected output:** the source bytes are unchanged, and the command prints nothing

- [x] T14.4 🔵 [logic] «Cited block keeps the agent's id»
  - 📥 **Input:** `docs/login.md` holds:
    - `## Login` with `<!-- bf:sec m4q1 -->` under it
    - `### Requirement: Login lockout` with `<!-- bf:req k7m2 ^m4q1 -->` under it
    - `#### Scenario: Fifth failure` with `<!-- bf:ac -->` under it
    - then `bf identify docs/login.md` runs
  - 🎯 **Expected output:**
    - the lines `<!-- bf:sec m4q1 -->` and `<!-- bf:req k7m2 ^m4q1 -->` are unchanged
    - only the `ac` hint gains an id, and the one `wrote:` line names neither `m4q1` nor `k7m2`
    - `beautifact/ids.json` lists `m4q1`, `k7m2`, and the new id

- [x] T14.5 🔵 [logic] «Typed blocks get ids»
  - 📥 **Input:** `docs/login.md` holds `## Login` with `<!-- bf:sec m4q1 -->` under it, then `### Requirement: Login lockout` with `<!-- bf:req/card.must|openModal ^m4q1 -->` under it. Identify runs with a seedable random source whose first proposal is `h6c4`.
  - 🎯 **Expected output:** the requirement hint is exactly `<!-- bf:req/card.must h6c4|openModal ^m4q1 -->`. The id sits after the type, variant, and modifiers, and before the event and the citation.

## 15. «Block nesting»

- [x] T15.1 🔵 [logic] «Element inside a section is a child»
  - 📥 **Input:** `## Login` with `<!-- bf:sec m4q1 -->` under it, then the paragraph «Users sign in with email.». Then `<!-- bf:steps t2n8 -->` above `1. Add lockout counter`.
  - 🎯 **Expected output:**
    - element `t2n8` is an `ol` of its own, inside element `m4q1`
    - element `t2n8` has no `data-route`

- [x] T15.2 🔵 [logic] «Element outside any block is top-level»
  - 📥 **Input:** `docs/login.md` starts with `<!-- bf:steps t2n8 -->` above `1. Add lockout counter`. Then comes `## Login` with `<!-- bf:sec m4q1 -->` under it.
  - 🎯 **Expected output:**
    - element `t2n8` is not inside element `m4q1` or any other block
    - element `t2n8` carries `data-route`

- [x] T15.3 🔵 [logic] «Hint inside a list item nests»
  - 📥 **Input:** `<!-- bf:steps t2n8 -->` above this list:
    - item `1. Add lockout counter`, which holds, indented, `<!-- bf:steps w5j3 -->` above `1. Store the count` and `2. Reset after 15 min`
    - item `2. Show the timer`
  - 🎯 **Expected output:** element `w5j3` is an `ol` inside element `t2n8`, within the item «Add lockout counter»

## 16. «Hint placement»

- [x] T16.1 🔵 [logic] «Hint above a heading is ignored»
  - 📥 **Input:** `docs/login.md` starts with `<!-- bf:req k7m2 -->` directly above `### Requirement: Login lockout` and the paragraph `WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min`. No hint is under that heading.
  - 🎯 **Expected output:**
    - no element has id `k7m2` or the class `card`
    - the «Login lockout» block has no type from `beautifact/config.json`
    - the report has a missing-hint line that names «Login lockout»
    - the source bytes are unchanged

- [x] T16.2 🔵 [logic] «Hint above a heading is ignored»
  - 📥 **Input:** in order:
    - `## Login` with `<!-- bf:sec m4q1 -->` under it
    - the paragraph «Users sign in with email.»
    - `<!-- bf:req k7m2 -->` directly above `### Requirement: Login lockout`
  - 🎯 **Expected output:**
    - element `m4q1` is a `section` with no class `card`
    - the paragraph «Users sign in with email.» is a `p` with no class `card`
    - no element has id `k7m2`, and the report has a missing-hint line that names «Login lockout»

- [x] T16.3 🔵 [logic] «Hint above a heading counts for the heading above it»
  - 📥 **Input:** `### Requirement: Login lockout`, then `<!-- bf:req k7m2 -->`, then directly `### Requirement: Session timeout` and the paragraph `WHEN 30 min pass THE SYSTEM SHALL end the session`
  - 🎯 **Expected output:**
    - element `k7m2` is an `article` that contains «Requirement: Login lockout» and not «Session timeout»
    - the «Session timeout» block has no type from `beautifact/config.json`
    - the report has a missing-hint line that names «Session timeout»

- [x] T16.4 🔵 [logic] «Hint above another element types it»
  - 📥 **Input:** `## Login` with `<!-- bf:sec m4q1 -->` under it, then «Users sign in with email.». Then `<!-- bf:req.warn k7m2 -->` above the paragraph `WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min`.
  - 🎯 **Expected output:** element `k7m2` is an `article` with the classes `card` and `warn`, and its text is that paragraph

- [x] T16.5 🔵 [logic] «Hint above another element types it»
  - 📥 **Input:** the T16.4 start, then `<!-- bf:steps t2n8 -->` above `1. Add lockout counter` and `2. Show the timer`
  - 🎯 **Expected output:** element `t2n8` is an `ol` with exactly the items «Add lockout counter» and «Show the timer»

- [x] T16.6 🔵 [logic] «Hint above another element types it»
  - 📥 **Input:** the T16.4 start, then `<!-- bf:diagram d3k8 -->` above a `mermaid` fence that holds `graph TD; A-->B`
  - 🎯 **Expected output:** element `d3k8` is a `figure`

## 17. «Project paths»

- [x] T17.1 🔵 [logic] 🔒 «Path outside the root is refused»
  - 📥 **Input:** the project root is `<root>`. `<root>/../outside.md` holds the §7 source. `bf build ../outside.md` runs from `<root>`.
  - 🎯 **Expected output:**
    - the command prints exactly one line, an error
    - the library result is not ok, and the command exits with code 1
    - no file under `<root>` or its parent folder is created or changed, including `beautifact/build.log`
    - the bytes of `outside.md` are unchanged

- [x] T17.2 🔵 [logic] 🔒 «Path outside the root is refused»
  - 📥 **Input:** `outside.md` sits in the parent of `<root>` and holds `### Requirement: Login lockout` with `<!-- bf:req -->` under it. `bf identify` runs with the absolute path of `outside.md`.
  - 🎯 **Expected output:**
    - the command prints exactly one line, an error
    - the library result is not ok, and the command exits with code 1
    - the bytes of `outside.md` are unchanged
    - `beautifact/ids.json` is not created or changed

- [x] T17.3 🔵 [logic] 🔒 «Path outside the root is refused»
  - 📥 **Input:** property: source paths that resolve outside `<root>`, such as `../x.md`, `docs/../../x.md`, and absolute paths in the parent folder. Each is given to `bf build`, `bf identify`, and `bf export --feature`.
  - 🎯 **Expected output:**
    - each run prints exactly one line
    - the library result is not ok, and the command exits with code 1
    - no file inside or outside `<root>` is created or changed

- [x] T17.4 🔵 [logic] «Absolute path inside the root is accepted»
  - 📥 **Input:** `bf build <root>/docs/login.md`, with the absolute path. A fresh copy of the same project runs `bf build docs/login.md`.
  - 🎯 **Expected output:** both runs write `beautifact/docs/docs/login.html` with the same bytes, and both print the same output

- [x] T17.5 🔵 [logic] «Absolute path inside the root is accepted»
  - 📥 **Input:** the T14.1 source. `bf identify <root>/docs/login.md` runs with a seedable random source. A fresh copy runs `bf identify docs/login.md` with the same seed.
  - 🎯 **Expected output:** both runs leave the same bytes in `docs/login.md` and `beautifact/ids.json`, and both print the same `wrote:` lines

- [x] T17.6 🔵 [logic] 🔒 «Path outside the root is refused»
  - 📥 **Input:** `docs/login.md` was built twice, so `beautifact/history/` holds `v0001`. `bf diff docs/login.md --from ../../v0001` runs. The same holds for `--from v1`, which is not `v` plus four digits.
  - 🎯 **Expected output:**
    - each run prints exactly one line, an error, with no added, changed, removed, or style-only result
    - the library result is not ok, and the command exits with code 1
    - no file is created or changed

## 18. «Config tags»

- [x] T18.1 🔵 [logic] 🔒 «Invalid tag is refused»
  - 📥 **Input:** the shared config, with the `diagram` type set to `"tag": "script"` and `"class": ["diagram"]`. `docs/login.md` is the §7 source plus `<!-- bf:diagram d3k8 -->` above `<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`. A normal build runs.
  - 🎯 **Expected output:**
    - the report has a line that names `beautifact/config.json`, the line number of `"tag": "script"`, and the type `diagram`
    - block `d3k8` is a plain `div` with the class `diagram`
    - `beautifact/docs/docs/login.html` is written
    - the build reports success and exits with code 0

- [x] T18.2 🔵 [logic] 🔒 «Invalid tag is refused»
  - 📥 **Input:** property: a type tag or the `req/card` child `button` tag, set to one of:
    - `script`, `style`, `iframe`, `object`, or `embed`
    - a generated value that does not match `^[a-z][a-z0-9-]*$`, such as `Div`, `1x`, `-a`, `my tag`, or `img onerror=x`
  - 🎯 **Expected output:**
    - the report names that config line
    - the page is written, and a normal build succeeds
    - each element from that type or child is a plain `div`, and a type's blocks keep that type's `class` values

- [x] T18.3 🔵 [logic] 🔒 «Invalid tag is refused»
  - 📥 **Input:** in order:
    1. `bf build docs/login.md` with the T18.1 source and the `diagram` tag `figure` writes page P
    2. the `diagram` tag changes to `script`
    3. `bf build docs/login.md` runs again
  - 🎯 **Expected output:**
    - the command exits with code 0
    - `beautifact/docs/docs/login.html` no longer equals page P, and block `d3k8` in it is a plain `div` with the class `diagram`
    - the only `script` element on the new page is the parser's JSON index, with `type="application/json"`

## 19. «Symlinks»

- [x] T19.1 🔵 [logic] 🔒 «Symlink outside the root is skipped»
  - 📥 **Input:**
    - `docs/login.md` is the §7 source
    - `docs/outside.md` is a symlink (a file that points to another file) to `<root>/../outside.md`
    - `outside.md` holds `## Session timeout` with `<!-- bf:sec x8r5 -->` under it
    - `bf build --all` runs. A fresh copy without `docs/outside.md` runs it too.
  - 🎯 **Expected output:**
    - the output has exactly one line more than the fresh copy's output, and that line names `docs/outside.md`
    - `beautifact/docs/docs/login.html` is written, and `beautifact/docs/docs/outside.html` is not
    - no file under `beautifact/` contains `x8r5`
    - the command exits with code 0, and the bytes of `outside.md` are unchanged

- [x] T19.3 🔵 [logic] «Symlink inside the root is built»
  - 📥 **Input:** `notes/login.md` holds the §7 source. `docs/login.md` is a symlink to `../notes/login.md`. `bf build docs/login.md` runs. A fresh copy without `docs/login.md` runs `bf build notes/login.md`.
  - 🎯 **Expected output:**
    - `beautifact/docs/docs/login.html` is written, and the command exits with code 0
    - its source-path meta tag holds `docs/login.md`
    - its blocks, with their ids `m4q1`, `k7m2`, and `t2n8`, and their text equal those of the fresh copy's `beautifact/docs/notes/login.html`
    - the bytes of `notes/login.md` are unchanged, and `docs/login.md` is still a symlink

- [x] T19.4 🔵 [logic] 🔒 «Write through a symlink is skipped»
  - 📥 **Input:** `beautifact/build.log` is a symlink to `<root>/../victim.log`, which holds `keep`. `docs/login.md` is the T1.7 source, so the build has a line to log. `bf build docs/login.md` runs. A fresh copy, where `beautifact/build.log` is a regular file, runs the same command.
  - 🎯 **Expected output:**
    - `victim.log` still holds `keep`, byte for byte
    - `beautifact/build.log` is still a symlink to `victim.log`
    - `beautifact/docs/docs/login.html` is written, and the command exits with code 0
    - the output has exactly one line more than the fresh copy's output, and that line names `beautifact/build.log`

- [x] T19.5 🔵 [logic] 🔒 «Write through a symlink is skipped»
  - 📥 **Input:**
    - `docs/login.md` is the §7 source, and `docs/plan.md` holds `## Session timeout` with `<!-- bf:sec x8r5 -->` under it
    - `beautifact/docs/docs/login.html` is a symlink to `<root>/../victim.html`, which holds `keep`
    - `bf build --all` runs. A fresh copy without that symlink runs it too.
  - 🎯 **Expected output:**
    - `victim.html` still holds `keep`, and `beautifact/docs/docs/login.html` is still a symlink to it
    - `beautifact/docs/docs/plan.html` is written
    - the output has exactly one line more than the fresh copy's output, and that line names `beautifact/docs/docs/login.html`
    - the command exits with code 0

## 20. «Status and stored paths»

- [x] T20.1 🔵 [logic] 🔒 «Page with an outside source path is skipped»
  - 📥 **Input:** `"mode": "manual"`. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to `docs/plan.md`
    2. change the source-path meta tag in `beautifact/docs/docs/login.html` to `../outside.md`. `<root>/../outside.md` exists.
    3. `bf status` runs with every file read traced
    - The same holds when the stored path is the absolute path of `outside.md`.
  - 🎯 **Expected output:**
    - no read of `outside.md` is attempted
    - the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`
    - the command exits with code 0

- [x] T20.2 🔵 [logic] «Page with an outside source path is skipped»
  - 📥 **Input:** `"mode": "manual"`. Build `docs/login.md`, then remove the source-path meta tag from `beautifact/docs/docs/login.html`. `bf status` runs.
  - 🎯 **Expected output:**
    - the output is exactly one line, and it names `beautifact/docs/docs/login.html`
    - it does not list the `docs/login.md` page as stale, and the command exits with code 0

## 21. «Symlinked sources»

- [x] T21.1 🔵 [logic] 🔒 «Identify skips a symlink outside the root»
  - 📥 **Input:**
    - `docs/outside.md` is a symlink to `<root>/../outside.md`
    - `outside.md` holds `### Requirement: Login lockout` with `<!-- bf:req -->` under it
    - `bf identify docs/outside.md` runs
  - 🎯 **Expected output:**
    - the bytes of `outside.md` are unchanged, and `docs/outside.md` is still a symlink
    - the output is exactly one line. It names `docs/outside.md` and is not a `wrote:` line.
    - `beautifact/ids.json` is not created or changed
    - the command exits with code 0

- [x] T21.2 🔵 [logic] 🔒 «Export skips a symlink outside the root»
  - 📥 **Input:** `docs/outside.md` is a symlink to `<root>/../outside.md`. `outside.md` holds the T4.9 «Fifth failure» block. `bf export --feature docs/outside.md` runs.
  - 🎯 **Expected output:**
    - `beautifact/features/docs-outside.feature` does not exist, and no file is in `beautifact/features/`
    - the output is exactly one line, and it names `docs/outside.md`
    - the command exits with code 0, and the bytes of `outside.md` are unchanged

- [x] T21.3 🔵 [logic] 🔒 «Diff skips a symlink outside the root»
  - 📥 **Input:** `docs/outside.md` is a symlink to `<root>/../outside.md`, which holds `## Session timeout` with `<!-- bf:sec x8r5 -->` under it. `bf diff docs/outside.md` runs.
  - 🎯 **Expected output:**
    - no file under `beautifact/history/` is created or changed
    - the output is exactly one line. It names `docs/outside.md` and has no added, changed, removed, or style-only result.
    - the command exits with code 0, and the bytes of `outside.md` are unchanged

- [x] T21.4 🔵 [logic] 🔒 «Status skips a symlink outside the root»
  - 📥 **Input:** `"mode": "manual"`. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to `docs/plan.md`
    2. replace `docs/login.md` with a symlink to `<root>/../outside.md`, so the page's stored source path is that symlink
    3. `bf status` runs with every file read traced
  - 🎯 **Expected output:**
    - no read of `outside.md` is attempted
    - the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `docs/login.md`
    - the command exits with code 0

- [x] T21.5 🔵 [logic] 🔒 «Symlink outside the root is skipped»
  - 📥 **Input:**
    - `docs/login.md` is the §7 source
    - `docs/broken.md` is a symlink to `../notes/missing.md`, which does not exist, so its real path cannot be resolved
    - `bf build --all` runs. A fresh copy without `docs/broken.md` runs it too.
  - 🎯 **Expected output:**
    - the output has exactly one line more than the fresh copy's output, and that line names `docs/broken.md`
    - `beautifact/docs/docs/login.html` is written, and `beautifact/docs/docs/broken.html` is not
    - `notes/missing.md` is not created
    - the command exits with code 0

- [x] T21.6 🔵 [logic] 🔒 «Identify skips a symlink outside the root»
  - 📥 **Input:** `docs/broken.md` is a symlink to `../notes/missing.md`, which does not exist. `bf identify docs/broken.md` runs.
  - 🎯 **Expected output:**
    - the output is exactly one line, and it names `docs/broken.md`
    - `notes/missing.md` is not created, and `docs/broken.md` is still a symlink
    - `beautifact/ids.json` is not created or changed
    - the command exits with code 0

## 22. «Writes under the tool folder»

- [x] T22.1 🔵 [logic] 🔒 «Dangling symlink in the tool directory is not followed»
  - 📥 **Input:** `beautifact/ids.json` is a symlink to `<root>/../missing.json`, which does not exist. `docs/login.md` is the §7 source. `bf build docs/login.md` runs. A fresh copy without that symlink runs the same command.
  - 🎯 **Expected output:**
    - `missing.json` still does not exist, and `beautifact/ids.json` is still a symlink to it
    - `beautifact/docs/docs/login.html` is written, and the command exits with code 0
    - the output has exactly one line more than the fresh copy's output, and that line names `beautifact/ids.json`

- [x] T22.2 🔵 [logic] 🔒 «Symlinked tool folder is not followed»
  - 📥 **Input:** `beautifact/history` is a symlink to the empty folder `<root>/../victim-history/`. In order:
    1. `bf build docs/login.md` runs with the §7 source
    2. `15 min` changes to `30 min`, and `bf build docs/login.md` runs again
    - A fresh copy without that symlink runs the same steps.
  - 🎯 **Expected output:**
    - `victim-history/` is still empty, and `beautifact/history` is still a symlink to it
    - `beautifact/docs/docs/login.html` is written and holds `30 min`
    - the second build's output has exactly one line more than the fresh copy's, and that line names `beautifact/history`
    - both builds exit with code 0

- [x] T22.3 🔵 [logic] 🔒 «Symlinked page still records ids»
  - 📥 **Input:** `beautifact/docs/docs/login.html` is a symlink to `<root>/../victim.html`, which holds `keep`. `docs/login.md` is the §7 source. `bf build docs/login.md` runs. A fresh copy without that symlink runs it too.
  - 🎯 **Expected output:**
    - `victim.html` still holds `keep`, and `beautifact/docs/docs/login.html` is still a symlink to it
    - `beautifact/ids.json` lists `m4q1`, `k7m2`, and `t2n8`
    - the output has exactly one line more than the fresh copy's output, and that line names `beautifact/docs/docs/login.html`
    - the command exits with code 0

- [x] T22.4 🔵 [logic] 🔒 «Write through a symlink is skipped»
  - 📥 **Input:** all 7 cases run every time, each next to a fresh copy without the link:
    - `beautifact/docs/docs/login.html`, by `bf build docs/login.md` with the §7 source, once to `victim` and once to `missing`
    - `beautifact/build.log`, by `bf build docs/login.md` with the T1.7 source, once to `victim` and once to `missing`
    - `beautifact/features/docs-login.feature`, by `bf export --feature docs/login.md` with the T4.5 source, once to `victim` and once to `missing`
    - `beautifact/ids.json`, by `bf identify docs/login.md` with the T14.1 source, to `missing` only
    - `victim` is `<root>/../victim`, which holds `keep`. `missing` is `<root>/../missing`, which does not exist.
  - 🎯 **Expected output:**
    - `victim` still holds `keep`, or `missing` still does not exist, and the link is still a symlink
    - exactly one output line names the link path, and it is not a `wrote:` line
    - the other output lines equal the fresh copy's lines that do not name the link path
    - in that comparison, the id at the end of each `wrote: <path> <id>` line is ignored
    - every other file the fresh copy creates or changes is created or changed here too, including `docs/login.md` for identify
    - the command exits with code 0

- [x] T22.5 🔵 [logic] 🔒 «Symlinked tool folder is not followed»
  - 📥 **Input:** all 4 cases run every time, each next to a fresh copy without the link:
    - `beautifact/docs`, by `bf build docs/login.md` with the §7 source
    - `beautifact/docs/docs`, by `bf build docs/login.md` with the §7 source
    - `beautifact/features`, by `bf export --feature docs/login.md` with the T4.5 source
    - `beautifact` itself, by `bf build docs/login.md` with the §7 source
    - The link points to `<root>/../victim-dir/`. It is empty, except for the `beautifact` link, where it holds only `config.json` with the shared config.
  - 🎯 **Expected output:**
    - `victim-dir/` holds the same files with the same bytes as before, and the link is still a symlink
    - for the `beautifact/docs`, `beautifact/docs/docs`, and `beautifact/features` cases:
      - for each file the fresh copy writes inside that folder, one output line names the link path or a path under it
      - none of those lines is a `wrote:` line
      - the other output lines equal the fresh copy's lines that name neither the link path nor a path under it
      - in that comparison, the id at the end of each `wrote: <path> <id>` line is ignored
      - every file the fresh copy creates or changes outside that folder is created or changed here too
    - for the `beautifact` case, the config sits under the link, so it counts as absent:
      - exactly one output line names `beautifact/config.json`
      - no file in the project is created or changed
    - the command exits with code 0

- [x] T22.6 🔵 [logic] 🔒 «Write through a symlink is skipped»
  - 📥 **Input:** `beautifact/config.json` is a symlink to `<root>/../victim.json`, which holds the §7 config with no `docs/plan.md`. `bf watch add docs/plan.md` runs.
  - 🎯 **Expected output:**
    - the bytes of `victim.json` are unchanged, and `beautifact/config.json` is still a symlink to it
    - exactly one output line names `beautifact/config.json`
    - the command exits with code 0

## 23. «Long lines»

- [x] T23.1 ⚪ [perf] 🔒 «Long line builds in time»
  - 📥 **Input:** `docs/long.md` holds one line of exactly `100,000` characters: `<!-- bf:req.`, then `a.` repeated, with no closing `-->`. `bf build docs/long.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/long.html`

- [x] T23.2 ⚪ [perf] 🔒 «Long line builds in time»
  - 📥 **Input:** `docs/long.md` holds one line of exactly `100,000` characters: `## `, then `[a](` repeated. `bf build docs/long.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/long.html`

- [x] T23.3 ⚪ [perf] 🔒 «Long line builds in time»
  - 📥 **Input:** `docs/long.md` holds one line of exactly `100,000` characters: three backticks, then the pair «backtick, `a`» repeated. `bf build docs/long.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/long.html`

- [x] T23.4 ⚪ [perf] 🔒 «Long line builds in time»
  - 📥 **Input:** property: `docs/long.md` holds one generated line of exactly `100,000` characters.
    - It starts with `<!-- bf:`, `## `, or three backticks.
    - The rest is random runs of `<`, `!`, `-`, `[`, `]`, `(`, `)`, `*`, `_`, a backtick, `#`, `\`, `|`, `:`, `/`, `a`, and space.
  - 🎯 **Expected output:** each `bf build docs/long.md` finishes within `500 ms` and writes `beautifact/docs/docs/long.html`

## 24. «Clean report lines»

- [x] T24.1 🔵 [logic] 🔒 «Escape sequence in a heading is removed»
  - 📥 **Input:** the T1.7 source, with the `## Notes` heading written as `## `, ESC (`U+001B`), `[31mNotes`, ESC, `[0m`. `bf build docs/login.md` runs.
  - 🎯 **Expected output:**
    - the missing-hint line in the output holds `Notes`, and holds no ESC, no `[31m`, and no `[0m`
    - the matching line in `beautifact/build.log` holds `Notes`, and holds no ESC, no `[31m`, and no `[0m`

- [x] T24.2 🔵 [logic] 🔒 «Escape sequence in a heading is removed»
  - 📥 **Input:** property: the T1.7 source, with generated text inserted inside the word `Notes` of `## Notes`:
    - C0 control characters from `U+0001` to `U+001F`, except tab, LF, and CR
    - DEL (`U+007F`)
    - C1 control characters from `U+0080` to `U+009F`, such as `U+0085` and `U+009B`
    - CSI sequences (terminal commands that start with ESC `[`), such as ESC `[2K` and ESC `[1A`
    - OSC sequences (terminal commands that start with ESC `]`), such as ESC `]0;x` then BEL (`U+0007`)
    - `bf build docs/login.md` runs. A fresh copy builds the plain T1.7 source.
  - 🎯 **Expected output:**
    - no line in the output or in `beautifact/build.log` holds a character from `U+0000` to `U+001F` other than tab
    - no such line holds `U+007F` or a character from `U+0080` to `U+009F`
    - the missing-hint line holds `Notes`
    - the output and `beautifact/build.log` have the same number of lines as the fresh copy's

- [x] T24.3 🔵 [logic] 🔒 «Newline in a file name stays on one line»
  - 📥 **Input:**
    - `docs/login.md` is the §7 source
    - in `docs/`, a file named `a`, then a newline, then `b.md`, is a symlink to `<root>/../outside.md`
    - `bf build --all` runs. A fresh copy names that symlink `docs/ab.md`.
  - 🎯 **Expected output:**
    - the output and `beautifact/build.log` have the same number of lines as the fresh copy's
    - one output line holds both `docs/a` and `b.md`
    - the command exits with code 0

- [x] T24.4 🔵 [logic] 🔒 «Newline in a file name stays on one line»
  - 📥 **Input:** property: the T24.3 project, with the symlink named `a`, then generated control text, then `b.md`. A fresh copy names the symlink `docs/ab.md`. The text mixes:
    - LF, CR, BEL, and VT (`U+000B`)
    - DEL (`U+007F`)
    - C1 control characters from `U+0080` to `U+009F`, such as `U+0085` and `U+009B`
    - ESC `[31m` and ESC `[2K`
  - 🎯 **Expected output:**
    - the output and `beautifact/build.log` have the same number of lines as the fresh copy's
    - no line in either holds a character from `U+0000` to `U+001F` other than tab
    - no line in either holds `U+007F` or a character from `U+0080` to `U+009F`

- [x] T24.5 🔵 [logic] 🔒 «Bidi control in a file name is removed»
  - 📥 **Input:**
    - `docs/login.md` is the §7 source
    - in `docs/`, a file named `a`, then `U+202E`, then `b.md`, is a symlink to `<root>/../outside.md`
    - `U+202E` is a bidi control (it flips the order in which the text after it is shown)
    - `bf build --all` runs. A fresh copy names that symlink `docs/ab.md`.
  - 🎯 **Expected output:**
    - no line in the output or in `beautifact/build.log` holds `U+202E`
    - one output line holds both `docs/a` and `b.md`
    - the output and `beautifact/build.log` have the same number of lines as the fresh copy's
    - the command exits with code 0

- [x] T24.6 🔵 [logic] 🔒 «Bidi control in a file name is removed»
  - 📥 **Input:** property: the T24.5 project, with the symlink named `a`, then generated text, then `b.md`. A fresh copy names the symlink `docs/ab.md`. The text mixes:
    - bidi controls from `U+202A` to `U+202E` and from `U+2066` to `U+2069`
    - the line separator `U+2028` and the paragraph separator `U+2029`
  - 🎯 **Expected output:**
    - no line in the output or in `beautifact/build.log` holds any of those characters
    - the output and `beautifact/build.log` have the same number of lines as the fresh copy's

- [x] T24.7 🔵 [logic] 🔒 «Escape sequence in a heading is removed»
  - 📥 **Input:** property: the T1.7 source, with generated text inserted inside the word `Notes` of `## Notes`. A fresh copy builds the plain T1.7 source. The text mixes:
    - bidi controls from `U+202A` to `U+202E` and from `U+2066` to `U+2069`
    - `U+2028` and `U+2029`
  - 🎯 **Expected output:**
    - no line in the output or in `beautifact/build.log` holds any of those characters
    - the missing-hint line holds `Notes`
    - the output and `beautifact/build.log` have the same number of lines as the fresh copy's

## 25. «Identify and history through symlinks»

- [x] T25.1 🔵 [logic] «Identify writes through an inside symlink»
  - 📥 **Input:** `notes/login.md` holds the T14.1 source. `docs/login.md` is a symlink to `../notes/login.md`. `bf identify docs/login.md` runs with a seedable random source. A fresh copy, where `docs/login.md` is a regular file with the T14.1 source, runs the same command with the same seed.
  - 🎯 **Expected output:**
    - the bytes of `notes/login.md` equal the fresh copy's `docs/login.md`, so both hints gained ids
    - `docs/login.md` is still a symlink to `../notes/login.md`
    - `beautifact/ids.json` lists both new ids
    - the output is exactly two `wrote:` lines, and the command exits with code 0

- [x] T25.2 🔵 [logic] «Identify writes through an inside symlink»
  - 📥 **Input:** `notes/login.md` holds the T14.1 source. The folder `docs` is a symlink to `notes`. `bf identify docs/login.md` runs.
  - 🎯 **Expected output:**
    - both hints in `notes/login.md` now hold an id, and the two ids differ
    - `beautifact/ids.json` lists both ids
    - `docs` is still a symlink to `notes`
    - the output is exactly two `wrote:` lines, and the command exits with code 0

- [x] T25.3 🔵 [logic] 🔒 «Symlinked history is not read»
  - 📥 **Input:** in order:
    1. build `docs/login.md`, change `15 min` to `30 min`, and build again, so `beautifact/history/` holds `v0001`
    2. move each file stored for `v0001` to `<root>/../victim/`, and put a symlink to it in its place
    3. `bf diff docs/login.md --from v0001` runs with every file read traced
  - 🎯 **Expected output:**
    - no read of a file in `victim/` is attempted
    - the output is exactly one line. It names a path under `beautifact/history/` and has no added, changed, removed, or style-only result.
    - the command exits with code 0

## 26. «Status and page files»

- [x] T26.1 🔵 [logic] 🔒 «Symlinked page is not read by status»
  - 📥 **Input:** `"mode": "manual"`. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to `docs/plan.md`
    2. move `beautifact/docs/docs/login.html` to `<root>/../victim.html`, and put a symlink to it in its place
    3. `bf status` runs with every file read traced
  - 🎯 **Expected output:**
    - no read of `victim.html` is attempted
    - the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`
    - the command exits with code 0

- [x] T26.2 🔵 [logic] 🔒 «Symlinked page is not read by status»
  - 📥 **Input:** `"mode": "manual"`, and `watch` is `["docs/*.md", "notes/*.md"]`. In order:
    1. build `docs/login.md` and `notes/plan.md`, then append a line to `notes/plan.md`
    2. move the folder `beautifact/docs/docs/` to `<root>/../victim-dir/`, and put a symlink to it in its place
    3. `bf status` runs with every file read traced
  - 🎯 **Expected output:**
    - no read of a file in `victim-dir/` is attempted
    - the output lists the `notes/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs` or a path under it
    - the command exits with code 0

- [x] T26.3 🔵 [logic] 🔒 «Page without a source hash is skipped»
  - 📥 **Input:** `"mode": "manual"`. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to both sources
    2. remove the source-hash meta tag from `beautifact/docs/docs/login.html`. Its source-path meta tag stays.
    3. `bf status` runs with every file read traced
  - 🎯 **Expected output:**
    - no read of `docs/login.md` is attempted
    - the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`
    - it does not list the `docs/login.md` page as stale
    - the command exits with code 0

## 27. «Large sources»

- [x] T27.1 ⚪ [perf] 🔒 «Large source builds in time»
  - 📥 **Input:** `docs/big.md` holds exactly `100,000` characters: the line `[` repeated, each followed by LF. `bf build docs/big.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/big.html`

- [x] T27.2 ⚪ [perf] 🔒 «Large source builds in time»
  - 📥 **Input:** `docs/big.md` holds exactly `100,000` characters: the line `- a`, CR, `b` repeated, each followed by LF. `bf build docs/big.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/big.html`

- [x] T27.3 ⚪ [perf] 🔒 «Large source builds in time»
  - 📥 **Input:** `docs/big.md` holds exactly `100,000` characters: the line `[a](//` repeated, each followed by LF, with no `)` anywhere. `bf build docs/big.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/big.html`

- [x] T27.4 ⚪ [perf] 🔒 «Large source builds in time»
  - 📥 **Input:** `docs/big.md` holds one line of exactly `100,000` characters: `[a](//` repeated, with no `)` and no LF. `bf build docs/big.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/big.html`

- [x] T27.5 ⚪ [perf] 🔒 «Large source builds in time»
  - 📥 **Input:** `docs/big.md` holds one line of exactly `100,000` characters: `-`, then `99,997` spaces, then CR, then `x`. `bf build docs/big.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/big.html`

- [x] T27.6 ⚪ [perf] 🔒 «Large source builds in time»
  - 📥 **Input:** property: `docs/big.md` holds a generated source of exactly `100,000` characters.
    - It is made of lines of 1 to 80 characters, each ending with LF.
    - Lines use `[`, `]`, `(`, `)`, `-`, `/`, `*`, `#`, `>`, `<`, `!`, a backtick, `a`, space, and CR.
  - 🎯 **Expected output:** each `bf build docs/big.md` finishes within `500 ms` and writes `beautifact/docs/docs/big.html`

## 28. «Clean feature files»

- [x] T28.1 🔵 [logic] 🔒 «Control character stays out of the feature file»
  - 📥 **Input:** the T4.5 source. Its «Fifth failure» step is written as `**When** the user `, ESC, `[31mfails`, ESC, `[0m once more`. `bf export --feature docs/login.md` runs.
  - 🎯 **Expected output:**
    - `beautifact/features/docs-login.feature` holds no ESC, no `[31m`, and no `[0m`
    - one `When` line in it holds `the user fails once more`

- [x] T28.2 🔵 [logic] 🔒 «Control character stays out of the feature file»
  - 📥 **Input:** property: the T4.5 source, with generated text inserted inside the word `fails` of the «Fifth failure» `When` step. A fresh copy exports the plain T4.5 source. The text mixes:
    - C0 control characters from `U+0001` to `U+001F`, except tab, LF, and CR
    - DEL (`U+007F`) and C1 control characters from `U+0080` to `U+009F`
    - bidi controls from `U+202A` to `U+202E` and from `U+2066` to `U+2069`, plus `U+2028` and `U+2029`
    - CSI sequences such as ESC `[2K`, and OSC sequences such as ESC `]0;x` then BEL
  - 🎯 **Expected output:**
    - no line of `beautifact/features/docs-login.feature` holds a character from `U+0000` to `U+001F` other than tab
    - no line of it holds `U+007F`, `U+0080` to `U+009F`, `U+202A` to `U+202E`, `U+2066` to `U+2069`, `U+2028`, or `U+2029`
    - one `When` line in it holds `the user fails once more`
    - it has the same number of lines as the fresh copy's feature file

## 29. «Deep lists and long brackets»

- [x] T29.1 ⚪ [perf] 🔒 «Deeply nested list line still builds»
  - 📥 **Input:** `docs/deep.md` holds `"- ".repeat(50000) + "x"`. `bf build docs/deep.md` runs.
  - 🎯 **Expected output:** within `500 ms`, `beautifact/docs/docs/deep.html` is written and the command exits with code 0

- [x] T29.2 ⚪ [perf] 🔒 «Deeply nested list line still builds»
  - 📥 **Input:** `docs/deep.md` holds `"1. ".repeat(33000) + "x"`. `bf build docs/deep.md` runs.
  - 🎯 **Expected output:** within `500 ms`, `beautifact/docs/docs/deep.html` is written and the command exits with code 0

- [x] T29.3 🔵 [logic] 🔒 «Deeply nested list line still builds»
  - 📥 **Input:** `docs/deep.md` holds `"- ".repeat(40) + "x"`. `bf build docs/deep.md` runs.
  - 🎯 **Expected output:**
    - the deepest list item on the page sits inside exactly `32` nested `ul` elements
    - its text is `- - - - - - - - x`: the 8 markers past level 32 stay text

- [x] T29.4 🔵 [logic] 🔒 «Deeply nested list line still builds»
  - 📥 **Input:** `docs/deep.md` holds `"1. ".repeat(40) + "x"`. `bf build docs/deep.md` runs.
  - 🎯 **Expected output:**
    - the deepest list item on the page sits inside exactly `32` nested `ol` elements
    - its text is `1. 1. 1. 1. 1. 1. 1. 1. x`: the 8 markers past level 32 stay text

- [x] T29.5 ⚪ [perf] 🔒 «Long line builds in time»
  - 📥 **Input:** `docs/long.md` holds the paragraph line `"[".repeat(50000) + "](" + "a".repeat(49997) + "!)"`. `bf build docs/long.md` runs.
  - 🎯 **Expected output:** the build finishes within `500 ms` and writes `beautifact/docs/docs/long.html`

## 30. «Symlinked tool files are not read»

- [x] T30.1 🔵 [logic] 🔒 «Symlinked id registry is not read»
  - 📥 **Input:** the project holds only the shared config. `beautifact/ids.json` is a symlink to `<root>/../ids.json`, which holds `{"ids":{"zz99":{"title":"secret","file":"x","status":"active"}}}`. `bf index` runs.
  - 🎯 **Expected output:**
    - no output line holds `zz99` or `secret`
    - exactly one output line names `beautifact/ids.json`
    - the bytes of the outside `ids.json` are unchanged, and the command exits with code 0

- [x] T30.2 🔵 [logic] 🔒 «Symlinked id registry is not read»
  - 📥 **Input:** `beautifact/ids.json` is a symlink to `<root>/../ids.json`, which holds `{"ids":{"k7m2":{"title":"Old lockout","file":"docs/old.md","status":"removed"}}}`. `bf build docs/login.md` runs. A fresh copy without the link runs it too.
  - 🎯 **Expected output:**
    - «Login lockout» keeps id `k7m2` on the page, and no `fixed:` line names `k7m2`
    - the output has exactly one line more than the fresh copy's, and that line names `beautifact/ids.json`
    - the bytes of the outside `ids.json` are unchanged, and the command exits with code 0

- [x] T30.3 🔵 [logic] 🔒 «Symlinked config is not read»
  - 📥 **Input:**
    - `beautifact/config.json` is a symlink to `<root>/../config.json`, which holds the shared config with `watch` set to `["notes/*.md"]`
    - `docs/login.md` is the §7 source, and `notes/plan.md` holds `## Session timeout` with `<!-- bf:sec x8r5 -->` under it
    - `bf build --all` runs
  - 🎯 **Expected output:**
    - the output is exactly one line, and it names `beautifact/config.json`
    - neither `beautifact/docs/notes/plan.html` nor `beautifact/docs/docs/login.html` is written, and no file under `beautifact/` is created or changed
    - the bytes of the outside `config.json` are unchanged, and the command exits with code 0

- [x] T30.4 🔵 [logic] 🔒 «Symlinked history is not read»
  - 📥 **Input:** in order:
    1. build `docs/login.md`, change `15 min` to `30 min`, and build again
    2. move `beautifact/history/` to `<root>/../victim-history/`, and put a symlink to it in its place
    3. change `30 min` to `45 min`. Then `bf build docs/login.md` runs, and so does `bf diff docs/login.md`, each with every folder listing and file read traced.
  - 🎯 **Expected output:** for each of the two commands:
    - no listing or read of `victim-history/` or a file in it is attempted
    - exactly one output line names `beautifact/history` or a path under it
    - the command exits with code 0

## 31. «Status and symlinked folders»

- [x] T31.1 🔵 [logic] 🔒 «Symlinked pages folder is not read by status»
  - 📥 **Input:** `"mode": "manual"`. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to `docs/plan.md`
    2. move the folder `beautifact/docs/` to `<root>/../victim-pages/`, and put a symlink to it in its place
    3. `bf status` runs with every folder listing and file read traced
  - 🎯 **Expected output:**
    - no listing or read of `victim-pages/` or a file in it is attempted
    - the output is exactly one line, and it names `beautifact/docs` or a path under it
    - the command exits with code 0

- [x] T31.2 🔵 [logic] 🔒 «Symlinked pages folder is not read by status»
  - 📥 **Input:** `"mode": "manual"`. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to `docs/plan.md`
    2. move the whole `beautifact/` folder to `<root>/../victim-tool/`, and put a symlink to it in its place
    3. `bf status` runs with every folder listing and file read traced
  - 🎯 **Expected output:**
    - no listing or read of `victim-tool/` or a file in it is attempted
    - the output is exactly one line
    - no file in the project or in `victim-tool/` is created or changed, and the command exits with code 0

- [x] T31.3 🔵 [logic] «Status goes on after an unreadable page source»
  - 📥 **Input:** `"mode": "manual"`. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to `docs/plan.md`
    2. change the source-path meta tag in `beautifact/docs/docs/login.html` to `docs`, a folder inside the root
    3. `bf status` runs
  - 🎯 **Expected output:**
    - the output lists the `docs/plan.md` page as stale
    - it has exactly one other line, which names `beautifact/docs/docs/login.html` or `docs`
    - the command exits with code 0

## 32. «Invisible characters»

- [x] T32.1 🔵 [logic] 🔒 «Bidi control in a file name is removed»
  - 📥 **Input:** property: generated text from `U+061C`, `U+200E`, `U+200F`, `U+200B` to `U+200D`, and `U+FEFF` is placed in one of two spots:
    - in the T24.5 symlink name, between `a` and `b.md`, with `bf build --all`. The fresh copy names it `docs/ab.md`.
    - inside the word `Notes` of the T1.7 heading, with `bf build docs/login.md`. The fresh copy builds the plain T1.7 source.
  - 🎯 **Expected output:**
    - no line in the output or in `beautifact/build.log` holds any of those characters
    - the output and `beautifact/build.log` have the same number of lines as the fresh copy's
    - for the file name, one output line holds both `docs/a` and `b.md`. For the heading, the missing-hint line holds `Notes`.

## 33. «Bad sources still build»

- [x] T33.1 🔵 [logic] 🔒 «Empty list item in an acceptance block builds»
  - 📥 **Input:**
    - `docs/empty.md` holds exactly `"<!-- bf:ac -->\n-\n"`
    - `docs/login.md` is the §7 source, and `docs/plan.md` holds `## Session timeout` with `<!-- bf:sec x8r5 -->` under it
    - `bf build --all` runs
  - 🎯 **Expected output:**
    - `beautifact/docs/docs/empty.html`, `beautifact/docs/docs/login.html`, and `beautifact/docs/docs/plan.html` are all written
    - the command exits with code 0

- [x] T33.2 🔵 [logic] 🔒 «Huge counts still build»
  - 📥 **Input:** `docs/huge.md` holds `"- a\n" + "\n".repeat(1_000_000) + "  b\n"`. `bf build docs/huge.md` runs.
  - 🎯 **Expected output:** `beautifact/docs/docs/huge.html` is written, and the command exits with code 0

- [x] T33.3 🔵 [logic] 🔒 «Huge counts still build»
  - 📥 **Input:** `docs/huge.md` holds `"#\n".repeat(500_000)`. `bf build docs/huge.md` runs.
  - 🎯 **Expected output:** `beautifact/docs/docs/huge.html` is written, and the command exits with code 0

- [x] T33.4 🔵 [logic] 🔒 «Source that is not a regular file is skipped»
  - 📥 **Input:** `docs/login.md` is the §7 source. `docs/loop.md` is a symlink to `.`, so it points at the folder `docs`. `bf build docs/login.md` runs.
  - 🎯 **Expected output:** `beautifact/docs/docs/login.html` is written, and the command exits with code 0

- [x] T33.5 🔵 [logic] 🔒 «Source that is not a regular file is skipped»
  - 📥 **Input:** the T33.4 project. `bf build --all` runs. A fresh copy without `docs/loop.md` runs it too.
  - 🎯 **Expected output:**
    - the output has exactly one line more than the fresh copy's, and that line names `docs/loop.md`
    - `beautifact/docs/docs/login.html` is written, and `beautifact/docs/docs/loop.html` is not
    - the command exits with code 0

- [x] T33.6 🔵 [logic] 🔒 «Oversized source is skipped»
  - 📥 **Input:** `docs/login.md` is the §7 source. `docs/big.md` is `6,000,000` bytes of lines `a`. `bf build --all` runs. A fresh copy without `docs/big.md` runs it too.
  - 🎯 **Expected output:**
    - the output has exactly one line more than the fresh copy's, and that line names `docs/big.md`
    - `beautifact/docs/docs/login.html` is written, and `beautifact/docs/docs/big.html` is not
    - the command exits with code 0

- [x] T33.7 🔵 [logic] 🔒 «Oversized source is skipped»
  - 📥 **Input:** the T33.6 `docs/big.md`, named directly: `bf build docs/big.md` runs.
  - 🎯 **Expected output:**
    - the output is exactly one line, and it names `docs/big.md`
    - `beautifact/docs/docs/big.html` is not written, and the command exits with code 0

## 34. «Bad tool files»

- [x] T34.1 🔵 [logic] 🔒 «Malformed id registry is ignored»
  - 📥 **Input:** `beautifact/ids.json` holds merge-conflict text (what git leaves when two edits clash), in five lines:
    - `<<<<<<< HEAD`
    - `{"ids":{}}`
    - `=======`
    - `{"ids":{"x8r5":{"title":"Session timeout","file":"docs/a.md","status":"active"}}}`
    - `>>>>>>> main`
    - `bf build docs/login.md` runs. A fresh copy without `beautifact/ids.json` runs it too.
  - 🎯 **Expected output:**
    - `beautifact/docs/docs/login.html` is written
    - the output has exactly one line more than the fresh copy's, and that line names `beautifact/ids.json`
    - the bytes of `beautifact/ids.json` are unchanged, and the command exits with code 0

- [x] T34.2 🔵 [logic] 🔒 «Malformed id registry is ignored»
  - 📥 **Input:** all 3 cases run every time, each with `bf build docs/login.md` next to a fresh copy without `beautifact/ids.json`:
    - `beautifact/ids.json` holds `null`
    - it holds `{"ids":{"k7m2":null}}`, an entry of `null`
    - it holds `{"ids":{}}` padded with spaces to `6,000,000` bytes
  - 🎯 **Expected output:**
    - `beautifact/docs/docs/login.html` is written
    - the output has exactly one line more than the fresh copy's, and that line names `beautifact/ids.json`
    - the bytes of `beautifact/ids.json` are unchanged, and the command exits with code 0

- [x] T34.3 🔵 [logic] 🔒 «Unusable config stops quietly»
  - 📥 **Input:** `docs/login.md` is the §7 source, and `beautifact/config.json` does not exist. `bf build docs/login.md` runs.
  - 🎯 **Expected output:**
    - the output is exactly one line, and it names `beautifact/config.json`
    - no file in the project is created or changed
    - the command exits with code 0

- [x] T34.4 🔵 [logic] 🔒 «Unusable config stops quietly»
  - 📥 **Input:** both cases run every time, with `docs/login.md` as the §7 source and `bf build docs/login.md`:
    - `beautifact/config.json` holds the malformed JSON `{"types": `
    - it holds `{"types": null, "watch": ["docs/*.md"]}`
  - 🎯 **Expected output:**
    - the output is exactly one line, and it names `beautifact/config.json`
    - no file in the project is created or changed, and the config bytes are unchanged
    - the command exits with code 0

- [x] T34.5 🔵 [logic] «Identify keeps the registry when one file is skipped»
  - 📥 **Input:** `docs/login.md` holds the T14.1 source. `docs/loop.md` is a symlink to `.`. `bf identify docs/login.md docs/loop.md` runs.
  - 🎯 **Expected output:**
    - both hints in `docs/login.md` now hold an id, and `beautifact/ids.json` lists both
    - the output is two `wrote:` lines and exactly one line that names `docs/loop.md`
    - the command exits with code 0

## 35. «Mutation gaps»

- [x] T35.1 🔵 [logic] «Citation to an unknown id»
  - 📥 **Input:** in `docs/login.md`, the hint of `t2n8` is `<!-- bf:steps t2n8 >k7m2 ^p9w3 ~zz99 -->`. `p9w3` is the own id of a block in the watched `docs/other.md`. No block has `zz99`. `bf build docs/login.md` runs.
  - 🎯 **Expected output:** exactly one `unknown-id` line, and it names `zz99`. No report line calls `k7m2` or `p9w3` unknown. Exit code 0.

- [x] T35.2 🔵 [logic] 🔒 «Symlinked tool folder is not followed»
  - 📥 **Input:** `docs/a.md` and `docs/b.md` are watched and built once. Then `beautifact/history` is replaced by a symlink to a folder outside the root, and `bf build docs/a.md docs/b.md` runs.
  - 🎯 **Expected output:** both pages are written, and exactly one output line names `beautifact/history`. Nothing is created in the link's target. Exit code 0.

- [x] T35.3 🔵 [logic] «Source that is not a regular file is skipped»
  - 📥 **Input:** `beautifact/docs/docs/a.html` is a folder. `bf build docs/a.md docs/login.md` runs.
  - 🎯 **Expected output:** exactly one line names `docs/a.md`, `beautifact/docs/docs/login.html` is written, and the exit code is 0.

- [x] T35.4 🔵 [logic] «Identify keeps the registry when one file is skipped»
  - 📥 **Input:** `docs/a.md` holds one typed hint with no id and has mode 0444. `docs/login.md` holds the T14.1 source. `identify` runs on `docs/a.md` and `docs/login.md` with `newId: idSource(['h6c4','q1w2','r3t5'])`.
  - 🎯 **Expected output:** exactly one line names `docs/a.md`, and the bytes of `docs/a.md` are unchanged. The hints of `docs/login.md` gain ids, and `beautifact/ids.json` lists them. Exit code 0. (Needs a non-root test run; skip the assertion path only if the process is root.)

- [x] T35.5 🔵 [logic] «Style-only change»
  - 📥 **Input:** `docs/login.md` is built with `k7m2` hinted `.warn`. Only that modifier changes to `.wide`, the file is built again, and the CLI command `bf diff docs/login.md` runs.
  - 🎯 **Expected output:** stdout is exactly `k7m2 style-only`. There is no line for `m4q1` or `t2n8`. Exit code 0.

- [x] T35.6 🔵 [logic] «Edit keeps the hint id»
  - 📥 **Input:** four cases, each starting from a built `docs/login.md` and then built again:
    - only the heading text of `k7m2` changes
    - only one body paragraph of `k7m2` changes
    - only one line of a fence inside `k7m2` changes
    - only one line of the SVG in a diagram block `p9w3` changes
  - 🎯 **Expected output:** in each case, `bf diff docs/login.md` prints `<that id> changed`.

- [x] T35.7 🔵 [logic] «Legend lists every configured type»
  - 📥 **Input:** the shared config. `bf legend` runs through the CLI.
  - 🎯 **Expected output:** exit code 0. The output names `req`, `ac`, `sec`, `steps`, and `diagram`, and includes the line telling the agent to write a type hint on every block and an id only on a block it cites.

- [x] T35.8 🔵 [logic] «Unusable config stops quietly»
  - 📥 **Input:** `beautifact/config.json` does not exist. Each of these runs: `bf identify docs/login.md`, `bf export --feature docs/login.md`, `bf legend`.
  - 🎯 **Expected output:** each prints exactly one line, and it names `beautifact/config.json`. No file is created or changed. Exit code 0.

- [x] T35.9 🔵 [logic] «Typed blocks get ids»
  - 📥 **Input:** `docs/a.md` has one block hinted `k7m2` and two typed hints with no id. The registry is empty. `identify` runs with `newId: idSource(['k7m2','h6c4','h6c4','q1w2'])`.
  - 🎯 **Expected output:** the two new ids are `h6c4` and `q1w2`. The three hint ids in the file are all different.

- [x] T35.10 🔵 [logic] «Duplicate id is replaced only on the page»
  - 📥 **Input:** `beautifact/ids.json` lists `k7m2` as `removed` for `docs/login.md`. The source still has the `k7m2` hint and one typed hint with no id. `identify` runs, then `bf build docs/login.md`.
  - 🎯 **Expected output:** the page block for that hint has an id other than `k7m2`. The registry still lists `k7m2` as `removed`.

- [x] T35.11 🔵 [logic] «One line per block»
  - 📥 **Input:** `docs/index.md` has a heading `### Requirement: Login [lockout](docs/x.md)` hinted `k7m2`, and a `steps` list `t2n8` whose first item is `Write the lock rule`. The registry also holds `p9w3` as `removed`. A build runs, then `bf index`.
  - 🎯 **Expected output:** the lines are exactly `k7m2 Requirement: Login lockout` and `t2n8 Write the lock rule`. No line has `p9w3`.

- [x] T35.12 🔵 [logic] 🔒 «Path outside the root is refused»
  - 📥 **Input:** two cases:
    - `bf diff ../outside.md`
    - `docs/login.md` built once, so only `v0001` exists, then `bf diff docs/login.md --from v0009`
  - 🎯 **Expected output:** each prints exactly one error line and no classification line. No file is changed. Exit code 1.

- [x] T35.13 🔵 [logic] «Acceptance blocks become a feature file»
  - 📥 **Input:** `docs/login.md` has a `req` section `k7m2` with two `ac` blocks, under `#### Scenario: Fifth failure` and `#### Scenario: Second try`, each with Given, When, and Then. `bf export --feature docs/login.md` runs.
  - 🎯 **Expected output:** `beautifact/features/docs-login.feature` is exactly:
    - `Feature: docs-login`
    - a blank line, then `  Scenario: Fifth failure` and its 3 step lines, each indented 4 spaces
    - a blank line, then `  Scenario: Second try` and its 3 step lines
    - there are only 2 `Scenario:` lines

- [x] T35.14 🔵 [logic] 🔒 «Unusable config stops quietly»
  - 📥 **Input:** `bf build docs/login.md` runs once for each config:
    - `types.req` is `5`
    - `types.req.mods` is `"warn"`
    - `types.req.variants.card` is `3`
    - a `card` event has `"name": 1`
    - control: `types.req.variants.card` has `children` and no `events`
  - 🎯 **Expected output:** each bad config prints exactly one line naming `beautifact/config.json`, writes nothing, and exits 0. The control writes the page.

- [x] T35.15 🔵 [logic] 🔒 «Unusable config stops quietly»
  - 📥 **Input:** `watch` holds one of `docs/?.md`, `docs/{a.md`, `docs/a}.md`, `docs/{a{b}.md`, `""`, or a pattern of 257 characters. `bf build docs/login.md` runs for each. Control: a valid pattern of 256 characters.
  - 🎯 **Expected output:** each bad pattern prints one line naming `beautifact/config.json`, writes nothing, and exits 0. The control builds the page.

- [x] T35.16 🔵 [logic] «Pattern is added once»
  - 📥 **Input:** `bf watch add <p>` runs for each bad pattern from T35.15.
  - 🎯 **Expected output:** exactly one line naming the pattern. The bytes of `beautifact/config.json` are unchanged. Exit code 0.

- [x] T35.17 🔵 [logic] «OpenSpec adapter watch list»
  - 📥 **Input:** `watch` is the OpenSpec adapter list. Under `openspec/changes/001-demo/` there are `proposal.md`, `design.md`, `tasks.md`, `notes.md`, `specs/spec.md`, `specs/auth/spec.md`, `specs/auth/deep/spec.md`, and `specs/auth/spec.txt`. `bf build --all` runs.
  - 🎯 **Expected output:** pages exist for exactly the proposal, design, tasks, and the three `spec.md` files. There is none for `notes.md` or `spec.txt`.

- [x] T35.18 🔵 [logic] «Must requirement without a task»
  - 📥 **Input:** must requirement `k7m2` in four cases:
    1. cited only by a `req` hint `^k7m2`
    2. cited by a `steps` hint `>k7m2` in the same file
    3. cited by a `steps` hint in the watched `docs/tasks.md`
    4. cited by nothing, with a config that has no `practice` key
  - 🎯 **Expected output:** cases 1 and 4 each print one `must-task` line naming `k7m2`. Cases 2 and 3 print none. Exit code 0 in all four.

- [x] T35.19 🔵 [logic] «A rule left out of the list does not run»
  - 📥 **Input:** a `steps` block `t2n8` with no «done when» text, built with `practice: ["task-done-when"]` and then with `practice: ["must-task"]`. Control: `t2n8` says «Done when: the lock rule ships», built with `["task-done-when"]`.
  - 🎯 **Expected output:** the first build prints one `task-done-when` line naming `t2n8`. The second build and the control print none.

- [x] T35.20 🔵 [logic] «Rebuild keeps the previous pair»
  - 📥 **Input:** `docs/login.md` is built with source A, then B, then C.
  - 🎯 **Expected output:** `beautifact/history/docs/login.md/` holds versions whose sources are A and B (and C), each with its `.html` page.

- [x] T35.21 🔵 [logic] «Symlinked history is not read»
  - 📥 **Input:** `docs/login.md` is built once, `beautifact/history/docs/login.md/v0001.md` is replaced by a folder, and the source is edited. `bf build docs/login.md` runs, then `bf diff docs/login.md`.
  - 🎯 **Expected output:** the page is written. Each command prints exactly one warning line naming `v0001.md` and exits 0.

- [x] T35.22 🔵 [logic] «Duplicate id is replaced only on the page»
  - 📥 **Input:** three cases:
    1. `docs/a.md` has three blocks hinted `k7m2` and two hinted `x8r5`; it is built twice
    2. watched `docs/b.md` owns `k7m2` and is built, then `docs/a.md`, which also uses `k7m2`, is built
    3. `assignIds` runs with `newId` returning `x8r5` (registered), `p9w3` (owned by another file), `m4q1` (in the file), then `q1w2`
  - 🎯 **Expected output:**
    - case 1: the first `k7m2` and the first `x8r5` are kept, the three replacements differ from each other and from every other id, the registry lists them `active`, and the second build gives the same ids
    - case 2: `docs/a.md`'s page does not use `k7m2`, and `docs/b.md` keeps it
    - case 3: the replacement is `q1w2`

- [x] T35.23 🔵 [logic] 🔒 «Malformed id registry is ignored»
  - 📥 **Input:** `bf build docs/login.md` runs once for each registry, next to a fresh copy:
    - `"abc"`
    - an entry with `"title": 1`
    - an entry with `"status": "gone"`
    - one valid entry and one invalid entry
    - `"replacements": {"a#k7m2#1": 5}`
    - a valid entry with an extra field that makes the JSON nest 65 levels
    - controls: the same entry nesting exactly 64 levels, and a valid registry with no `replacements` key
  - 🎯 **Expected output:** each bad registry gives exactly one line more than the fresh copy, naming `beautifact/ids.json`, and its bytes stay unchanged. The controls add no line. Exit code 0.

- [x] T35.24 🔵 [logic] «Given When two Then and But»
  - 📥 **Input:** a hinted `ac` section `#### Scenario: Fifth failure` with the items Given, When, Then (with a second indented paragraph), Then, and But, plus a plain item `note`.
  - 🎯 **Expected output:** the block's text, with spaces collapsed, is the heading text followed by each item's text exactly once, in source order. The `note` item is shown. No other text appears.

- [x] T35.25 🔵 [logic] «Hint above another element types it»
  - 📥 **Input:** in `docs/a.md`:
    - a `steps` block `t2n8`: a list of two items with blank lines between them, each item holding two paragraphs
    - a fence with no language
    - an untyped paragraph of two lines, `line one` then `line two`
  - 🎯 **Expected output:** block `t2n8` holds both items, and its text equals the source words. The `<code>` element has no attribute. The paragraph reads «line one line two», with a space or line break between the two lines. No text appears that is not in the source.

- [x] T35.26 🔵 [logic] «Allowed modifier becomes a class»
  - 📥 **Input:** `<!-- bf:req.warn k7m2 -->` under a heading, a `<!-- bf:sec x8r5 -->` paragraph, and one untyped paragraph and list.
  - 🎯 **Expected output:** the class attribute of `k7m2` is exactly `card warn`. `x8r5`, the untyped paragraph, and the untyped list have no class attribute.

- [x] T35.27 🔵 [logic] «Config drives the page»
  - 📥 **Input:** `<!-- bf:req.zzzzzz k7m2 -->`, then `bf build`.
  - 🎯 **Expected output:** the class of `k7m2` is exactly `card`. There is exactly one `E-unknown-modifier` line naming `zzzzzz`, and no `fixed:` line.

- [x] T35.28 🔵 [logic] «Half pair is not guessed»
  - 📥 **Input:** `<!-- bf:req/card|click:openModal k7m2 -->` and `<!-- bf:req/card|hover:openModal x8r5 -->`.
  - 🎯 **Expected output:** `k7m2` has `data-on="click"` and `data-call="button.open"`. `x8r5` has no `data-on`, and one report line names `openModal`.

- [x] T35.29 🔵 [logic] «Depends and mentions»
  - 📥 **Input:** `<!-- bf:steps ^k7m2 ^x8r5 ~m4q1 -->` above a list, with no id.
  - 🎯 **Expected output:** `data-depends="k7m2 x8r5"` and `data-mentions="m4q1"`, with no visible sentence.

- [x] T35.30 🔵 [logic] «Routes ids and references»
  - 📥 **Input:** two top-level `<!-- bf:sec -->` paragraphs with no id.
  - 🎯 **Expected output:** each has a non-empty `data-route`, and the two values differ.

- [x] T35.31 🔵 [logic] «Untyped block is reported»
  - 📥 **Input:** `<!-- bf:widget -->` above a paragraph. `bf build` runs.
  - 🎯 **Expected output:** the page is written, the paragraph is untyped, one line names `widget`, and the exit code is 0.

- [x] T35.32 🔵 [logic] «Dangling hint is reported»
  - 📥 **Input:** `<!-- bf:sec -->` on one line, `<!-- bf:sec x8r5 -->` on the next, then a paragraph.
  - 🎯 **Expected output:** the page is written. One dangling line is printed for the first hint. The paragraph is block `x8r5`. Exit code 0.

- [x] T35.33 🔵 [logic] «Hint above another element types it»
  - 📥 **Input:** three cases:
    1. `### Requirement: Login lockout`, a blank line, `<!-- bf:sec x8r5 -->`, then a paragraph
    2. `Intro line.` with `<!-- bf:sec x8r5 -->` on the very next line, then `Typed text.`
    3. `Intro line.` with `### Requirement: Login lockout` on the very next line, and `<!-- bf:req k7m2 -->` under it
  - 🎯 **Expected output:**
    - case 1: the heading is untyped and reported as missing a hint, and the paragraph is block `x8r5`
    - case 2: `x8r5` holds «Typed text.», and no hint text shows
    - case 3: the heading is block `k7m2`

- [x] T35.34 🔵 [logic] «Hint above a heading is ignored»
  - 📥 **Input:** `### Requirement: A` with `<!-- bf:req k7m2 -->` under it, a paragraph, `<!-- bf:req x8r5 -->`, a blank line, then `### Requirement: B` with no hint under it.
  - 🎯 **Expected output:** `k7m2` does not contain «Requirement: B». B is untyped and reported as missing a hint. There is no block `x8r5`.

- [x] T35.35 🔵 [logic] 🔒 «Fenced hint is not a hint»
  - 📥 **Input:** a fence opened with four backticks, holding a three-backtick line, a `~~~` line, and `<!-- bf:sec x8r5 -->`, then closed with four backticks.
  - 🎯 **Expected output:** the hint line shows as text inside the code. There is no block `x8r5`.

- [x] T35.36 🔵 [logic] «Diagram source is copied»
  - 📥 **Input:** four cases:
    1. a diagram block holding an indented SVG of several lines with one blank line inside
    2. the same, followed by a blank line and a `<!-- bf:sec x8r5 -->` paragraph
    3. a diagram holding `<div>x</div>`, then a blank line, then a typed paragraph `x8r5`
    4. an unclosed `<svg>` at the end of the file
  - 🎯 **Expected output:**
    - case 1: the block text equals the fragment byte for byte
    - cases 2 and 3: `x8r5` is its own block, outside the diagram
    - case 4: the page is written and the exit code is 0

- [x] T35.37 🔵 [logic] «Only hints change»
  - 📥 **Input:** `- text` followed by `  <!-- bf:sec -->` and `  para` inside the item, plus the same inside a `10. ` ordered item. `identify` runs with `newId: idSource(['h6c4','q1w2'])`.
  - 🎯 **Expected output:** each of those hints becomes `<!-- bf:sec <id> -->` at its original indent. Every other byte is identical.

- [x] T35.38 🔵 [logic] «Protocol-relative link stays text»
  - 📥 **Input:** `[a](//h/one)[b](//h/two)` on one line.
  - 🎯 **Expected output:** exactly two warning lines, with labels exactly `//h/one` and `//h/two`.

- [x] T35.39 🔵 [logic] 🔒 «Protocol-relative link stays text»
  - 📥 **Input:** `[x](javascript:alert(1))`, `[y](data:text/html,hi)`, `[w](https://example.com/p)`, `[r](docs/b.md)`, and `[h](#k7m2)`.
  - 🎯 **Expected output:** `x` and `y` are text with no href. `w`, `r`, and `h` are each one `<a>` whose href is exactly `https://example.com/p`, `docs/b.md`, or `#k7m2`, with the label as its text.

## 36. «Mutation gaps, second run»

- [x] T36.1 🔵 [logic] «One line per block»
  - 📥 **Input:** the heading `### Requirement: Not [c] but [a](x.md) and [b](y.md)` with `<!-- bf:req k7m2 -->` under it. A build runs, then `bf index`.
  - 🎯 **Expected output:** the line `k7m2 Requirement: Not [c] but a and b`.

- [x] T36.2 🔵 [logic] «Pattern is added once»
  - 📥 **Input:** `bf watch add {docs,notes}/*.md`, then `bf build --all` with `docs/a.md` and `notes/b.md`. Separately, `bf watch add docs/a}{b}.md`.
  - 🎯 **Expected output:**
    - the first prints one `watching:` line, the config lists the pattern, and both pages are built
    - the second prints one line naming the pattern, the config bytes are unchanged, and the exit code is 0

- [x] T36.3 🔵 [logic] «OpenSpec adapter watch list»
  - 📥 **Input:** the files from T35.17, plus `openspec/changes/001-demo/notes/spec.md`, `openspec/changes/001-demo/specs/xspec.md`, and `other/specs/auth/spec.md`. `bf build --all` runs.
  - 🎯 **Expected output:** pages exist for exactly the six files T35.17 expects. There is none for the three new files.

- [x] T36.4 🔵 [logic] «Edit keeps the hint id»
  - 📥 **Input:** watched `docs/b.md` with a block `k7m2` is built. Then the block moves into watched `docs/a.md`, and `docs/b.md` is saved without it. `bf build docs/a.md` runs.
  - 🎯 **Expected output:** the page of `docs/a.md` gives that block the id `k7m2`, and no `fixed:` line is printed.

- [x] T36.5 🔵 [logic] 🔒 «Malformed id registry is ignored»
  - 📥 **Input:** `beautifact/ids.json` is `{"ids":{"k7m2":{"title":"Login lockout","file":1,"status":"active"}}}`. `bf build docs/login.md` runs, next to a fresh copy.
  - 🎯 **Expected output:** exactly one line more than the fresh copy, naming `beautifact/ids.json`. The registry bytes are unchanged. Exit code 0.

- [x] T36.6 🔵 [logic] «Hint under a heading types the section»
  - 📥 **Input:** `## 1. Slice one` with `<!-- bf:steps t2n8 -->` under it, then the list `1. Add lockout counter` and `2. Add tests`.
  - 🎯 **Expected output:** with spaces collapsed, the text of block `t2n8` is exactly «1. Slice one Add lockout counter Add tests».

- [x] T36.7 🔵 [logic] 🔒 «Fenced hint is not a hint»
  - 📥 **Input:** a fence opened with four backticks, holding a `~~~~` line and then `<!-- bf:sec x8r5 -->`, closed with four backticks.
  - 🎯 **Expected output:** the hint line shows as text in the code. There is no block `x8r5`.

- [x] T36.8 🔵 [logic] «Only hints change»
  - 📥 **Input:** `- <!-- bf:sec -->` followed by `  para`, and `10. <!-- bf:sec -->` followed by `    para`. `identify` runs with `newId: idSource(['h6c4','q1w2'])`.
  - 🎯 **Expected output:** each hint becomes `<!-- bf:sec <id> -->` in place. Every other byte is identical.

- [x] T36.9 🔵 [logic] «Protocol-relative link stays text»
  - 📥 **Input:** the paragraph `See [w](https://example.com/p) now.`
  - 🎯 **Expected output:** the paragraph's text is exactly «See w now.», with one `<a>` linking to `https://example.com/p`.

- [x] T36.10 🔵 [logic] 🔒 «Huge counts still build»
  - 📥 **Input:** `docs/a.md` is `"<!-- bf:sec -->\nx\n".repeat(200_000)`. `bf identify docs/a.md` runs.
  - 🎯 **Expected output:** 200,000 `wrote:` lines, no line naming an error for `docs/a.md`, every hint in the file holds an id, exit code 0. (Put this test alone in its own file, `tests/parser/huge-identify.test.ts`, with an explicit timeout; mutation runs leave that file out.)

## 37. «Audit gaps and command line»

- [x] T37.1 🔵 [logic] 🔒 «Only hints change»
  - 📥 **Input:** `docs/a.md` holds `<!-- bf:sec -->`, LF, then a line of `x`, the bytes `FF FE`, and LF. Those two bytes are not valid UTF-8. `identify` runs on `docs/a.md` with `newId: idSource(['h6c4'])`.
  - 🎯 **Expected output:**
    - the file bytes equal the original, with the hint line replaced by `<!-- bf:sec h6c4 -->`
    - `FF FE` is still there, and the file holds no `EF BF BD` (the replacement character)
    - the output is exactly one `wrote:` line, and the command exits with code 0

- [x] T37.2 🔵 [logic] 🔒 «Symlinked page is not read by status»
  - 📥 **Input:** `"mode": "manual"`. Two cases, each in a fresh project:
    1. build `docs/login.md` and append a line to it. Move `beautifact/docs/docs/login.html` to `<root>/../victim.html`, and put a symlink to it in its place.
    2. the same, but the page moves to `notes/login.html`, inside the root, and the symlink points there
    - `bf status` runs with every file read traced. `docs/login.md` is the only page.
  - 🎯 **Expected output:**
    - no read of `victim.html` or `notes/login.html` is attempted
    - the output is exactly one line, a warning that names `beautifact/docs/docs/login.html`
    - it does not list the `docs/login.md` page as stale, and the command exits with code 0

- [x] T37.3 🔵 [logic] 🔒 «Symlinked page is not read by status»
  - 📥 **Input:** `"mode": "manual"`. In order:
    1. build `docs/login.md`, then append a line to it
    2. move the folder `beautifact/docs/docs/` to `<root>/../victim-dir/`, and put a symlink to it in its place
    3. `bf status` runs with every folder listing and file read traced. No other page exists.
  - 🎯 **Expected output:**
    - no listing or read of `victim-dir/` or a file in it is attempted
    - the output is exactly one line, a warning that names `beautifact/docs/docs`
    - the command exits with code 0

- [x] T37.4 🔵 [logic] 🔒 «Path outside the root is refused»
  - 📥 **Input:** `docs/login.md` was built twice, so `beautifact/history/` holds `v0001`. Three runs, each with every file read traced:
    - `bf diff docs/login.md --from v0001/../../x`
    - `bf diff docs/login.md --from v00012`
    - `bf diff docs/login.md --from xv0001`
  - 🎯 **Expected output:** for each run:
    - the error stream is exactly one line, an error, and the standard output is empty
    - there is no added, changed, removed, or style-only result
    - no file under `beautifact/history/` or outside `<root>` is read
    - no file is created or changed, and the command exits with code 1

- [x] T37.5 🔵 [logic] «Edit keeps the hint id»
  - 📥 **Input:** rebuilds leave three versions of `docs/login.md` in `beautifact/history/`:
    - `v0001`: the §7 source, plus `## Session timeout` with `<!-- bf:sec x8r5 -->` under it
    - `v0002`: the §7 source alone
    - `v0003`: `v0002` with `15 min` changed to `30 min`
    - The source equals `v0003`. `bf diff docs/login.md` runs, with no `--from`.
  - 🎯 **Expected output:** the output has the line `k7m2 changed` and no line that names `x8r5`, so the diff compared with `v0002`. Exit code 0.

- [x] T37.6 🔵 [logic] «Half pair is not guessed»
  - 📥 **Input:** `### Requirement: Login lockout` with one of these under it, one build each:
    - `<!-- bf:req/tile k7m2 -->`
    - `<!-- bf:req/tile k7m2|openModal -->`
    - `tile` is not a variant of `req`. Its only variant is `card`. `bf build docs/login.md` runs.
  - 🎯 **Expected output:** for each case:
    - exactly one report line names both `tile` and `req`
    - block `k7m2` has no `data-on` and no `data-call`
    - `beautifact/docs/docs/login.html` is written, and the command exits with code 0

- [x] T37.7 🔵 [logic] «Typed blocks get ids»
  - 📥 **Input:** `docs/login.md` holds `## Login` with `<!-- bf:sec k7m2 -->` under it, then `## Session timeout` with `<!-- bf:sec -->` under it. `beautifact/ids.json` does not list `k7m2`. `identify` runs with `newId: idSource(['k7m2','p9w3'])`.
  - 🎯 **Expected output:**
    - the second hint becomes `<!-- bf:sec p9w3 -->`, and the first is unchanged
    - the output is exactly one `wrote:` line, and it names `p9w3`
    - `beautifact/ids.json` lists `k7m2` and `p9w3`

- [x] T37.8 🔵 [logic] «Duplicate id is replaced only on the page»
  - 📥 **Input:** in order:
    1. `docs/b.md` has «Login» and «Sign up», both hinted `<!-- bf:sec m4q1 -->`. It is built. The page id of «Sign up» is R.
    2. `docs/a.md` has «Login lockout» and «Session timeout», both hinted `<!-- bf:req k7m2 -->`. It is built.
    3. the «Session timeout» hint is fixed to `<!-- bf:req x8r5 -->`, and `docs/a.md` is built again
  - 🎯 **Expected output:**
    - the `docs/a.md` page gives «Session timeout» the id `x8r5`, and the last build prints no `fixed:` line
    - `beautifact/ids.json` holds no replacement for `docs/a.md`
    - a rebuild of `docs/b.md` still gives «Sign up» the id R

- [x] T37.9 🔵 [logic] 🔒 «Escape sequence in a heading is removed»
  - 📥 **Input:** the T1.7 source, with the `## Notes` heading written three ways, one build each:
    1. `## Notes`, ESC, `]0;x`, ESC, `\`, ` after`: an OSC sequence closed by ESC `\`
    2. `## Notes`, ESC, `[0 q`, ` after`: a CSI sequence with a space before its final `q`
    3. `## before`, ESC, `[31` at the end of the line: a CSI sequence that never ends
    - `bf build docs/login.md` runs.
  - 🎯 **Expected output:** for each case:
    - the missing-hint line in the output and in `beautifact/build.log` holds no ESC
    - it still holds `after` in cases 1 and 2, and `before` in case 3
    - in case 1 it holds no `]0;`, and in case 2 no `[0 q`

- [x] T37.10 🔵 [logic] «Hint under a heading includes the heading»
  - 📥 **Input:** `## Login ##` with `<!-- bf:sec m4q1 -->` under it, then `## C# ##` with `<!-- bf:sec x8r5 -->` under it. `bf build docs/login.md` runs.
  - 🎯 **Expected output:** the heading in block `m4q1` reads exactly «Login», and the heading in block `x8r5` reads exactly «C#».

- [x] T37.11 🔵 [logic] «Unknown verb prints the usage line»
  - 📥 **Input:** two runs: `bf nope`, then `bf` with no verb.
  - 🎯 **Expected output:** for each run:
    - the error stream holds the usage line, the one that holds `diff <file> [--from <version>]`
    - the standard output is empty
    - the command exits with code 1

- [x] T37.12 🔵 [logic] «Diff takes its version only through the flag»
  - 📥 **Input:** build `docs/login.md`, change `15 min` to `30 min`, and build again, so `v0001` exists and differs in block `k7m2`. Then `bf diff docs/login.md v0001` runs.
  - 🎯 **Expected output:**
    - the error stream holds the usage line
    - the standard output is empty, so no line names `k7m2`
    - the command exits with code 1

- [x] T37.13 🔵 [logic] «Usage line names the from flag»
  - 📥 **Input:** the usage lines printed by `bf nope`, by `bf` with no verb, and by `bf diff docs/login.md v0001`.
  - 🎯 **Expected output:** the three lines are identical, and each holds `diff <file> [--from <version>]`.

- [x] T37.14 🔵 [logic] «Usage line names the from flag»
  - 📥 **Input:** the usage line printed by `bf nope`.
  - 🎯 **Expected output:** it names every slice 2 verb and flag: `build`, `identify`, `watch add`, `status`, `legend`, `index`, `diff`, `export`, `--all`, `--from`, and `--feature`.

- [x] T37.15 🔵 [logic] «Warnings go to the standard output»
  - 📥 **Input:** the T7.4 source: the §7 source plus `See [x](//host/path).` inside block `k7m2`. `bf build docs/login.md` runs.
  - 🎯 **Expected output:**
    - the warning line that names `//host/path` is on the standard output
    - the error stream is empty, and the command exits with code 0

- [x] T37.16 🔵 [logic] «Path outside the root is refused»
  - 📥 **Input:** `<root>/../outside.md` holds the §7 source. `bf build ../outside.md` runs from `<root>`.
  - 🎯 **Expected output:** the error stream is exactly one line, an error. The standard output is empty. Exit code 1.

- [x] T37.17 🔵 [logic] «Page whose source was deleted is listed»
  - 📥 **Input:** `"mode": "manual"`. Build `docs/login.md` and `docs/plan.md`, then delete `docs/plan.md`. `bf status` runs.
  - 🎯 **Expected output:**
    - the output is exactly one line. It starts with `orphan:` and names `beautifact/docs/docs/plan.html`.
    - that line is on the standard output, and the command exits with code 0

- [x] T37.18 🔵 [logic] «Two sources with the same feature file name»
  - 📥 **Input:** `watch` is `["docs/*.md", "docs/a/*.md"]`.
    - `docs/a-b.md` holds `#### Scenario: Fifth failure` with `<!-- bf:ac p9w3 -->` and the T4.1 Given, When, and first Then items
    - `docs/a/b.md` holds `#### Scenario: Lock expires` with `<!-- bf:ac r6v1 -->` and the T4.5 «Lock expires» items
    - `bf export --feature docs/a-b.md` runs, then `bf export --feature docs/a/b.md`
  - 🎯 **Expected output:**
    - `beautifact/features/docs-a-b.feature` keeps the bytes of the first export. It holds «Fifth failure» and not «Lock expires».
    - the second export prints exactly one line, on the standard output, and it names both `docs/a-b.md` and `docs/a/b.md`
    - the command exits with code 0

- [x] T37.19 🔵 [logic] «Two sources with the same feature file name»
  - 📥 **Input:** control: only `docs/a-b.md` from T37.18 is exported. Its When step then changes to `**When** the user fails twice more`, and it is exported again.
  - 🎯 **Expected output:** `beautifact/features/docs-a-b.feature` now holds `the user fails twice more`. Exit code 0.

- [x] T37.20 🔵 [logic] «Legend lists what each type accepts»
  - 📥 **Input:** the shared config plus two test types:
    - `note`, tag `aside`, with `"mods": ["pinned"]`, one variant `boxed` with no events, and `"fields": ["owner"]`
    - `tip`, tag `aside`, with no modifier, variant, or field
    - `bf legend` runs.
  - 🎯 **Expected output:**
    - the line that names `note` also names `pinned`, `boxed`, and `owner`
    - the line that names `tip` names none of them
    - the command exits with code 0

## 38. «Diff defaults, owner record, and paths»

- [x] T38.1 🔵 [logic] «Diff with no --from after an edit»
  - 📥 **Input:** rebuilds leave two versions of `docs/login.md` in `beautifact/history/`:
    - `v0001`: the §7 source, plus `## Session timeout` with `<!-- bf:sec x8r5 -->` under it
    - `v0002`: the §7 source alone
    - The source is then edited with no rebuild: `15 min` becomes `30 min`. `bf diff docs/login.md` runs, with no `--from`.
  - 🎯 **Expected output:**
    - the standard output is exactly `k7m2 changed`
    - no line names `x8r5`, so the diff compared with `v0002`, not `v0001`
    - the command exits with code 0

- [x] T38.2 🔵 [logic] «Diff with one version»
  - 📥 **Input:** `docs/login.md` is built once, so `beautifact/history/` holds only `v0001`. The source is not changed. `bf diff docs/login.md` runs, with no `--from`.
  - 🎯 **Expected output:**
    - no output line names `m4q1`, `k7m2`, or `t2n8`
    - no output line holds `added`, `changed`, `removed`, or `style-only`
    - the error stream is empty, and the command exits with code 0

- [x] T38.3 🔵 [logic] «Diff with one version»
  - 📥 **Input:** the T38.2 project, but the source is edited after the build: `15 min` becomes `30 min`. `bf diff docs/login.md` runs, with no `--from`.
  - 🎯 **Expected output:**
    - the standard output is exactly `k7m2 changed`, so `m4q1` and `t2n8` are not shown as added
    - the command exits with code 0

- [x] T38.4 🔵 [logic] 🔒 «Backslash path cannot skip the symlink check»
  - 📥 **Input:**
    - `watch` is `["docs/*.md", "*.md"]`, and `docs/login.md` is the §7 source
    - the root holds a file named `n\..\L\x.md`. The backslashes are part of its name.
    - that file holds `## Notes` with `<!-- bf:sec x8r5 -->` under it, then `Open items`
    - `beautifact/docs/L` is a symlink to the empty folder `<root>/../outside/`
    - `bf build --all` runs
  - 🎯 **Expected output:**
    - `outside/` is still empty, and no file outside `<root>` is created or changed
    - `beautifact/docs/L` is still a symlink to `outside/`
    - exactly one output line names `n\..\L\x.md`
    - `beautifact/docs/docs/login.html` is written

- [x] T38.5 🔵 [logic] 🔒 «Backslash path cannot skip the symlink check»
  - 📥 **Input:** the T38.4 project. `bf build` runs with `n\..\L\x.md` as its one file argument.
  - 🎯 **Expected output:**
    - the error stream is exactly one line, an error, and the standard output is empty
    - `outside/` is still empty, and no page is written for that file
    - the command exits with code 1

- [x] T38.6 🔵 [logic] 🔒 «Symlinked feature owner record is not read»
  - 📥 **Input:** the T37.18 `watch`, `docs/a-b.md`, and `docs/a/b.md`. In order:
    1. `bf export --feature docs/a-b.md` runs, so `beautifact/feature-sources.json` records `docs/a-b.md`
    2. that record moves to `<root>/../owners.json`, and a symlink to it takes its place
    3. `bf export --feature docs/a/b.md` runs with every file read traced
  - 🎯 **Expected output:**
    - no read of `owners.json` is attempted
    - no output line names both `docs/a-b.md` and `docs/a/b.md`
    - exactly one output line names `beautifact/feature-sources.json`, a warning
    - `beautifact/features/docs-a-b.feature` now holds «Lock expires»
    - the bytes of `owners.json` are unchanged, and the command exits with code 0

- [x] T38.7 🔵 [logic] 🔒 «Two sources with the same feature file name»
  - 📥 **Input:** steps 1 and 3 of T38.6, with no symlink. Between them, `beautifact/feature-sources.json` is padded at its end with spaces to `6,000,000` bytes. It is still valid JSON, but over 5 MB.
  - 🎯 **Expected output:**
    - no output line names both `docs/a-b.md` and `docs/a/b.md`
    - exactly one output line names `beautifact/feature-sources.json`
    - `beautifact/features/docs-a-b.feature` now holds «Lock expires», and the command exits with code 0

- [x] T38.8 🔵 [logic] 🔒 «Two sources with the same feature file name»
  - 📥 **Input:** steps 1 and 3 of T38.6, with no symlink. Between them, the record R that step 1 wrote is replaced. All 3 cases run every time, each in a fresh project:
    - R followed by `x`, which is not valid JSON
    - R with one more key `zz` whose value is the number `1`
    - `["docs/a-b.md"]`, an array, not an object
  - 🎯 **Expected output:** for each case:
    - no output line names both `docs/a-b.md` and `docs/a/b.md`
    - exactly one output line names `beautifact/feature-sources.json`
    - `beautifact/features/docs-a-b.feature` now holds «Lock expires», and the command exits with code 0

- [x] T38.9 🔵 [logic] 🔒 «Two sources with the same feature file name»
  - 📥 **Input:** the T37.18 `watch`, `docs/a-b.md`, and `docs/a/b.md`. In order:
    1. `beautifact/features/docs-a-b.feature` is a symlink to `<root>/../victim.feature`, which holds `keep`
    2. `bf export --feature docs/a-b.md` runs, so its feature write is skipped
    3. the symlink is deleted. `bf export --feature docs/a/b.md` runs.
  - 🎯 **Expected output:**
    - step 2 prints exactly one line that names `beautifact/features/docs-a-b.feature`, and `victim.feature` still holds `keep`
    - after step 2, `beautifact/feature-sources.json` does not exist or does not hold the text `docs/a-b.md`
    - step 3 prints no line that names both `docs/a-b.md` and `docs/a/b.md`
    - `beautifact/features/docs-a-b.feature` is a regular file that holds «Lock expires»
    - both commands exit with code 0

- [x] T38.10 🔵 [logic] «Symlinked history is not read»
  - 📥 **Input:** `docs/login.md` is built once, so only `v0001` exists. In order:
    1. `beautifact/history/docs/login.md/v0001.md` is replaced by a regular file of `6,000,000` bytes: the §7 source, then spaces
    2. the source is edited: `15 min` becomes `30 min`
    3. `bf diff docs/login.md` runs
  - 🎯 **Expected output:**
    - exactly one output line names `v0001.md`, a warning
    - the error stream is empty, and the command exits with code 0

- [x] T38.11 🔵 [logic] «Unknown verb prints the usage line»
  - 📥 **Input:** the shared config. Three runs, each in a fresh project: `bf watch remove notes/*.md`, `bf watch ADD notes/*.md`, and `bf watch adds notes/*.md`.
  - 🎯 **Expected output:** for each run:
    - the error stream holds the usage line, the one that holds `diff <file> [--from <version>]`
    - the standard output is empty, so there is no `watching:` line
    - the bytes of `beautifact/config.json` are unchanged, and no other file is created
    - the command exits with code 1

## 39. «Dot segments in paths»

- [x] T39.1 🔵 [logic] 🔒 «Absolute path with a dot segment is refused»
  - 📥 **Input:** `docs/login.md` is the §7 source, and `<root>/a/` is an empty folder. `bf build <root>/a/../docs/login.md` runs, with the absolute path.
  - 🎯 **Expected output:**
    - the error stream is exactly one line, an error, and the standard output is empty
    - no file is created or changed, so `beautifact/` gets no page, no history version, no `build.log`, and no `ids.json`
    - the command exits with code 1

- [x] T39.2 🔵 [logic] 🔒 «Absolute path with a dot segment is refused»
  - 📥 **Input:** `docs/login.md` is the T14.1 source, whose blocks have no ids. `<root>/a/` is an empty folder. `bf identify <root>/a/../docs/login.md` runs.
  - 🎯 **Expected output:**
    - the error stream is exactly one line, an error, and no `wrote:` line is printed
    - the bytes of `docs/login.md` are unchanged, and `beautifact/ids.json` is not created
    - the command exits with code 1

- [x] T39.3 🔵 [logic] 🔒 «Absolute path with a dot segment is refused»
  - 📥 **Input:** `docs/login.md` is built, `15 min` becomes `30 min`, and it is built again, so `beautifact/history/` holds `v0001` and `v0002`. `<root>/a/` is an empty folder. `bf diff <root>/a/../docs/login.md` runs.
  - 🎯 **Expected output:**
    - the error stream is exactly one line, an error
    - no output line holds `added`, `changed`, `removed`, or `style-only`
    - no file is created or changed, and the command exits with code 1

- [x] T39.4 🔵 [logic] 🔒 «Absolute path with a dot segment is refused»
  - 📥 **Input:** `docs/login.md` is the T4.5 source. `<root>/a/` is an empty folder. `bf export --feature <root>/a/../docs/login.md` runs.
  - 🎯 **Expected output:**
    - the error stream is exactly one line, an error
    - no `.feature` file exists under `beautifact/`, and `beautifact/feature-sources.json` is not created
    - no other file is created or changed, and the command exits with code 1

- [x] T39.5 🔵 [logic] 🔒 «Absolute path with a dot segment is refused»
  - 📥 **Input:** property: `docs/login.md` is the §7 source, and `<root>/a/` is an empty folder. Generated absolute paths that name it through a `.` or `..` segment, such as:
    - `<root>/./docs/login.md` and `<root>/docs/./login.md`
    - `<root>/docs/../docs/login.md` and `<root>/a/../docs/login.md`
    - `<root>/a\..\docs\login.md`, where the backslashes count as separators
    - Each path is given to `bf build`, `bf identify`, `bf diff`, and `bf export --feature`.
  - 🎯 **Expected output:** for each run:
    - the error stream is exactly one line, an error
    - no file is created or changed
    - the command exits with code 1

- [x] T39.6 🔵 [logic] 🔒 «Absolute path with a dot segment is refused»
  - 📥 **Input:** the T38.4 project. `bf build <root>/n\..\L\x.md` runs, with that absolute path as its one file argument.
  - 🎯 **Expected output:**
    - the error stream is exactly one line, an error, and the standard output is empty
    - `outside/` is still empty, and no page is written for that file
    - the command exits with code 1

- [x] T39.7 🔵 [logic] 🔒 «Backslash path cannot skip the symlink check»
  - 📥 **Input:** the T38.4 project. `bf build --all` runs. A fresh copy without `n\..\L\x.md` runs it too.
  - 🎯 **Expected output:**
    - the standard output has exactly one line more than the fresh copy's, and that line is a warning that names `n\..\L\x.md`
    - the error stream is empty
    - `beautifact/docs/docs/login.html` is written, and `outside/` is still empty
    - the command exits with code 0

- [x] T39.8 🔵 [logic] 🔒 «Stored page source with a backslash dot segment is not checked»
  - 📥 **Input:** `"mode": "manual"`, and `<root>/../outside.md` exists. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to `docs/plan.md`
    2. change the source-path meta tag in `beautifact/docs/docs/login.html` to `<root>/a\..\..\outside.md`, with `<root>` as the absolute root
    3. `bf status` runs with every file system call traced: reads, stats, existence checks, and real-path lookups
  - 🎯 **Expected output:**
    - no traced call names a path that holds `outside.md`, in either form
    - the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`
    - the command exits with code 0

- [x] T39.9 🔵 [logic] 🔒 «Stored page source with a backslash dot segment is not checked»
  - 📥 **Input:** `"mode": "manual"`, and `<root>/a/` is an empty folder. In order:
    1. build `docs/login.md` and `docs/plan.md`, then append a line to both sources
    2. change the source-path meta tag in `beautifact/docs/docs/login.html` to a path that resolves to `docs/login.md`. Both cases run, each in a fresh project:
       - `a\..\docs\login.md`, relative with backslashes
       - `<root>/a/../docs/login.md`, absolute with forward slashes
    3. `bf status` runs with every file read traced
  - 🎯 **Expected output:** for each case:
    - no read of `docs/login.md` is attempted
    - the output lists the `docs/plan.md` page as stale and has exactly one other line, which names `beautifact/docs/docs/login.html`
    - it does not list the `docs/login.md` page as stale
    - the command exits with code 0

## 40. «Mutation gaps, third run»

- [x] T40.1 🔵 [logic] «Escape sequence in a heading is removed»
  - 📥 **Input:** the T1.7 source with the untyped `## Notes` heading written six ways, one `bf build docs/login.md` each:
    1. `Notes`, ESC `]0;x`, ESC `\`, ` after`
    2. `Notes`, ESC `]0;x`, BEL, ` after`
    3. `Notes`, ESC `[0 q`, ` after`
    4. `Notes`, ESC `]0;x`, ESC `[31m`, ` after`
    5. `Notes`, ESC `7`, ` after`
    6. `before`, ESC `]0;x` at the end of the line, with no BEL or ESC `\`
  - 🎯 **Expected output:**
    - cases 1–4: the heading in the missing-hint line, in the output and in `beautifact/build.log`, reads exactly «Notes after»
    - case 5: that line holds `after`
    - case 6: the build finishes within the test timeout, exits 0, and the line holds `before`
    - no line holds ESC
- [x] T40.2 🔵 [logic] «Near modifier is fixed in the page»
  - 📥 **Input:** a test config gives `sec` the modifiers `center` and `centre`. The source has `<!-- bf:sec.centerr k7m2 -->` above a paragraph. `bf build docs/login.md` runs.
  - 🎯 **Expected output:** block `k7m2` has the class `center` and not `centre`. One `fixed:` line names `centerr` and `center`. No line names «ambiguous». The source still has `centerr`.
- [x] T40.3 🔵 [logic] «Half pair is not guessed»
  - 📥 **Input:** a test config gives variant `card` the events `openModal` (`on` click, `call` button.open) and `preview` (`on` hover, `call` button.peek). Two blocks are built:
    - `<!-- bf:req/card k7m2|click:openModal|hover:preview -->`
    - `<!-- bf:req/card x8r5|openModal|hover:preview -->`
  - 🎯 **Expected output:**
    - `k7m2`: `data-on` holds `click` and `hover`, `data-call` holds `button.open` and `button.peek`, and no report line names `k7m2`
    - `x8r5`: one report line names `openModal` for `x8r5`, and its `data-on` does not hold `click`
- [x] T40.4 🔵 [logic] «Must requirement without a task»
  - 📥 **Input:** `writeConfig` with framework «none» and `watch: ['docs/*.md']`. `docs/login.md` holds a `req.must` requirement `k7m2` that no task cites. `bf build docs/login.md` runs.
  - 🎯 **Expected output:** the page is written, the exit code is 0, and one report line names `k7m2` as a must requirement with no task.
- [x] T40.5 🔵 [logic] «Diff with no --from»
  - 📥 **Input:** `docs/login.md` with block `k7m2` is built. Then the body text of `k7m2` is edited, `bf build docs/login.md` runs twice, and `bf diff docs/login.md` runs.
  - 🎯 **Expected output:** the history holds only v0001 and v0002, so `beautifact/history/docs/login.md/v0003.md` does not exist. `k7m2` is classified `changed`, and the exit code is 0.
- [x] T40.6 🔵 [logic] «Must requirement without a task»
  - 📥 **Input:** `docs/login.md` holds two `req.must` requirements, `k7m2` and `x8r5`, that no task cites. `bf build docs/login.md` runs once in a fresh project.
  - 🎯 **Expected output:** `beautifact/build.log` holds one line naming `k7m2` and another line naming `x8r5`. Each equals the matching line on the standard output.
- [x] T40.7 🔵 [logic] «Two sources with the same feature file name»
  - 📥 **Input:** `beautifact/feature-sources.json` is the text `not json`. Export runs on `docs/a-b.md`, then on `docs/a/b.md`. Both have one acceptance block with different steps.
  - 🎯 **Expected output:** after the second export, `beautifact/features/docs-a-b.feature` is byte-identical to its state after the first. One line names both sources. Both exports exit 0.

## 41. «Mutation gaps, fourth run»

- [x] T41.1 🔵 [logic] «Unknown verb prints the usage line»
  - 📥 **Input:** a project with `beautifact/config.json`. `bf nope add docs/*.md` runs.
  - 🎯 **Expected output:** the usage line is on the error stream, the standard output is empty, the exit code is 1, and `beautifact/config.json` is byte-identical.
- [x] T41.2 🔵 [logic] «Typed blocks get ids»
  - 📥 **Input:** `docs/many.md` holds 30 paragraphs, each under its own `<!-- bf:sec -->` hint with no id. `bf identify docs/many.md` runs with the default id generator (no injected `newId`).
  - 🎯 **Expected output:** 30 `wrote:` lines. The 30 hints hold 30 distinct ids, and `beautifact/ids.json` lists all 30. There is no `E-` line.
- [x] T41.3 🔵 [logic] «Legend lists what each type accepts»
  - 📥 **Input:** the config gives type `req` the mods `wide` and `warn`, the variants `card` and `row`, and the fields `given` and `when`. `bf legend` runs.
  - 🎯 **Expected output:** the `req` line holds each of `wide`, `warn`, `card`, `row`, `given`, and `when` as a separate word (word boundaries on both sides).
- [x] T41.4 🔵 [logic] «Near modifier is fixed in the page»
  - 📥 **Input:** the config allows mods `xl` and `wide` on `req`. `docs/a.md` has `<!-- bf:req.xm -->` above a paragraph. `bf build docs/a.md` runs.
  - 🎯 **Expected output:** the page element has class `xl`. One fixed line names `xm` and `xl`. There is no unknown-modifier line, and the source still holds `.xm`.
- [x] T41.5 🔵 [logic] «Hint above another element types it»
  - 📥 **Input:** `docs/t.md` has `<!-- bf:steps -->` above an ordered list `1.` to `12.` (`1. task one` … `12. task twelve`). `bf build docs/t.md` runs.
  - 🎯 **Expected output:** the page has one `steps` block element that contains all 12 item texts. No item text appears outside it.
- [x] T41.6 🔵 [logic] «Given When two Then and But»
  - 📥 **Input:** `docs/s.md` has two acceptance sections, each `#### Scenario: …` with `<!-- bf:ac -->` under the heading. In each, the paragraph line `The user is known.` is followed on the very next line (no blank line) by the items **Given**, **When**, **Then**, **Then**, **But**. The first section uses `- ` items, the second uses `1.` to `5.`. `bf build docs/s.md` runs.
  - 🎯 **Expected output:** both description lists have fields Given, When, Then, Then, But in that order, and there is no `missing-when` or `missing-then` line.
- [x] T41.7 🔵 [logic] «Element outside any block is top-level»
  - 📥 **Input:** `docs/n.md` holds `## A` with `<!-- bf:sec -->` under it, then `- item`, then on the very next line `## B` with `<!-- bf:sec -->` under it, then `text`. `bf build docs/n.md` runs.
  - 🎯 **Expected output:** B's block carries a route attribute and is not inside A's block element or A's list.
- [x] T41.8 🔵 [logic] «Acceptance blocks become a feature file»
  - 📥 **Input:** `docs/f.md` has `### Scenario: Login`, then `<!-- bf:sec -->` above a list whose one item holds `item`, then a nested `<!-- bf:ac -->`, then a nested list `- **When** x` and `- **Then** y`. `bf export --feature docs/f.md` runs.
  - 🎯 **Expected output:** the feature file holds exactly one `Scenario: Login` line, one `When x` line, and one `Then y` line.
- [x] T41.9 🔵 [logic] «Feature file name comes from the path»
  - 📥 **Input:** `docs/x.mdx/login.md` holds one acceptance block, and its folder is watched. `bf export --feature docs/x.mdx/login.md` runs.
  - 🎯 **Expected output:** `beautifact/features/docs-x.mdx-login.feature` exists and no other `.feature` file does.
- [x] T41.10 🔵 [logic] «Status goes on after an unreadable page source»
  - 📥 **Input:** two built pages. The first page file has its read permission removed (mode 000; the test skips itself when running as root). The second page's source was edited. `bf status` runs.
  - 🎯 **Expected output:** one line names the first page, one `stale:` line names the second, and the exit code is 0.

## 42. «Mutation gaps, fifth run»

- [x] T42.1 🔵 [logic] «Hint inside a list item nests»
  - 📥 **Input:** `docs/login.md` has `<!-- bf:steps t2n8 -->` above `1. Add lockout counter`. That item holds, indented 3 spaces, `<!-- bf:steps w5j3 -->` above `1. Store the count`. That item holds, indented 6 spaces, `<!-- bf:ac a1b2 -->` above `- **When** 5 failed attempts` and `- **Then** the count is stored`. `bf build docs/login.md` runs.
  - 🎯 **Expected output:** element `a1b2` is inside element `w5j3`, within the item «Store the count». Element `w5j3` is inside element `t2n8`.
- [x] T42.2 ⚪ [perf] «Large source builds in time»
  - 📥 **Input:** `docs/big.md` holds exactly 100,000 characters of `- a\nb\n` repeated. `build` runs on `docs/big.md`.
  - 🎯 **Expected output:** the build finishes within `500 ms` and `beautifact/docs/docs/big.html` is written.
- [x] T42.3 🟣 [e2e] «Unknown verb prints the usage line»
  - 📥 **Input:** the built `bf` runs in a project as `bf nope`. It then runs as `bf build docs/login.md`, where `docs/login.md` holds `[x](//host/path)`.
  - 🎯 **Expected output:** `bf nope` has an empty stdout. Its stderr is exactly the usage line followed by one `\n`, and its status is 1. The build's stdout has the line naming `//host/path` as its own `\n`-ended line, its stderr is empty, and its status is 0.

## 43. «Mutation gaps, sixth run»

- [x] T43.1 🔵 [logic] «Must requirement without a task»
  - 📥 **Input:** a source with a heading `## Login lockout` whose first line under it is the hint `<!-- bf:req.must -->` (no id), no `steps` block cites it, default practice list; `bf build` on that file.
  - 🎯 **Expected output:** the page is written, exit code 0, and exactly one `must-task` line on the standard output contains `Login lockout`.
- [x] T43.2 🔵 [logic] «Protocol-relative link stays text»
  - 📥 **Input:** a source with a closed fence (three lines: a backtick fence, `code`, a backtick fence), then a blank line, then the paragraph `[x](//host/path)`; `bf build` on that file.
  - 🎯 **Expected output:** exactly one warning line on the standard output names `//host/path`, the page has no `href` to `//host/path` and shows the text `x`, and the command exits with code 0.

## 44. «Mutation gaps, seventh run»

- [x] T44.1 🔵 [logic] «Protocol-relative link stays text»
  - 📥 **Input:** `docs/login.md` is exactly `~~~\ncode\n~~~\n[x](//host/path)\n` (a tilde fence with one body line, then the link line right after the closing fence), and `bf build docs/login.md` runs.
  - 🎯 **Expected output:** exactly one warning line on the standard output names `//host/path`; the page has no element whose `href` holds `//host/path`; one paragraph shows the text `x`; the command exits with code 0.

## 45. «Mutation gaps, eighth run»

- [x] T45.1 🔵 [logic] «Modifier-only hint keeps the type»
  - 📥 **Input:** `docs/login.md` holds `### Requirement: Login lockout`, then `<!-- bf:req k7m2 -->`, then `WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min`, a blank line, and `<!-- bf:.warn -->` as the last line (`warn` is allowed for `req`); `bf build docs/login.md` runs.
  - 🎯 **Expected output:** the page for `docs/login.md` is written; no output line starts with `E-`; the block `k7m2` is still the `req` element (`article`, `data-type="req"`); the source bytes are unchanged; the command exits with code 0.

## Checked at acceptance
These scenarios have no automated test. They are checked by hand at acceptance.
- «Hint cost on the reference spec»: estimated once on `specs.md` (design «Risks»).
- «Legend token cap»: estimated once (design «Risks»).
- «Hint under the heading survives archive»: needs the `openspec` CLI, which is not a dependency.
- «Validation matches a project without the tool»: needs the `openspec` CLI, which is not a dependency.

## Summary
- [x] 1. «Hints in the source» (7 tests)
- [x] 2. «Modifiers» (11 tests)
- [x] 3. «Events, citations, and page hooks» (7 tests)
- [x] 4. «Acceptance blocks and diagrams» (9 tests)
- [x] 5. «Block ids» (7 tests)
- [x] 6. «Build and history» (6 tests)
- [x] 7. «Offline pages» (5 tests)
- [x] 8. «Agent and status commands» (7 tests)
- [x] 9. «Practice warnings» (6 tests)
- [x] 10. «Framework files» (4 tests)
- [x] 11. «Budgets» (1 test)
- [x] 12. «Watch list command» (4 tests)
- [x] 13. «Retired ids» (6 tests)
- [x] 14. «Identify command» (5 tests)
- [x] 15. «Block nesting» (3 tests)
- [x] 16. «Hint placement» (6 tests)
- [x] 17. «Project paths» (6 tests)
- [x] 18. «Config tags» (3 tests)
- [x] 19. «Symlinks» (4 tests)
- [x] 20. «Status and stored paths» (2 tests)
- [x] 21. «Symlinked sources» (6 tests)
- [x] 22. «Writes under the tool folder» (6 tests)
- [x] 23. «Long lines» (4 tests)
- [x] 24. «Clean report lines» (7 tests)
- [x] 25. «Identify and history through symlinks» (3 tests)
- [x] 26. «Status and page files» (3 tests)
- [x] 27. «Large sources» (6 tests)
- [x] 28. «Clean feature files» (2 tests)
- [x] 29. «Deep lists and long brackets» (5 tests)
- [x] 30. «Symlinked tool files are not read» (4 tests)
- [x] 31. «Status and symlinked folders» (3 tests)
- [x] 32. «Invisible characters» (1 test)
- [x] 33. «Bad sources still build» (7 tests)
- [x] 34. «Bad tool files» (5 tests)
- [x] 35. «Mutation gaps» (39 tests)
- [ ] 36. «Mutation gaps, second run» (10 tests)
- [ ] 37. «Audit gaps and command line» (20 tests)
- [ ] 38. «Diff defaults, owner record, and paths» (11 tests)
- [ ] 39. «Dot segments in paths» (9 tests)
- [x] 40. «Mutation gaps, third run» (7 tests)
- [x] 41. «Mutation gaps, fourth run» (10 tests)
- [x] 42. «Mutation gaps, fifth run» (3 tests)
- [x] 43. «Mutation gaps, sixth run» (2 tests)
- [x] 44. «Mutation gaps, seventh run» (1 test)
- [x] 45. «Mutation gaps, eighth run» (1 test)
- [ ] Checked at acceptance (4 scenarios)
