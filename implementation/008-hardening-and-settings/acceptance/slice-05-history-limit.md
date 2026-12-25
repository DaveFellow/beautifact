# Acceptance · 008 Hardening and settings · Slice 5 «History limit»

## What to check

- S1 shows that old versions are deleted. This is the first time a build deletes history.
- A new project gets `"history": 15`. A project that already has a config keeps every version until you add the line.
- S3 shows that a `history` value the tool cannot use deletes nothing.
- There is no manual walk, because this slice has no screen.
- You pre-approved this slice, so it is already marked accepted.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

The project has one source, `docs/login.md`, and was set up with `bf init`.

### S1 «Oldest version is deleted»

👉 **Ran:** set `"history": 2`, then built four times, each time after changing the text.

📄 **CLI output:** every build exits with code 0 and prints nothing. The history folder then holds:

```text
v0003.html
v0003.md
v0004.html
v0004.md
```

📄 **Generated HTML snippet:**

```html
<section id="id:k7m2" data-type="sec" data-variant="default" data-route="id:k7m2"><h2>Login</h2><p>four text</p></section>
```

### S2 «Deleted version cannot be compared»

👉 **Ran:** `node dist/bin.js diff docs/login.md --from v0001`

📄 **CLI output:** exit code 1.

```text
E-bad-version "v0001" is not a saved version of docs/login.md
```

### S3 «Unusable limit deletes nothing»

👉 **Ran:** set `"history": "2"` (text instead of a number), changed the source, and built. This run used a sample source with an unknown block type, so its two unrelated `E-` lines are left out here.

📄 **CLI output:** exit code 0.

```text
W-history history beautifact/config.json:4 "2" is not a whole number of 1 or more, so every version is kept
```

The history folder then held `v0003`, `v0004`, and `v0005`.

📄 **Generated HTML snippet:**

```html
<p>five text</p>
```

🔁 **Rerun it yourself:**

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { npx.cmd vitest run tests/e2e/history-limit.test.ts }
```

## Proven by locked tests

- «Oldest version is deleted»: T1.1 to T1.10. They cover links, lookalike file names, and a version that cannot be deleted.
- «A lower limit applies at the next save»: T2.1.
- «No limit keeps every version»: T3.1 to T3.3.
- «Unusable limit deletes nothing»: T4.1.
- «New project gets a limit»: T5.1 to T5.3.
- «Deleted version cannot be compared»: T6.1 and T6.2.

All test IDs start with `008-S05-`.

```powershell
npx.cmd vitest run tests/parser/history-limit.test.ts tests/parser/history-limit-mutation-gaps.test.ts tests/e2e/history-limit.test.ts tests/wizard/history-limit-init.test.ts
```

## Summary

- [x] History is limited and old versions are deleted.
- [x] New projects get the limit, and old configs are not changed.
- [x] A bad value deletes nothing and is reported.
