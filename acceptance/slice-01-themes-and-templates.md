# Acceptance · Slice 1 - Themes and templates

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## What to check

- Check `W1` first: confirm the hint token overhead on your real reference spec stays within `110%`.
- Review `S1` to `S3`: each sample ran the built `dist/bin.js` command in a temporary project.
- Option A is active (`design.md` D12): projects with no `theme` key and no `beautifact/themes/<theme>/` folder still use the legacy path until Slice 7.
- All 31 automated scenarios and 10 mutation-gap security checks are locked in Vitest (`551` passing, `0` failing, `9` skipped).
- No manual UI screen walks apply to this slice because themes render static HTML pages.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## W1 «Hint cost on the reference spec»

- 🧰 **Setup, once:** Run `npm run build` in this repo so `dist/bin.js` matches `src/`.
- [ ] W1.1 «Check token ratio on a full spec»
  - 👉 **Do:** Count tokens on `specs.md` (or your reference spec) with plain Markdown and with one bare `<!-- bf:req -->` hint per block.
  - 👀 **You should see:** The hinted file stays at or below `110%` of the plain token count (`3000 → 3080` chars, `102.7%`, on the first 5 headings of `specs.md`; `348 → 418` chars, `120.1%`, on the short `LOGIN_SOURCE` test fixture).

## Built-tool sample

### S1 «Theme folder, metadata stripping, variables, and root attributes»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with `"theme": "docs"`, `req/default.html` (carrying `description: A requirement.`), `req/card.html` (`variant="{{$tone = neutral}}" {{#if $elevated}}elevated{{/if}}`), `<!-- bf:req a1b2 -->`, and `<!-- bf:req/card k5my ^a1b2 $tone:danger $elevated -->`.
- 📄 **CLI output:** exit `0`, clean stdout (zero warnings), empty stderr.
- 📄 **Generated HTML snippet:**

```html
<bf-req id="a1b2" data-type="req" data-variant="default" data-route="a1b2"><h3>Base</h3><p>Base text.</p></bf-req>
<bf-card variant="danger" elevated id="k5my" data-type="req" data-variant="card" data-route="k5my" data-depends="a1b2"><h3>Export the spec</h3><p>The user runs bf export.</p></bf-card>
```

- 🔁 **Rerun it yourself:** Copy those two template files and `docs/spec.md` into a temp folder with `"theme": "docs"` in `beautifact/config.json`, then run `node dist/bin.js build docs/spec.md`.

### S2 «Near-variation fix and variable warnings»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with `"theme": "default"`, `<!-- bf:req/stesp -->`, and `<!-- bf:req $colour:red -->` against `req/default.html` (`<bf-badge>{{$priority}}</bf-badge>`) and `req/steps.html`.
- 📄 **CLI output:**

```text
W-unused-variable "Missing priority." $colour is not used
W-missing-variable "Missing priority." $priority is missing, so it is empty
fixed: "Run build." stesp→steps
```

- 📄 **Generated HTML snippet:**

```html
<bf-steps data-type="req" data-variant="steps" data-route="line-1"><p>Run build.</p></bf-steps>
<bf-req data-type="req" data-variant="default" data-route="line-4"><bf-badge></bf-badge><p>Missing priority.</p></bf-req>
```

- 🔁 **Rerun it yourself:** Put those two variations under `beautifact/themes/default/req/` and run `node dist/bin.js build docs/spec.md`.

### S3 «Escaping, raw script, URL guard, and broken-template fallback»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md` with broken `req/broken.html` (`<bf-broken>{{#if title}}oops</bf-broken>`), `### Export \`spec\``, and `<!-- bf:req/broken $label:"<b>x</b>" $url:javascript:alert(1) -->`.
- 📄 **CLI output:**

```text
E-template req/broken.html:1 unclosed if
```

- 📄 **Generated HTML snippet:**

```html
<bf-req label="Export spec" data-label="&lt;b&gt;x&lt;/b&gt;" data-type="req" data-variant="default" data-route="line-2"><a href="">link</a><span>&lt;b&gt;x&lt;/b&gt;</span><p>Safe body.</p><script>let x = "{{$tone}}";</script></bf-req>
```

- 🔁 **Rerun it yourself:** Add the broken `req/broken.html` beside `req/default.html` and run `node dist/bin.js build docs/spec.md`.

## Proven by locked tests

- «Type folder and variation file» 🔒 — `004-S01-T1.1`, `004-S01-T1.2`, `004-S01-T1.3`, `004-S01-T11.3`
- «Missing theme folder» 🔒 — `004-S01-T1.4`, `004-S01-T1.5`
- «Theme files are not run» 🔒 — `004-S01-T1.6`
- «Hint with no variation» — `004-S01-T2.1`
- «Near variation is fixed in the page» — `004-S01-T2.2`, `004-S01-T11.7`
- «Unknown variation falls back» — `004-S01-T2.3`, `004-S01-T2.4`
- «Type with no default» — `004-S01-T2.5`
- «Description is read and not written» — `004-S01-T3.1`
- «Unknown metadata key» — `004-S01-T3.2`
- «Variable and default» — `004-S01-T4.1`
- «Title and body» — `004-S01-T4.2`
- «Literal braces» — `004-S01-T4.3`
- «Script content is raw» — `004-S01-T4.4`
- «Boolean attribute» — `004-S01-T5.1`
- «Else branch» — `004-S01-T5.2`
- «Variable between tags is escaped» 🔒 — `004-S01-T6.1`
- «Content in an attribute becomes plain text» 🔒 — `004-S01-T6.2`, `004-S01-T11.1`, `004-S01-T11.6`
- «Unquoted placeholder is an error» 🔒 — `004-S01-T6.3`, `004-S01-T6.4`, `004-S01-T11.2`
- «Build attributes on the root» 🟣 — `004-S01-T7.1`, `004-S01-T7.2`, `004-S01-T11.4`, `004-S01-T11.5`
- «Two root elements» — `004-S01-T7.3`
- «Broken variation falls back» 🟣 — `004-S01-T8.1`, `004-S01-T8.2`, `004-S01-T11.8`
- «Unused variable» — `004-S01-T8.3`, `004-S01-T8.5`
- «Missing variable with no default» — `004-S01-T8.4`, `004-S01-T11.9`
- «Hint under a heading types the section» — `004-S01-T9.1`
- «Hint above a heading is ignored» — `004-S01-T9.2`
- «Hint above a heading counts for the heading above it» — `004-S01-T9.3`
- «Hint above another element types it» — `004-S01-T9.4`
- «Hint under a heading includes the heading» — `004-S01-T9.5`
- «Three variable forms» — `004-S01-T10.1`
- «Quote inside a value» — `004-S01-T10.2`
- «Bad variable token» — `004-S01-T10.3`, `004-S01-T11.10`

```powershell
npx.cmd vitest run tests/parser/themes-folder.test.ts tests/parser/themes-variations.test.ts tests/parser/themes-templates.test.ts tests/parser/themes-roots-and-errors.test.ts tests/parser/themes-hints.test.ts tests/parser/themes-mutation-gaps.test.ts tests/e2e/themes-build.test.ts
```

## Summary

- [ ] «W1 Hint cost on the reference spec»
- [ ] «Built-tool samples S1–S3»
- [ ] «Proven by locked tests (31 scenarios, 49 tests)»
