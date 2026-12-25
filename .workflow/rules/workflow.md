# Workflow rules

## Plans

- **Planning is not part of this workflow.** The user plans with any framework, or in a plain file. This project uses: senku.
- **The plan keeps its own form and place.** `/tdd` reads it there, and finishes it the way its framework does.
- **A scenario** is the smallest result the plan promises and someone can observe, whatever the plan calls it.
- **Each change has a folder,** `implementation/<NNN-slug>/`. A number is never used twice.

| In the change folder | Holds |
|---|---|
| `slices.md` | The build map: the plan's files, the slices in build order, and the scenarios each one delivers |
| `test-plans/` | The tests of each slice |
| `acceptance/` | The checklists the user approves |
| `gaps.md` | Work that one slice found and another one owns |

## Implementation

- `/tdd` builds a change slice by slice. Its full playbook is `.agents/skills/tdd/SKILL.md`.
- Each step runs in a fresh agent. Never write tests and production code in the same context.
- `.workflow/state/state.json` is updated at every step, so a run can stop at any point and resume in a new chat.

### Four layers against cheating

1. **Test lock.** `tests_lock.py` records a hash and a copy of every test, of the test configuration, and of the check scripts. A hook refuses edits in the agents that support hooks, and `tests_lock.py verify` finds any change in all of them.
2. **Mechanical checks before the audit.** `checks.py` rejects skipped, focused, or silenced tests and mocked project code. It also proves from the test report that every new test fails and every earlier one passes.
3. **A `test-auditor` that looks only for cheating** and for promises that no test checks.
4. **Mutation testing on the changed code only,** when the project has a tool for it.

### Limits on retries

| Step | Limit |
|---|---|
| Test plan does not cover every scenario | 1 retry |
| Mechanical checks after red | 2 tries |
| `test-auditor` finding | 1 fix round |
| Green and VERIFY | 2 retries, with a suspect test going to the `test-arbiter` |
| Refactor | 2 tries, then the checkpoint is restored |
| Audit findings | 2 fix rounds |
| Missing tests found by mutation | 1 round |

At a limit, pause and show the user the exact failure. An unfixed security exploit is a 🟥 ***STOP***. Never push a requirement into a later slice silently.

### Commits

`/tdd` makes local commits only at these four points, and never pushes:

1. `<NNN> slice <N>: tests locked`
2. `<NNN> slice <N>: checkpoint before refactor`, only when the user asks for a refactor
3. `<NNN> slice <N>: <name> accepted`
4. `Finish <change>`

## Ask or assume

Judge every unsettled detail by how hard it is to undo and how much it affects.

| Tier | What it covers | Examples | What you do |
|---|---|---|---|
| **1: Decide** | Internal details nobody sees | Helper names, module splits, test runner setup | Decide and continue |
| **2: Assume and record** | A visible detail the specs do not settle, when changing it later is a small edit | Error wording, a named limit, tie-break order, retiring tests of behavior the change removes | Take the recommended option, put an adjustable value in a named constant, and record it in one line |
| **3: Ask** | Anything hard to undo, or that changes what was approved | A new public API, flag, config key, or saved format that the plan does not have; a dependency that `architecture.md` does not list; a critical security choice; two approved documents that contradict each other; a locked test the approved change did not expect to touch | Pause with 🟨 ***YOUR CALL***, and ask everything in one message, with 🅰️ and 🅱️ options and a ⭐ recommended one |

Some cases never need a question:

- **A stop with nothing to decide.** When a step stops but leaves no real choice to the user, continue and mention it in one line.
- **A problem an earlier step missed.** Fix it, and record it so the user sees it at acceptance. A Tier-3 choice still needs a question.
- **An old test that only a later slice can satisfy.** Retire it now, add a `- **Carries over:**` line to that slice in `slices.md`, and mention it at acceptance.

### Recording an assumption

- Write one line: `[<part>] «<what>»: <value> — <why>. Change it in <place>. Other options: <option> (<why not>).`
- Leave out `Other options` when there was only one real option. Never invent options.
- `<part>` is the part of the product it affects, or `general`.
- Read `implementation/decisions/` first, and reuse the values settled there.
- When the user accepts a slice, its assumptions go to `implementation/decisions/<part>.md` as `- D<next id> «<what>»: …`.

## Acceptance

Every slice stops for the user's approval, unless the user approved slices in advance.

- The checklist is `acceptance/slice-<NN>-<slug>.md` in the change folder, and it follows `writing.md`.
- It shows real output from the built product, never a description of it.
- When the user asks for proof of the tests, write the report with `checks.py evidence`.
