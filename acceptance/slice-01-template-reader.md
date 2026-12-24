# Acceptance · 008 Hardening and settings · Slice 1 «Template reader»

## What to check

- S2 shows a template that hides an event handler inside `<select>`. It is now refused.
- Some templates that built before are now refused, because a browser could read them another way.
- W1 is the only manual walk, because the tests can't install from a repository link without a network.
- You pre-approved this slice, so it is already marked accepted.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## W1 «Install from the repository itself»

🧰 **Setup, once:** you need a network connection, because npm downloads the development tools.

- [ ] W1.1 «Source install still works»
  - 👉 **Do:** run these commands in PowerShell.
  - 👀 **You should see:** the install succeeds, and `bf` prints its usage line.

```powershell
$d = "$env:TEMP\bf-src-$(Get-Random)"; New-Item -ItemType Directory $d | Out-Null; Set-Location $d
npm.cmd init -y; npm.cmd install "git+file:///E:/Documents/Software%20Development/AI/beautifact-new" --allow-git=root
npx.cmd --no-install bf
```

## Built-tool sample

The runs used a temporary project with a custom theme.

### S1 «Unusual spelling is still checked»

- 👉 **Ran:** `bf build docs/a.md`, with the template `<a/HREF = "{{$url}}">docs</a>` and two hint values.
- 📄 **CLI output:** the build reported nothing and exited `0`.
- 📄 **Generated HTML snippet:** the `javascript:alert(1)` link is empty, and the `https` link stays.

```html
<article data-type="req" data-variant="default" data-route="line-2"><a/HREF = "">docs</a></article>
<article data-type="req" data-variant="default" data-route="line-5"><a/HREF = "https://x.example/a">docs</a></article>
```

- 🔁 **Rerun it yourself:** use the command under «Proven by locked tests».

### S2 «Handler hidden in a select»

- 👉 **Ran:** `bf build docs/b.md`, with `<select><style><input autofocus onfocus="{{$code}}"></style></select>`.
- 📄 **CLI output:**

```text
E-template req/default.html:1 placeholder in the onfocus attribute
W-unused-variable "Hidden handler" $code is not used
```

- 📄 **Generated HTML snippet:** the block is written without the template.

```html
<div data-type="req" data-variant="default" data-route="line-2"><h2>Hidden handler</h2></div>
```

### S3 «Package contents»

- 👉 **Ran:** `node scripts/build-package.mjs <temp>/pkg`
- 📄 **CLI output:** `Wrote the package of 0.1.0 to <temp>\pkg`
- 📄 **Package:** `dist`, `themes`, `package.json`, `README.md`, `LICENSE`, with `"dependencies": {"parse5":"8.1.1"}`.
- 🔁 **Rerun it yourself:**

```powershell
node scripts/build-package.mjs "$env:TEMP\bf-pkg-$(Get-Random)"
```

## Proven by locked tests

- «Shipped themes are unchanged»: 008-S01 T1.1, T1.2, T1.3, T1.11, T1.13.
- «Unusual spelling is still checked»: 008-S01 T1.4 to T1.10, T1.12, T1.14, T1.15.
- «Package contents»: 008-S01 T2.1.
- «Nothing to build or download»: 008-S01 T2.2.
- «Source install still works»: 008-S01 T2.3 covers the build during packing, and W1.1 covers the rest.

```powershell
npx.cmd vitest run tests/parser/template-browser tests/e2e/shipped-themes-pages.test.ts tests/e2e/built-package-install.test.ts tests/release/package-dependencies.test.ts
```

## Summary

- [x] Template reader: pre-approved.
- [x] Ready-built package: pre-approved.
- [ ] W1: yours to try when you like.
