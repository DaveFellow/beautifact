# Workflow guide

How a project goes from approved specs to working code, with Claude Code. This guide is for you; the agents' rules live in `CLAUDE.md`, `.claude/rules/`, `openspec/config.yaml`, `.claude/tdd-config.json`, and `.claude/`.

## What to check
- How planning works: once per change, reviewed through `review.md` (§3).
- The one gate where `/tdd` waits for you: acceptance (§4).
- The few stops that still need you (§4, §6).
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
/tdd
```

It picks the open change with the lowest number, runs every slice of it in order, and resumes where it stopped if the session closes.

### Your gate, per slice

- [ ] ✅ **Acceptance**, which always stops
  - 👀 **You see:** the walks in `acceptance/slice-NN-*.md`, the ⚠️ hard-to-undo choices made without asking, the auditors' non-blocking notes, and any locked test the engine had to put back.
  - 🚶 The checklist is a few walks: one setup each, then a sequence of checks, so you approve many scenarios in few actions. Each check names its scenario.
  - 📄 Scenarios the tests already prove are run again by the engine on the real built tool. Your checklist shows each one's command, what should appear, what actually appeared, and a command to rerun it yourself. The mutation score shows the tests catch wrong code.
  - 🖥️ Every UI workflow stays in your own walks, always, unless you say otherwise.
  - ✅ **Approve when:** you've run the app and the checklist holds. **The next slice starts right away.**
  - 🔁 Answer «behavior: …» to change what the product does: the specs change and the slice builds it, without a stop.

The test plan and red do not stop:
- A plan with a coverage gap goes back to the planner until every scenario has an entry.
- Red locks its tests once the oracle passes them. If the test-writer fails twice, the planner rewrites those entries.
- A setup slice has no tests: the implementer does its file tasks, and its installs appear in your acceptance checklist.
- A test the implementer suspects is judged by the `test-arbiter`, from the specs only. A wrong test is rewritten through a red round.
- Say "refactor: <what>" at any time. It runs from a checkpoint commit, and is rolled back if it breaks tests twice.
- The engine commits locally before each agent step if anything is uncommitted, when tests lock, before a refactor, when a slice is accepted, and after the archive. It never pushes.

### What the agents ask you, and what they decide

- **They ask** about choices that are hard to undo, risky, or about the business. Examples: saved data, security, a new dependency.
- **They decide the rest,** such as a maximum length or error wording.
- **You see each visible choice as an assumption:** its value, why, and where to change it.
- **Assumptions show up** in the test plan and again at acceptance. They never stop the run.
- **Hard-to-undo choices** (saved data, a file format, a public API, a spec issue tagged `[hard]`) are decided with the recommended option, logged in `decisions/to-review.md` marked ⚠️, and listed first at acceptance.
- **Only a critical security issue stops for your decision:** a leak of a secret or personal data, untrusted input that can run code or reach outside files, or data lost without asking.
- **Accepted ones are kept in `decisions/`,** one file per part of the project. Parts use the spec folder names; `general.md` holds the rest.
- **To change one,** answer the acceptance gate with its new value. Once tests lock it, use `/opsx:update`.

### What runs before your gate

- **Green:** the implementer writes production code from the specs, `design.md`, the rules, and the design source (read-only).
- **VERIFY:** `verify_command`: types, lint, layer rules, secrets, dependency audit, the full test suite, coverage, visual regression, and the end-to-end smoke tests.
- **Audits:** run in parallel. Blocking findings go back to the implementer, at most twice.
  - `reviewer`: design conformance and project rules
  - `design-auditor`: rendered stories vs the design; only when a design source is configured
  - `security-auditor`: `security.md` and general threats
- **Mutation:** gaps it finds become new test entries and a short return round, which locks the new tests without stopping.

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
| The session closed mid-pipeline | Run `/tdd` again; it resumes from `.claude/tdd/state.json`. |
| 🟥 the design server is down | Bring the design tool up (for Figma: open the file with the Desktop Bridge plugin), then answer "retry". |
| 🟥 any stop | It lists your choices and what each one does. Answer in your own words. |
| A loop keeps failing | Nothing to do. The agents take another way out each time. After three, the failing part moves to a later slice if it can, and the rest goes on. If it can't, the run stops and explains; you choose «drop it», a new promise, or «keep trying». You see each one at acceptance and in `decisions/to-review.md`. |
| An approved package is missing | Nothing to do. The engine installs it. A package `architecture.md` does not allow is your decision. |
| An auditor reports a SPEC ISSUE | Nothing to do. It is settled without stopping, logged in `decisions/to-review.md`, and shown at acceptance. |
| 🟥 a critical security issue | Decide the fix; it goes into `design.md` or the specs with `/opsx:update`, then run `/tdd` again. |
| A locked test or config was changed | Nothing to do. The engine puts it back from its copy or from git, or rewrites it from its plan entry. You see it at acceptance. |
| You want to change a locked test | Only through a changed plan entry and another red round, never by hand. |
