# Acceptance · 008 Hardening and settings · Slice 2 «Value safety»

## What to check

- S2 shows that a value with CSS syntax is now written as empty.
- S3 shows that a template that puts a value inside its own `javascript:` URL is now refused. You chose this.
- Some templates that built before are now refused. A theme of your own can be affected.
- There is no manual walk, because every scenario has a locked test.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

The runs used a temporary project with the `default` theme and a changed `req` template.

### S1 «Simple value»

- 👉 **Ran:** `bf build spec.md`, with `<div style="width: {{$size}}">` and the value `40%`
- 📄 **Generated HTML snippet:**

```html
<article data-type="req" data-variant="default" data-route="line-2"><h3>Safe</h3><div style="width: 40%">bar</div></article>
```

### S2 «Value with CSS syntax»

- 👉 **Ran:** the same build, with the value `1px; background: url(https://evil.example)`
- 📄 **CLI output:** `W-css-value "Hostile" $size is not a plain CSS value, so it is empty`
- 📄 **Generated HTML snippet:**

```html
<article data-type="req" data-variant="default" data-route="line-7"><h3>Hostile</h3><div style="width: ">bar</div></article>
```

### S3 «Value inside a script URL»

- 👉 **Ran:** `bf build spec.md`, with `<a href="javascript:f('{{$x}}')">` in the template
- 📄 **CLI output:** `E-template req/default.html:2 placeholder inside a script or data URL in href`
- 📄 **Result:** the block falls back, and the page holds no `javascript:f`.

### S4 «Script link from a value»

- 👉 **Ran:** `bf build spec.md`, with `{{$u}}` set to `javascript:alert(1)` and a written `https://` link
- 📄 **Generated HTML snippet:**

```html
<article data-type="req" data-variant="default" data-route="line-2"><a href="">go</a> <a href="https://x.example:8080">port</a></article>
```

- 🔁 **Rerun it yourself:** use the command under «Proven by locked tests».

## Proven by locked tests

- 🔵 «Simple value is written»: T1.1, T1.5, T1.6
- 🔒 «Value with CSS syntax is dropped»: T1.2, T1.3, T1.4, T1.7, T1.8, T1.9
- 🔒 «Scheme from a value is refused»: T2.1, T2.3, T2.9
- 🔵 «Host and port need a scheme»: T2.2
- 🔵 «Written scheme is allowed»: T2.4, T2.5, T2.10
- 🔒 «Value inside a script URL is refused»: T2.6, T2.7, T2.8
- 🔒 «Random templates and values»: T3.1, T3.2, T3.3, T3.4, T3.5, T3.6

```powershell
npx.cmd vitest run tests/parser/themes-css-values.test.ts tests/parser/themes-url-scheme.test.ts tests/parser/themes-script-url.test.ts tests/parser/themes-random-values.test.ts tests/parser/themes-value-mutation-gaps.test.ts tests/e2e/themes-value-safety.test.ts
```

## Summary

- [x] *«Values inside CSS»* (S1, S2)
- [x] *«Fixed URL scheme»* (S3)
- [x] *«Values stay values»* (S4)
