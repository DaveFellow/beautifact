# Workflow guide

This guide explains how a plan becomes working code in this project. It is for people. Agents follow the skills in `.agents/skills/` and the rules in `.workflow/rules/`.

## What to check

- You plan with any framework you like, or in a plain file.
- `/tdd` builds the plan slice by slice, and stops for your approval after each slice.
- Tests lock before any code is written, and scripts check that nobody changed them.
- Nothing is pushed. `/tdd` makes local commits only.

## Plan first

Kaseki Workshop only builds. This project plans with: senku. Its plans are in: `plans/[0-9]*`.

- Your plan stays in its own form and place. `/tdd` reads it there.
- A plan can be built when it says which results you will see. A technical design helps, but it is not required.
- Do not run the framework's own command that writes the code, such as OpenSpec's `apply`. `/tdd` replaces it, because it locks the tests first.

## Build it

Open a new chat on the orchestrator model, which is `roster.orchestrator` in `.workflow/config.json`, and run:

```text
/tdd <path, name, or number of the plan>
```

Without one, `/tdd` continues the work in progress. If your agent has no slash commands, write "follow `.agents/skills/tdd/SKILL.md`" instead.

Each slice goes through these steps, and each step runs in a fresh agent:

1. The `test-planner` lists the tests that the plan needs.
2. The `test-writer` writes them, and scripts check that they fail for the right reason.
3. The `test-auditor` looks for tests that cheat or miss a promise. Then the tests lock.
4. The `implementer` writes the code, and the full set of checks runs.
5. The `reviewer` and the `security-auditor` read the code. The `design-auditor` joins when there is a design source.
6. Mutation testing puts small bugs in the new code, to see whether the tests notice.
7. You get a short checklist with real output, and you approve the slice or ask for changes.

You can stop at any point. `/tdd` in a new chat continues from the same step.

## Read the replies

| Marker | What it asks of you |
|---|---|
| 🟦 ***NEXT · same chat*** | Paste the command in this chat. |
| 🟩 ***NEXT · new chat*** | Open a new chat, then paste the command. |
| 🟨 ***YOUR CALL*** | Answer the question. The work waits for you. |
| 🟧 ***YOU RUN*** | Run the command yourself. |
| 🟥 ***STOP*** | Something blocks the work, and the agent says what. |

## What you can say

- **"Where are we?"** shows the change, the slice, and the step.
- **"refactor: …"** asks for a cleanup after the checks pass.
- **"behavior: …"** at acceptance changes what the slice does.
- **"Approve every slice"** lets `/tdd` continue without waiting. It still stops for hard choices and security problems.
- **"Show me the proof"** gives you a report of every test and its result.

## Change the setup

| To change | Edit |
|---|---|
| Which model runs each step | `roster` in `.workflow/config.json` |
| Commands and folders | `.workflow/config.json` |
| Product, architecture, security, test, and UI rules | `.workflow/rules/` |
| A choice the AI made | `implementation/decisions/`, by its id |

- Each role has `provider`, `model`, and `options`. When `roster.delegation` is `native`, run the kit's `setup.py install` after a change, because it writes the models into your agent's own files.
- To get a reminder to review the models, add `review_after` with a date (`YYYY-MM-DD`) and `review_note` with the reason to `roster`.

## Solve a problem

**An edit to a test is refused, and no `/tdd` run is active.** The lock is left over from a run that ended early. Run:

```text
python .workflow/bin/tests_lock.py unlock
```

**A locked test fails, and the code looks correct.** The `implementer` cannot change the test. It reports it, and the `test-arbiter` compares it with the plan.

**A model is not available.** `/tdd` stops instead of using another one. Change the role in `roster`, then run `/tdd` again.
