# Test plan · Slice 1 - Themes and templates

AI-only. The user does not read this file.

## Theme folder

- T1.1 [logic] «Type folder and variation file»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"docs"}`; theme folder `beautifact/themes/docs/` holding `req/default.html` (`<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`), `req/steps.html` (`<bf-steps><h3>{{title}}</h3>{{body}}</bf-steps>`), plus ignored entries `assets/theme.css`, `README.md`, `Bad_Type/default.html`, `req/Notes.txt`, and `req/Bad_Var.html`; source `docs/spec.md` with `### First` + `<!-- bf:req -->` + `Alpha.` and `### Second` + `<!-- bf:req/steps -->` + `Beta.`.
  - Expect: Build exits 0 with no warnings; `beautifact/docs/docs/spec.html` renders the first block as `<bf-req data-type="req" data-variant="default" ...>` holding `<h3>First</h3>` and `<p>Alpha.</p>`, and the second as `<bf-steps data-type="req" data-variant="steps" ...>` holding `<h3>Second</h3>` and `<p>Beta.</p>`; ignored files and folders produce no warning and do not register types or variations.

- T1.2 [logic] «Type folder and variation file»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"]}` (no `"theme"` key); theme folder `beautifact/themes/default/req/default.html` (`<bf-req>{{body}}</bf-req>`); source `docs/spec.md` with `<!-- bf:req -->` above `Known.` and `<!-- bf:callout -->` above `Unknown.` (`callout` has no folder in `default`).
  - Expect: Build exits 0; stdout contains one report line naming unknown type `callout`; `beautifact/docs/docs/spec.html` renders `Known.` inside `<bf-req data-type="req" data-variant="default" ...>` and leaves `Unknown.` untyped (no `data-type="callout"` element) while keeping the text `Unknown.` in the page.

- T1.3 [security] «Type folder and variation file»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; `beautifact/themes/default/req/default.html` (`<bf-req>{{body}}</bf-req>`); symlink `beautifact/themes/default/req/linked.html` pointing to an HTML file outside `beautifact/` (`<bf-evil>{{body}}</bf-evil>`); symlink `beautifact/themes/default/ext` pointing to a folder outside `beautifact/` holding `default.html` (`<bf-ext>{{body}}</bf-ext>`); source `docs/spec.md` with `<!-- bf:req/linked -->` above `A.` and `<!-- bf:ext -->` above `B.`.
  - Expect: Build exits 0; stdout prints one warning line for `linked.html` and one warning line for `ext`; neither symlink target is used (`<bf-evil>` and `<bf-ext>` do not appear in `beautifact/docs/docs/spec.html`); `A.` falls back to `<bf-req data-type="req" data-variant="default" ...>` and `ext` is reported as an unknown type.

- T1.4 [logic] «Missing theme folder»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"missing"}` and no `beautifact/themes/missing/` folder on disk; source `docs/spec.md` with `### Export` + `<!-- bf:req k5my -->` + `Body text.`.
  - Expect: Build exits 0; stdout prints one report line naming `missing` (and does not report `req` as an unknown type); `beautifact/docs/docs/spec.html` is written with the built-in page shell and renders the block as `<div id="k5my" data-type="req" data-variant="default" ...>` with a non-empty `data-route` holding `<h3>Export</h3>` and `<p>Body text.</p>`.

- T1.5 [security] «Missing theme folder»
  - Input: `beautifact/config.json` with `"theme": "../outside"` on line 4, an outside folder `outside/req/default.html` holding `<bf-outside>{{body}}</bf-outside>`, and a valid `beautifact/themes/default/req/default.html` holding `<bf-default>{{body}}</bf-default>`; source `docs/spec.md` with `<!-- bf:req -->` above `Safe.`.
  - Expect: Build exits 0; stdout prints one report line naming `config.json`, line `4`, and `../outside`; `beautifact/docs/docs/spec.html` renders `<bf-default data-type="req" data-variant="default" ...>` holding `<p>Safe.</p>` and contains no `<bf-outside>`.

- T1.6 [security] «Theme files are not run»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; `beautifact/themes/default/req/default.html` holding `<bf-req>{{body}}<script>alert(1)</script></bf-req>` and `beautifact/themes/default/req/probe.html` holding `<bf-probe>{{body}}<script>globalThis.__bfThemeRan = true</script></bf-probe>`; source `docs/spec.md` with `<!-- bf:req -->` above `Text.` and `<!-- bf:req/probe -->` above `Probe.`.
  - Expect: Build exits 0; `beautifact/docs/docs/spec.html` contains `<script>alert(1)</script>` inside `<bf-req>` and `<script>globalThis.__bfThemeRan = true</script>` inside `<bf-probe>`; in the build process, `globalThis.__bfThemeRan` stays `undefined`.

## Default variation

- T2.1 [logic] «Hint with no variation»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req-default>{{body}}</bf-req-default>`) and `req/card.html` (`<bf-req-card>{{body}}</bf-req-card>`); source `docs/spec.md` with `<!-- bf:req -->` above `Hello.`.
  - Expect: Build exits 0 with no warnings; `beautifact/docs/docs/spec.html` renders `<bf-req-default data-type="req" data-variant="default" ...>` holding `<p>Hello.</p>` and contains no `<bf-req-card>`.

- T2.2 [logic] «Near variation is fixed in the page»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/steps.html` (`<bf-steps>{{body}}</bf-steps>`); source `docs/spec.md` with `<!-- bf:req/stesp -->` above `Run build.`.
  - Expect: Build exits 0; stdout contains one `fixed:` line naming both `stesp` and `steps`; `beautifact/docs/docs/spec.html` renders `<bf-steps data-type="req" data-variant="steps" ...>` holding `<p>Run build.</p>`; `docs/spec.md` bytes are identical to before the build.

- T2.3 [logic] «Unknown variation falls back»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/steps.html` (`<bf-steps>{{body}}</bf-steps>`); source `docs/spec.md` with `<!-- bf:req/gallery -->` above `Photos.`.
  - Expect: Build exits 0; stdout contains one warning line naming `gallery` and no `fixed:` line; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<p>Photos.</p>`.

- T2.4 [logic] «Unknown variation falls back»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/card.html` (`<bf-card>{{body}}</bf-card>`), and `req/cart.html` (`<bf-cart>{{body}}</bf-cart>`); source `docs/spec.md` with `<!-- bf:req/cars -->` above `Ambiguous.`.
  - Expect: Build exits 0; stdout contains one warning line naming `cars`, `card`, and `cart` and no `fixed:` line; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<p>Ambiguous.</p>`.

- T2.5 [logic] «Type with no default»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `note/side.html` (`<aside>{{body}}</aside>`) and no `note/default.html`; source `docs/spec.md` with `<!-- bf:note -->` above `Side note.` and `<!-- bf:note/side -->` above `Explicit side.`.
  - Expect: Build exits 0 with no warning or error; `beautifact/docs/docs/spec.html` renders the first block as `<div data-type="note" data-variant="default" ...>` holding `<p>Side note.</p>`, and the second as `<aside data-type="note" data-variant="side" ...>` holding `<p>Explicit side.</p>`.

## Variation metadata

- T3.1 [logic] «Description is read and not written»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` starting with whitespace then `<!--\ndescription: A requirement.\n-->\n<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`; source `docs/spec.md` with `### Auth` + `<!-- bf:req -->` + `Users sign in.`.
  - Expect: Build exits 0 with no warnings; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<h3>Auth</h3>` and `<p>Users sign in.</p>`, and contains neither the metadata comment nor `description:` nor `A requirement.`.

- T3.2 [logic] «Unknown metadata key»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/card.html` starting with `<!--\ndescription: Card layout.\ncolour: red\n-->\n<bf-card>{{body}}</bf-card>`; source `docs/spec.md` with `<!-- bf:req/card -->` above `Painted.`.
  - Expect: Build exits 0; stdout prints one warning line naming `req/card.html` and `colour`; `beautifact/docs/docs/spec.html` renders `<bf-card data-type="req" data-variant="card" ...>` holding `<p>Painted.</p>`, and omits the metadata comment and its text.

## Template placeholders

- T4.1 [logic] «Variable and default»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` holding `<bf-card variant="{{$tone =   neutral  }}"><style>:host { --accent: {{$accent = blue}}; }</style>{{body}}</bf-card>`; source `docs/spec.md` with `<!-- bf:req/card $tone:danger $accent:red -->` above `First.` and `<!-- bf:req/card -->` above `Second.`.
  - Expect: Build exits 0 with no warnings; in `beautifact/docs/docs/spec.html`, the first `<bf-card>` has `variant="danger"` and `--accent: red`, and the second `<bf-card>` has `variant="neutral"` and `--accent: blue`.

- T4.2 [logic] «Title and body»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `sec/default.html` (`<section><h2>{{title}}</h2>{{body}}</section>`) and `req/default.html` (`<article><h3>{{title}}</h3>{{body}}</article>`); source `docs/spec.md` with `## Export` + `<!-- bf:sec -->`, nested `### Export the spec` + `<!-- bf:req -->` + `The user runs bf export.`, and a standalone `<!-- bf:req -->` above `No heading.`.
  - Expect: Build exits 0; `<section data-type="sec" data-variant="default" ...>` holds `<h2>Export</h2>` and nests `<article data-type="req" data-variant="default" ...>` holding `<h3>Export the spec</h3>` and `<p>The user runs bf export.</p>`; the standalone `<article>` holds an empty `<h3></h3>` and `<p>No heading.</p>`.

- T4.3 [logic] «Literal braces»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` holding `<bf-req><span>\{{ count }}</span>{{body}}</bf-req>`; source `docs/spec.md` with `<!-- bf:req -->` above `Body.`.
  - Expect: Build exits 0 with no warnings or template errors; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` containing `<span>{{ count }}</span>` without the leading backslash.

- T4.4 [logic] «Script content is raw»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` holding `<bf-req>{{body}}<script>let a = "{{$tone}}"; if ("{{#if title}}") {}</script></bf-req>`; source `docs/spec.md` with `<!-- bf:req -->` above `Body.` (no `$tone` variable in the hint).
  - Expect: Build exits 0 with no missing-variable warning for `$tone` and no template error; `beautifact/docs/docs/spec.html` holds `<script>let a = "{{$tone}}"; if ("{{#if title}}") {}</script>` unchanged inside `<bf-req>`.

## Template conditions

- T5.1 [logic] «Boolean attribute»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` holding `<bf-card {{#if $elevated}}elevated{{/if}} {{#if !$compact}}spacious{{/if}}>{{body}}</bf-card>`; source `docs/spec.md` with four blocks: (1) `<!-- bf:req/card $elevated -->`, (2) `<!-- bf:req/card $elevated:false $compact -->`, (3) `<!-- bf:req/card $elevated:"" -->`, and (4) `<!-- bf:req/card -->`.
  - Expect: Build exits 0 with no unused-variable or missing-variable warnings; in `beautifact/docs/docs/spec.html`, block 1 has `elevated` and `spacious`, block 2 has neither `elevated` nor `spacious`, block 3 has no `elevated` and has `spacious`, and block 4 has no `elevated` and has `spacious`.

- T5.2 [logic] «Else branch»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` holding `<bf-req>{{#if title}}<h3>{{title}}</h3>{{:else}}<hr>{{/if}}{{#if body}}<div class="has-body">{{body}}</div>{{:else}}<p class="empty">none</p>{{/if}}</bf-req>`; source `docs/spec.md` with (1) `<!-- bf:req -->` above `Just body.`, (2) `### Heading only` + `<!-- bf:req -->`, and (3) `### Next` + `<!-- bf:req -->` + `With both.`.
  - Expect: Build exits 0; block 1 holds `<hr>`, no `<h3>`, and `<div class="has-body"><p>Just body.</p></div>`; block 2 holds `<h3>Heading only</h3>`, no `<hr>`, and `<p class="empty">none</p>`; block 3 holds `<h3>Next</h3>` and `<div class="has-body"><p>With both.</p></div>`.

## Placeholder escaping

- T6.1 [security] «Variable between tags is escaped»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` holding `<bf-req><span>{{$label}}</span>{{body}}</bf-req>`; source `docs/spec.md` with `<!-- bf:req $label:"<b>x</b>" -->` above `Body.`.
  - Expect: Build exits 0; in `beautifact/docs/docs/spec.html`, `<span>` holds `&lt;b&gt;x&lt;/b&gt;` (visible text `<b>x</b>`), and the page has no `<b>` element from `$label`.

- T6.2 [security] «Content in an attribute becomes plain text»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` holding `<bf-card label="{{title}}" variant="{{$tone = plain}}"><h3>{{title}}</h3>{{body}}</bf-card>`; source `docs/spec.md` with ``### Export the `spec` `` + `<!-- bf:req/card $tone:"a\" onclick=\"alert(1)" -->` + `Body.`.
  - Expect: Build exits 0; in `beautifact/docs/docs/spec.html`, `<bf-card>` has `label="Export the spec"` (inline code converted to plain text inside the attribute), `<h3>Export the <code>spec</code></h3>` between tags, and its `variant` attribute has quotes escaped so `<bf-card>` has no `onclick` attribute.

- T6.3 [security] «Unquoted placeholder is an error»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/bad.html` holding `<bf-card variant={{$tone}}>{{body}}</bf-card>` on line 1; source `docs/spec.md` with `<!-- bf:req/bad $tone:info -->` above `Body.`.
  - Expect: Build exits 0; stdout prints one report line naming `req/bad.html` and line `1`; `req/bad.html` is not used (`<bf-card` absent) and the block falls back to `<bf-req data-type="req" data-variant="default" ...>`.

- T6.4 [security] «Unquoted placeholder is an error»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`) and `req/tagph.html` holding `<bf-card {{$attr}}>{{body}}</bf-card>` on line 1; source `docs/spec.md` with `<!-- bf:req/tagph $attr:open -->` above `Body.`.
  - Expect: Build exits 0; stdout prints one report line naming `req/tagph.html` and line `1`; `req/tagph.html` is not used (`<bf-card` absent) and the block falls back to `<bf-req data-type="req" data-variant="default" ...>`.

## Root element

- T7.1 [e2e] «Build attributes on the root»
  - Input: Built CLI via `buildBfCommand()` running `bf build docs/spec.md`; `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"docs"}`; theme `docs` with `req/card.html` (`<bf-card class="item"><h3>{{title}}</h3>{{body}}</bf-card>`) and `req/default.html` (`<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`); source `docs/spec.md` with `### Base` + `<!-- bf:req a1b2 -->` + `Base.`, `### Ref` + `<!-- bf:req m9z0 -->` + `Ref.`, `### Target` + `<!-- bf:req/card k5my ^a1b2 ~m9z0 >a1b2 -->` + `Target.`, and nested `#### Child` + `<!-- bf:req c3d4 -->` + `Nested.` inside `Target`.
  - Expect: Exit code 0, stderr empty, `docs/spec.md` bytes unchanged; `beautifact/docs/docs/spec.html` renders `<bf-card>` with `class="item"`, `id="k5my"`, `data-type="req"`, `data-variant="card"`, a non-empty `data-route`, `data-depends="a1b2"`, `data-mentions="m9z0"`, and `data-builds="a1b2"`; nested `<bf-req id="c3d4" data-type="req" data-variant="default">` has no `data-route`; the page contains no hidden `<a data-ref` citation link.

- T7.2 [logic] «Build attributes on the root»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/ownid.html` (`<bf-card id="fixed">{{body}}</bf-card>`), and `req/owntype.html` (`<bf-card data-type="req">{{body}}</bf-card>`); source `docs/spec.md` using `<!-- bf:req/ownid -->` above `A.` and `<!-- bf:req/owntype -->` above `B.`.
  - Expect: Build exits 0; stdout prints one report line naming `req/ownid.html` and line `1` and one naming `req/owntype.html` and line `1`; neither broken template is used (`<bf-card` absent) and both blocks render through `<bf-req data-type="req" data-variant="default" ...>`.

- T7.3 [logic] «Two root elements»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/two.html` (`<h3>{{title}}</h3><div>{{body}}</div>`), `req/none.html` (`plain {{body}}`), and `req/condroot.html` (`{{#if title}}<bf-card>{{title}}</bf-card>{{/if}}`); source `docs/spec.md` with blocks using `req/two`, `req/none`, and `req/condroot`.
  - Expect: Build exits 0; stdout prints one report line each naming `req/two.html`, `req/none.html`, and `req/condroot.html` with its line number; none of the three is used and all three blocks fall back to `<bf-req data-type="req" data-variant="default" ...>`.

## Template errors

- T8.1 [e2e] «Broken variation falls back»
  - Input: Built CLI via `buildBfCommand()` running `bf build docs/spec.md`; `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`), `req/steps.html` (`<bf-steps>{{body}}</bf-steps>`), and `req/card.html` holding `<!--\ndescription: Broken.\n-->\n<bf-card>\n{{#if title}}<h3>{{title}}</h3>\n{{body}}\n</bf-card>` (unclosed `{{#if` on line 5); source `docs/spec.md` with two blocks using `<!-- bf:req/card -->` (`First.` and `Second.`) and one block using `<!-- bf:req/stesp -->` (`Third.`).
  - Expect: Exit code 0, stderr empty, `docs/spec.md` bytes unchanged; stdout prints exactly one report line naming `req/card.html` and line `5` (not repeated for the second block), plus one `fixed:` line naming `stesp` and `steps`; `beautifact/docs/docs/spec.html` renders the first two blocks through `<bf-req data-type="req" data-variant="default" ...>` and the third through `<bf-steps data-type="req" data-variant="steps" ...>`.

- T8.2 [logic] «Broken variation falls back»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{unknownThing}}</bf-req>` on line 1), `note/default.html` (`<bf-note>{{body}}</bf-note>`), `note/badblock.html` (`<bf-x>{{#unless title}}hi{{/unless}}</bf-x>` on line 1), and `note/nestedloop.html` (`<bf-y>{{#each items}}{{#each items}}{{item}}{{/each}}{{/each}}</bf-y>` on line 1); source `docs/spec.md` with `<!-- bf:req -->` above `Plain fallback.`, `<!-- bf:note/badblock -->` above `Bad block.`, and `<!-- bf:note/nestedloop -->` above `Nested loop.`.
  - Expect: Build exits 0; stdout prints one report line each naming `req/default.html` line `1`, `note/badblock.html` line `1`, and `note/nestedloop.html` line `1`; the `req` block renders as `<div data-type="req" data-variant="default" ...>` holding `<p>Plain fallback.</p>` (no `<bf-req>`); both `note` blocks fall back to `<bf-note data-type="note" data-variant="default" ...>`.

- T8.3 [logic] «Unused variable»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req>{{body}}</bf-req>`); source `docs/spec.md` with `<!-- bf:req $colour:red -->` above `Still renders.`.
  - Expect: Build exits 0; stdout prints one warning line naming `$colour`; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<p>Still renders.</p>`.

- T8.4 [logic] «Missing variable with no default»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req><bf-badge>{{$priority}}</bf-badge>{{body}}</bf-req>`); source `docs/spec.md` with `<!-- bf:req -->` above `No priority.`.
  - Expect: Build exits 0; stdout prints one warning line naming `$priority`; `beautifact/docs/docs/spec.html` renders `<bf-req data-type="req" data-variant="default" ...>` holding `<bf-badge></bf-badge>` and `<p>No priority.</p>`.

- T8.5 [logic] «Unused variable»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card variant="{{$tone}}">{{body}}</bf-card>`); source `docs/spec.md` with `<!-- bf:req/card $tone:info $tone:danger -->` above `Duplicate.`.
  - Expect: Build exits 0; stdout prints one warning line naming `$tone`; `beautifact/docs/docs/spec.html` renders `<bf-card variant="danger" data-type="req" data-variant="card" ...>` holding `<p>Duplicate.</p>`.

## Hint types the block

- T9.1 [logic] «Hint under a heading types the section»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card><h3>{{title}}</h3>{{body}}</bf-card>`) and `req/default.html` (`<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`); source `docs/spec.md` with `### Export the spec` + `<!-- bf:req/card k5my -->` + `Paragraph one.` + `Paragraph two.` followed by `### Next section` + `<!-- bf:req -->` + `Other.`.
  - Expect: Build exits 0; `beautifact/docs/docs/spec.html` renders the first section as `<bf-card id="k5my" data-type="req" data-variant="card" ...>` with a non-empty `data-route` holding `<h3>Export the spec</h3>`, `<p>Paragraph one.</p>`, and `<p>Paragraph two.</p>` (and not `Next section`), followed by sibling `<bf-req data-type="req" data-variant="default" ...>`.

- T9.2 [logic] «Hint above a heading is ignored»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card><h3>{{title}}</h3>{{body}}</bf-card>`); source `docs/spec.md` with `<!-- bf:req/card -->` directly above `### Ignored heading` and `Untyped text.`, followed by `### Typed heading` + `<!-- bf:req/card -->` + `Typed text.`.
  - Expect: Build exits 0; stdout reports `Ignored heading` as missing a hint; `beautifact/docs/docs/spec.html` contains only one `<bf-card>` (wrapping `Typed heading`), while `<h3>Ignored heading</h3>` stays untyped outside any `<bf-card>`.

- T9.3 [logic] «Hint above a heading counts for the heading above it»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `sec/default.html` (`<bf-sec><h2>{{title}}</h2>{{body}}</bf-sec>`); source `docs/spec.md` with `## First section`, then `<!-- bf:sec s1a2 -->` on the next line, then `### Second heading` and `Body.` with no hint under `### Second heading`.
  - Expect: Build exits 0; stdout reports `Second heading` as missing a hint; `beautifact/docs/docs/spec.html` renders `<bf-sec id="s1a2" data-type="sec" data-variant="default" ...>` holding `<h2>First section</h2>`, and `### Second heading` stays untyped.

- T9.4 [logic] «Hint above another element types it»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `note/callout.html` (`<bf-callout>{{body}}</bf-callout>`); source `docs/spec.md` with `<!-- bf:note/callout -->` above `A note.`, `<!-- bf:note/callout -->` above `- One\n- Two`, and `<!-- bf:note/callout -->` above ```` ```ts\nconst x = 1;\n``` ````.
  - Expect: Build exits 0; `beautifact/docs/docs/spec.html` holds three `<bf-callout data-type="note" data-variant="callout" ...>` elements wrapping respectively `<p>A note.</p>`, the `<ul>` list, and the `<pre><code>` code fence.

- T9.5 [logic] «Hint under a heading includes the heading»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card><header>{{title}}</header><div class="content">{{body}}</div></bf-card>`); source `docs/spec.md` with `### Login rules` + `<!-- bf:req/card -->` + `Users need MFA.`.
  - Expect: Build exits 0; `beautifact/docs/docs/spec.html` renders `<bf-card data-type="req" data-variant="card" ...>` holding `<header>Login rules</header>` and `<div class="content"><p>Users need MFA.</p></div>`, with no duplicate `<h3>Login rules</h3>` outside `<bf-card>` or inside `<div class="content">`.

## Hint variables

- T10.1 [logic] «Three variable forms»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req><h3>{{title}}</h3>{{body}}</bf-req>`) and `req/card.html` (`<bf-card variant="{{$tone}}" {{#if $elevated}}elevated{{/if}}><span class="t">{{$title}}</span>{{body}}</bf-card>`); source `docs/spec.md` with `### Base` + `<!-- bf:req a1b2 -->` + `Base.` and `### Item` + `<!-- bf:req/card $tone:danger ^a1b2 $title:"Export the spec" k5my $elevated -->` + `Body.`.
  - Expect: Build exits 0 with no warnings; `beautifact/docs/docs/spec.html` renders `<bf-card>` with `id="k5my"`, `data-type="req"`, `data-variant="card"`, `data-depends="a1b2"`, `variant="danger"`, `elevated`, and `<span class="t">Export the spec</span>`.

- T10.2 [logic] «Quote inside a value»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/default.html` (`<bf-req data-label="{{$label}}"><span>{{$label}}</span>{{body}}</bf-req>`); source `docs/spec.md` with `<!-- bf:req $label:"Say \"hi\"" -->` above `Body.`.
  - Expect: Build exits 0 with no warnings; in `beautifact/docs/docs/spec.html`, `<bf-req>` has `data-label` whose decoded value is `Say "hi"` (quotes escaped in raw HTML) and `<span>` whose text content is `Say "hi"`.

- T10.3 [logic] «Bad variable token»
  - Input: `beautifact/config.json` with `{"mode":"manual","watch":["docs/**/*.md"],"theme":"default"}`; theme `default` with `req/card.html` (`<bf-card variant="{{$tone = neutral}}">{{body}}</bf-card>`); source `docs/spec.md` with `<!-- bf:req/card $:x k5my $tone:warn -->` above `First.` and `<!-- bf:req/card $1bad:v m2n3 -->` above `Second.`.
  - Expect: Build exits 0; stdout prints one report line naming `$:x` and one naming `$1bad:v`; `beautifact/docs/docs/spec.html` renders `<bf-card id="k5my" data-type="req" data-variant="card" variant="warn" ...>` and `<bf-card id="m2n3" data-type="req" data-variant="card" variant="neutral" ...>`.

## Assumptions

- [themes] «Fallback data-variant value»: `"default"` on every plain `div` fallback (missing theme folder, type without `default.html`, or broken `default.html`) — keeps `data-type` and `data-variant` present on every rendered block root as «Root element» specifies. Change it in the theme block renderer in `src/`. Other options: omit `data-variant` on fallback `div` (breaks the invariant that every rendered block carries `data-variant`).
- [themes] «Fallback div heading content»: a heading-attached block that falls back to a plain `div` includes its heading element before its rendered body — keeps heading text visible as «Hint types the block» requires. Change it in the theme fallback renderer in `src/`. Other options: drop the heading in the fallback `div` (loses section headings).
- [themes] «Near-variation edit distance»: Damerau-Levenshtein distance 1 (insert, delete, substitute, or adjacent transposition) — matches the spec scenario `stesp` to `steps` and `decisions/themes.md` D1. Change it in the variation lookup in `src/`. Other options: plain Levenshtein distance 1 (`stesp` to `steps` would be distance 2 and miss the spec scenario).
- [themes] «Conditional-only variable warning»: testing `$name` in `{{#if $name}}` or `{{#if !$name}}` counts as using `$name` (no unused-variable warning when present) and does not print a missing-variable warning when absent — supports optional boolean flags such as `{{#if $elevated}}elevated{{/if}}`. Change it in the template variable checker in `src/`. Other options: warn when an `{{#if $name}}` variable is omitted (breaks optional boolean attributes).
- [themes] «Theme diagnostic prefixes»: `E-` for template errors and unknown types/themes, `W-` for theme symlink, unknown metadata key, unknown variation fallback, unused/missing/duplicate variable, and bad variable token warnings, and `fixed:` for near-variation fixes — matches `specs.md` §7 and `decisions/config.md` D19. Change it in the theme diagnostic emitter in `src/`. Other options: use `E-` for every theme warning (mixes non-fatal warnings with errors).

## Checked at acceptance

- «Hint cost on the reference spec»: No public token-counter API exists; compare plain Markdown vs. one-hint-per-block token counts on the reference spec at acceptance to confirm it stays within 110%.
