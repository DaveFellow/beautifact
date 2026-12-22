# Acceptance · Slice 5 - Closing hints

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## What to check

- Check `S1`: a slot closed by id holds two paragraphs and a whole *«note»* block, in source order.
- Check `S2`: three wrong closing hints give three `W-close` lines, close nothing, and the page is still written.
- Check `S3`: `bf identify` adds an id to the opening hint only, so a bare `<!-- /bf -->` still matches it.
- Know this limit: if you forget the `-->` of a closing hint, the page hides everything up to the next `-->`, with no warning.
- No manual walk applies to this slice, because the pages are static HTML.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

Each sample ran the built `dist/bin.js` in a temporary project. The `req` template writes `{{slot.priority}}` and `{{body}}`. The `note` template is `<aside>{{body}}</aside>`.

### S1 «Close by id holds a nested block»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with this source:

```markdown
### Export
<!-- bf:req k5my -->
<!-- bf:#priority p1 -->
Priority: must

<!-- bf:note n1a2 -->
Ask the core team.

They own it.

<!-- /bf n1a2 -->
Owner: core

<!-- /bf p1 -->
The export keeps every field.
```

- 📄 **CLI output:** exit `0`, with no warning and no error line. The source file did not change.
- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<bf-req id="k5my" data-type="req" data-variant="default" data-route="k5my"><h3>Export</h3><span slot="priority"><p>Priority: must</p>
<aside id="n1a2" data-type="note" data-variant="default"><p>Ask the core team.</p>
<p>They own it.</p></aside>
<p>Owner: core</p></span><div class="body"><p>The export keeps every field.</p></div></bf-req>
```

- 🔁 **Rerun it yourself:** save that source as `docs/spec.md` in a project with those two templates, then run `node dist/bin.js build docs/spec.md`.

### S2 «Closing hints with nothing to close» 🔒

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with this source:

```markdown
### Export
<!-- bf:req k5my -->
<!-- bf:note n1a2 -->
First.

<!-- /bf zz99 -->
<!-- /bf n1a2 extra -->
<script>alert(1)</script>

<!-- /bf n1a2 -->
After.

<!-- /bf n1a2 -->
Last.
```

- 📄 **CLI output (exit `0`, empty stderr):**

```text
W-close /bf zz99 closes no open hint
W-close /bf n1a2 extra closes no open hint
W-close /bf n1a2 closes no open hint
```

- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<div class="body"><aside id="n1a2" data-type="note" data-variant="default"><p>First.</p>
<pre class="html">&lt;script&gt;alert(1)&lt;/script&gt;</pre></aside>
<p>After.</p>
<p>Last.</p></div>
```

- 🔁 **Rerun it yourself:** use the project from `S1` with this source, then run the same command.

### S3 «`bf identify` leaves closing hints alone»

- 👉 **Ran:** `node dist/bin.js identify docs/spec.md` on `<!-- bf:note -->`, `One.`, `Two.`, `<!-- /bf -->`, `After.`
- 📄 **CLI output (exit `0`, empty stderr):** `wrote: docs/spec.md oonu`
- 📄 **Source after the run** (this command writes no HTML):

```markdown
<!-- bf:note oonu -->
One.

Two.

<!-- /bf -->
After.
```

- 🔁 **Rerun it yourself:** use the project from `S1` with that source, then run `node dist/bin.js identify docs/spec.md`. The id is random.

## Proven by locked tests

- «Bare close covers two paragraphs» — `004-S05-T1.1` to `004-S05-T1.9`, `004-S05-T5.2`, `004-S05-T5.4`, `004-S05-T5.9`
- «Close by id holds a nested block» — `004-S05-T2.1`, `004-S05-T2.2`, `004-S05-T5.7`
- «Bare close after a nested hint» — `004-S05-T2.3`, `004-S05-T2.4`
- «Bare closes nest» 🟣 — `004-S05-T2.5`, `004-S05-T2.6`, `004-S05-T4.1`
- «Close by id ends the hints inside it» — `004-S05-T2.7`, `004-S05-T2.8`
- «Close with an unknown id» 🟣 ⚪ — `004-S05-T3.1` to `004-S05-T3.6`, `004-S05-T4.2`, `004-S05-T5.1`, `004-S05-T5.3`
- Earlier scenarios checked again with closing hints — `004-S05-T5.5`, `004-S05-T5.6`, `004-S05-T5.8`, `004-S05-T5.10` to `004-S05-T5.12`

```powershell
npx.cmd vitest run tests/parser/themes-closing-hints.test.ts tests/parser/themes-closing-hints-perf.test.ts tests/parser/themes-closing-hints-mutation-gaps.test.ts tests/e2e/themes-closing-hints.test.ts
```

## Summary

- [ ] «Built-tool samples S1–S3»
- [ ] «Proven by locked tests (6 delivered scenarios, 37 tests)»
