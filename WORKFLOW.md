# Workflow guide

How a project goes from approved specs to working code, with Claude Code. This guide is for you; the agents' rules live in `CLAUDE.md`, `.claude/rules/`, `openspec/config.yaml`, `.claude/tdd-config.json`, and `.claude/`.

## What to check
- How planning works: once per change, reviewed through `review.md` (§3).
- The gates where `/tdd` waits for you (§4).
- How to pre-approve test plans (§4).
- What to do when something goes wrong (§6).

## 1. The cycle at a glance

```text
 PLANNING (once per change, OpenSpec)    IMPLEMENTATION (/tdd, slice after slice, fresh agent per step)
 proposal ─► specs ─► design ─► slice map ─► per slice: TEST PLAN ─► RED ─► ORACLE ─► 🔒 ─► GREEN ─► [REFACTOR]
                                                        ─► VERIFY ─► AUDITS ─► MUTATION ─► ACCEPTANCE ─► next slice
                                                                                     │
                                                         new tests for missed behavior ◄┘
 after the last slice: archive
```

- **Planning happens once per change.** For a new product, one change covers all of v1. Slices are only an implementation order.
- **Each step runs in its own fresh agent,** so the agent writing code never shares a context with the one that wrote or audited the tests.
- **Approved tests are locked mechanically,** together with the test configuration.
- **The design file is read-only during `/tdd`.** During planning it can be edited, but only with your approval each time.

## 2. Reading the agent's replies

| Marker | What it asks of you |
|---|---|
| 🟦 ***NEXT · same chat*** | Paste the fenced command in this chat. |
| 🟩 ***NEXT · new chat*** | Start a fresh chat (`/clear` or a new session), then paste the command. |
| 🟨 ***YOUR CALL*** | Paused until you approve, reject, or answer. |
| 🟧 ***YOU RUN*** | Run the fenced command yourself; the agent will not. |
| 🟥 ***STOP*** | Something blocks progress; the agent says what and why. |

## 3. Planning

1. **New product:** one change (for example `001-<product>-v1`) with:
   - the proposal
   - one `design.md` (decisions as D-entries, marked ✅ already approved or 🆕 new)
   - capability specs
   - `tasks.md` as the slice map
   - `setup.md` for slice 1
2. **Specs you already approved elsewhere** are compiled into the capability specs (AI-facing). You review only `review.md`: questions (Q), changes to approved content (C), and new copy (N).
3. **New feature later:** `/opsx:explore` to think, `/opsx:new <NNN-slug>` for the proposal, then `/opsx:continue <NNN>` for specs, design, and slice map.
4. **Slice 1 is the project setup** (see `setup.md`). It installs and proves every tool before any feature work, so the later slices run without interruptions. It's built directly in the main session; you run the installs.

## 4. Implementing (`/tdd`)

Start it in a new chat:

```text
/model sonnet
```

```text
/tdd <change number>
```

It runs every slice of the change in order, and resumes where it stopped if the session closes.

### Your gates, per slice

- [ ] G1 📋 **Test plan**
  - 👀 **You see:** `test-plans/slice-NN-*.md`, the number of tests, and the coverage check.
  - ✅ **Approve when:** every 📥 Input and 🎯 Expected output is what you want tested, and nothing is missing.
  - ⏭️ **Skippable:** say "pre-approve test plans" at any prompt. It applies from the next slice, without interrupting the current one. Say "manual test plans again" to undo it. A plan with a coverage gap or open notes still stops.
- [ ] G2 🔴 **Red**, which always stops
  - 👀 **You see:** **Must fail: N files, M tests**, the test run, the static check, the oracle's verdict.
  - ✅ **Approve when:** M matches the plan, every failure is an assertion (not an import error), and the oracle passed.
  - 🔒 **Approving locks the tests.** Add "refactor …" here if you want a cleanup after green.
- [ ] G3 ✅ **Acceptance**, which always stops
  - 👀 **You see:** the checklist in `acceptance/slice-NN-*.md`, the auditors' non-blocking notes, and the screenshot-vs-design pairs.
  - ✅ **Approve when:** you've run the app and the checklist holds. **The next slice starts right away.**

### What the agents ask you, and what they decide

- **They ask** about choices that are hard to undo, risky, or about the business. Examples: saved data, security, a new dependency.
- **They decide the rest,** such as a maximum length or error wording.
- **You see each visible choice as an assumption:** its value, why, and where to change it.
- **Assumptions show up** in the test plan and again at acceptance. They never stop a pre-approved plan.
- **Accepted ones are kept in `decisions/`,** one file per part of the project. Parts use the spec folder names; `general.md` holds the rest.
- **To change one,** answer the gate with its new value. Once tests lock it, use `/opsx:update`.

### What runs between your gates

- **Green:** the implementer writes production code from the specs, `design.md`, the rules, and the design source (read-only).
- **VERIFY:** `verify_command`: types, lint, layer rules, secrets, dependency audit, the full test suite, coverage, visual regression, and the end-to-end smoke tests.
- **Audits:** run in parallel. Blocking findings go back to the implementer, at most twice.
  - `reviewer`: design conformance and project rules
  - `design-auditor`: rendered stories vs the design; only when a design source is configured
  - `security-auditor`: `security.md` and general threats
- **Mutation:** gaps it finds become new test entries and a short return round, which still passes through the red gate.

## 5. Writing rules

Every file you review follows `.claude/rules/writing.md`:
- «What to check» first
- entries with IDs and labeled lines
- short lines with concrete values
- a checkbox summary at the end

You can answer "approve D1–D6, change D7".

## 6. If something goes wrong

| Situation | What to do |
|---|---|
| The session closed mid-pipeline | Run `/tdd <number>` again; it resumes from `.claude/tdd/state.json`. |
| 🟥 the design server is down | Bring the design tool up (for Figma: open the file with the Desktop Bridge plugin), then answer "retry". |
| Red fails the audit twice | Fix the test plan or the specs (`/opsx:update <number>`), then run `/tdd` again. |
| The implementer reports a "suspect test" | Decide whether the plan entry or the spec was wrong, fix it with `/opsx:update`, then run `/tdd` again. |
| An auditor reports a SPEC ISSUE | Fix `design.md` or the specs with `/opsx:update`, then run `/tdd` again. |
| `TEST LOCK VIOLATED` | Something changed a locked test or config. Investigate with `git diff`; nothing is accepted until then. |
| You want to change a locked test | Only through a changed plan entry and another red round, never by hand. |
