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
- A later small feature, or a small group of features, is planned by the `feature` interview skill. The user approves in conversation and does not read the planning artifacts. Approved answers become a brief change, then `/tdd`.
- During that interview, keep the stack, the rules, and every behavior the user did not change. Do not ask whether those stay the same. Slice split and build order are the agent's decision. An unchanged design is decided, not asked.

## Implementation (`/tdd`)

- It replaces OpenSpec apply, which is never used. It runs the slices of the change **in order**: approving a slice's acceptance starts the next slice automatically.
- Per slice: `test-planner` → `test-writer` (red) → `test-auditor` (oracle) → `implementer` (green) → optional `refactorer` → VERIFY → audits (`reviewer`, `design-auditor` for UI, `security-auditor`) → `mutation-auditor` → `acceptance-writer`.
- Each step runs in its own fresh subagent. Never write tests and production code in the same context. The main session only orchestrates and stops at the user's gates.
- After the last slice is accepted, `/tdd` archives the change (`openspec archive`). A later feature becomes a new change with the same single planning phase.

## The one gate: acceptance

- Each slice has one gate: **acceptance**. It always stops. Approving it moves on to the next slice.
- **The test plan does not stop.**
  - A coverage gap goes back to the planner until every scenario has an entry. A gap in `tasks.md` or the specs is settled in a `spec.fix` step instead.
  - Coverage only proves each scenario has an entry. The oracle (`test-auditor`) judges whether each test really pins its scenario.
  - Its assumptions are printed and shown again at acceptance.
- **A setup slice does not stop either.** The implementer does its file tasks. Its installs go into the acceptance checklist, for the user to run.
- **A change the user approved needs no new approval for its test changes.**
  - This covers changing or adding the tests and test plan entries that the change needs.
  - Notify the user what changes, then go ahead. Do not ask again.
  - If the engine refuses to go on without a new user message, say so in one line. Never bypass it.
- **Red does not stop.** A red with a passing test audit locks the tests. Pass on its result line.
  - The test-writer gets two tries per audit failure. After that, the planner rewrites the failing entries and red runs again.
- **A suspect test goes to the `test-arbiter`.** It judges the test against the specs, without reading the code.
  - Test right: the implementer must make the code pass it.
  - Test wrong: the arbiter corrects the plan entry, red rewrites only that test, and the oracle checks the diff. It is shown at acceptance as ⚠️ hard to undo.
- **A refactor starts from a checkpoint commit.** The user asks for one at any time ("refactor: …"). It runs after the next passing VERIFY. The refactorer fixes what it breaks by comparing with the checkpoint. After two failed rounds, the engine rolls back to the checkpoint and reports it at acceptance.
- **Loops never stop for the user.** How to build it is the agents' work.
  - Green: two tries, then the `test-arbiter` checks the failing tests, then the implementer keeps going.
  - VERIFY: the implementer keeps fixing. It stops only for an install, which the user runs.
  - Audits: two tries, then the design is settled in a `spec.fix` step (⚠️ hard to undo), then fixed again. A security finding still exploitable after two tries is critical: it stops.
  - **A runaway** (the same loop failing `RUNAWAY_ROUNDS`, 6, times) is settled by the agents: first the `spec-fixer` agent picks the way out; for a test plan, next the scenario is left to the acceptance walk. The fourth runaway checks whether the failing part can move to a later slice (nothing left in this slice needs it). If so, its requirement and tasks move in `tasks.md`, its tests leave this slice in a red round, the rest of the slice goes on, and it is shown ⚠️ at acceptance. If it cannot move, the run stops and says what failed, what was tried, and why it cannot move. The user decides: «drop it» (it leaves the change for `BACKLOG.md`, its tests are removed in a red round, the rest goes on), a new promise in their words (the specs change, the agents start over), or «keep trying» (fresh rounds; this stop comes back if they fail again).
- **Acceptance evidence:** test-proven scenarios are written as evidence scripts and run by the engine on the real built tool before acceptance; their real output goes into the checklist. A failing check goes back to the acceptance-writer once, then to the implementer. Every UI workflow is walked by the user, unless the user says otherwise.
- **The engine commits locally,** never pushes. Before each agent step, it commits every uncommitted change except Python caches, so each step starts from a clean tree. It also commits when tests lock, before a refactor, when a slice is accepted, and after the archive. Those commits hold only the pipeline's files (code, tests, `openspec/`, `decisions/`, `BACKLOG.md`, acceptance, package files), so the user's other work stays out.
- **Spec fixes, runaway ways out, behavior changes, and moves to a later slice** are made by the `spec-fixer` agent (Opus), not by the orchestrator.
- **Locked tests stay locked.** Go back to red only when it is necessary.
  - If an agent changes a locked test or locked config, the engine puts the file back from its stored copy, sends the step back to that agent, and lists it at acceptance.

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
  - is a **critical security issue:** a secret or personal data could leak, untrusted input could run code or reach files outside the project, or data could be lost without the user asking for it, and the specs and `security.md` do not settle the fix
- **Everything else takes the recommended option, security and permissions included.**
  - This is the user's standing approval (2026-12-05). Do not stop for it.
  - **Unseen issues are fixed without asking** (standing approval, 2026-12-15). An issue the pipeline missed, such as a gap, a stale path, a wrong test plan entry, or a slow or flaky check, is fixed in the same run. Log it in `decisions/to-review.md`. Only the stops listed below still ask.
  - Log it in `decisions/to-review.md`, so the user can change it later.
  - It does not cover installs, commits, or deletions.
- **This rule applies to every stop that is a choice:** audits, the test planner, the implementer, and chat.
  - **During `/tdd`, only a critical security issue stops the run.** Every other spec issue, `[easy]` or `[hard]`, is settled with the recommended fix and logged in `decisions/to-review.md`, marked ↩️ easy to undo or ⚠️ hard to undo. Hard ones are shown first at acceptance.
  - A planner question that is not critical security becomes an assumption marked ⚠️.
  - A new dependency still stops: CLAUDE.md requires asking.
  - **A stop exists only for a decision or an action only the user can take.** Each stop lists the user's choices and what each one does. Today: critical security, a new package (one `architecture.md` does not allow), an install that failed, mutation testing not set up, a runaway that cannot move to a later slice, the design tool being down, an archive that failed twice.
  - **Hard-to-undo choices the agents made** are shown at acceptance, and the engine adds them to `decisions/to-review.md` when the slice is accepted.
  - Packages `architecture.md` allows are installed by the engine, with exact versions. Mutation testing is never skipped unless the user chooses it.
  - A behavior change at acceptance does not stop: the specs change from the user's words, then the slice plans and builds it.
  - A failed archive is fixed by the orchestrator first; only a second failure stops.
  - A locked test with no copy anywhere is rewritten from its plan entry in a red round, checked by the oracle, and shown at acceptance.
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
- **Show an assumption before a test locks it.** It goes under `## Assumptions` in the test plan. The plan does not stop for assumptions; they are printed, and shown again at acceptance.

## Other rules

- **Scope:** stay inside the slice. If something it needs is missing or wrong, say so and propose an edit to the planning artifacts (`/opsx:update`) instead of quietly widening it.
- **Code meets the gates up front:**
  - Write code that already satisfies the rules in `.claude/rules/`, `npm run verify`, and the auditors' checklists. They are the same rules.
  - The implementer runs `verify_command` before reporting.
  - Every retry loop is capped at 2 rounds, then stops for the user.
