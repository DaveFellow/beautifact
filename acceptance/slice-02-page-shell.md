# Acceptance · Slice 2 - Page shell

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## What to check

- Review `S1` to `S3`: each sample ran the built `dist/bin.js` binary in a temporary project folder.
- Check `S3` closely: decoy `<head>` tags inside comments, `<style>`, `<script>`, and `<head-bar>` are skipped, and `{{page.content}}` inside a source filename stays literal in `<meta name="bf-source">`.
- Decision `2A` is active: the built-in event script stays deferred to Slice 6 as `tasks.md` splits it.
- All 4 delivered scenarios are locked across 16 tests in Vitest (`567` passing, `0` failing, `9` skipped on rerun after one round-11 flake in `tests/agent/concurrent-builds-after-stale-lock.test.ts`).
- No manual UI screen walks apply to this slice because pages render static HTML.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

### S1 «Shell wrapping, relative paths, and head order»

- 👉 **Ran:** `node dist/bin.js build a.md specs/auth/spec.md` with `"theme": "docs"`, `trustedSources: ["https://cdn.example"]`, `assets: ["https://cdn.example/lib.js", "assets/extra.css"]`, and a `theme.html` linking `{{theme.path}}/assets/theme.css` and `{{root}}/node_modules/pkg/index.js`.
- 📄 **CLI output (exit `0`, empty stderr):**

```text
E-missing-hint "Top" heading has no bf hint, so it stays untyped
E-missing-hint "Auth" heading has no bf hint, so it stays untyped
```

- 📄 **Generated HTML snippet (`beautifact/docs/specs/auth/spec.html`):**

```html
<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39; file: &#39;unsafe-inline&#39; &#39;unsafe-eval&#39; data: blob: https://cdn.example">
<script type="module" src="https://cdn.example/lib.js"></script>
<link rel="stylesheet" href="../../../assets/extra.css">
<meta name="bf-source" content="specs/auth/spec.md">
<link rel="stylesheet" href="../../../themes/docs/assets/theme.css"><script type="module" src="../../../node_modules/pkg/index.js"></script><title>Auth</title></head><body><wa-page><main data-route="specs/auth/spec.md">
<h1>Auth</h1>
<bf-req id="k5my" data-type="req" data-variant="default" data-route="k5my"><h3>Login</h3><p>Two with $&amp; and $&#39; tokens.</p></bf-req>
</main>
```

  (`beautifact/docs/a.html` links `../assets/extra.css`, `../themes/docs/assets/theme.css`, and `../node_modules/pkg/index.js`.)
- 🔁 **Rerun it yourself:** Copy `theme.html`, `req/default.html`, `a.md`, and `specs/auth/spec.md` into a temp project with that config, then run `node dist/bin.js build a.md specs/auth/spec.md`.

### S2 «Missing `theme.html` falls back once per build»

- 👉 **Ran:** `node dist/bin.js build a.md b.md` with `"theme": "docs"` and no `beautifact/themes/docs/theme.html`.
- 📄 **CLI output (exit `0`, empty stderr):**

```text
E-theme docs has no theme.html
```

- 📄 **Generated HTML snippet (`beautifact/docs/a.html`; `b.html` matches with `<p>Beta.</p>`):**

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>a.md</title>
...
</head>
<body>
<main data-route="a.md">
<bf-req data-type="req" data-variant="default" data-route="line-1"><p>Alpha.</p></bf-req>
</main>
```

- 🔁 **Rerun it yourself:** Remove `theme.html` from `beautifact/themes/docs/` and build `a.md` and `b.md`.

### S3 «Decoy `<head>` tags and `{{page.content}}` in a source filename»

- 👉 **Ran:** `node dist/bin.js build docs/{{page.content}}.md` with `trustedSources: ["https://cdn.example"]`, `assets: ["https://cdn.example/lib.js"]`, and `theme.html` holding `<!-- <head> -->`, `<style>/* <head> */</style>`, `<script>const d = "<head>";</script>`, `<head-bar></head-bar>`, and a multiline `<head\n  data-shell="1">`.
- 📄 **CLI output:** exit `0`, empty stdout (zero warnings), empty stderr.
- 📄 **Generated HTML snippet (`beautifact/docs/docs/{{page.content}}.html`):**

```html
<head
  data-shell="1"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39; file: &#39;unsafe-inline&#39; &#39;unsafe-eval&#39; data: blob: https://cdn.example">
<script type="module" src="https://cdn.example/lib.js"></script>
<meta name="bf-source" content="docs/{{page.content}}.md">
<meta name="bf-source-hash" content="8dfadf5b14e5a4b4d93bc9dcefe8bb35f3827ff836158fbe86b3bba823197ba1">
<link rel="stylesheet" href="../../themes/default/assets/theme.css"><title>docs/{{page.content}}.md</title></head><body><main data-route="docs/{{page.content}}.md">
```

- 🔁 **Rerun it yourself:** Put those decoy tags in `beautifact/themes/default/theme.html` and build `docs/{{page.content}}.md`.

## Proven by locked tests

- «Shell wraps every page» 🔒 — `004-S02-T1.1`, `004-S02-T1.2`, `004-S02-T1.3`, `004-S02-T1.4`, `004-S02-T1.5`, `004-S02-T1.6`
- «Paths per page» — `004-S02-T2.1`, `004-S02-T2.2`
- «Build head items come first» 🟣 🔒 — `004-S02-T3.1`, `004-S02-T3.2`, `004-S02-T3.3`, `004-S02-T3.4`, `004-S02-T3.5`
- «Missing shell» 🟣 🔒 — `004-S02-T4.1`, `004-S02-T4.2`, `004-S02-T4.3`

```powershell
npx.cmd vitest run tests/parser/themes-page-shell.test.ts tests/parser/themes-page-shell-mutation-gaps.test.ts tests/e2e/themes-page-shell.test.ts
```

## Summary

- [ ] «Built-tool samples S1–S3»
- [ ] «Proven by locked tests (4 scenarios, 16 tests)»
