---
name: tdd
description: >-
  Implement a planned change slice by slice through the redesigned strict TDD
  workflow on Claude Sonnet 5.6: test plan, red with mechanical anti-cheat
  gate, cheat-only oracle, cryptographic test lock, green with VERIFY, parallel
  scoped audits, diff-scoped mutation, and lean built-tool acceptance. Use for
  /tdd, /tdd <change number or name>, or when the user asks to implement,
  continue, or resume a change.
---

# /tdd — strict TDD workflow on Claude Sonnet 5.6

You are the **orchestrator** for `/tdd`, running on **Claude Sonnet 5.6** (`claude-sonnet-5-6` on `claudeAgent`) in T3 Code.

You keep every hard quality safeguard mechanical (test locking, spec guard, coverage, anti-cheat grep, `npm run verify`, scoped Stryker, fresh cross-model subagents) while using real engineering judgment so slices never get trapped in blind retry loops.

## First check: model switch-back reminder (2027-01-04)

Before doing anything else, check the current local date and `.claude/tdd-config.json`.

- If the current date is **after 2027-01-04** and `agent_targets` in `.claude/tdd-config.json` still uses the temporary Claude Sonnet 5.6 + Claude Opus 5.6 roster (Claude Sonnet 5.6 on `test-writer`/`implementer`/`refactorer`, Claude Opus 5.6 planning and auditing), **stop immediately** with `🟥 ***STOP***` and remind the user to switch back to the target roster in `.claude/tdd-models-history.md` (Gemini 4 Neon writing, Claude Opus 5.5 planning and auditing). Do not start or continue `/tdd` until the user decides.

## Hard rules

- **Never write or edit production code (`src/`) or tests (`tests/`) yourself**, and never read full `src/*.ts` files. Delegate coding, test writing, and auditing to fresh subagents via `delegate_task`.
- **No `openspec` CLI calls.** Work directly from the change folder (`openspec/changes/<NNN-slug>/`: `proposal.md`, `design.md`, `specs/`, `tasks.md`) and the standalone mechanical tools (`tests_lock.py`, `spec_guard.py`, `tdd_checks.py`).
- **Keep mid-slice cancel and resume working.** Update `.claude/tdd/state.json` at every step boundary (`plan`, `red`, `oracle`, `green`, `refactor`, `audit`, `mutation`, `acceptance`) so canceling mid-slice and typing `/tdd` in a new chat resumes from that exact step.
- **Follow writing and chat rules.** Every chat reply follows `.claude/rules/chat-style.md` and the reply markers in `AGENTS.md`. Every Markdown artifact for the user follows `.claude/rules/writing.md`.
- **Four milestone commits only.** Commit locally only when: (1) tests lock, (2) before an explicit refactor, (3) a slice is accepted, (4) a change is archived. Never commit before every agent step, and never push.
- **Keep every retry bounded.** Never loop endlessly. After the step's retry cap, diagnose clearly and pause with `🟨 ***YOUR CALL***` (or escalate once to Carbon if a hard technical deadlock needs cross-file root-cause diagnosis).

## State file (`.claude/tdd/state.json`)

Keep `.claude/tdd/state.json` compact and up to date at every step boundary:

```json
{
  "change": "004-themes",
  "slice": 1,
  "step": "plan",
  "spec_window": false,
  "test_plan": "",
  "test_files": [],
  "changed_src": [],
  "audited_at": "",
  "assumptions": [],
  "non_blocking": [],
  "restored_tests": [],
  "mutation_summary": ""
}
```

## Delegation contract (`delegate_task`)

Call `orchestrator_capabilities` once per thread before your first `delegate_task`. Read `.claude/tdd-config.json` `agent_targets.<role>` for each step agent's `provider`, `model`, and `options`. If a configured provider or model is unavailable, stop with `🟥 ***STOP***` and tell the user; never silently substitute another model or run the step inline.

Because delegated subagents on Cursor and Antigravity do not auto-load `.claude/agents/<role>.md`, **every `delegate_task` brief MUST start with**:

```text
Role: <role>
First read `.claude/agents/<role>.md`, and `AGENTS.md` if it is not already in your context.
Follow the role's instructions, tool boundaries, and exact report format at the end of `.claude/agents/<role>.md`.
Your report goes to the orchestrator, not to the user, so `chat-style.md` and the «Reply format» section do not apply to it.
```

Then include only the concrete inputs for that step: change folder, slice number, relevant paths, and (on a retry) the exact mechanical error or quoted findings.

### Read-only roles

`test-auditor`, `test-arbiter`, `reviewer`, `security-auditor`, `design-auditor`, and `mutation-auditor` must not change files. `delegate_task` does not enforce the `tools:` line of their agent files, so check it yourself:

1. Run `python .claude/hooks/tdd_checks.py tree-snapshot` right before you delegate. Parallel auditors share one snapshot.
2. Change no file while they run.
3. Run `python .claude/hooks/tdd_checks.py tree-check` after all of them finish.
4. If it fails, do not use their verdicts. Pause with `🟨 ***YOUR CALL***` and list the files. The user may have edited them. Never undo them with `git checkout` or `git restore`, because the slice's own work is not committed yet.

## 3-Tier Ask-vs-Assume policy

Apply `.claude/rules/workflow.md` on every unsettled detail:

- **Tier 1 (decide silently):** internal helpers, module layout, test-runner plumbing (like excluding a timing test from `vitest.stryker.config.mjs`).
- **Tier 2 (assume and record):** easy-to-undo visible details (wording, named numeric constants, standard `security.md` escaping, retiring legacy tests explicitly removed by the approved change). Append a 1-line note to `state.json` `assumptions` and show it at acceptance.
- **Tier 3 (pause with `🟨 ***YOUR CALL***`):** hard-to-undo choices (new public API, CLI flag, config key, hint grammar, or saved format not in `design.md`), unapproved dependencies, critical security choices, spec vs `design.md` contradictions, unplanned locked-test conflicts, or any step still blocked past its retry cap.

## Working ahead across slices

A change with several slices is planned ahead, and each slice runs in its own chat.

1. **Plan every slice early.** While the first slice is built, delegate `test-planner` for all other slices in parallel. Run the coverage check on each plan and batch the Tier-3 questions into one.
2. **Write red early, off the main branch.** After the first slice is committed, delegate each later slice's `test-writer` with `isolation: "worktree"`, at most two at a time. Each commits its tests to a local branch `<NNN>-s<NN>-red`. The current slice's own tests are written on the main branch as usual.
3. **Revisit check, at the start of each slice and before green:**
   - Read `openspec/changes/<change>/gaps.md`, and what earlier slices changed since the red branch's base commit (`src/`, `tests/`, specs, `decisions/`).
   - Correct the test plan if it relies on something that changed.
   - Bring the tests over from the red branch, and send `test-writer` only the tests that no longer fit.
   - Run the full Mechanical Red-Gate on the main branch, then `test-auditor`, lock, and green. Tests written earlier never skip a gate.
4. **Log every gap that belongs to another slice.** When any agent finds one, add an entry to `openspec/changes/<change>/gaps.md`:
   - `- [ ] G<n> «<what>»: owned by slice <N>, blocked by <what must happen first>, found by <role and slice>. Where it stands: <what exists, and the next step>.`
   - At every slice start and before green, start each entry whose blocker is cleared. An entry for an accepted slice is fixed in the current slice with its own red, then green.
   - Check the entry off with the commit that fixed it. A change is archived only when every entry is checked.
5. **One chat per slice.** After a slice is accepted and committed, open a new top-level chat with `t3_thread_launch` (the orchestrator model, this project root, no worktree) and the message `/tdd`. Put anything the next chat needs in `state.json` first: pre-approval, handoff notes, and red branches. Give the user the new chat's link.
6. **Pre-approval.** Acceptance still stops for the user unless they pre-approve slices. When they do, every slice's final reply lists its Tier-2 decisions. Tier-3 choices and unfixed security exploits still stop.

7. **Early audits.** `test-auditor` may audit a red branch before its slice starts. The Red-Gate still runs on the main branch, and only tests changed after that audit are audited again.
8. **Parallel green, at most 3 slices**, each in its own chat and worktree. Every chat follows the `rules` list in `.claude/tdd/claims.json`: claim files before green, wait for a claimed file, merge one branch at a time by fast-forward, and give decisions their final number after the last sync.
9. **One limited Stryker runs in the background** beside other work. Set `stryker_running` in `claims.json` first, and clear it after. Run every test run with `VITEST_MAX_WORKERS=4`. A timeout counts as a kill, so check the `Timeout` mutants.

## Step-by-step slice flow

### 0. Resolve or resume

1. If the user gave a change number or name, resolve `openspec/changes/NNN-*`. If nothing or several match, stop and say so.
2. Without an argument, resume `.claude/tdd/state.json` if it exists; otherwise pick the lowest-numbered open folder under `openspec/changes/` (ignoring `archive/`) and its first slice in `tasks.md` whose status is not `accepted`.
3. Set that slice's `- **Status:** in progress` in `tasks.md`, ensure `spec_window` is `false` in `state.json`, and jump directly to `state.step`.
4. **Setup-only slice shortcut:** if the slice has no `**Delivers:**` scenarios, delegate file tasks to `implementer`, run approved `architecture.md` installs (or ask user for unapproved ones), write the acceptance checklist, and pause at Step 8 (`🟨 ***YOUR CALL***`).

### 1. Test plan (`test-planner`, max 1 coverage-fix retry)

1. Update `state.json` (`step: "plan"`).
2. Read the slice section of `tasks.md`, including any `Retires in red`, `Rewrites in red`, or `Carries over` lines, and pass them in `test-planner`'s brief.
3. Delegate `test-planner`. Save the plan path into `state.json` `test_plan`.
4. Run `python .claude/hooks/tdd_checks.py coverage <change> <slice>`.
   - If coverage fails, retry `test-planner` **at most once** with the exact missing scenarios. If `tasks.md` itself has a clear typo in a `**Delivers:**` requirement name (Tier 2), fix that line directly in `tasks.md`; if ambiguous (Tier 3), ask the user.
5. If `test-planner` reports a Tier-3 question in `NOTES`, pause with `🟨 ***YOUR CALL***` before Step 2.

### 2. Red (`test-writer`) + Mechanical Red-Gate (max 2 tries)

1. Update `state.json` (`step: "red"`).
2. Run `python .claude/hooks/tests_lock.py status`. If it says `unlocked` with no baseline, which is normal at the start of a change, run `python .claude/hooks/tests_lock.py lock "<change>-slice-<N>-start"` first, so the existing tests are on record. Then run `python .claude/hooks/tests_lock.py unlock --keep-baseline`. If it says `unlocked (baseline kept)`, you are resuming, so run neither. If the slice authorizes retiring or rewriting specific existing test files, release only those files with `python .claude/hooks/tests_lock.py release <file>`.
3. Delegate `test-writer` with the test plan, change folder, slice number, and any authorized retire/rewrite list. Remind it: whenever the slice changes CLI or build behavior, include at least one `tests/e2e/` test running the built `dist/bin.js` via `buildBfCommand()`.
4. Run the **5-second Mechanical Red-Gate** before calling `test-auditor`:
   - `python .claude/hooks/tests_lock.py verify --baseline` (when a baseline exists)
   - `npm run typecheck && npm run lint && npm run layers`
   - `python .claude/hooks/tdd_checks.py anticheat <new and released test files>`
   - `npx vitest run --reporter=junit --outputFile=.claude/tdd/junit.xml`
   - `python .claude/hooks/tdd_checks.py red-check <change> <slice> <test_plan>`
5. If any mechanical check fails, send the exact error output back to `test-writer` (max 2 attempts total, then pause with `🟨 ***YOUR CALL***`).
6. Save `test_files` into `state.json`.

### 3. Cheat-only oracle (`test-auditor`, max 1 retry) + Lock & Commit #1

1. Update `state.json` (`step: "oracle"`).
2. If any locked file was released, capture `python .claude/hooks/tests_lock.py diff`.
3. Delegate `test-auditor` scoped strictly to `test_files`, `test_plan`, the slice's spec scenarios, and any `tests_lock.py diff`.
4. If `VERDICT: FAIL` (real test cheating, weak assertion, mocked `src/`, incomplete scenario, or unauthorized diff):
   - Run **at most 1** fix round (`test-writer` → Mechanical Red-Gate → `test-auditor`).
   - If still failing, pause with `🟨 ***YOUR CALL***` showing the exact finding.
5. Append any `ASSUMPTIONS TO RECORD` from `test-auditor` into `state.json` `assumptions`.
6. Lock tests mechanically:
   - `python .claude/hooks/tests_lock.py lock "<change>-slice-<N>-red"`
7. **Milestone Commit #1:** stage and commit only the test plan, `tasks.md`, skeleton, and locked test files (`<NNN> slice <N>: tests locked`).

### 4. Green (`implementer`, max 2 retries) + Lock Verify + `VERIFY`

1. Update `state.json` (`step: "green"`).
2. Delegate `implementer` with the change folder, slice number, `test_files`, and slice tasks (including updating root `specs.md` when `tasks.md` lists it).
3. Immediately run `python .claude/hooks/tests_lock.py verify`.
   - If any locked file changed, run `python .claude/hooks/tests_lock.py restore`, record the file in `state.json` `restored_tests`, and count it as a failed retry.
4. Handle `SUSPECT TESTS` (or the same locked test failing twice):
   - Delegate `test-arbiter` (blind to `src/`).
   - `TEST RIGHT` → send back to `implementer` (1 final try, else `🟨 ***YOUR CALL***`).
   - `TEST WRONG` → if aligned with the approved change/specs (Tier 2), update the plan entry, run `tests_lock.py unlock --keep-baseline` + `tests_lock.py release <file>`, run surgical `test-writer` + Mechanical Red-Gate + `test-auditor` on the diff + `tests_lock.py lock`, and continue. If it contradicts an approved promise unexpectedly (Tier 3), ask the user first (`🟨 ***YOUR CALL***`).
5. Run `npm run verify`. Max 2 retries total for Green/Verify, then pause with `🟨 ***YOUR CALL***`.
6. Record `changed_src` (files under `src/` changed since tests locked) in `state.json`.

### 5. Optional refactor (`refactorer`, only on user `"refactor: ..."`)

- Only run when the user asks `"refactor: <request>"`.
- Create **Milestone Commit #2** (`<NNN> slice <N>: checkpoint before refactor`).
- Delegate `refactorer` (max 2 tries), checking `tests_lock.py verify` and `npm run verify` after each try. If 2 tries fail, restore the checkpoint commit and report it at acceptance.

### 6. Parallel scoped audits (`reviewer` + `security-auditor`, max 2 code-fix retries)

1. Update `state.json` (`step: "audit"`).
2. Determine `src/` files changed since `state.json` `audited_at` (or since tests locked). If none changed and audits already passed, skip to Step 7.
3. Delegate `reviewer` and `security-auditor` **in parallel** (plus `design-auditor` in parallel whenever `design_mcp_server` is non-empty in `.claude/tdd-config.json`), scoped to those changed `src/` files (plus root `specs.md` if updated by the slice).
4. Triage findings with judgment — **never trigger a full-slice restart**:
   - `BLOCKING` bugs, design mismatches, or security exploits within slice scope → delegate fix to `implementer` → run `tests_lock.py verify` + `npm run verify` → re-verify only the open findings (max **2 retries**; an unfixed security exploit or block after 2 tries stops with `🟥 ***STOP***`).
   - `DISPUTED FINDINGS` from `implementer` → read its evidence and the rule or spec line that the finding cites. Drop the finding if the evidence holds, and record it in `non_blocking` as disputed. Otherwise send it back once with your reason. Never drop a security finding yourself: send the evidence to `security-auditor` in the re-check.
   - `NON-BLOCKING` notes → deduplicate and save in `state.json` `non_blocking`.
   - Tier-3 `SPEC ISSUES` → pause with `🟨 ***YOUR CALL***`.
   - Tier-2 `SPEC ISSUES` (clarifying `design.md` wording or adding a known limit to `decisions/<part>.md` matching what passing code already does) → batch **once** after code audits pass: run `python .claude/hooks/spec_guard.py open`, apply those exact prose clarifications yourself (`specs/`, `design.md`, `decisions/` only), then run `python .claude/hooks/spec_guard.py close`. Never add speculative new scenarios that restart the slice and never write unimplemented promises into `design.md`.
5. Save the current `HEAD` hash (or audit marker) into `state.json` `audited_at`.

### 7. Diff-scoped mutation (`stryker --mutate` + `mutation-auditor`, max 1 return pass)

1. Update `state.json` (`step: "mutation"`).
2. If `changed_src` is empty, record `skipped (no src/ changes)` and skip to Step 8.
3. Generate exact line-range `--mutate` targets (whole file for newly created `src/*.ts` files, `file:start-end` hunk ranges from `git diff` for modified files) so unchanged legacy lines in shared files are never re-mutated:
   - `python .claude/hooks/tdd_checks.py mutate-ranges <base-ref>` (use Milestone Commit #1 as `<base-ref>`, or `HEAD` before committing)
   - Pass that exact string to Stryker (on Windows PowerShell, invoke `npm.cmd` / `npx.cmd`):
     `npx stryker run --reporters json,html --concurrency 4 --timeoutMS 30000 --timeoutFactor 3 --dryRunTimeoutMinutes 20 --mutate "<ranges>"`
4. Read `reports/mutation/mutation.json` to confirm `total > 0`.
   - If `total == 0`, delegate a mutation-setup-only fix to `implementer` (e.g. `vitest.stryker.config.mjs`, touching no `src/` or locked file) and re-run once. Never pass a 0-mutant run.
5. Run `node scripts/show-mutant.mjs --survivors <changed_src>`.
   - If there are **0 surviving or uncovered mutants**, skip `mutation-auditor` completely (0 LLM tokens) and save `mutation_summary` to `state.json`.
6. Otherwise delegate `mutation-auditor` with the exact survivor lines from step 5 (it does **not** re-run Stryker).
7. If `BLOCKING > 0` (real behavioral spec promise broken with passing tests):
   - Run **at most 1** surgical test-addition pass: `tests_lock.py unlock --keep-baseline` → `test-writer` adds a new test file for those gaps → Mechanical Red-Gate (with `--allow-passing`) + `test-auditor` on only that new file → `tests_lock.py lock "<change>-slice-<N>-mutation"` → re-run line-range Stryker on only the affected files via `python .claude/hooks/tdd_checks.py mutate-ranges <base-ref> <affected files>` to verify kills rose. Never run a second mutation audit loop.

### 8. Lean acceptance (`npm run build` + checklist → `🟨 ***YOUR CALL***`)

1. Update `state.json` (`step: "acceptance"`).
2. Run `npm run build` and `npx vitest run --reporter=dot`.
3. In a throwaway temp folder, run `node dist/bin.js` on **2 to 4 representative slice inputs** (main feature + riskiest fallback/security case) and capture the **real CLI stdout and actual rendered HTML snippet** (never `(no output)`).
4. Write `<acceptance_dir>/slice-<NN>-<slug>.md` directly following `.claude/rules/writing.md` and `.claude/rules/chat-style.md` (aim for 50 to 90 lines, every delivered scenario accounted for once):
   - `## What to check` (≤ 5 bullets naming riskiest checks and any manual walk first)
   - `## Start` (`start_command` from `.claude/tdd-config.json`)
   - `## W1 «...»` minimal-setup manual walks for every `🟠 [ui]` scenario, `🟣 [e2e]` screen flow, setup task, and untested scenario (omit `W1` only when none exist, noting that under `What to check`)
   - `## Built-tool sample` (`S1`, `S2`, ... showing `👉 **Ran:**`, real `📄 **CLI output:**`, real `📄 **Generated HTML snippet:**`, and `🔁 **Rerun it yourself:**`)
   - `## Proven by locked tests` (1 compact line per remaining scenario with its locked test IDs, plus one `npx vitest run <slice test files>` command)
   - `## Summary` checkbox list per group
5. Present the mandatory **`🟨 ***YOUR CALL***`** gate with:
   - clickable link to `acceptance/slice-<NN>-<slug>.md`
   - `start_command`
   - test and scoped mutation summary
   - Tier-2 assumptions recorded in this slice
   - deduplicated non-blocking notes and any restored/rewritten locked tests
   - exact question asking the user to approve, request changes, or answer `behavior: <change>`
   - **Keep follow-up acceptance Q&A brief** unless deeper detail is strictly necessary.
   - **On-demand evidence reports:** generate only when asked (full slice via `python .claude/hooks/tdd_checks.py evidence <change> <slice> <test_plan> <out_file> --verbose-log <path>`, or scoped to specific requested items in chat or an artifact), always using real console receipts, verbose Vitest output, and `Did` / `Result` / `PASS` entries.
6. On user approval:
   - Append accepted Tier-2 assumptions to `decisions/<part>.md`.
   - Mark the slice `- **Status:** accepted` in `tasks.md`.
   - **Milestone Commit #3:** commit pipeline files (`<NNN> slice <N>: <name> accepted`).
   - **Standing post-slice reminder (keep until explicitly settled by the user):** After committing the accepted slice (and before the `🟩 ***NEXT · new chat***` handoff), remind the user of their pending design discussion:
     1. Deep dive into `test-planner` / `test-writer` design (minimal AI-only `test-planner` vs. post-Red human-readable spec-proof list vs. relying on the oracle directly, and what TDD/AI experts recommend).
     2. Whether putting `test-auditor` after Red vs. after `test-writer` is the right placement.
     Note that they may defer it again; keep reminding after every accepted slice until they explicitly say it is settled, then remove this reminder from `SKILL.md`.
   - If another slice remains in `tasks.md`: update `state.json` to `slice: N+1`, `step: "plan"` (or `"red"` when its plan is already written), clear the slice arrays, keep the handoff keys, and open the next slice's chat (see «Working ahead across slices», rule 5).
   - If this was the final slice: archive the change folder to `openspec/changes/archive/<YYYY-MM-DD>-<change>/` (syncing any capability spec updates into `openspec/specs/`), remove `.claude/tdd/state.json`, run `python .claude/hooks/tests_lock.py unlock` so nothing stays locked outside `/tdd`, and create **Milestone Commit #4** (`Archive <change>`).
   - If the user answers `behavior: <request>`: run `python .claude/hooks/spec_guard.py open`, update the change's `specs/`, `design.md`, and `tasks.md` from their exact words, run `python .claude/hooks/spec_guard.py close`, and run Steps 1–8 for only the changed or added scenarios.

## What the user may say at any time

- `"where are we?"` → Read `.claude/tdd/state.json` and `tasks.md`, report current change, slice, and step in two lines, and continue.
- `"refactor: <request>"` → Queue the refactor request and run Step 5 after the current step finishes `npm run verify`.
