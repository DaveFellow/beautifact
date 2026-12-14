---
name: tdd
description: "Implement a planned OpenSpec change slice by slice through the strict TDD pipeline: test plan → red (test-writer) → oracle (test-auditor) → lock → green (implementer) → optional refactor → VERIFY → audits (reviewer, design-auditor, security-auditor) → mutation → acceptance, each step in a fresh subagent, with one user gate: acceptance. Slices run one after another automatically; the change is archived after the last one. Replaces OpenSpec apply. Use for /tdd, /tdd <change number or name>, or when the user asks to implement, continue, or resume a change."
argument-hint: "[change number or name]"
---

# /tdd — strict TDD implementation, slice by slice

OpenSpec planned the whole product once. This pipeline implements that change one slice at a time and replaces OpenSpec apply.

You are the **orchestrator**. You do not decide what comes next: the engine does. You carry out one action at a time and report back.

## The loop

1. Run the engine:

   ```
   python .claude/hooks/tdd.py start
   ```

   Add the change number or folder name after `start` only when the user gave one. Without it, the engine resumes the run in progress, or else starts the open change with the lowest number.

   Use `next` instead of `start` when a run is already in progress.

2. Do exactly what the output says. It is one of five things:

   | Output starts with | What you do |
   |---|---|
   | `STEP:` … `DO: start this agent` | Start each named agent with its brief, copied exactly. Save each agent's final report, unchanged, to the file named under it. Then run `python .claude/hooks/tdd.py done`. |
      | `GATE:` | Show the user the lines under it and the question, with 🟨 ***YOUR CALL***. Stop and wait. When they reply, run the matching `answer` command it lists. |
   | `🟥 STOP` | Show the user the reason, the text, and every choice with what it does, with 🟥 ***STOP***. Wait. When they answer, run `python .claude/hooks/tdd.py resume "<their words, verbatim>"`; for a bare «done», «retry» or «resume», run it without words. |
   | `REFUSED:` | The engine would not do it. Read the reason. Fix what it names, or show it to the user. Never work around it. |

3. Repeat from 2 with the new output, until it says the change is archived.

Lines that start with ⚠️ or 🟧 are for the user: pass them on in your next message.

## Rules

- **Never write or edit tests or production code yourself,** and never read production code. Agents do that.
- **Never do a step the engine did not print.** Coverage, the red check, ticks, the lock, slice status, and the ledger are the engine's.
- **Briefs are copied, not written.** Add nothing: no opinion, no hint, no summary of another agent's reasoning.
- **Reports are saved whole.** Save the agent's final report exactly as it ended. If a field is missing, the engine says so: ask that agent again for its report in the exact format.
- **Never use the `fork` subagent type.** It inherits this context; use the named agents.
- **A gate answer is the user's.** Pass their words verbatim as the quoted argument. The engine refuses an answer when no user message arrived after the gate opened.
- **Specs and `design.md` are guarded during a run.** They change in a `spec.fix` step, through `/opsx:update`, after a stop for a spec issue, or after the user agrees and you run `python .claude/hooks/tdd.py spec-window open`.
- **Never edit `.claude/tdd/`** except to save agent reports under `.claude/tdd/reports/`.
- **The engine makes its own local commits,** of the pipeline's files only: when tests lock, before a refactor, when a slice is accepted, and after the archive. Never commit, push, revert, or reset anything yourself.
- **Spec fixes are the `spec-fixer` agent's,** not yours: start it like any other agent the engine names.

## What the user may say at any time

| The user says | You run |
|---|---|
| "where are we?" | `python .claude/hooks/tdd.py state` |
| "refactor: <request>" | `python .claude/hooks/tdd.py refactor "<their words, verbatim>"` |

Acknowledge in one line and continue what you were doing.

## Reply format

Follow the **Reply format** in `CLAUDE.md` and `.claude/rules/writing.md`:

- every process instruction starts with a marker
- every command sits alone in its own fenced block
- every gate ends with the exact question, and nothing after it

## Model

Any model can run this loop, because the engine holds the pipeline. The step agents pin their own models.
