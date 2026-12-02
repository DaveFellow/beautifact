# Autonomous spec fixes in `/tdd`

Rule for the `/tdd` orchestrator. It lets a run go on without a user stop when an audit raises a spec issue that the agreed behavior already settles. It is portable: copy this file, add its row to the rules table, and apply the one-line change to the `/tdd` skill (step 3, "SPEC ISSUES").

## When the orchestrator may go on alone

All of these must hold:

1. **The issue is a gap, not a decision.** The spec, the design, and the user's earlier answers already imply the behavior. The edit states it, or closes an obvious hole. It adds no command, flag, file the user sees, exit code, or visible text that the agreed text does not already imply.
2. **Nothing agreed is contradicted.** No edit may reverse or narrow a requirement, a design decision, or something the user said.
3. **Tests only grow.** The fix adds new tests, or replaces existing tests through `supersedes:` without weakening them (same or stricter inputs and assertions, proven by the two checks below). It never removes a test or loosens an assertion.
4. **Security fixes take the stricter path.** When the obvious fix closes a hole (refuse a path, treat a bad file as empty, cap a size), take it. A fix that would change documented behavior for a normal use is not "obvious".

## What it does

1. Writes the spec and design edits itself, with `openspec validate` after.
2. Logs each decision in `.claude/tdd/slice-NN-decisions.md`: the issue, the edit, and which of the four conditions it relied on.
3. Hands the new scenarios to the test-planner as a return round, then follows the normal pipeline (red, audit, green). A pre-approved plan with full coverage does not stop.
4. Reports every autonomous decision in one line each at the next gate that stops anyway.

## When it still stops

- Any condition above fails, or the orchestrator is unsure which applies.
- The fix is a product decision: new user-visible behavior, a choice between two valid designs, a new dependency.
- A test must be removed or weakened. A locked test is never edited by hand. A replacement that is at least as strict goes through a `supersedes:` plan entry. `tests_lock.py verify --baseline <file>` refuses it on a mechanical weakening (fewer tests or expects, a skip, a weaker matcher), and the test-auditor judges the rest from `tests_lock.py diff`. If either says weakened, it stops.
- Two fix rounds are used up and an audit still blocks.

## How "not weakened" is checked

Two checks run at red, before the user would see anything. No separate step exists, on purpose: another agent would read the same diff the auditor already reads, and would add cost without new information.

1. **Mechanical, in the lock tool.** Before it unlocks for red, `lock` keeps a copy of every locked file. `verify --baseline <file>...` then lets only the files that a plan entry marks `supersedes:` change. It reports `WEAKENED:` when, against the copy:
   - test declarations or `expect(` calls drop,
   - a test id goes missing,
   - a `.skip`, `.todo` or `.only` appears,
   - `toBeDefined`, `toBeTruthy`, `toBeFalsy` or `expect.anything` count more than before.
2. **Judgment, in the test-auditor.** When a test is superseded, the orchestrator passes the output of `tests_lock.py diff` verbatim. The auditor fails the entry for a looser matcher, a wider tolerance, an easier input, a removed case, or an expected output the entry does not name.

**Automatic approval.** When both checks pass for every superseding entry, red counts as clean and locks without a user stop (the other clean-red conditions still apply). When either says weakened, red stops at the gate and shows the `WEAKENED:` lines or the auditor's finding.

**Why not mutation testing here.** A superseding test is meant to fail on the current code, so at red there is no "mutants killed" number to compare with the old test. The mutation step after green still runs on every slice and catches a test that turned weak, so it is the backstop.

The counts are a proxy. A swap such as `toEqual` to `toBe`, or a smaller fixture, passes the script and is caught only by the auditor. If the auditor starts missing such cases, add a mutation-style check on superseded tests. Do not add a general extra step before that.

Files to copy to another project: this file, `.claude/hooks/tests_lock.py` (the copies, `verify --baseline <file>`, and `diff`), the "Superseded tests" section of the test-auditor, the `supersedes:` lines in the test-planner and test-writer, and red steps 3, 4 and 7 of the `/tdd` skill.

## Why

Seven red gates and most spec-issue stops ended in an unchanged "yes". The conditions keep the stop for real decisions and drop it for gaps the agreed text already answers. The decision log keeps every auto decision reviewable.
