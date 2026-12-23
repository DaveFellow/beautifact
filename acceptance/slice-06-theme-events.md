# Acceptance · Slice 6 - Theme events

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## What to check

- Do `W1` first: the locked tests run the page's scripts in a simulated browser, so nobody has clicked a real page yet.
- Check `S2`: a bad handler name gives one `E-` line, and the block uses `default.html`.
- Check `S3` 🔒: a hint value that tries to add an `onclick` stays inside `data-on-click`.
- Know this limit: a shell `<script>` placed before `<head>` runs before the event script. See `THM-8` in [`BACKLOG.md`](../BACKLOG.md).
- Decide one open point: `.claude/rules/security.md` does not list theme scripts and the event script as approved scripts yet.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## W1 «Click a theme button in a real browser»

- 🧰 **Setup, once:** run this in PowerShell from the repository folder. It builds a small project in your temp folder and opens the page.

```powershell
npm.cmd run build
$bf = "$PWD\dist\bin.js"
$demo = "$env:TEMP\bf-slice6"
New-Item -ItemType Directory -Force "$demo\docs", "$demo\beautifact\themes\default\req" | Out-Null
Push-Location $demo
Set-Content -Encoding ascii beautifact\config.json '{ "theme": "default", "watch": ["docs/**/*.md"] }'
Set-Content -Encoding ascii beautifact\themes\default\theme.html '<!doctype html><html><head><title>{{page.title}}</title><script>beautifact.on({ copyLink: function (event, button) { button.textContent = button.closest("article").id; } });</script></head><body>{{page.content}}</body></html>'
Set-Content -Encoding ascii beautifact\themes\default\req\default.html '<article>{{title}}{{body}}<button on:click="copyLink">Copy link</button><button on:click="missing">Missing</button></article>'
Set-Content -Encoding ascii docs\spec.md '### Export', '<!-- bf:req k5my -->', 'First.', '', '### Import', '<!-- bf:req p2qa -->', 'Second.'
node $bf build docs/spec.md
Invoke-Item beautifact\docs\docs\spec.html
Pop-Location
```

- [ ] W1.1 «Shared handler»
  - 👉 **Do:** click *«Copy link»* in the *«Import»* block.
  - 👀 **You should see:** that button now reads `p2qa`. The button in *«Export»* does not change.
- [ ] W1.2 «Unknown handler»
  - 👉 **Do:** open the browser console with `F12`, then click *«Missing»* once.
  - 👀 **You should see:** one warning, `beautifact: no handler named "missing"`. *«Copy link»* in *«Export»* still works.

## Built-tool sample

Each sample ran the built `dist/bin.js` in a temporary project. Its shell registers `copyLink`.

### S1 «Two blocks share one handler»

- 👉 **Ran:** `node dist/bin.js build docs/spec.md`, with `<button on:click="copyLink">` in `req/default.html` and two `req` blocks.
- 📄 **CLI output:** exit `0` and empty stderr. The only line is the one in `S2`, because that sample's broken template sits in the same theme.
- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<article id="k5my" data-type="req" data-variant="default" data-route="k5my">Export<p>The export keeps every field.</p><button data-on-click="copyLink">Copy link</button></article>
<article id="p2qa" data-type="req" data-variant="default" data-route="p2qa">Import<p>The import reads every field.</p><button data-on-click="copyLink">Copy link</button></article>
```

- 🔁 **Rerun it yourself:** use the project from `W1`, then run `node $bf build docs/spec.md` in it.

### S2 «Bad handler name»

- 👉 **Ran:** `node dist/bin.js build docs/broken.md`, where line 2 of `req/broken.html` has `on:click="do it"`.
- 📄 **CLI output (exit `0`, empty stderr):**

```text
E-template req/broken.html:2 bad handler name in on:click
```

- 📄 **Generated HTML snippet (`beautifact/docs/docs/broken.html`):**

```html
<article id="b1b1" data-type="req" data-variant="default" data-route="b1b1">Bad<p>Body.</p><button data-on-click="copyLink">Copy link</button></article>
```

- 🔁 **Rerun it yourself:** in the project from `W1`, add that template and the hint `<!-- bf:req/broken b1b1 -->`, then build again.

### S3 «Handler name from a hint» 🔒

- 👉 **Ran:** `node dist/bin.js build docs/free.md`, with `on:click="{{$action = missing}}"` in `req/free.html` and this hint:

```markdown
<!-- bf:req/free f1f1 $action:"x\" onclick=\"alert(1)" -->
```

- 📄 **CLI output:** exit `0` and empty stderr, with only the line from `S2`.
- 📄 **Generated HTML snippet (`beautifact/docs/docs/free.html`):**

```html
<button data-on-click="x&quot; onclick=&quot;alert(1)">Run</button>
```

- 🔁 **Rerun it yourself:** in the project from `W1`, add that template and hint, then build again.

## Proven by locked tests

- «Handler runs once per click» 🟣 — `004-S06-T1.1` to `004-S06-T1.7`, `004-S06-T2.1`, `004-S06-T2.2`, `004-S06-T2.5`, `004-S06-T3.1`, `004-S06-T3.2`, `004-S06-T6.1`
- «Many blocks share one handler» — `004-S06-T4.1`, `004-S06-T4.2`
- «Unknown handler» 🟣 🔒 — `004-S06-T2.3`, `004-S06-T2.4`, `004-S06-T5.1` to `004-S06-T5.3`, `004-S06-T6.2`
- Two slice 2 tests now expect the event script on the page: `004-S02-T1.3` and `004-S02-T1.6`. Only their script counts changed.

```powershell
npx.cmd vitest run tests/parser/themes-events.test.ts tests/parser/themes-events-mutation-gaps.test.ts tests/e2e/themes-events.test.ts
```

## Summary

- [ ] «Manual walk W1»
- [ ] «Built-tool samples S1–S3»
- [ ] «Proven by locked tests (3 delivered scenarios, 21 tests)»
