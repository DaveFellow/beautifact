# Acceptance · Slice 3 - Lists, fields, and the default theme

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## What to check

- Review `S1` to `S4`: each sample ran the built `dist/bin.js` binary in a temporary project folder.
- Check `S3` closely: `javascript:` after an empty `{{#each}}` becomes `href=""`, non-diagram SVG and `<script>` stay escaped, and a crossed `{{#each}}`/`{{#if}}` block reports once and falls back to `default.html`.
- Check `S4`: `bf export --feature` works on a themed project with no `config.types`, skips non-`ac` blocks, and writes only the steps present.
- All 17 delivered scenarios are locked across 33 tests in Vitest (`600` passing, `0` failing, `9` skipped).
- No manual UI screen walks apply to this slice because pages render static HTML.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

### S1 «Default theme builds `sec`, `req`, `ac`, `steps`, and live `diagram`»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with `themes/default/` copied into `beautifact/themes/default/` and `"theme": "default"`.
- 📄 **CLI output (exit `0`, empty stderr):**

```text
E-missing-hint "Auth Spec" heading has no bf hint, so it stays untyped
task-done-when t2n8 task does not say when it is done
```

- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<section id="s1a2" data-type="sec" data-variant="default" data-route="s1a2"><h2>Login</h2><article class="card" id="k5my" data-type="req" data-variant="default"><h3>Export the spec</h3><p>The user exports the spec.</p>
<dl id="a1b2" data-type="ac" data-variant="default"><div data-field="given"><dt>Given</dt><dd>a config</dd></div><div data-field="when"><dt>When</dt><dd>the user runs bf build</dd></div><div data-field="then"><dt>Then</dt><dd>the page builds</dd></div></dl></article>
<ol id="t2n8" data-type="steps" data-variant="default"><li>Build</li><li>Check</li></ol>
<figure id="d3k8" data-type="diagram" data-variant="default"><figcaption>Diagram</figcaption><svg><rect width="10" height="10"/></svg></figure></section>
```

- 🔁 **Rerun it yourself:** Copy `themes/default/` into a temp project with `"theme": "default"` and run `node dist/bin.js build docs/spec.md`.

### S2 «Paired tabs, item forms, lookup, and missing-When Gherkin»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with `ac/tabs.html` using `data-when="{{items.when}}"` and two `{{#each items}}` loops sharing `{{id}}`, plus a second `ac` block with `Then`, a two-line `Notes` item, and a one-line item.
- 📄 **CLI output:** exit `0`, empty stdout (zero warnings), empty stderr.
- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<bf-tabs data-when="the user runs bf build" id="k5my" data-type="ac" data-variant="tabs" data-route="k5my"><bf-tab panel="k5my-1" data-i="1">Given</bf-tab><bf-tab panel="k5my-2" data-i="2">When</bf-tab><bf-tab-panel name="k5my-1">a config</bf-tab-panel><bf-tab-panel name="k5my-2">the user runs bf build</bf-tab-panel></bf-tabs>
<dl id="a2b3" data-type="ac" data-variant="default" data-route="a2b3"><div data-field="then"><dt>Then</dt><dd>it renders first</dd></div><div data-field="notes"><dt>Notes</dt><dd>From two lines.</dd></div><div data-field=""><dt></dt><dd>Plain one-liner</dd></div></dl>
```

- 🔁 **Rerun it yourself:** Create a temp project with `ac/tabs.html` and both `ac` blocks, then run `node dist/bin.js build docs/spec.md`.

### S3 «Security escaping, URL check after empty loop, and crossed-block fallback»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with `$url:"javascript:alert(1)"` after `{{#each items}}https://x.example/{{/each}}`, non-diagram `<svg onclick="evil()">`, `<script>alert(1)</script>`, and `ac/broken.html` holding `{{#each items}}{{#if title}}x{{/each}}{{/if}}`.
- 📄 **CLI output (exit `0`, empty stderr):**

```text
E-template ac/broken.html:2 crossed block
```

- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<article id="r1a2" data-type="req" data-variant="default" data-route="r1a2"><a href="">go</a><div class="body"><pre class="html">&lt;svg onclick=&quot;evil()&quot;&gt;&lt;/svg&gt;</pre></div></article>
<dl id="c1d2" data-type="ac" data-variant="default" data-route="c1d2"><div data-field="when">run &lt;script&gt;alert(1)&lt;/script&gt;</div></dl>
```

- 🔁 **Rerun it yourself:** Put those two templates and Markdown blocks into a temp project and run `node dist/bin.js build docs/spec.md`.

### S4 «Themed `bf export --feature` without `config.types`»

- 👉 **Ran:** `node dist/bin.js export --feature docs/spec.md` with `themes/default/`, two `ac` blocks (`Lockout` and `Missing when`), and one `check` block.
- 📄 **CLI output (exit `0`, empty stderr):**

```text
wrote: beautifact/features/docs-spec.feature
```

- 📄 **Generated feature file (`beautifact/features/docs-spec.feature`):**

```gherkin
Feature: docs-spec

  Scenario: Lockout
    Given 4 failed attempts
    When the user fails once more
    Then login is blocked
    But the counter is not reset

  Scenario: Missing when
    Given a file
    Then it builds
```

- 🔁 **Rerun it yourself:** Copy `themes/default/` into a temp project with those blocks and run `node dist/bin.js export --feature docs/spec.md`.

## Proven by locked tests

- «Paired tabs share an id» 🟣 — `004-S03-T1.1`, `004-S03-T1.2`, `004-S03-T1.8`, `004-S03-T1.9`, `004-S03-T4.2`, `004-S03-T4.3`, `004-S03-T4.5`
- «Bold label» — `004-S03-T1.3`, `004-S03-T4.7`
- «Two-line item» — `004-S03-T1.4`
- «One-line item» — `004-S03-T1.5`
- «Item lookup by name» 🔒 — `004-S03-T1.6`, `004-S03-T1.7`, `004-S03-T4.1`, `004-S03-T4.4`
- «Acceptance block in the default theme» 🟣 — `004-S03-T2.1`, `004-S03-T2.5`
- «Requirement card in the default theme» 🔒 — `004-S03-T2.2`, `004-S03-T2.3`, `004-S03-T2.4`, `004-S03-T4.6`
- «Given When two Then and But» 🟣 — `004-S03-T2.6`, `004-S03-T3.1`, `004-S03-T4.8`
- «Missing When or Then is reported» — `004-S03-T3.2`
- «Missing When is not reported» — `004-S03-T3.3`
- «Missing Then is not reported» — `004-S03-T3.4`
- «More than one When is not reported» — `004-S03-T3.5`
- «Unusual order is not reported» — `004-S03-T3.6`
- «And or But first is not reported» — `004-S03-T3.7`
- «No steps is not reported» — `004-S03-T3.8`
- «Custom type with fields is not reported» — `004-S03-T3.9`
- «Other lint still reports» — `004-S03-T3.10`

```powershell
npx.cmd vitest run tests/parser/themes-loops-and-default.test.ts tests/parser/themes-loops-and-default-mutation-gaps.test.ts tests/e2e/themes-loops-and-default.test.ts
```

## Summary

- [ ] «Built-tool samples S1–S4»
- [ ] «Proven by locked tests (17 scenarios, 33 tests)»
