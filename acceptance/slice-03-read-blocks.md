# Acceptance · Change 006, slice 3 «Read blocks»

You pre-approved this slice, so this file is for checking the decisions. It has no manual walks.

## What to check

- No real agent has run with a block that `bf init` wrote (**C1** to **C3**).
- *«OpenCode»* gets its newer v2 rule format. An older OpenCode may not accept it (**A1**, **C3**).
- Each run prints a `hint:` line for *«Codex»* and *«GitHub Copilot»*, even after you blocked the folder (**A5**).
- I rewrote one old test, because `.geminiignore` is now in the `kept:` lines (**A12**).

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

This slice writes no HTML page, so the samples show what `bf init` and `bf guard` print.

### S1 «The guard, as Antigravity runs it»

- 👉 **Ran:** `npx --no-install bf guard` from `.agents/`, once per file, with a `read_file` request on stdin
- 📄 **CLI output for `beautifact/docs/a.html`:**

```text
{"decision":"deny","reason":"beautifact/ holds built pages and tool files, so read the Markdown source instead. Only beautifact/themes/ can be read."}
```

- 📄 **CLI output for `beautifact/themes/default/theme.html` and for `AGENTS.md`:**

```text
{"decision":"allow"}
```

### S2 «Init for four agents»

- 👉 **Ran:** `node dist/bin.js init --framework openspec --mode auto --agents gemini,opencode,codex,copilot --yes`
- 📄 **CLI output (the last lines):**

```text
wrote: .geminiignore
wrote: opencode.json
hint: Codex can still read beautifact/. To block it, deny that folder in a Codex permission profile.
hint: GitHub Copilot can still read beautifact/. To block it, add a content exclusion for that folder in the repository settings on GitHub.
```

- 📄 **`.geminiignore`:**

```text
beautifact/*
!beautifact/themes/
```

- 📄 **`opencode.json`:** a `permissions` list with `deny` for `beautifact/*`, then `allow` for `beautifact/themes/*`.

### S3 «An older rule that blocks the themes»

- 👉 **Ran:** `bf init --agents gemini`, with `beautifact/` already in `.geminiignore`
- 📄 **CLI output (the warning line):**

```text
W-init ".geminiignore" still holds beautifact/, which blocks beautifact/themes/, so remove that rule
```

## Proven by locked tests

Ids without a prefix are `006-S03-` tests.

- «A built page is refused»: T1.1 to T1.7, T1.12, T1.13, T4.1
- «A theme file is allowed»: T1.8 to T1.11
- «Gemini CLI gets ignore lines»: T2.1, T3.5, T3.6
- «Codex gets a hint»: T2.4 to T2.6, T4.2
- «Init writes only its listed files»: T2.2, T2.3
- «Init keeps what a settings file already holds»: T3.1 to T3.4
- «Target it cannot add to», «symlinked target», and «hard-linked target»: T3.7 to T3.10
- «A dropped agent loses its skills»: T3.11, `006-S01-T4.11`

```powershell
npx.cmd vitest run tests/wizard tests/e2e/read-blocks.test.ts
```

- **Full run:** 842 tests passed and 9 were skipped. `npm run verify` passed.
- **Mutation:** one real gap, closed by T1.13. The other 13 uncaught changes are harmless.

## What I checked in the real agents

- *«Antigravity»* `agy` 1.6.1 reads `AGENTS.md`, and its read tool is `read_file`.
- A `deny` from a test hook really blocked the read.
- *«Gemini CLI»* source code refuses an ignored file in `read_file`.

## What I could not check

- [ ] C1 *«Antigravity»* with the hook `bf init` wrote. Its quota ran out, with about 60 hours to reset.
- [ ] C2 *«Gemini CLI»* obeying `.geminiignore`. It is not installed.
- [ ] C3 *«OpenCode»* obeying `opencode.json`. It is not installed.

## Fixed after the audits

- [ ] F1 `bf guard` printed an error line when it could not read stdin. It now answers `allow`.

## Known limits, left as they are

Both are in `BACKLOG.md` under INS-12.

- [ ] K1 🔒 A link or an alias path to `beautifact/` gets past `bf guard`.
- [ ] K2 The *«OpenCode»* `allow` rule for themes overrides your own broader rule for that folder.

## Assumptions

- [ ] A1 *«OpenCode»* gets a `permissions` list (v2), not the older `permission.read`.
- [ ] A2 New *«OpenCode»* rules go at the end, because the last match wins.
- [ ] A3 The *«Antigravity»* hook is the group `beautifact`, with `npx --no-install bf guard` and a 10 second limit.
- [ ] A4 The hint lines read as in S2.
- [ ] A5 The hints print on every run while that agent is chosen.
- [ ] A6 An old `beautifact/` line stays, with the warning in S3.
- [ ] A7 The `deny` reason reads as in S1.
- [ ] A8 `bf guard` takes the project root from its working folder, never from the request.
- [ ] A9 It resolves `..`, starts a relative path at the root, and ignores letter case on Windows only.
- [ ] A10 It judges `read_file` only. It denies `beautifact` itself and allows `beautifact/themes`.
- [ ] A11 The usage line lists `guard` after `hook`.
- [ ] A12 The old test 006-S01-T4.11 now expects `.geminiignore` in the `kept:` lines.

## Summary

- [ ] S1 to S3
- [ ] Locked tests
- [ ] C1 to C3
- [ ] F1, K1, K2
- [ ] A1 to A12
