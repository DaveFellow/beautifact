# Acceptance · Change 006, slice 1 «Agent choice»

## What to check

- Walk **W1** in a real terminal. The tests only type the answers through a pipe.
- Dropping an agent now deletes its two `SKILL.md` files (**S2**). Your hand edits in those two files are lost.
- A project installed before this change keeps all its old files, because it has no saved choice (**S3**).
- Skim **Assumptions** and name any id you want changed.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## W1 «Choose agents, run again, drop one»

🧰 **Setup, once:** run this in the repository folder.

```powershell
npm.cmd run build; $bf = "$PWD\dist\bin.js"; $demo = "$env:TEMP\bf-006-w1"; New-Item -ItemType Directory -Force "$demo\openspec" | Out-Null; Set-Location $demo
```

- [ ] W1.1 «First run»
  - 👉 **Do:** run `node $bf init`. Press Enter three times, then type `cursor`.
  - 👀 **You should see:** four questions, then `wrote:` lines for `.claude/` and `.cursor/` files.
- [ ] W1.2 «Second run»
  - 👉 **Do:** run `node $bf init` again.
  - 👀 **You should see:** no questions and no `wrote:` lines.
- [ ] W1.3 «Drop Cursor»
  - 👉 **Do:** run `node $bf init --agents claude`.
  - 👀 **You should see:** two `deleted:` lines and three `kept:` lines, as in **S2**.

## Built-tool sample

This slice writes no HTML page, so the samples show the files that `bf init` writes.

### S1 «Codex only»

- 👉 **Ran:** `node dist/bin.js init --agents codex --yes`
- 📄 **CLI output (theme lines left out):**

```text
wrote: beautifact/config.json
wrote: .agents/skills/beautifact/SKILL.md
wrote: .agents/skills/beautifact-themes/SKILL.md
wrote: AGENTS.md
```

- 📄 **Written files:** `beautifact/config.json` holds `"agents": ["codex"]`, and the skill holds this line:

```text
After you write a watched file, run bf build <file>.
```

### S2 «Drop Cursor»

- 👉 **Ran:** `node dist/bin.js init --agents claude` after an install for `claude,cursor`
- 📄 **CLI output (first line left out):**

```text
wrote: beautifact/config.json
deleted: .cursor/skills/beautifact/SKILL.md
deleted: .cursor/skills/beautifact-themes/SKILL.md
kept: AGENTS.md still holds what init added for cursor
kept: .cursor/hooks.json still holds what init added for cursor
kept: .cursorignore still holds what init added for cursor
```

### S3 «A file that was never yours to delete»

- 👉 **Ran:** `node dist/bin.js init --agents codex --yes`, in a project with a hand-written `.cursor/skills/beautifact/SKILL.md` and no saved choice
- 📄 **Result:** the output has no `deleted:` line, and the file still holds `my own notes`.

### S4 «Unknown name»

- 👉 **Ran:** `node dist/bin.js init --agents foo --yes`
- 📄 **CLI output (exit code 1, no file written):**

```text
E-agents "foo" is not an agent, so nothing is written; use claude, cursor, codex, gemini, copilot, opencode, antigravity
```

🔁 **Rerun it yourself:** use W1, and swap in the command of the sample.

## Proven by locked tests

Ids without a prefix are `006-S01-` tests.

- «Framework folder is proposed»: T2.1, and `001-S04-T3.1`, `T3.2`, `T13.1`
- «Init keeps what a settings file already holds»: T6.1, and `001-S04-T5.1` to `T5.4`
- «Init writes only its listed files»: T6.2, T6.7
- «Symlinked target», «hard-linked target», «target it cannot add to», «unusable config»: T6.3 to T6.6
- «Only the chosen agent is installed»: T1.1 to T1.7, T2.2 to T2.5, T7.1
- «The choice is remembered»: T3.1 to T3.7
- «A dropped agent loses its skills»: T4.1 to T4.5, T4.9 to T4.11, T7.2
- «A shared folder is kept»: T4.6 to T4.8
- «Unknown agent name»: T5.1 to T5.4, T7.3

```powershell
npx.cmd vitest run tests/wizard tests/e2e/agent-choice.test.ts tests/e2e/bf-init.test.ts
```

## Assumptions

- [ ] A1 Questions come in this order: framework, mode, your agent, other agents.
- [ ] A2 The suggested agent comes from the folders in your project, and is `claude` when none match.
- [ ] A3 An answer that is not an agent name stops `bf init` and writes nothing.
- [ ] A4 `--agents` skips only the two agent questions.
- [ ] A5 In an existing config, only the `agents` value changes.
- [ ] A6 A broken saved `agents` value stops the run, also when you pass `--agents`.
- [ ] A7 A `kept:` line prints only when the file still holds text that `bf init` added.
- [ ] A8 The empty folder of a deleted skill stays.
- [ ] A9 `--agents` needs lower-case names. Typed answers ignore case.
- [ ] A10 A misspelled flag such as `--agent` prints the usage line and exits with code 1.
- [ ] A11 With `--agents`, the config notice names only the ignored flags, such as `so --mode changes nothing`.

## Summary

- [ ] W1
- [ ] S1 to S4
- [ ] Locked tests
- [ ] A1 to A11
