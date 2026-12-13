---
paths:
  - "openspec/**"
  - ".claude/tdd/**"
  - "acceptance/**"
---

# Workflow details

## Planning (one phase for the whole product)

- One OpenSpec change holds:
  - the proposal
  - one `design.md` (architecture and decisions)
  - every capability spec
  - `tasks.md`, which is the **slice map**: each slice names the requirements it delivers
- The user approves it once. Slices get their detail from these global documents; nothing is planned per slice.
- The capability specs are compiled from the user's approved specs. They are AI-facing: the user reviews only what changed or is uncertain, through a review file.
- OpenSpec skills and commands in `.claude/` stay vanilla; project rules live in `openspec/config.yaml` and here.

## Implementation (`/tdd`)

- It replaces OpenSpec apply, which is never used. It runs the slices of the change **in order**: approving a slice's acceptance starts the next slice automatically.
- Per slice: `test-planner` → `test-writer` (red) → `test-auditor` (oracle) → `implementer` (green) → optional `refactorer` → VERIFY → audits (`reviewer`, `design-auditor` for UI, `security-auditor`) → `mutation-auditor` → `acceptance-writer`.
- Each step runs in its own fresh subagent. Never write tests and production code in the same context. The main session only orchestrates and stops at the user's gates.
- After the last slice is accepted, `/tdd` archives the change (`openspec archive`). A later feature becomes a new change with the same single planning phase.

## Gates and the pre-approval toggle

- Each slice has two gates: the **test plan** and **acceptance**.
- **Test plans can be pre-approved.**
  - When the user says "pre-approve test plans" (or similar) at any prompt, run `python .claude/hooks/tdd.py prefs preapprove on` and keep doing what you were doing. It applies from the next test plan on.
  - "Manual test plans again" turns it off the same way.
  - A pre-approved plan still stops if its coverage check finds a gap or the planner reports NOTES.
- **A change the user approved has its test changes pre-approved.**
  - This covers changing or adding the tests and test plan entries that the change needs.
  - Notify the user what changes, then go ahead. Do not ask again.
  - If the engine refuses to go on without a new user message, say so in one line. Never bypass it.
- **There is no red gate.**
  - A red with a passing test audit locks the tests without stopping. Pass on its result lines and the plan's assumptions.
  - Keep `preapprove_red` on. If the engine opens a red gate, run `python .claude/hooks/tdd.py prefs preapprove-red on`.
- **Locked tests stay locked.** Go back to red only when it is necessary.
- **Acceptance always stops.** Approving it moves on to the next slice.

## Ask or assume

When the specs, `design.md`, and the rules do not settle something, judge it by **how hard a wrong choice is to undo**.

| Kind of choice | Examples | Who decides |
|---|---|---|
| Easy to change, nobody sees it | internal names, helper functions, buffer sizes | The agent; no note needed |
| Easy to change, someone can see it | maximum characters, error wording, default order, timeouts | The agent; it records an assumption |
| Hard to undo | see **Always ask** | The user, before it is built |

- **Always ask** when the choice:
  - is hard to undo: saved data, a file format, or a public API
  - could lose data, leak data or a secret, or spend money
  - adds a dependency
  - changes the slice's scope, drops a scenario, or contradicts an approved document
  - weakens or changes a locked test or locked config
- **Everything else takes the recommended option, security and permissions included.**
  - This is the user's standing approval (2026-12-05). Do not stop for it.
  - Log it in `decisions/to-review.md`, so the user can change it later.
  - It does not cover installs, commits, or deletions.
- **This rule applies to every stop that is a choice:** audits, the test planner, the implementer, and chat.
  - A spec issue tagged `[easy]` does not stop a `/tdd` run. The engine prints the fix to make.
  - A spec issue tagged `[ask]`, or untagged, stops it.
  - Failures still stop: a broken lock, a failed retry, a tool that is down.
- **Check where the value ends up.** 80 characters for a title on screen is an assumption. 80 characters for a database column is a question.
- **When unsure whether it can be undone,** ask.
- **Record an assumption in one line:** `[<part>] «<what>»: <value> — <why>. Change it in <place>. Other options: <option> (<why not>); <option> (<why not>).` Example: `[cart] «Title length»: 80 characters — fits on one line. Change it in src/limits.ts. Other options: 60 characters (cuts long names); no limit (breaks the layout).`
- **List every option you really considered,** and why you did not choose it. Leave `Other options` out when there was only one. Never invent options.
- **`<part>` is the spec folder it affects,** or `general` when none fits.
- **Every assumption ends up in `decisions/<part>.md`.** Read the matching files before choosing: reuse a value already there.
  - **During `/tdd`,** the engine writes the file when the user accepts the slice. Agents do not edit it.
  - **In planning and other chats,** add the line yourself, as `- D<next id in that file> «<what>»: …`, with `  - Other options: …` on the line below. If the same «<what>» is there, replace its lines and keep its id.
- **Decisions the user made** stay in `design.md` and the specs, not here.
- **Ask once, in planning.** Put every open choice in one list, with a recommended value for each. The user can answer "ok, except 3".
- **Give adjustable values a named constant,** so changing one is a small edit.
- **Show an assumption before a test locks it.** It goes under `## Assumptions` in the test plan. A pre-approved plan does not stop for assumptions; they are printed, and shown again at acceptance.

## Other rules

- **Scope:** stay inside the slice. If something it needs is missing or wrong, say so and propose an edit to the planning artifacts (`/opsx:update`) instead of quietly widening it.
- **Code meets the gates up front:**
  - Write code that already satisfies the rules in `.claude/rules/`, `npm run verify`, and the auditors' checklists. They are the same rules.
  - The implementer runs `verify_command` before reporting.
  - Every retry loop is capped at 2 rounds, then stops for the user.
