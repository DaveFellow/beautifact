# Test evidence · 004-themes · Slice 1

Verified **49 / 49** planned tests passing from `.claude/tdd/junit.xml`.

## Built-CLI console receipts

See `S1`–`S3` in the slice acceptance checklist for real built `dist/bin.js` stdout and rendered HTML snippets.

## Mechanical receipts

```text
$ python .claude/hooks/tdd_checks.py coverage 004-themes 1
COVERAGE PASS: 32 scenarios covered by 49 plan entries (+1 checked at acceptance) in openspec/changes/004-themes/test-plans/slice-01-themes-and-templates.md.

$ python .claude/hooks/tests_lock.py verify
Tests verified: no locked test file was changed, removed, or added.

$ python .claude/hooks/tdd_checks.py red-check 004-themes 1 openspec/changes/004-themes/test-plans/slice-01-themes-and-templates.md --allow-passing
RED-CHECK PASS: 49 planned tests found (0 failing, 49 passing), 0 earlier test failures, 0 skipped.
```

## Vitest console transcript

```text
RUN  v5.1.0 E:/Documents/Software Development/AI/beautifact-new

 ✓ tests/parser/themes-variations.test.ts > Default variation > 004-S01-T2.1 «Hint with no variation» 32ms
 ✓ tests/parser/themes-variations.test.ts > Default variation > 004-S01-T2.2 «Near variation is fixed in the page» 27ms
 ✓ tests/parser/themes-variations.test.ts > Default variation > 004-S01-T2.3 «Unknown variation falls back» 22ms
 ✓ tests/parser/themes-hints.test.ts > Hint types the block > 004-S01-T9.1 «Hint under a heading types the section» 33ms
 ✓ tests/parser/themes-hints.test.ts > Hint types the block > 004-S01-T9.2 «Hint above a heading is ignored» 21ms
 ✓ tests/parser/themes-hints.test.ts > Hint types the block > 004-S01-T9.3 «Hint above a heading counts for the heading above it» 22ms
 ✓ tests/parser/themes-hints.test.ts > Hint types the block > 004-S01-T9.4 «Hint above another element types it» 21ms
 ✓ tests/parser/themes-folder.test.ts > Theme folder > 004-S01-T1.1 «Type folder and variation file» 58ms
 ✓ tests/parser/themes-folder.test.ts > Theme folder > 004-S01-T1.2 «Type folder and variation file» 20ms
 ✓ tests/parser/themes-folder.test.ts > Theme folder > 004-S01-T1.3 «Type folder and variation file» 26ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.1 «Content in an attribute becomes plain text» 36ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.2 «Unquoted placeholder is an error» 30ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.3 «Type folder and variation file» 22ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.4 «Build attributes on the root» 25ms
 ✓ tests/parser/themes-roots-and-errors.test.ts > Root element > 004-S01-T7.2 «Build attributes on the root» 36ms
 ✓ tests/parser/themes-roots-and-errors.test.ts > Root element > 004-S01-T7.3 «Two root elements» 30ms
 ✓ tests/parser/themes-roots-and-errors.test.ts > Template errors > 004-S01-T8.2 «Broken variation falls back» 28ms
 ✓ tests/parser/themes-roots-and-errors.test.ts > Template errors > 004-S01-T8.3 «Unused variable» 23ms
 ✓ tests/parser/themes-templates.test.ts > Template placeholders > 004-S01-T4.1 «Variable and default» 32ms
 ✓ tests/parser/themes-templates.test.ts > Template placeholders > 004-S01-T4.2 «Title and body» 22ms
 ✓ tests/parser/themes-templates.test.ts > Template placeholders > 004-S01-T4.3 «Literal braces» 20ms
 ✓ tests/parser/themes-templates.test.ts > Template placeholders > 004-S01-T4.4 «Script content is raw» 20ms
 ✓ tests/parser/themes-templates.test.ts > Template conditions > 004-S01-T5.1 «Boolean attribute» 22ms
 ✓ tests/parser/themes-roots-and-errors.test.ts > Template errors > 004-S01-T8.4 «Missing variable with no default» 25ms
 ✓ tests/parser/themes-roots-and-errors.test.ts > Template errors > 004-S01-T8.5 «Unused variable» 25ms
 ✓ tests/parser/themes-variations.test.ts > Default variation > 004-S01-T2.4 «Unknown variation falls back» 24ms
 ✓ tests/parser/themes-variations.test.ts > Default variation > 004-S01-T2.5 «Type with no default» 22ms
 ✓ tests/parser/themes-variations.test.ts > Variation metadata > 004-S01-T3.1 «Description is read and not written» 23ms
 ✓ tests/parser/themes-variations.test.ts > Variation metadata > 004-S01-T3.2 «Unknown metadata key» 22ms
 ✓ tests/parser/themes-folder.test.ts > Theme folder > 004-S01-T1.4 «Missing theme folder» 19ms
 ✓ tests/parser/themes-folder.test.ts > Theme folder > 004-S01-T1.5 «Missing theme folder» 27ms
 ✓ tests/parser/themes-folder.test.ts > Theme folder > 004-S01-T1.6 «Theme files are not run» 22ms
 ✓ tests/parser/themes-hints.test.ts > Hint types the block > 004-S01-T9.5 «Hint under a heading includes the heading» 22ms
 ✓ tests/parser/themes-hints.test.ts > Hint variables > 004-S01-T10.1 «Three variable forms» 26ms
 ✓ tests/parser/themes-hints.test.ts > Hint variables > 004-S01-T10.2 «Quote inside a value» 19ms
 ✓ tests/parser/themes-hints.test.ts > Hint variables > 004-S01-T10.3 «Bad variable token» 19ms
 ✓ tests/parser/themes-templates.test.ts > Template conditions > 004-S01-T5.2 «Else branch» 25ms
 ✓ tests/parser/themes-templates.test.ts > Placeholder escaping > 004-S01-T6.1 «Variable between tags is escaped» 21ms
 ✓ tests/parser/themes-templates.test.ts > Placeholder escaping > 004-S01-T6.2 «Content in an attribute becomes plain text» 18ms
 ✓ tests/parser/themes-templates.test.ts > Placeholder escaping > 004-S01-T6.3 «Unquoted placeholder is an error» 37ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.5 «Build attributes on the root» 26ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.6 «Content in an attribute becomes plain text» 22ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.7 «Near variation is fixed in the page» 21ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.8 «Broken variation falls back» 40ms
 ✓ tests/parser/themes-templates.test.ts > Placeholder escaping > 004-S01-T6.4 «Unquoted placeholder is an error» 16ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.9 «Missing variable with no default» 15ms
 ✓ tests/parser/themes-mutation-gaps.test.ts > Mutation gaps > 004-S01-T11.10 «Bad variable token» 13ms
 ✓ tests/e2e/themes-build.test.ts > Themes through the built command > 004-S01-T7.1 «Build attributes on the root» 85ms
 ✓ tests/e2e/themes-build.test.ts > Themes through the built command > 004-S01-T8.1 «Broken variation falls back» 78ms

 Test Files  7 passed (7)
      Tests  49 passed (49)
   Start at  14:55:18
   Duration  1.70s (tests 72%, import 19%, transform 8%, worker 1%)
```

## Scenario-by-scenario evidence

### Theme folder

✅ `004-S01-T1.1` `[logic]` «Type folder and variation file» — **PASS** (108 ms · tests/parser/themes-folder.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"docs"}`; theme folder `beautifact/themes/docs/` holding `req/default.html` (`<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`), `req/steps.html` (`<bf-steps><h3>{{title}}</h3>{{body}}</bf-steps>`), plus ignored entries `assets/theme.css`, `README.md`, `Bad_Type/default.html`, `req/Notes.txt`, and `req/Bad_Var.html`; source `docs/spec.md` with `### First` + `<!-- bf:req -->` + `Alpha.` and `### Second` + `<!-- bf:req/steps -->` + `Beta.`.
- **Result:** Build exits 0 with no warnings; `beautifact/docs/docs/spec.html` renders the first block as `<bf-req data-type="req" data-variant="default" ...>` holding `<h3>First</h3>` and `<p>Alpha.</p>`, and the second as `<bf-steps data-type="req" data-variant="steps" ...>` holding `<h3>Second</h3>` and `<p>Beta.</p>`; ignored files and folders produce no warning and do not register types or variations.

✅ `004-S01-T1.2` `[logic]` «Type folder and variation file» — **PASS** (25 ms · tests/parser/themes-folder.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"]}` (no `"theme"` key); theme folder `beautifact/themes/default/req/default.html` (`<bf-req>{{body}}</bf-req>`); source `docs/spec.md` with `<!-- bf:req -->` above `Known.` and `<!-- bf:callout -->` above `Unknown.` (`callout` has no folder in `default`).
- **Result:** Build exits 0; stdout contains one report line naming unknown type `callout`; `beautifact/docs/docs/spec.html` renders `Known.` inside `<bf-req data-type="req" data-variant="default" ...>` and leaves `Unknown.` untyped (no `data-type="callout"` element) while keeping the text `Unknown.` in the page.

✅ `004-S01-T1.3` `[security]` «Type folder and variation file» — **PASS** (27 ms · tests/parser/themes-folder.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; `beautifact/themes/default/req/default.html` (`<bf-req>{{body}}</bf-req>`); symlink `beautifact/themes/default/req/linked.html` pointing to an HTML file outside `beautifact/` (`<bf-evil>{{body}}</bf-evil>`); symlink `beautifact/themes/default/ext` pointing to a folder outside `beautifact/` holding `default.html` (`<bf-ext>{{body}}</bf-ext>`); source `docs/spec.md` with `<!-- bf:req/linked -->` above `A.` and `<!-- bf:ext -->` above `B.`.
- **Result:** Build exits 0; stdout prints one warning line for `linked.html` and one warning line for `ext`; neither symlink target is used (`<bf-evil>` and `<bf-ext>` do not appear in `beautifact/docs/docs/spec.html`); `A.` falls back to `<bf-req data-type="req" data-variant="default" ...>` and `ext` is reported as an unknown type.

✅ `004-S01-T1.4` `[logic]` «Missing theme folder» — **PASS** (19 ms · tests/parser/themes-folder.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"missing"}` and no `beautifact/themes/missing/` folder on disk; source `docs/spec.md` with `### Export` + `<!-- bf:req k5my -->` + `Body text.`.
- **Result:** Build exits 0; stdout prints one report line naming `missing` (and does not report `req` as an unknown type); `beautifact/docs/docs/spec.html` is written with the built-in page shell and renders the block as `<div id="k5my" data-type="req" data-variant="default" ...>` with a non-empty `data-route` holding `<h3>Export</h3>` and `<p>Body text.</p>`.

✅ `004-S01-T1.5` `[security]` «Missing theme folder» — **PASS** (42 ms · tests/parser/themes-folder.test.ts)
- **Did:** `beautifact/config.json` with `"theme": "../outside"` on line 4, an outside folder `outside/req/default.html` holding `<bf-outside>{{body}}</bf-outside>`, and a valid `beautifact/themes/default/req/default.html` holding `<bf-default>{{body}}</bf-default>`; source `docs/spec.md` with `<!-- bf:req -->` above `Safe.`.
- **Result:** Build exits 0; stdout prints one report line naming `config.json`, line `4`, and `../outside`; `beautifact/docs/docs/spec.html` renders `<bf-default data-type="req" data-variant="default" ...>` holding `<p>Safe.</p>` and contains no `<bf-outside>`.

✅ `004-S01-T1.6` `[security]` «Theme files are not run» — **PASS** (118 ms · tests/parser/themes-folder.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; `beautifact/themes/default/req/default.html` holding `<bf-req>{{body}}<script>alert(1)</script></bf-req>` and `beautifact/themes/default/req/probe.html` holding `<bf-probe>{{body}}<script>globalThis.__bfThemeRan = true</script></bf-probe>`; source `docs/spec.md` with `<!-- bf:req -->` above `Text.` and `<!-- bf:req/probe -->` above `Probe.`.
- **Result:** Build exits 0; `beautifact/docs/docs/spec.html` contains `<script>alert(1)</script>` inside `<bf-req>` and `<script>globalThis.__bfThemeRan = true</script>` inside `<bf-probe>`; in the build process, `globalThis.__bfThemeRan` stays `undefined`.

### Default variation

✅ `004-S01-T2.1` `[logic]` «Hint with no variation» — **PASS** (38 ms · tests/parser/themes-variations.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req-default>{{body}}</bf-req-default>`) and `req/card.html` (`<bf-req-card>{{body}}</bf-req-card>`); source `docs/spec.md` with `<!-- bf:req -->` above `Hello.`.
- **Result:** Build exits 0 with no warnings; `beautifact/docs/docs/spec.html` renders `<bf-req-default data-type="req" data-variant="default" ...>` holding `<p>Hello.</p>` and contains no `<bf-req-card>`.

✅ `004-S01-T2.2` `[logic]` «Near variation is fixed in the page» — **PASS** (28 ms · tests/parser/themes-variations.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/steps.html` (`<bf-steps>{{body}}</bf-steps>`); source `docs/spec.md` with `<!-- bf:req/stesp -->` above `Run build.`.
- **Result:** Build exits 0; stdout contains one `fixed:` line naming both `stesp` and `steps`; `beautifact/docs/docs/spec.html` renders `<bf-steps data-type="req" data-variant="steps" ...>` holding `<p>Run build.</p>`; `docs/spec.md` bytes are identical to before the build.

✅ `004-S01-T2.3` `[logic]` «Unknown variation falls back» — **PASS** (23 ms · tests/parser/themes-variations.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/steps.html` (`<bf-steps>{{body}}</bf-steps>`); source `docs/spec.md` with `<!-- bf:req/gallery -->` above `Photos.`.
- **Result:** Build exits 0; stdout contains one warning line naming `gallery` and no `fixed:` line; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<p>Photos.</p>`.

✅ `004-S01-T2.4` `[logic]` «Unknown variation falls back» — **PASS** (32 ms · tests/parser/themes-variations.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/card.html` (`<bf-card>{{body}}</bf-card>`), and `req/cart.html` (`<bf-cart>{{body}}</bf-cart>`); source `docs/spec.md` with `<!-- bf:req/cars -->` above `Ambiguous.`.
- **Result:** Build exits 0; stdout contains one warning line naming `cars`, `card`, and `cart` and no `fixed:` line; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<p>Ambiguous.</p>`.

✅ `004-S01-T2.5` `[logic]` «Type with no default» — **PASS** (121 ms · tests/parser/themes-variations.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `note/side.html` (`<aside>{{body}}</aside>`) and no `note/default.html`; source `docs/spec.md` with `<!-- bf:note -->` above `Side note.` and `<!-- bf:note/side -->` above `Explicit side.`.
- **Result:** Build exits 0 with no warning or error; `beautifact/docs/docs/spec.html` renders the first block as `<div data-type="note" data-variant="default" ...>` holding `<p>Side note.</p>`, and the second as `<aside data-type="note" data-variant="side" ...>` holding `<p>Explicit side.</p>`.

### Variation metadata

✅ `004-S01-T3.1` `[logic]` «Description is read and not written» — **PASS** (55 ms · tests/parser/themes-variations.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` starting with whitespace then `<!--\ndescription: A requirement.\n-->\n<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`; source `docs/spec.md` with `### Auth` + `<!-- bf:req -->` + `Users sign in.`.
- **Result:** Build exits 0 with no warnings; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<h3>Auth</h3>` and `<p>Users sign in.</p>`, and contains neither the metadata comment nor `description:` nor `A requirement.`.

✅ `004-S01-T3.2` `[logic]` «Unknown metadata key» — **PASS** (70 ms · tests/parser/themes-variations.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/card.html` starting with `<!--\ndescription: Card layout.\ncolour: red\n-->\n<bf-card>{{body}}</bf-card>`; source `docs/spec.md` with `<!-- bf:req/card -->` above `Painted.`.
- **Result:** Build exits 0; stdout prints one warning line naming `req/card.html` and `colour`; `beautifact/docs/docs/spec.html` renders `<bf-card data-type="req" data-variant="card" ...>` holding `<p>Painted.</p>`, and omits the metadata comment and its text.

### Template placeholders

✅ `004-S01-T4.1` `[logic]` «Variable and default» — **PASS** (39 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` holding `<bf-card variant="{{$tone =   neutral  }}"><style>:host { --accent: {{$accent = blue}}; }</style>{{body}}</bf-card>`; source `docs/spec.md` with `<!-- bf:req/card $tone:danger $accent:red -->` above `First.` and `<!-- bf:req/card -->` above `Second.`.
- **Result:** Build exits 0 with no warnings; in `beautifact/docs/docs/spec.html`, the first `<bf-card>` has `variant="danger"` and `--accent: red`, and the second `<bf-card>` has `variant="neutral"` and `--accent: blue`.

✅ `004-S01-T4.2` `[logic]` «Title and body» — **PASS** (25 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `sec/default.html` (`<section><h2>{{title}}</h2>{{body}}</section>`) and `req/default.html` (`<article><h3>{{title}}</h3>{{body}}</article>`); source `docs/spec.md` with `## Export` + `<!-- bf:sec -->`, nested `### Export the spec` + `<!-- bf:req -->` + `The user runs bf export.`, and a standalone `<!-- bf:req -->` above `No heading.`.
- **Result:** Build exits 0; `<section data-type="sec" data-variant="default" ...>` holds `<h2>Export</h2>` and nests `<article data-type="req" data-variant="default" ...>` holding `<h3>Export the spec</h3>` and `<p>The user runs bf export.</p>`; the standalone `<article>` holds an empty `<h3></h3>` and `<p>No heading.</p>`.

✅ `004-S01-T4.3` `[logic]` «Literal braces» — **PASS** (21 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` holding `<bf-req><span>\{{ count }}</span>{{body}}</bf-req>`; source `docs/spec.md` with `<!-- bf:req -->` above `Body.`.
- **Result:** Build exits 0 with no warnings or template errors; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` containing `<span>{{ count }}</span>` without the leading backslash.

✅ `004-S01-T4.4` `[logic]` «Script content is raw» — **PASS** (42 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` holding `<bf-req>{{body}}<script>let a = "{{$tone}}"; if ("{{#if title}}") {}</script></bf-req>`; source `docs/spec.md` with `<!-- bf:req -->` above `Body.` (no `$tone` variable in the hint).
- **Result:** Build exits 0 with no missing-variable warning for `$tone` and no template error; `beautifact/docs/docs/spec.html` holds `<script>let a = "{{$tone}}"; if ("{{#if title}}") {}</script>` unchanged inside `<bf-req>`.

### Template conditions

✅ `004-S01-T5.1` `[logic]` «Boolean attribute» — **PASS** (24 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` holding `<bf-card {{#if $elevated}}elevated{{/if}} {{#if !$compact}}spacious{{/if}}>{{body}}</bf-card>`; source `docs/spec.md` with four blocks: (1) `<!-- bf:req/card $elevated -->`, (2) `<!-- bf:req/card $elevated:false $compact -->`, (3) `<!-- bf:req/card $elevated:"" -->`, and (4) `<!-- bf:req/card -->`.
- **Result:** Build exits 0 with no unused-variable or missing-variable warnings; in `beautifact/docs/docs/spec.html`, block 1 has `elevated` and `spacious`, block 2 has neither `elevated` nor `spacious`, block 3 has no `elevated` and has `spacious`, and block 4 has no `elevated` and has `spacious`.

✅ `004-S01-T5.2` `[logic]` «Else branch» — **PASS** (20 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` holding `<bf-req>{{#if title}}<h3>{{title}}</h3>{{:else}}<hr>{{/if}}{{#if body}}<div class="has-body">{{body}}</div>{{:else}}<p class="empty">none</p>{{/if}}</bf-req>`; source `docs/spec.md` with (1) `<!-- bf:req -->` above `Just body.`, (2) `### Heading only` + `<!-- bf:req -->`, and (3) `### Next` + `<!-- bf:req -->` + `With both.`.
- **Result:** Build exits 0; block 1 holds `<hr>`, no `<h3>`, and `<div class="has-body"><p>Just body.</p></div>`; block 2 holds `<h3>Heading only</h3>`, no `<hr>`, and `<p class="empty">none</p>`; block 3 holds `<h3>Next</h3>` and `<div class="has-body"><p>With both.</p></div>`.

### Placeholder escaping

✅ `004-S01-T6.1` `[security]` «Variable between tags is escaped» — **PASS** (33 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` holding `<bf-req><span>{{$label}}</span>{{body}}</bf-req>`; source `docs/spec.md` with `<!-- bf:req $label:"<b>x</b>" -->` above `Body.`.
- **Result:** Build exits 0; in `beautifact/docs/docs/spec.html`, `<span>` holds `&lt;b&gt;x&lt;/b&gt;` (visible text `<b>x</b>`), and the page has no `<b>` element from `$label`.

✅ `004-S01-T6.2` `[security]` «Content in an attribute becomes plain text» — **PASS** (28 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` holding `<bf-card label="{{title}}" variant="{{$tone = plain}}"><h3>{{title}}</h3>{{body}}</bf-card>`; source `docs/spec.md` with ``### Export the `spec` `` + `<!-- bf:req/card $tone:"a\" onclick=\"alert(1)" -->` + `Body.`.
- **Result:** Build exits 0; in `beautifact/docs/docs/spec.html`, `<bf-card>` has `label="Export the spec"` (inline code converted to plain text inside the attribute), `<h3>Export the <code>spec</code></h3>` between tags, and its `variant` attribute has quotes escaped so `<bf-card>` has no `onclick` attribute.

✅ `004-S01-T6.3` `[security]` «Unquoted placeholder is an error» — **PASS** (28 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/bad.html` holding `<bf-card variant={{$tone}}>{{body}}</bf-card>` on line 1; source `docs/spec.md` with `<!-- bf:req/bad $tone:info -->` above `Body.`.
- **Result:** Build exits 0; stdout prints one report line naming `req/bad.html` and line `1`; `req/bad.html` is not used (`<bf-card` absent) and the block falls back to `<bf-req data-type="req" data-variant="default" ...>`.

✅ `004-S01-T6.4` `[security]` «Unquoted placeholder is an error» — **PASS** (26 ms · tests/parser/themes-templates.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/tagph.html` holding `<bf-card {{$attr}}>{{body}}</bf-card>` on line 1; source `docs/spec.md` with `<!-- bf:req/tagph $attr:open -->` above `Body.`.
- **Result:** Build exits 0; stdout prints one report line naming `req/tagph.html` and line `1`; `req/tagph.html` is not used (`<bf-card` absent) and the block falls back to `<bf-req data-type="req" data-variant="default" ...>`.

### Root element

✅ `004-S01-T7.1` `[e2e]` «Build attributes on the root» — **PASS** (253 ms · tests/e2e/themes-build.test.ts)
- **Did:** Built CLI via `buildBfCommand()` running `bf build docs/spec.md`; `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"docs"}`; theme `docs` with `req/card.html` (`<bf-card class="item"><h3>{{title}}</h3>{{body}}</bf-card>`) and `req/default.html` (`<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`); source `docs/spec.md` with `### Base` + `<!-- bf:req a1b2 -->` + `Base.`, `### Ref` + `<!-- bf:req m9z0 -->` + `Ref.`, `### Target` + `<!-- bf:req/card k5my ^a1b2 ~m9z0 >a1b2 -->` + `Target.`, and nested `#### Child` + `<!-- bf:req c3d4 -->` + `Nested.` inside `Target`.
- **Result:** Exit code 0, stderr empty, `docs/spec.md` bytes unchanged; in a single parsed HTML tree of `beautifact/docs/docs/spec.html`, `<bf-card>` has `class="item"`, `id="k5my"`, `data-type="req"`, `data-variant="card"`, a non-empty `data-route`, `data-depends="a1b2"`, `data-mentions="m9z0"`, and `data-builds="a1b2"`, and contains nested `<bf-req id="c3d4" data-type="req" data-variant="default">` with no `data-route`; the page contains no hidden `<a data-ref` citation link.

✅ `004-S01-T7.2` `[logic]` «Build attributes on the root» — **PASS** (45 ms · tests/parser/themes-roots-and-errors.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/ownid.html` (`<bf-card id="fixed">{{body}}</bf-card>`), and `req/owntype.html` (`<bf-card data-type="req">{{body}}</bf-card>`); source `docs/spec.md` using `<!-- bf:req/ownid -->` above `A.` and `<!-- bf:req/owntype -->` above `B.`.
- **Result:** Build exits 0; stdout prints one report line naming `req/ownid.html` and line `1` and one naming `req/owntype.html` and line `1`; neither broken template is used (`<bf-card` absent) and both blocks render through `<bf-req data-type="req" data-variant="default" ...>`.

✅ `004-S01-T7.3` `[logic]` «Two root elements» — **PASS** (38 ms · tests/parser/themes-roots-and-errors.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/two.html` (`<h3>{{title}}</h3><div>{{body}}</div>`), `req/none.html` (`plain {{body}}`), and `req/condroot.html` (`{{#if title}}<bf-card>{{title}}</bf-card>{{/if}}`); source `docs/spec.md` with blocks using `req/two`, `req/none`, and `req/condroot`.
- **Result:** Build exits 0; stdout prints one report line each naming `req/two.html`, `req/none.html`, and `req/condroot.html` with its line number; none of the three is used and all three blocks fall back to `<bf-req data-type="req" data-variant="default" ...>`.

### Template errors

✅ `004-S01-T8.1` `[e2e]` «Broken variation falls back» — **PASS** (232 ms · tests/e2e/themes-build.test.ts)
- **Did:** Built CLI via `buildBfCommand()` running `bf build docs/spec.md`; `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/steps.html` (`<bf-steps>{{body}}</bf-steps>`), and `req/card.html` holding `<!--\ndescription: Broken.\n-->\n<bf-card>\n{{#if title}}<h3>{{title}}</h3>\n{{body}}\n</bf-card>` (unclosed `{{#if` on line 5); source `docs/spec.md` with two blocks using `<!-- bf:req/card -->` (`First.` and `Second.`) and one block using `<!-- bf:req/stesp -->` (`Third.`).
- **Result:** Exit code 0, stderr empty, `docs/spec.md` bytes unchanged; stdout prints exactly one report line naming `req/card.html` and line `5` (not repeated for the second block), plus one `fixed:` line naming `stesp` and `steps`; `beautifact/docs/docs/spec.html` renders the first two blocks through `<bf-req data-type="req" data-variant="default" ...>` and the third through `<bf-steps data-type="req" data-variant="steps" ...>`.

✅ `004-S01-T8.2` `[logic]` «Broken variation falls back» — **PASS** (45 ms · tests/parser/themes-roots-and-errors.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{unknownThing}}</bf-req>` on line 1), `note/default.html` (`<bf-note>{{body}}</bf-note>`), `note/badblock.html` (`<bf-x>{{#unless title}}hi{{/unless}}</bf-x>` on line 1), and `note/nestedloop.html` (`<bf-y>{{#each items}}{{#each items}}{{item}}{{/each}}{{/each}}</bf-y>` on line 1); source `docs/spec.md` with `<!-- bf:req -->` above `Plain fallback.`, `<!-- bf:note/badblock -->` above `Bad block.`, and `<!-- bf:note/nestedloop -->` above `Nested loop.`.
- **Result:** Build exits 0; stdout prints one report line each naming `req/default.html` line `1`, `note/badblock.html` line `1`, and `note/nestedloop.html` line `1`; the `req` block renders as `<div data-type="req" data-variant="default" ...>` holding `<p>Plain fallback.</p>` (no `<bf-req>`); both `note` blocks fall back to `<bf-note data-type="note" data-variant="default" ...>`.

✅ `004-S01-T8.3` `[logic]` «Unused variable» — **PASS** (26 ms · tests/parser/themes-roots-and-errors.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`); source `docs/spec.md` with `<!-- bf:req $colour:red -->` above `Still renders.`.
- **Result:** Build exits 0; stdout prints one warning line naming `$colour`; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<p>Still renders.</p>`.

✅ `004-S01-T8.4` `[logic]` «Missing variable with no default» — **PASS** (23 ms · tests/parser/themes-roots-and-errors.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req><bf-badge>{{$priority}}</bf-badge>{{body}}</bf-req>`); source `docs/spec.md` with `<!-- bf:req -->` above `No priority.`.
- **Result:** Build exits 0; stdout prints one warning line naming `$priority`; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<bf-badge></bf-badge>` and `<p>No priority.</p>`.

✅ `004-S01-T8.5` `[logic]` «Unused variable» — **PASS** (31 ms · tests/parser/themes-roots-and-errors.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card variant="{{$tone}}">{{body}}</bf-card>`); source `docs/spec.md` with `<!-- bf:req/card $tone:info $tone:danger -->` above `Duplicate.`.
- **Result:** Build exits 0; stdout prints one warning line naming `$tone`; `beautifact/docs/docs/spec.html` renders `<bf-card variant="danger" data-type="req" data-variant="card" ...>` holding `<p>Duplicate.</p>`.

### Hint types the block

✅ `004-S01-T9.1` `[logic]` «Hint under a heading types the section» — **PASS** (98 ms · tests/parser/themes-hints.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card><h3>{{title}}</h3>{{body}}</bf-card>`) and `req/default.html` (`<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`); source `docs/spec.md` with `### Export the spec` + `<!-- bf:req/card k5my -->` + `Paragraph one.` + `Paragraph two.` followed by `### Next section` + `<!-- bf:req -->` + `Other.`.
- **Result:** Build exits 0; in a single parsed HTML tree of `beautifact/docs/docs/spec.html`, the first section renders as `<bf-card id="k5my" data-type="req" data-variant="card" ...>` with a non-empty `data-route` holding `<h3>Export the spec</h3>`, `<p>Paragraph one.</p>`, and `<p>Paragraph two.</p>` (and not `Next section`), sharing the same parent element as its following sibling `<bf-req data-type="req" data-variant="default" ...>`.

✅ `004-S01-T9.2` `[logic]` «Hint above a heading is ignored» — **PASS** (28 ms · tests/parser/themes-hints.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card><h3>{{title}}</h3>{{body}}</bf-card>`); source `docs/spec.md` with `<!-- bf:req/card -->` directly above `### Ignored heading` and `Untyped text.`, followed by `### Typed heading` + `<!-- bf:req/card -->` + `Typed text.`.
- **Result:** Build exits 0; stdout reports `Ignored heading` as missing a hint; `beautifact/docs/docs/spec.html` contains only one `<bf-card>` (wrapping `Typed heading`), while `<h3>Ignored heading</h3>` stays untyped outside any `<bf-card>`.

✅ `004-S01-T9.3` `[logic]` «Hint above a heading counts for the heading above it» — **PASS** (47 ms · tests/parser/themes-hints.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `sec/default.html` (`<bf-sec><h2>{{title}}</h2>{{body}}</bf-sec>`); source `docs/spec.md` with `## First section`, then `<!-- bf:sec s1a2 -->` on the next line, then `### Second heading` and `Body.` with no hint under `### Second heading`.
- **Result:** Build exits 0; stdout reports `Second heading` as missing a hint; in a single parsed HTML tree of `beautifact/docs/docs/spec.html`, `<bf-sec id="s1a2" data-type="sec" data-variant="default" ...>` holds `<h2>First section</h2>` and contains the untyped `<h3>Second heading</h3>`.

✅ `004-S01-T9.4` `[logic]` «Hint above another element types it» — **PASS** (37 ms · tests/parser/themes-hints.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `note/callout.html` (`<bf-callout>{{body}}</bf-callout>`); source `docs/spec.md` with `<!-- bf:note/callout -->` above `A note.`, `<!-- bf:note/callout -->` above `- One\n- Two`, and `<!-- bf:note/callout -->` above ```` ```ts\nconst x = 1;\n``` ````.
- **Result:** Build exits 0; `beautifact/docs/docs/spec.html` holds three `<bf-callout data-type="note" data-variant="callout" ...>` elements wrapping respectively `<p>A note.</p>`, the `<ul>` list, and the `<pre><code>` code fence.

✅ `004-S01-T9.5` `[logic]` «Hint under a heading includes the heading» — **PASS** (21 ms · tests/parser/themes-hints.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card><header>{{title}}</header><div class="content">{{body}}</div></bf-card>`); source `docs/spec.md` with `### Login rules` + `<!-- bf:req/card -->` + `Users need MFA.`.
- **Result:** Build exits 0; `beautifact/docs/docs/spec.html` renders `<bf-card data-type="req" data-variant="card" ...>` holding `<header>Login rules</header>` and `<div class="content"><p>Users need MFA.</p></div>`, with no duplicate `<h3>Login rules</h3>` outside `<bf-card>` or inside `<div class="content">`.

### Hint variables

✅ `004-S01-T10.1` `[logic]` «Three variable forms» — **PASS** (25 ms · tests/parser/themes-hints.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`) and `req/card.html` (`<bf-card variant="{{$tone}}" {{#if $elevated}}elevated{{/if}}><span class="t">{{$title}}</span>{{body}}</bf-card>`); source `docs/spec.md` with `### Base` + `<!-- bf:req a1b2 -->` + `Base.` and `### Item` + `<!-- bf:req/card $tone:danger ^a1b2 $title:"Export the spec" k5my $elevated -->` + `Body.`.
- **Result:** Build exits 0 with no warnings; `beautifact/docs/docs/spec.html` renders `<bf-card>` with `id="k5my"`, `data-type="req"`, `data-variant="card"`, `data-depends="a1b2"`, `variant="danger"`, `elevated`, and `<span class="t">Export the spec</span>`.

✅ `004-S01-T10.2` `[logic]` «Quote inside a value» — **PASS** (60 ms · tests/parser/themes-hints.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req data-label="{{$label}}"><span>{{$label}}</span>{{body}}</bf-req>`); source `docs/spec.md` with `<!-- bf:req $label:"Say \"hi\"" -->` above `Body.`.
- **Result:** Build exits 0 with no warnings; in `beautifact/docs/docs/spec.html`, `<bf-req>` has `data-label` whose decoded value is `Say "hi"` (quotes escaped in raw HTML) and `<span>` whose text content is `Say "hi"`.

✅ `004-S01-T10.3` `[logic]` «Bad variable token» — **PASS** (30 ms · tests/parser/themes-hints.test.ts)
- **Did:** `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card variant="{{$tone = neutral}}">{{body}}</bf-card>`); source `docs/spec.md` with `<!-- bf:req/card $:x k5my $tone:warn -->` above `First.` and `<!-- bf:req/card $1bad:v m2n3 -->` above `Second.`.
- **Result:** Build exits 0; stdout prints one report line naming `$:x` and one naming `$1bad:v`; `beautifact/docs/docs/spec.html` renders `<bf-card id="k5my" data-type="req" data-variant="card" variant="warn" ...>` and `<bf-card id="m2n3" data-type="req" data-variant="card" variant="neutral" ...>`.

### Mutation gaps

✅ `004-S01-T11.1` `[security]` «Content in an attribute becomes plain text» — **PASS** (50 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/default.html` holding `<bf-req><a class="direct" href="{{$url}}">direct</a><a class="padded" href="  {{$url}}">padded</a><a class="cond" href="{{#if $prefix}}https://example.com/{{/if}}{{$url}}">cond</a><a class="else" href="{{#if $a}}https://example.com/{{:else}}{{/if}}{{$url}}">else</a><a class="suffix" href="https://example.com/{{$slug}}">suffix</a>{{body}}</bf-req>`; `docs/spec.md` blocks passing unsafe URLs (`javascript:alert(1)`, `  \u0001javascript:alert(1)`, `java\tscript:alert(1)`, `/\t/evil.example/share`, `//evil.example`, `\\evil.example`, `data:text/html,x`) and safe URLs (`#sec`, `https://ok.example/p`, `http://ok.example`, `docs/a.html`, `""`), plus `$slug:a:b` on the suffix link.
- **Result:** Build exits 0; every unsafe URL renders as `href=""` on `direct`, `padded`, `cond` (when `$prefix` is absent), and `else` (when `$a` is absent); every safe URL is preserved as written; `suffix` keeps `href="https://example.com/a:b"`.

✅ `004-S01-T11.2` `[security]` «Unquoted placeholder is an error» — **PASS** (75 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/evt.html` (`<bf-card onclick="{{$x}}">{{body}}</bf-card>`), `req/doc.html` (`<iframe srcdoc='{{$x}}'></iframe>`), and `req/safe.html` (`<bf-card data-onclick="{{$x}}">{{body}}</bf-card>`); `docs/spec.md` using `req/evt`, `req/doc`, and `req/safe` with `$x:hi`.
- **Result:** Build exits 0; stdout prints one template error naming `req/evt.html` line `1` and one naming `req/doc.html` line `1`; `req/evt` and `req/doc` fall back to `<bf-req>`, while `req/safe` renders `<bf-card data-onclick="hi" ...>`.

✅ `004-S01-T11.3` `[security]` «Type folder and variation file» — **PASS** (40 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** `beautifact/config.json` with `"theme": "linked"`; symlink `beautifact/themes/linked` pointing to an outside directory holding `req/default.html` (`<bf-outside>{{body}}</bf-outside>`); `docs/spec.md` with `<!-- bf:req -->` above `Text.`.
- **Result:** Build exits 0; stdout prints a symlink warning naming `beautifact/themes/linked`; `<bf-outside>` does not appear in the page and the block renders as a plain `<div data-type="req" data-variant="default" ...>` holding `<p>Text.</p>`.

✅ `004-S01-T11.4` `[logic]` «Build attributes on the root» — **PASS** (39 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/ok.html` (`<bf-card data-note="id=1" data-alt='data-type=x'><span id="child">{{body}}</span></bf-card>`), and `req/condbad.html` (`<bf-card {{#if $x}}data-type="req"{{/if}}>{{body}}</bf-card>`); `docs/spec.md` using `req/ok` and `req/condbad`.
- **Result:** Build exits 0; `req/ok` renders `<bf-card data-note="id=1" data-alt='data-type=x' ...><span id="child">...</span></bf-card>` with no error; `req/condbad` prints a template error naming `req/condbad.html` line `1` and falls back to `<bf-req>`.

✅ `004-S01-T11.5` `[logic]` «Build attributes on the root» — **PASS** (37 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/card.html` (`<bf-card><h3>{{title}}</h3>{{body}}</bf-card>`) and `req/default.html` (`<bf-req><h4>{{title}}</h4>{{body}}</bf-req>`); `docs/spec.md` with top-level `### Top` + `<!-- bf:req/card k5my ^a1b2 ^c3d4 ~m9z0 >a1b2 -->` containing nested `#### Child` + `<!-- bf:req n1n2 -->` + `Inner.`, followed by a top-level `<!-- bf:req -->` (no id) above `Unidentified.`.
- **Result:** Build exits 0; in a single parsed HTML tree, `<bf-card>` has `id="k5my"`, `data-route="k5my"`, `data-depends="a1b2 c3d4"`, `data-mentions="m9z0"`, and `data-builds="a1b2"`; nested `<bf-req id="n1n2">` has no `data-route`; the un-ided top-level `<bf-req>` has `data-route="line-<N>"` matching its 1-based hint line.

✅ `004-S01-T11.6` `[logic]` «Content in an attribute becomes plain text» — **PASS** (27 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/card.html` holding `<bf-card data-summary="{{body}}"><h3>{{title}}</h3>{{body}}</bf-card>`; `docs/spec.md` with `### Heading` + `<!-- bf:req/card -->` + ``Use `a < b` & "c" & 'd' > e.``.
- **Result:** Build exits 0; `<bf-card>` has `data-summary` whose decoded attribute value is `Use a < b & "c" & 'd' > e.` (not `Heading`, and with no `<p>` or `<code>` tags).

✅ `004-S01-T11.7` `[logic]` «Near variation is fixed in the page» — **PASS** (27 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/steps.html` (`<bf-steps>{{body}}</bf-steps>`); `docs/spec.md` with `<!-- bf:req/step -->` above `Deleted char.` and `<!-- bf:req/stexz -->` above `Two edits.`.
- **Result:** Build exits 0; `req/step` renders through `<bf-steps data-variant="steps" ...>` with one `fixed:` line naming `step` and `steps`; `req/stexz` is NOT fixed, prints a warning naming `stexz`, and falls back to `<bf-req data-variant="default" ...>`.

✅ `004-S01-T11.8` `[logic]` «Broken variation falls back» — **PASS** (33 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/unclosedif.html` (`<bf-a>\n\n{{#if title}}hi\n</bf-a>`), `req/badcond.html` (`<bf-b>\n{{#if bogus}}hi{{/if}}\n</bf-b>`), `req/badvar.html` (`<bf-c>\n{{$1bad}}\n</bf-c>`), and `req/eoftag.html` (`<img src="a"`); `docs/spec.md` referencing all four variations.
- **Result:** Build exits 0; stdout prints one template error each for `req/unclosedif.html` line `3`, `req/badcond.html` line `2`, `req/badvar.html` line `2`, and `req/eoftag.html` line `1`; all four blocks fall back to `<bf-req data-variant="default" ...>`.

✅ `004-S01-T11.9` `[logic]` «Missing variable with no default» — **PASS** (22 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/card.html` holding `<bf-card {{#if $flag}}open{{:else}}closed{{/if}}>{{#if title}}<span>{{$yes}}</span>{{:else}}<span>{{$no}}</span>{{/if}}{{body}}</bf-card>`; `docs/spec.md` with `### Titled` + `<!-- bf:req/card $yes:ok -->` + `Body.`.
- **Result:** Build exits 0; `<bf-card>` has `closed` (no `open`) and `<span>ok</span>`; stdout prints NO unused-variable warning for `$yes` and prints one missing-variable warning naming `$no`.

✅ `004-S01-T11.10` `[logic]` «Bad variable token» — **PASS** (46 ms · tests/parser/themes-mutation-gaps.test.ts)
- **Did:** Theme `default` with `req/default.html` holding `<bf-req data-flag="{{$flag}}" data-path="{{$path}}">{{body}}</bf-req>`; `docs/spec.md` with `<!-- bf:req $flag $path:"a\b" $bad1:"unclosed -->` above `First.` and `<!-- bf:req $flag $path:"ok" $bad2:"x"y" -->` above `Second.`.
- **Result:** Build exits 0; stdout prints one warning naming `$bad1:"unclosed` and one naming `$bad2:"x"y"`; the first `<bf-req>` has `data-flag="true"` and `data-path="a\b"`.

## Checked at acceptance

- «Hint cost on the reference spec»: No public token-counter API exists; compare plain Markdown vs. one-hint-per-block token counts on the reference spec at acceptance to confirm it stays within 110%.
