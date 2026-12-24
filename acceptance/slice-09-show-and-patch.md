# Acceptance · 008 slice 9 «Show and patch»

## What to check

- *«Show command»* prints the block's own bytes and nothing else (S1).
- *«Patch command»* replaces only that block, then builds the page (S2).
- A patch that changes the id or swallows the next block writes nothing (S3, S4).
- There is no manual walk, because every scenario has locked tests.

## Start

```powershell
npm.cmd run build; node dist/bin.js
```

## Built-tool sample

The samples ran in a throwaway project with `docs/login.md`.
That file has two `req` blocks, `k7m2` under `### Log in` and `m4q1` under `### Log out`.

### S1 «Show one block»

👉 **Ran:** `node dist/bin.js show k7m2`

📄 **CLI output** (exit code 0):

```text
### Log in
<!-- bf:req k7m2 -->

The user signs in with an email.
```

### S2 «Patch one block»

👉 **Ran:** `node dist/bin.js patch k7m2`, with the new block piped in.

📄 **CLI output** (exit code 0):

```text
wrote: docs/login.md k7m2
E-missing-hint "Login" heading has no bf hint, so it stays untyped
```

📄 **Generated HTML snippet** (`beautifact/docs/docs/login.html`):

```html
<article class="card" id="k7m2" data-type="req" data-variant="default" data-route="k7m2"><h3>Log in</h3><p>The user signs in with a passkey.</p></article>
```

### S3 «Changed id is refused»

👉 **Ran:** `node dist/bin.js patch k7m2`, with a block that says `k7m3`.

📄 **CLI output** (exit code 1):

```text
E-patch k7m2 the id must stay k7m2: send the block with its hint, with k7m2 on the first block of the new text, once
```

### S4 «Open code fence is refused»

👉 **Ran:** `node dist/bin.js patch k7m2`, with a block that never closes its code fence.

📄 **CLI output** (exit code 1):

```text
E-patch k7m2 the new text opens a code fence and never closes it, so nothing is written; close the fence
```

🔁 **Rerun it yourself:**

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js show <id> }
```

## Proven by locked tests

- «One block is printed»: T1.1 to T1.5.
- «Section block starts at its heading»: T1.6, T1.7.
- «Unknown id»: T1.8, T1.9.
- «Unknown verb prints the usage line»: T1.10.
- «One block is replaced»: T2.1 to T2.5.
- «Changed id is refused»: T2.6, T2.7.
- «Unknown or repeated id is refused»: T2.8, T2.9, T2.10, T2.16.
- «Text that swallows the next block is refused»: T2.11, T2.12, T2.13.
- «Line endings are kept»: T2.14, T2.15.
- «Symlink outside the root is skipped»: T3.1.
- «Symlink inside the root is built»: T3.2.
- «Identify writes through an inside symlink»: T3.3.
- «Write through a symlink is skipped»: T3.4.
- «Symlinked tool folder is not followed»: T3.5.
- «Symlinked page still records ids»: T3.6.
- «Symlinked id registry is not read»: T3.7.
- «Dangling symlink in the tool directory is not followed»: T3.8.
- «Path outside the root is refused»: T3.9.
- The other *«Paths stay in the project»* scenarios are unchanged and keep their older locked tests.

```powershell
npx.cmd vitest run tests/e2e/bf-show-and-patch.test.ts tests/parser/patch-command.test.ts tests/parser/show-and-patch-paths.test.ts tests/parser/show-command.test.ts
```

## Summary

- [x] *«Show command»*
- [x] *«Patch command»*
- [x] *«Paths stay in the project»*
