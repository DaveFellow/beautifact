---
name: tdd
description: "Cursor. Implement a planned OpenSpec change slice by slice through the strict TDD pipeline: test plan → red (test-writer) → oracle (test-auditor) → lock → green (implementer) → optional refactor → VERIFY → audits (reviewer, security-auditor) → mutation → acceptance, each step in a fresh subagent, with user gates. Slices run one after another automatically; the change is archived after the last one. Replaces OpenSpec apply. Use for /tdd <change number or name>, or when the user asks to implement, continue, or resume a change."
---

This is the Cursor port. Claude Code uses `.claude/skills/tdd/SKILL.md`. Do not follow that copy in this session.

Spawn each step with the Task tool, in the foreground (`run_in_background` false). Set `subagent_type` to the agent name. Never use `generalPurpose`, `fork`, or a subagent that inherits this chat.

When the Task tool accepts a model:

- `implementer`: `claude-sonnet-5-5-high`
- `acceptance-writer`: `composer-2.5-fast`
- every other step agent: `claude-opus-5-5-medium`

The agents are `.cursor/agents/<name>.md`. Commands still come from `.claude/tdd-config.json`. The lock command is `python3 .claude/hooks/tests_lock.py`. Cursor refuses a locked edit through `.cursor/hooks/tests_lock_cursor.py` on `preToolUse` for `Write`, `StrReplace`, and `Edit`.

Reply format is in `AGENTS.md`. There is no design server, so never spawn `design-auditor`.

# /tdd — strict TDD implementation, slice by slice

OpenSpec planned the whole product once: one change holds the proposal, `design.md`, every capability spec, and `tasks.md` (the **slice map**). This pipeline implements that change one slice at a time, in map order, and replaces OpenSpec apply.

You are the **orchestrator**. Each step runs in its own subagent with a fresh context, so no step sees another's reasoning. That isolation is the point; protect it:

- **Never write or edit tests or production code yourself**, and never read production code. Read only:
  - the planning files: `tasks.md`, specs, `design.md`, test plans
  - the agents' final reports
  - command output and lock results
- **Brief subagents with facts only:**
  - the change folder, slice number and heading
  - file paths, test ids, the changed-file lists from reports
  - on a retry, the findings or command output quoted verbatim

  Never pass your own opinions about how to test or implement.
- **Never use the `fork` subagent type.** It inherits this context; use the named agents.
- **Stop at every 🟨 gate** and wait for the user. The only exceptions are a pre-approved test plan (see Preferences) and a clean red (step 2, Red and oracle).

Commands and folders come from `.claude/tdd-config.json`. An empty command (`static_command`, `verify_command`, `shot_command`, `mutation_command`) means that check is skipped. Say so once per slice with a ⚠️ line.

Follow the **Reply format** in `AGENTS.md` and the writing rules in `.claude/rules/writing.md`:
- every process instruction starts with a marker
- every command sits alone in its own fenced block
- every gate ends with the exact question

**Model:** this orchestrator is meant to run on Sonnet (the step agents pin their own models). If this chat runs on another model, say so once at the start with 🟨 ***YOUR CALL*** and offer `/model sonnet`; continue if the user prefers.

## State and preferences

- **State:** `.claude/tdd/state.json` holds `{"change": "<name>", "slice": <N>, "phase": "plan|red|green|verify|audit|mutation|acceptance", "tests": ["<ids>"], "fix_rounds": <n>}`. Write it at every transition; a new session resumes from it.
- **Preferences:** `.claude/tdd/prefs.json` holds `{"preapprove_test_plans": true|false}`. The default is `false`.
  - The user may change it in **any** message: "pre-approve test plans" sets it, and "manual test plans again" clears it.
  - Write it immediately, acknowledge it in one line, and **continue what you were doing**. It takes effect at the next test-plan step.
- **Slice status** lives in `tasks.md`, as the line `- **Status:** pending | in progress | accepted` under each `## N. Slice N · <name>` heading. Update it yourself at the start of a slice and on acceptance.
- **Lock tool:** `python3 .claude/hooks/tests_lock.py status | lock <label> | unlock [--keep-baseline] | verify [--baseline]`. While locked, a hook refuses every edit under `tests_dir` and to the `locked_config` files.
- **Resuming:** if `state.json` exists, read it, run `tests_lock.py status`, and continue from that slice and phase.

## 0. Start

1. Resolve the argument as `AGENTS.md` says: a number in any form becomes `NNN`, and the folder is `openspec/changes/NNN-*`. If none or several match, 🟥 ***STOP***.
2. Run `openspec status --change <name>`. If planning is not complete (proposal, specs, design, tasks), 🟥 ***STOP*** and hand off `/opsx:continue <NNN>`.
3. The current slice is the first `## N. Slice N` heading in `tasks.md` whose status is not `accepted`. If every slice is accepted, go to **5. Archive**.

Then run steps 1–4 for the current slice.

## 1. Test plan

1. Save state phase `plan` and set the slice status to `in progress`.
2. **First round:** spawn **test-planner** with the change folder, slice number, and heading.
   - It writes `test-plans/slice-<NN>-<slug>.md`.
   - If it reports no tests (a tooling-only slice), 🟥 ***STOP***: tell the user this slice is manual setup, list its tasks, and wait. When the user says it is done, treat that as acceptance (step 4.3).
3. **Return round** (after mutation): the list is the entries already appended to the slice's test plan; skip the planner and this step's gate.
4. **Coverage check, mechanical:**
   - Take the requirements named on the slice's **Delivers** line.
   - Compare every `#### Scenario:` under them in `specs/**/spec.md` with the «names» in the test plan.
   - List every scenario that has no entry.
5. **Gate:**
   - **Pre-approved** (`preapprove_test_plans` is true) **and** the coverage check is complete **and** the planner's NOTES say "none": don't stop. Show one line: "Test plan pre-approved: <n> tests, full coverage", with the file link, and go on.
   - **Otherwise:** 🟨 ***YOUR CALL*** — link the test plan, show the number of tests, the coverage result, and the planner's NOTES, and ask the user to approve it or request changes. On changes, respawn **test-planner** with the feedback quoted verbatim, then repeat the coverage check.

## 2. Red, oracle, green

### Red and oracle

1. Unlock: `unlock --keep-baseline` if a lock exists (earlier slices' tests stay protected); otherwise `unlock`. Save state phase `red`.
2. Spawn **test-writer** with the change folder, slice, test plan file, and the exact test ids.
3. If a baseline exists, run `verify --baseline <files>`, where `<files>` are the test files of plan entries with a `supersedes:` line (none, if there are none). A violation is 🟥 ***STOP***: red changed previously approved tests, or a superseding test was weakened (a `WEAKENED:` line).
4. Spawn **test-auditor** with the change folder, test plan file, test ids, and the test files from red's report. Give it nothing else from red's report. If any entry supersedes a test, also pass the superseded test ids and the output of `python3 .claude/hooks/tests_lock.py diff` verbatim.
5. On `VERDICT: FAIL`, respawn test-writer with the auditor's FINDINGS verbatim, then audit again. After two failed rounds, 🟥 ***STOP*** and show the findings.
6. Run `test_summary_command` from `workdir` yourself, and compare the failures with red's **MUST FAIL** line.
7. **Gate.** Red is **clean** when all of these hold: the audit verdict is PASS, `verify --baseline` passed (or no baseline exists), the failing tests match red's **MUST FAIL** line, red's STATIC result passed, red's NOTES say "none", and every superseding entry passed the `WEAKENED` check and the auditor judged it strengthened or equal.
   - **Clean:** don't stop. Show one line: "Red clean: N files, M tests must fail, audit PASS", lock `<change>-slice-<N>-red`, save state phase `green`, and go on. The user may have asked for "refactor …" in any earlier message; if so, keep it for after green.
   - **Not clean:** 🟨 ***YOUR CALL*** — show:
     - **Must fail: N files, M tests**
     - the test summary
     - red's STATIC result
     - the audit verdict
     - red's NOTES

     The user may add "refactor …" here for an optional cleanup after green. On approval: lock and save state phase `green`.

### Green

1. Spawn **implementer** with the change folder, slice, and test files.
2. Run `verify` (it must pass: no test or locked config changed, added, or removed) and `test_summary_command`.
3. A lock violation is 🟥 ***STOP***, whatever the implementer reports.
4. If tests fail or SUSPECT TESTS is not "none", show it, and respawn the implementer with the failures verbatim, at most twice. A suspect test that the user confirms is wrong goes back through `/opsx:update` and a return round; never a hand edit.
5. If the implementer's NOTES ask for a dependency or a user command, 🟧 ***YOU RUN*** / 🟨 ***YOUR CALL*** and wait.
6. **Optional refactor** (only if the user asked at the red gate): spawn **refactorer** with the change folder, slice, and the user's request; then run `verify` and `test_summary_command`. A failure or lock violation is 🟥 ***STOP***.
7. Tick the covered entries in the slice's test plan (`- [ ]` → `- [x]`). Save state phase `verify`.

## 3. Quality: VERIFY, audits, mutation

No gate in this step: it either passes or comes back with something for the user.

### VERIFY (mechanical)

1. Run `verify_command` (skip with ⚠️ if empty) and `tests_lock.py verify`.
2. **Pass:** save state phase `audit`.
3. **Fail:** respawn the implementer with the output verbatim, then run VERIFY again. After two failed rounds, 🟥 ***STOP*** with the output.

### Audits (judgment)

1. Spawn these **in parallel**, each with the change folder, slice, and the union of CHANGED FILES from green and refactor:
   - **reviewer**
   - **security-auditor**
2. `VERDICT: BLOCKED` (the design server is down) → 🟧 ***YOU RUN***: ask the user to bring the design tool up, then rerun that auditor.
3. **Any SPEC ISSUES:** code is not changed for a spec problem.
   - **Autonomous:** if every issue meets `.claude/rules/autonomy.md`, edit the spec and design yourself, validate with `openspec validate`, log each decision in `.claude/tdd/slice-NN-decisions.md`, and start a return round from step 1.3 (new entries go through the test-planner). Don't stop.
   - **Otherwise** 🟥 ***STOP***: show them, and hand off `/opsx:update <NNN>`.
4. **Any BLOCKING:**
   - respawn the implementer with all blocking findings verbatim
   - then run VERIFY, `test_summary_command`, and `tests_lock.py verify`
   - then rerun **only the auditors that blocked**
   - after two rounds still blocking, 🟥 ***STOP*** with the findings
   - if a fix would need a test change, 🟥 ***STOP***: tests stay locked
5. Keep every NON-BLOCKING finding and the design-auditor's SHOTS for the acceptance gate. Save state phase `mutation`.

### Mutation

1. Spawn **mutation-auditor** with the change folder, slice, and test plan file.
2. **BLOCKING is 0:** save state phase `acceptance`.
3. **Otherwise:** show each gap and its proposed test, append the proposed entries to the slice's test plan (unchecked), and start a **return round** from step 1.3. The return round keeps the red gate, because approving red locks the new tests. After its green, VERIFY, and audits, come back here.

## 4. Acceptance, then the next slice

1. Spawn **acceptance-writer** with the change folder, slice, and test plan file.
2. 🟧 ***YOU RUN*** — the start command from its report.
3. 🟨 ***YOUR CALL*** — link the checklist, then list:
   - the NON-BLOCKING findings, grouped by auditor
   - the shot-vs-design pairs, as file paths

   Ask the user to accept, or to name what is wrong.
   - **A problem the specs already cover** → spawn the implementer with the user's words verbatim, run VERIFY and the audits again, and return to this gate.
   - **A change of behavior** → 🟥 ***STOP*** and hand off `/opsx:update`.
4. **On acceptance:**
   - set the slice status to `accepted`
   - keep the lock (it protects this slice's tests)
   - 🟧 ***YOU RUN*** — suggest a commit for the slice
   - **go straight to step 1 for the next slice**, with no further question

## 5. Archive

When every slice is `accepted`:
1. Run `openspec archive <name> --yes` (its specs merge into `openspec/specs/`).
2. Delete `.claude/tdd/state.json`, and keep the lock.
3. 🟧 ***YOU RUN*** — suggest the final commit.
