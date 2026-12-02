# Workflow guide

This project has no design source. The design auditor, screenshots, and the design guard are not wired. UI behavior is a later phase: plain HTML the parser writes, opened from disk.

How a project goes from approved specs to working code, with Claude Code. Cursor uses the same pipeline through `.cursor/skills/tdd/SKILL.md`. This guide is for you; the agents' rules live in `CLAUDE.md`, `.claude/rules/`, `openspec/config.yaml`, `.claude/tdd-config.json`, and `.claude/`.

## What to check
- How planning works: once per change, reviewed through `review.md` (§3).
- The gates where `/tdd` waits for you (§5).
- How to pre-approve test plans (§5).
- What to do when something goes wrong (§8).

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

## 4. This change

`openspec/changes/001-beautyfact-v1/tasks.md` is the slice map.

| Slice | What it builds | How it runs |
|---|---|---|
| 1 · Project setup | Node, TypeScript, Vitest, Stryker, and the verify commands | You run `setup.md` in the main session. No test plan and no lock. When you say it is done, slice 2 starts. |
| 2 · Parser | Hints, config, the page, lint, history, practice, feature export | The full `/tdd` loop below. |
| 3 · Project install | Skill, read guard, hook, watcher, wizard | The same loop, after slice 2 is accepted. |

Inside slice 2 and slice 3, each row is a fresh agent. You stop only on the three gates.

| Phase | What runs |
|---|---|
| Test plan | `test-planner` writes `test-plans/slice-NN-*.md`. **Gate:** you approve it, unless you pre-approved test plans. |
| Red | `test-writer` writes one failing test per plan entry. |
| Oracle | `test-auditor` checks those tests against the plan and the scenarios. |
| Red gate | You see the failing run. **Approving locks the tests.** |
| Green | `implementer` writes production code until those tests pass. |
| Refactor | `refactorer`, only if you asked for it at the red gate. |
| VERIFY | `npm run verify`, then the test lock. Empty until slice 1 fills it in. |
| Audits | `reviewer` and `security-auditor`, in parallel. The design auditor does not run. |
| Mutation | `mutation-auditor` runs Stryker and judges each surviving mutant. Empty until slice 1 fills it in. |
| Acceptance | `acceptance-writer` writes `acceptance/slice-NN-*.md`. **Gate:** you run the checklist. The next slice starts when you accept. |

## 5. Implementing (`/tdd`)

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
- [ ] G2 🔴 **Red**, which stops only when it is not clean (audit PASS, baseline ok, failures match, STATIC ok, no NOTES, and any superseding test checked as not weakened)
  - 👀 **You see:** **Must fail: N files, M tests**, the test run, the static check, the oracle's verdict.
  - ✅ **Approve when:** M matches the plan, every failure is an assertion (not an import error), and the oracle passed.
  - 🔒 **Approving locks the tests.** Add "refactor …" here if you want a cleanup after green.
- [ ] G3 ✅ **Acceptance**, which always stops
  - 👀 **You see:** the checklist in `acceptance/slice-NN-*.md`, the auditors' non-blocking notes, and the screenshot-vs-design pairs.
  - ✅ **Approve when:** you've run the app and the checklist holds. **The next slice starts right away.**

### What runs between your gates

- **Green:** the implementer writes production code from the specs, `design.md`, the rules, and the design source (read-only).
- **VERIFY:** `verify_command` is `npm run verify`. It runs, in order:
  - types (`tsc --noEmit`)
  - lint, including the offline and no-`eval` rules
  - layer rules (dependency-cruiser)
  - the secret scan (secretlint)
  - the full test suite, shuffled, with the coverage floor on `src/`
  - the dependency audit and registry signatures

  The test lock check follows. Exact commands: `setup.md` in the change folder.
- **Audits:** run in parallel. Blocking findings go back to the implementer, at most twice.
  - `reviewer`: design conformance and project rules
  - `design-auditor`: rendered stories vs the design; only when a design source is configured
  - `security-auditor`: `security.md` and general threats
- **Mutation:** gaps it finds become new test entries and a short return round, which still passes through the red gate.

## 6. Mutation testing

- **Tool:** Stryker (it changes one piece of `src/` at a time and reruns Vitest).
- **Run:** `npm run mutation`. It is outside `npm run verify`, because it is slow.
- **Report:** `reports/mutation/mutation.json`, with an HTML report beside it. Both are git-ignored.
- **One mutant:** `node scripts/show-mutant.mjs <id>`.
- **Gate:** no score threshold. A survivor blocks only when it breaks an outcome a spec scenario promises.
- **Environment:** `npm install` is all it needs. Delete `.stryker-tmp/` if a run was interrupted.

## 7. Writing rules

Every file you review follows `.claude/rules/writing.md`:
- «What to check» first
- entries with IDs and labeled lines
- short lines with concrete values
- a checkbox summary at the end

You can answer "approve D1–D6, change D7".

## 8. If something goes wrong

| Situation | What to do |
|---|---|
| The session closed mid-pipeline | Run `/tdd <number>` again; it resumes from `.claude/tdd/state.json`. |
| 🟥 the design server is down | Bring the design tool up (for Figma: open the file with the Desktop Bridge plugin), then answer "retry". |
| Red fails the audit twice | Fix the test plan or the specs (`/opsx:update <number>`), then run `/tdd` again. |
| The implementer reports a "suspect test" | Decide whether the plan entry or the spec was wrong, fix it with `/opsx:update`, then run `/tdd` again. |
| An auditor reports a SPEC ISSUE | Fix `design.md` or the specs with `/opsx:update`, then run `/tdd` again. |
| `TEST LOCK VIOLATED` | Something changed a locked test or config. Investigate with `git diff`; nothing is accepted until then. |
| You want to change a locked test | Only through a changed plan entry and another red round, never by hand. |
