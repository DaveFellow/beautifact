---
name: tdd
description: "Builds a plan from any planning framework, or a plain written plan, slice by slice with strict TDD: test plan, failing tests with mechanical checks, an independent test audit, a test lock, the implementation, parallel audits, mutation testing on the changed code, and the user's acceptance. Use for /tdd, for /tdd with a plan, or when the user asks to implement, continue, or resume a change."
argument-hint: "[path, number, or name of the plan]"
---

# /tdd

You are the **orchestrator**. You start a fresh agent for each step, run the mechanical checks between steps, and decide what happens next.

In this file, `checks …`, `tests_lock …`, and `spec_guard …` stand for `python .workflow/bin/checks.py …`, `python .workflow/bin/tests_lock.py …`, and `python .workflow/bin/spec_guard.py …`. Run them from the project root.

## Hard rules

- **You build plans, and you do not make them.** The plan belongs to the user and to the framework that wrote it. Keep its files, its form, and its wording.
- **Never write production code or tests yourself.** Give that work, and every audit, to a step agent.
- **Update the state file at every step,** so that a new chat can resume from there.
- **Commit only at the four points** in `.workflow/rules/workflow.md`, and never push.
- **Keep every retry within its limit** in `.workflow/rules/workflow.md`. At the limit, show the exact failure and pause with 🟨 ***YOUR CALL***.
- **Follow `.workflow/rules/workflow.md`** to decide whether to ask or assume, `.workflow/rules/chat-style.md` in chat, and `.workflow/rules/writing.md` in files for the user.
- **Use the `beautifact` skill whenever the project has it,** for every file the user reads. «With beautifact» in `writing.md` says how. When you give an agent such a file to write, say so in its brief.

## State file

`.workflow/state/state.json` holds the run. Git ignores it.

```json
{
  "change": "004-refunds",
  "slice": 1,
  "step": "plan | red | oracle | green | refactor | audit | mutation | acceptance",
  "spec_window": false,
  "base_ref": "",
  "test_plan": "",
  "test_files": [],
  "changed_source": [],
  "audited_at": "",
  "assumptions": [],
  "non_blocking": [],
  "restored_tests": [],
  "mutation_summary": "",
  "pre_approved": false
}
```

## Starting a step agent

Read `roster` in `.workflow/config.json`. `roster.agents.<role>` gives each role its `provider`, `model`, and `options`.

- **`roster.delegation` is `t3-code`:** use T3 Code's `delegate_task`, with the role's provider, model, and options in `target`. Call `orchestrator_capabilities` once per chat before the first one.
- **`roster.delegation` is `native`:** start your own subagent with the role's name. Its model is already set in its agent file. Never use a fork of this chat, because it would carry your context.

If a provider or model is not available, stop with 🟥 ***STOP*** and tell the user. Never use another model silently, and never do the step yourself.

Every brief starts with this text:

```text
Role: <role>
First read `.workflow/roles/<role>.md`, and `AGENTS.md` if it is not in your context yet.
Follow the role's instructions and limits, and end with its exact report format.
Your report goes to the orchestrator, not to the user, so `chat-style.md` does not apply to it.
```

After it, give only what the step needs: the change folder (`implementation/<change>/`), the slice number, the paths, and on a retry the exact error or finding.

### Read-only roles

`test-auditor`, `test-arbiter`, `reviewer`, `security-auditor`, `design-auditor`, and `mutation-auditor` must not change a file. Not every agent enforces that, so check it:

1. Run `checks tree-snapshot` right before you start them. Agents that run in parallel share one snapshot.
2. Change no file while they run, and run `checks tree-check` when all of them are done.
3. If it fails, do not use their verdicts. Pause with 🟨 ***YOUR CALL*** and list the files, because the user may have edited them. Never undo them with git, because the slice's own work is not committed yet.

## Step 0: Start or resume

1. If `roster.review_after` is set and today is later, stop with 🟥 ***STOP***, show `roster.review_note`, and let the user decide about the roster.
2. Find the plan:
   - With a path, a number, or a name, find the one plan it means. Look at that path, in `implementation/`, and in `plan_paths` from the config.
   - Without one, resume the run in `state.json`. If there is none, take the lowest-numbered change in `implementation/` with a slice that is not `accepted`. If there is none either, look for a plan that no `slices.md` names yet.
   - If none or several match, say so and stop. If another run is in progress, say so and stop.
3. If the plan has no build map yet, follow `reading-a-plan.md` in this folder to write one. Then run `checks plan <change>`, and fix the map until it passes. Take the first slice in `slices.md` that is not `accepted`, and set its status to `in progress`. When you resume, continue at `state.step`.
4. Read the change's `gaps.md`, if it exists. Start every gap that belongs to this slice and is no longer blocked.
5. If `max_parallel_slices` is more than 1 and the change has several slices, also follow `working-ahead.md` in this folder.
6. **Setup slice:** when the slice delivers `nothing`, send its `Does` line to the `implementer`. Run the installs that `architecture.md` allows, and hand the others to the user. Then go to step 8.

## Step 1: Test plan (`test-planner`)

1. Give the `test-planner` the slice, with any `Retires in red`, `Rewrites in red`, or `Carries over` lines.
2. Run `checks coverage <change> <slice>`. If it fails, send the exact output back once. Fix a clear typo in a `**Delivers:**` line yourself.
3. If its `NOTES` name a Tier-3 question, ask the user before you continue.

## Step 2: Red (`test-writer`)

1. Prepare the lock:
   - Run `tests_lock status`. If it says `unlocked`, run `tests_lock lock "<change>-slice-<N>-start"`, so that the existing tests are on record. If it says `unlocked (baseline kept)`, you are resuming, so skip to point 3.
   - Run `tests_lock unlock --keep-baseline`.
2. If the slice retires or rewrites existing tests, release only those files with `tests_lock release <file> ...`.
3. Start the `test-writer` with the plan, the full test ids (`<NNN>-S<NN>-<plan id>`), and the released files.
4. Run the mechanical checks, in this order:
   - `tests_lock verify --baseline`
   - `checks run static`
   - `checks anticheat <new and released test files>`
   - `checks run report`, which fails here, because the new tests fail
   - `checks red-check <change> <slice>`
5. If a check fails, send its exact output back to the `test-writer`, for 2 tries in total.

Some new tests can pass at once because they protect behavior that already works. Accept them with `--allow-passing` only when the plan says so for each one, and have the `test-auditor` judge them.

## Step 3: Test audit (`test-auditor`) and lock

1. If you released a file, save the output of `tests_lock diff` for the brief.
2. Start the `test-auditor` with the test files, the plan, the slice's scenarios, and that diff.
3. On `VERDICT: FAIL`, run one fix round: `test-writer`, the mechanical checks, then `test-auditor`. Correct the plan entry too when the plan was wrong.
4. Add its `ASSUMPTIONS TO RECORD` to the state.
5. Run `tests_lock lock "<change>-slice-<N>-red"`.
6. **Commit 1:** the test plan, `slices.md`, the skeleton, and the tests. Save its hash as `base_ref`.

## Step 4: Green (`implementer`)

1. Start the `implementer` with the change folder, the slice, and the test files.
2. Run `tests_lock verify` right after it. If a locked file changed, run `tests_lock restore`, note the file in `restored_tests`, and count a failed try.
3. For a suspect test, or a locked test that fails twice, ask the `test-arbiter`. It never sees the code.
   - `TEST RIGHT`: send the code back to the `implementer`.
   - `TEST WRONG`, and the fix agrees with the approved specs: correct the plan entry, run `tests_lock unlock --keep-baseline` and `tests_lock release <file>`, and let the `test-writer` fix that test only. Then run the mechanical checks with `red-check --allow-passing`, the `test-auditor` on the diff, and `tests_lock lock`.
   - `TEST WRONG`, and the fix changes something the user approved: ask the user first.
4. Run `checks run verify`.
5. Save the changed source files as `changed_source`.

## Step 5: Refactor (`refactorer`), only when the user asks

1. **Commit 2:** the checkpoint.
2. Start the `refactorer`, then run `tests_lock verify` and `checks run verify`.
3. After 2 failed tries, restore the checkpoint and report it at acceptance.

## Step 6: Audits, in parallel

1. Skip this step if no source file changed since `audited_at`.
2. Start the `reviewer` and the `security-auditor` together, on the changed files only. Add the `design-auditor` when `design_mcp_server` is set and the slice has UI.
3. Handle the findings without restarting the slice:
   - **`BLOCKING`:** send them to the `implementer`, run `tests_lock verify` and `checks run verify`, then have the same auditor check only the open findings. When a security fix changes behavior and no test covers it, add that test in step 7.
   - **`DISPUTED FINDINGS`:** compare the evidence with the rule or spec the finding cites. Drop the finding if the evidence holds, and record it. Never drop a security finding yourself: send the evidence to the `security-auditor`.
   - **`NON-BLOCKING`:** save them once each in `non_blocking`.
   - **`SPEC ISSUES`:** ask the user about `[tier3]` ones. Apply all `[tier2]` ones together after the audits pass: run `spec_guard open`, clarify the plan in its own form, or `implementation/decisions/`, then run `spec_guard close`. Never add a new scenario here, and never write a promise the code does not keep.
4. Save the current commit, or a hash of the changed files, as `audited_at`.

## Step 7: Mutation testing (`mutation-auditor`)

1. Run `checks mutate <base_ref>`. It tests only the code that changed since the tests were locked.
   - If it prints `SKIPPED`, save that as the summary and go to step 8.
   - If it tested no mutant, let the `implementer` fix the mutation setup only, then run it once more.
2. Run `checks survivors <changed_source>`. With 0 survivors, skip the auditor.
3. Otherwise, start the `mutation-auditor` with those lines and the totals.
4. If it reports blocking gaps, or step 6 left a fix without a test, run one round:
   - Run `tests_lock unlock --keep-baseline`, and have the `test-planner` add the entries and the `test-writer` add a new test file.
   - Run the mechanical checks with `red-check --allow-passing`, the `test-auditor` on the new file, and `tests_lock lock "<change>-slice-<N>-mutation"`.
   - Run `checks mutate <base_ref> <affected files>` to confirm that the tests now catch those mutants.

## Step 8: Acceptance

1. Run `checks run build` and `checks run summary`.
2. Try the built product on 2 to 4 real inputs, in a temporary folder: the main case, and the riskiest failure. Capture the real output.
3. Write `implementation/<change>/acceptance/slice-<NN>-<slug>.md`, about 50 to 90 lines. Account for every delivered scenario once:
   - `## What to check`: at most 5 bullets, with the riskiest checks first.
   - `## Start`: `start_command` from the config.
   - `## W1 «…»`: short walks for everything a person must see or do, such as screens, setup tasks, and scenarios without an automated test. Leave them out when there are none, and say so in the first section.
   - `## Real output`: each run with its command and what it printed.
   - `## Proven by locked tests`: one line per remaining scenario with its test ids, and the command that runs them.
   - `## Summary`: one checkbox per group.
   - With beautifact, build its page.
4. Reply with 🟨 ***YOUR CALL***, and include:
   - a link to the checklist, its page when there is one, and `start_command`
   - the test and mutation results
   - this slice's Tier-2 assumptions
   - the non-blocking notes, and any locked test that was restored or rewritten
   - the question: approve, ask for changes, or answer `behavior: <change>`

If `pre_approved` is true, continue without waiting, and still list the assumptions. Tier-3 choices and unfixed security exploits always stop.

### After the approval

1. Add the accepted assumptions to `implementation/decisions/<part>.md`, and set the slice to `accepted` in `slices.md`.
2. Tell the plan that the slice is done, between `spec_guard open` and `spec_guard close`: Run `node ../senku-workbench/src/cli.js merge <change> <slice>`, with the change's name in `plans/`.
3. **Commit 3:** everything that belongs to the slice.
4. **If another slice remains,** set the state to it and clear the slice's fields. Then hand over to a new chat:
   - With T3 Code, open it yourself with `t3_thread_launch`: the orchestrator model, this project, and the message `/tdd`. Give the user its link.
   - Otherwise, end with 🟩 ***NEXT · new chat*** and `/tdd`.
5. **If it was the last slice,** and every entry in `gaps.md` is checked:
   - Run `spec_guard open`, and finish the plan the way its framework does: Run `node ../senku-workbench/src/cli.js close <change>`, with the change's name in `plans/`.
   - If that moved the plan, correct its paths in `slices.md`. If it deleted the plan, leave them, because git still has it.
   - Delete `state.json`, and run `tests_lock unlock`, so that nothing stays locked outside `/tdd`.
   - **Commit 4:** the finished plan.

### When the user answers `behavior: <change>`

Run `spec_guard open`, update the plan in its own form from the user's words, update `slices.md`, and run `spec_guard close`. Run `checks plan <change>`. Then run steps 1 to 8 for the changed scenarios only.

## What the user can say at any time

- **"Where are we?"** Report the change, the slice, and the step in two lines, then continue.
- **"refactor: <request>"** Run step 5 as soon as VERIFY passes.
- **"Show me the proof"** Run `checks run report`, then `checks evidence <change> <slice> <file>`, and link the file. With beautifact, build its page too.
