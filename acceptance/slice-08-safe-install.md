# Acceptance · 008 Hardening and settings · Slice 8 «Safe install»

## What to check

- `bf init` now stops and writes nothing when piped answers are silent for 30 seconds or larger than 64 KB.
- A command now runs with a warning when it cannot read `beautifact/.lock`.
- A process that keeps swapping links can still win a race against `bf init`. It is recorded in `decisions/wizard.md`.
- No test covers one case: a pipe that closes after `bf init` starts waiting for the next answer. A manual run of the built tool handled it.
- You pre-approved this slice, so there is no manual walk for you to do.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

Each run used an empty temporary project.

### S1 «Piped answers install»

- 👉 **Ran:** `bf init`, with the lines `auto`, `codex`, and `gemini` piped in.
- 📄 **CLI output:** shortened after the fourth `wrote:` line.

```text
Mode, auto or manual? [auto]
Which agent do you use? claude, cursor, codex, gemini, copilot, opencode, or antigravity [claude]
Which others do you want? Names separated by commas [none]
wrote: beautifact/config.json
wrote: beautifact/themes/default/theme.html
wrote: beautifact/themes/default/req/default.html
wrote: beautifact/themes/default/ac/default.html
```

- 📄 **Generated file:** `beautifact/config.json`.

```json
{
  "mode": "auto",
  "watch": [],
  "agents": [
    "codex",
    "gemini"
  ]
}
```

### S2 «Too much input is refused»

- 👉 **Ran:** `bf init`, with 70,000 characters and no line end piped in.
- 📄 **CLI output:** the command exited `1` and created no file.

```text
Mode, auto or manual? [auto]
E-init the answers are larger than 64 KB, so nothing is written; answer with --framework, --mode, --agents, or --yes
```

### S3 «Lock that cannot be read»

- 👉 **Ran:** `bf build docs/login.md`, after denying everyone read access to `beautifact/.lock`.
- 📄 **CLI output:** the command exited `0`. The `E-missing-hint` line is there because the sample file has no hint.

```text
W-lock "beautifact/.lock" cannot be read, so the command runs without a lock
E-missing-hint "Login" heading has no bf hint, so it stays untyped
```

- 📄 **Generated HTML snippet:**

```html
<h1>Login</h1>
<p>Sign in with email.</p>
</main>
```

- 🔁 **Rerun it yourself:** use the command under «Proven by locked tests».

## Proven by locked tests

- **Target swapped before a write:** T1.1 to T1.6.
- **Folder swapped before a delete:** T2.1 to T2.3.
- **Tool folder is a junction:** T3.1.
- **Edited settings stay valid:** T4.1 and T4.2.
- **Limits on piped answers:** T5.1 to T5.10.
- **Unreadable lock:** T6.1 to T6.6.

All IDs start with `008-S08-`.

```powershell
npx.cmd vitest run tests/wizard/swapped-install-targets.test.ts tests/wizard/edited-settings-stay-valid.test.ts tests/wizard/piped-answer-limits.test.ts tests/e2e/piped-init-limits.test.ts tests/agent/unreadable-lock.test.ts tests/e2e/unreadable-lock.test.ts tests/wizard/safe-install-mutation-gaps.test.ts
```

## Summary

- [x] Safe init writes
- [x] Limits on piped answers
- [x] Unreadable lock
