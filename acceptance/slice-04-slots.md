# Acceptance · Slice 4 - Slots

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## What to check

- Review `S1` to `S3`: each sample ran the built `dist/bin.js` binary in a temporary project folder.
- Check `S2`: a typed `note` block and a slotted list item both move into `footer`, while the unslotted list item stays in `{{body}}` and `items`.
- Check `S3`: orphan slots warn once and stay in place, missing slots warn once and stay in `{{body}}`, `javascript:` becomes `href=""`, `<script>` stays escaped, and `<style>` bare `<` falls back to `default.html`.
- All 6 delivered scenarios (plus template-guard regression checks from mutation testing) are locked across 35 tests in Vitest (`635` passing, `0` failing, `9` skipped).
- No manual UI screen walks apply to this slice because pages render static HTML.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

### S1 «Slot-only hints keep source order and move into a web-component slot»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with `req/card.html` holding `<span slot="footer">{{slot.priority}}</span><div class="body">{{body}}</div>` and two `<!-- bf:#priority -->` paragraphs around `Main body text.`.
- 📄 **CLI output:** exit `0`, empty stdout (zero warnings), empty stderr.
- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<bf-card id="k5my" data-type="req" data-variant="card" data-route="k5my"><span slot="footer"><p>Priority: must</p>
<p>Owner: core</p></span><div class="body"><p>Main body text.</p></div></bf-card>
```

- 🔁 **Rerun it yourself:** Create a temp project with `req/card.html` and the two `#priority` paragraphs, then run `node dist/bin.js build docs/spec.md`.

### S2 «Typed block in a slot, slot conditions, and slotted list item»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with `{{#if slot.priority}}<footer class="p">{{slot.priority}}</footer>{{:else}}<p class="empty">None</p>{{/if}}`, `{{#each items}}<span>{{item.body}}</span>{{/each}}`, a typed `note` with `#priority`, a list item `- <!-- bf:#priority -->`, `- Kept item`, and a second block without `#priority`.
- 📄 **CLI output:** exit `0`, empty stdout (zero warnings), empty stderr.
- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<bf-card id="k5my" data-type="req" data-variant="card" data-route="k5my"><footer class="p"><aside id="n1a2" data-type="note" data-variant="default"><p>Slotted note.</p></aside>
<p>Item priority.</p></footer><div class="items"><span>Kept item</span></div><div class="body"><ul><li>Kept item</li></ul></div></bf-card>
<bf-card id="m2n3" data-type="req" data-variant="card" data-route="m2n3"><p class="empty">None</p><div class="items"></div><div class="body"><p>Plain only.</p></div></bf-card>
```

- 🔁 **Rerun it yourself:** Create a temp project with those two `req/card` blocks and `note/default.html`, then run `node dist/bin.js build docs/spec.md`.

### S3 «Orphan slot, missing template slot, escaping, and rejected `<style>` bare `<`»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with a top-level `#priority` paragraph, `#notes` on a template without `{{slot.notes}}`, `#link` set to `javascript:alert(1)`, `#raw` holding ``run `bf` <script>alert(1)</script>``, and `req/badstyle.html` holding `<style>@media (width<{{$x}}){p{color:red}}</style>` on line 2.
- 📄 **CLI output (exit `0`, empty stderr):**

```text
E-template req/badstyle.html:2 bare < in style
W-slot priority priority has no hinted block around it
W-slot k5my notes is not in the template
W-unused-variable b1c2 $x is not used
```

- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<p>Loose note.</p>
<bf-card data-raw="run bf &lt;script&gt;alert(1)&lt;/script&gt;" id="k5my" data-type="req" data-variant="card" data-route="k5my"><a href="">open</a><div class="raw"><p>run <code>bf</code> &lt;script&gt;alert(1)&lt;/script&gt;</p></div><div class="body"><p>Fallback stays in body.</p></div></bf-card>
<article id="b1c2" data-type="req" data-variant="default" data-route="b1c2"><p>Uses default fallback.</p></article>
```

- 🔁 **Rerun it yourself:** Create a temp project with those templates and blocks, then run `node dist/bin.js build docs/spec.md`.

## Proven by locked tests

- «Slot-only hint» — `004-S04-T1.1`, `004-S04-T1.2`, `004-S04-T1.3`, `004-S04-T1.4`, `004-S04-T1.5`, `004-S04-T1.6`, `004-S04-T1.11`
- «Typed block in a slot» — `004-S04-T1.7`
- «Slot with no block around it» — `004-S04-T1.8`, `004-S04-T1.9`, `004-S04-T1.10`
- «Content moves to the slot» 🟣 🔒 — `004-S04-T2.1`, `004-S04-T2.2`, `004-S04-T2.3`, `004-S04-T2.4`, `004-S04-T2.5`, `004-S04-T2.6`, `004-S04-T2.7`, `004-S04-T2.13`, `004-S04-T2.15`, `004-S04-T2.16`
- «Two parts keep their order» — `004-S04-T2.8`
- «Template without that slot» — `004-S04-T2.9`, `004-S04-T2.10`, `004-S04-T2.11`, `004-S04-T2.12`, `004-S04-T2.14`
- «Template guard gaps (mutation audit)» 🔒 — `004-S04-T3.1`, `004-S04-T3.2`, `004-S04-T3.3`, `004-S04-T3.4`, `004-S04-T3.5`, `004-S04-T3.6`, `004-S04-T3.7`, `004-S04-T3.8`

```powershell
npx.cmd vitest run tests/parser/themes-slots.test.ts tests/parser/themes-slots-mutation-gaps.test.ts tests/e2e/themes-slots.test.ts
```

## Summary

- [ ] «Built-tool samples S1–S3»
- [ ] «Proven by locked tests (6 delivered scenarios + template guards, 35 tests)»
