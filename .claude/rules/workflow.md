---
paths:
  - "openspec/**"
  - ".claude/tdd/**"
  - "acceptance/**"
---

# Workflow details

## Planning

- **Greenfield product:** OpenSpec plans the whole product once (proposal, `design.md`, capability specs, and `tasks.md` slice map).
- **Brownfield incremental features:** Planned through the `/feature` interview skill (`.agents/skills/feature/SKILL.md`). You settle decisions in chat, never read planning files, and hand off the approved change folder to `/tdd`.
- During `/feature`, keep the stack, the rules, and every behavior the user did not change. Slice split and build order are the agent's decision.

## Implementation (`/tdd` on Claude Sonnet 5.6)

- `/tdd` runs directly from the change folder (`openspec/changes/<NNN-slug>/`) without the `openspec` CLI.
- Per slice: `test-planner` → `test-writer` + Mechanical Red-Gate → `test-auditor` (cheat-only) → cryptographic lock → `implementer` + `VERIFY` → optional `refactorer` → parallel scoped audits (`reviewer`, `security-auditor`, plus `design-auditor` whenever `design_mcp_server` is configured) → diff-scoped Stryker + `mutation-auditor` → lean acceptance written directly by the orchestrator.
- Each step runs in its own fresh subagent via `delegate_task` across model families. Never write tests and production code in the same context.
- **Mid-slice resume and slice handoffs:** `.claude/tdd/state.json` is updated after every step so you can cancel mid-slice and resume in a new chat. After you accept a slice, `/tdd` opens a new chat for the next one to keep context lean.
- **Working ahead:** all test plans are written early, and later slices' red tests wait on local `<NNN>-s<NN>-red` branches. Gaps that belong to another slice go in the change's `gaps.md`. Details: «Working ahead across slices» in `.agents/skills/tdd/SKILL.md`.

## 4-Layer Anti-Cheating Test Architecture

1. **Cryptographic lock:** `tests_lock.py` hashes and stores copies of `tests/`, `locked_config`, and `locked_tooling` (the check scripts, hooks, and their settings). `PreToolUse` hooks block edits across Antigravity, Cursor, and Claude Code, and `tests_lock.py verify` checks after every coding step.
2. **Mechanical Red-Gate before `test-auditor`:** Run `tests_lock.py verify --baseline`, `static_command`, `tdd_checks.py anticheat` (rejects `.skip`, `.only`, `.todo`, `expect.assertions(0)`, `@ts-ignore`/`@ts-expect-error`, and `vi.mock` targeting `src/`), and `tdd_checks.py red-check` against Vitest JUnit XML.
3. **Cheat-only `test-auditor` (max 1 retry):** Blocks only on weak/tautological assertions, mocked `src/` behavior, incomplete scenario pinning, private internals, or unauthorized diffs. Unlisted Tier-2 assumptions pass and are logged by the orchestrator.
4. **Diff-scoped Stryker (max 1 return pass):** Generate line-range targets with `python .claude/hooks/tdd_checks.py mutate-ranges <base-ref>` (`file:start-end` for modified files, whole-file for newly created `src/*.ts` files) so unchanged legacy lines in shared files are never re-mutated. Run `npx stryker run --reporters json,html --mutate "<ranges>"`. Confirm `total > 0` in `reports/mutation/mutation.json`. Skip `mutation-auditor` when `show-mutant.mjs --survivors` finds 0 survivors. Cap mutation test additions at 1 surgical pass, verifying kills with `mutate-ranges <base-ref> <affected files>`.

## Bounded Retries and Milestone Commits

- **Strict retry caps:**
  - `test-planner` coverage fix: max 1 retry.
  - `test-writer` Mechanical Red-Gate: max 2 tries.
  - `test-auditor` cheat fix: max 1 retry.
  - `implementer` green/`VERIFY`: max 2 retries (a suspect locked test goes to `test-arbiter`, blind to `src/`).
  - `refactorer`: max 2 tries from a checkpoint commit, else roll back to checkpoint.
  - Parallel audits (`reviewer` + `security-auditor`): max 2 code-fix retries. Never trigger a full-slice restart for post-green spec prose updates.
  - Mutation return pass: max 1 surgical test-addition pass.
- **When a step hits its retry cap:** Stop and ask the user with `🟨 ***YOUR CALL***` (or `🟥 ***STOP***` for an unfixed security exploit) showing the exact failure. Never run 6-round runaway loops or silently push requirements into later slices.
- **Four milestone commits only (local, never pushed):**
  1. `<NNN> slice <N>: tests locked`
  2. `<NNN> slice <N>: checkpoint before refactor` (only when refactoring)
  3. `<NNN> slice <N>: <name> accepted`
  4. `Archive <change>` (after the final slice)

## Lean Acceptance Gate (Mandatory per Slice)

- Every slice stops at `🟨 ***YOUR CALL***` acceptance.
- `acceptance/slice-<NN>-<slug>.md` follows `.claude/rules/writing.md` and `.claude/rules/chat-style.md`:
  - **Manual walks (`W1`, `W2`):** Keep every `🟠 [ui]` scenario, every `🟣 [e2e]` screen flow, every setup task, and every scenario without an automated test in minimal-setup user walks.
  - **Built-binary proof in locked tests:** Slices touching CLI or build behavior include at least one locked `tests/e2e/` test running `dist/bin.js`.
  - **Real built-tool sample (`## Built-tool sample`):** Run `npm run build` and capture 2 to 4 real `node dist/bin.js` runs (actual CLI stdout and actual generated HTML snippets, never `(no output)`) plus a rerun command.
  - **Compact traceability (`## Proven by locked tests`):** List every remaining scenario in one line with its locked test IDs plus one `npx vitest run` command.
- Answering `behavior: <change>` updates the specs and builds that change on the slice.
- **Keep acceptance Q&A brief** unless deeper detail is strictly necessary.
- **On-demand evidence reports:** when the user asks for test proof (for the whole slice or for specific items, in chat or as an artifact), use the `tdd_checks.py evidence` format: real console receipts (`coverage`, `tests_lock.py verify`, `red-check --allow-passing`, and live `vitest --reporter=verbose` output) plus concise `Did` / `Result` / `PASS` entries.
- **PowerShell-only commands:** always format user-facing commands for Windows PowerShell 5.1 (`powershell` blocks, using `npm.cmd`/`npx.cmd` and `;` with `$LASTEXITCODE` instead of `&&` or `||`).

## Ask or assume (3-Tier Policy)

Judge every unsettled detail by **reversibility and blast radius**:

| Tier | Scope | Examples | Action |
|---|---|---|---|
| **Tier 1: Decide silently** | Internal implementation or pipeline plumbing; invisible to users | Helper names, module splits, data structures, excluding a timing test from `vitest.stryker.config.mjs` | Decide and proceed. No note needed. |
| **Tier 2: Assume and record** | Visible detail where specs/`design.md` are silent, and changing it later is a localized edit that breaks no saved data or public API | Error/warning wording, named numeric constants (`MAX_TEMPLATE = 200_000`), tie-break order, standard `security.md` escaping, retiring legacy tests explicitly removed by the approved change | Take the recommended option, put adjustable values in a named constant, log a 1-line assumption, and show at acceptance (saved to `decisions/<part>.md` on approval). |
| **Tier 3: Pause and ask (`🟨 ***YOUR CALL***`)** | Hard to undo, alters approved scope/contracts, or widens risk | 1. New public API, CLI flag, config key, hint grammar, or saved file format not in `design.md`<br>2. Dependency not listed in `.claude/rules/architecture.md`<br>3. Critical security choice (XSS, code execution, path traversal, data loss, or changing `security.md` trust boundaries)<br>4. Contradiction between `specs.md`, delta specs, and `design.md`, or a block requiring dropping/deferring a scenario<br>5. Unplanned locked-test conflict not anticipated by the approved change | Pause immediately and ask once. Batch related questions with `🅰️`/`🅱️` options and `⭐ Recommended`. |

### Recording Tier-2 assumptions

- Format on one line: `[<part>] «<what>»: <value> — <why>. Change it in <place>. Other options: <option> (<why not>).`
- Leave `Other options` out when only one real option existed. Never invent options.
- `<part>` is the capability folder name, or `general` when none fits.
- Read existing `decisions/<part>.md` files first and reuse values already settled there.
- On slice acceptance, the orchestrator appends accepted assumptions to `decisions/<part>.md` as `- D<next id> «<what>»: …`.
