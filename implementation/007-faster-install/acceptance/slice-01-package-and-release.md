# Acceptance · 007 Faster install · Slice 1 «Package and release»

## What to check

- S2 shows that the first release puts *«dist»* and `v0.1.0` on the same commit.
- S4 shows that a lower version is refused and nothing moves.
- Nothing on GitHub runs these scripts yet. Slice 2 adds the workflow that calls them.
- There is no manual walk, because every scenario has a test or a run below.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

The runs used a temporary folder, a local git repository, and these scripts.

### S1 «Make the built package»

- 👉 **Ran:** `node scripts/build-package.mjs <temp>/pkg`
- 📄 **CLI output:** `Wrote the package of 0.1.0 to <temp>\pkg`
- 📄 **Folder:** `LICENSE`, `README.md`, `dist`, `package.json`, `themes`
- 🔁 **Rerun it yourself:**

```powershell
node scripts/build-package.mjs "$env:TEMP\bf-pkg-$(Get-Random)"
```

### S2 «First release»

- 👉 **Ran:** `node scripts/release.mjs <temp>/pkg`
- 📄 **CLI output:**

```text
 * [new branch]      cd207de8e4160597ce17476a52153af0d3645cba -> dist
 * [new tag]         cd207de8e4160597ce17476a52153af0d3645cba -> v0.1.0
Released 0.1.0.
```

- 🔁 **Rerun it yourself:** use the command under «Proven by locked tests».

### S3 «Install from dist and build a page»

- 👉 **Ran:** `npm install --allow-git=root git+file:///<temp>/origin.git#dist`, with the npm registry unreachable
- 📄 **CLI output:** `added 1 package in 3s`
- 👉 **Ran:** `bf init`, then `bf build spec.md`
- 📄 **Generated HTML snippet:**

```html
<article class="card" data-type="req" data-variant="default" data-route="line-4"><h3>Requirement: Sign in</h3><p>The app SHALL ask for a password.</p></article>
```

- ✅ An install from the repository itself, without `#dist`, also still built `dist/` and `bf init` ran.

### S4 «Lower version»

- 👉 **Ran:** `node scripts/release.mjs <temp>/old`, with version `0.0.9`
- 📄 **CLI output:** `Version 0.0.9 is lower than the released version 0.1.0.`
- 📄 **Result:** exit code `1`, and *«dist»* and `v0.1.0` stayed on `cd207de`.

## Proven by locked tests

- 🔵 «Package contents»: T1.1, T1.2, T1.3
- 🟣 «Nothing to build or download»: T1.4
- 🟣 «Source install still works»: T1.5
- 🔵 «First release»: T2.1, T2.2
- 🔵 «Next release»: T2.3
- 🔵 «Version compared by number»: T2.4, T2.5
- 🔵 «Same version»: T2.6
- 🔵 «Lower version»: T2.7, T2.8
- 🔒 «Version with a suffix»: T2.9, T2.10
- 🔒 «Release cannot be written»: T2.11, T2.12

```powershell
npx.cmd vitest run tests/release tests/e2e/built-package-install.test.ts
```

## Summary

- [ ] *«Built package»* (S1, S3)
- [ ] *«Release»* (S2, S4)
