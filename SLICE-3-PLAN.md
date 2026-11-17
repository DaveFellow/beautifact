# Plan · Slice 3 «Project install»

Written on 2026-11-16. It was a proposal. Your decisions of the same day are recorded below and applied.

## Decided on 2026-11-16

- **Split:** you chose to split, against D1. Slice 3 is «Rebuild on write», and slice 4 is «Project install». See `tasks.md`.
- **Q1:** 🅰️. **Q3:** 🅰️. **Q5:** 🅰️. They are in the specs and in `design.md` D8 and D9.
- **Q2:** you chose 🅱️. It conflicts with «Read guard», so it is open again as QR1 in `review.md`.
- **Q4:** not answered. It is open as QR2 in `review.md`.
- **S1 to S4** are in `design.md` › Security. **P1** moved to `SLICE-2-AUDIT.md` F3, because slice 2 needs it first.

## What to check

- **I now recommend not splitting slice 3** (D1). My earlier advice to split it was given before I counted it: it has 15 scenarios.
- **One security rule contradicts slice 3** (Q1): the design says the tool writes only under `beautyfact/`, and `bf init` must write elsewhere.
- **Five questions should be settled before red** (Q1 to Q5). Each is the kind that caused a return round in slice 2.
- **`bf` cannot be started yet** (P1): `package.json` has no `bin`, so you could not walk the acceptance.
- **Four scenarios cannot be tested automatically** (D3). They go to your acceptance walk.

## 1. «Split or not»

- [ ] D1 🧭 «Slice 3» stays one slice
  - 📌 **Decision:** keep slice 3 whole: 10 requirements, 15 scenarios, one flow.
  - 📌 **The flow you walk:** run `bf init` in a project, write a watched file, and see its page rebuilt with no agent output.
  - ❌ **Rejected:** three slices by surface (hooks, watcher, wizard). That was my earlier advice.
  - ❌ **Rejected:** two slices, «Rebuild on write» then «Install». See D2.
  - 💡 **Why:** by your rule, a slice is split only when its parts can be accepted separately. These cannot.
  - 💡 **Why:** slice 2 stalled at 102 scenarios. Slice 3 is a seventh of that.
- [ ] D2 🧭 What a split would cost
  - 📌 **«Install» first:** `bf init` would write a hook entry that calls `bf hook`, which would not exist yet. Every write in the project would fail until the next slice.
  - 📌 **«Rebuild on write» first:** you would accept it by piping JSON into `bf hook` by hand, then walk the same behavior again after «Install».
  - 💡 **Why:** both orders give you two walks of one flow, and the first one needs a stub.
- [ ] D3 🧍 Four scenarios are checked by hand
  - 📌 **«Skill token cap»** and **«Line is present and short»:** the design already says token caps are estimated at acceptance, as characters ÷ 4.
  - 📌 **«Read of the tool directory is denied»:** a test can prove the deny rule is written. Only a real Claude Code or Cursor session proves the read is refused.
  - 📌 **«Subagent gets only the failing lines»:** a test can prove what the prompt lists. What the subagent then rewrites is a model's behavior.
  - 📌 **Rule:** each of these still gets an automated test for the part the tool controls, and a step in your acceptance walk for the rest.

## 2. «Settle before red»

Each of these would otherwise surface during audits, one at a time.

- [ ] Q1 ❓ Where may `bf init` write?
  - 🔎 **Conflict:** `design.md` › Security › «Writes» says the tool writes only under `beautyfact/`, except `bf identify`.
  - 🔎 **Conflict:** «Detect framework» says init writes the config, the skill, the always-on line, and the hooks. Those live in `.claude/`, `.cursor/`, and the always-loaded agent file.
  - 🅰️ A fixed list: `beautyfact/config.json`, one skill file per tool, the one line in each tool's always-loaded file, and the hook and deny entries in each tool's settings file.
  - 🅱️ Init writes only under `beautyfact/` and prints what you must paste elsewhere.
  - ⭐ **Recommended:** 🅰️, with three rules: merge and never overwrite, change nothing outside that list, and refuse to write through a symlink.
- [ ] Q2 ❓ How does the practice prompt reach a subagent?
  - 🔎 **Gap:** `bf hook` is a command. It cannot start a subagent. It can only print something the parent agent reads.
  - 🔎 **Gap:** design D4 says `bf hook` "reads the tool call from stdin and exits 0". It does not say what it prints.
  - 🅰️ The hook prints one short instruction to the parent: start a subagent with this prompt. The prompt lists only the failing blocks.
  - 🅱️ The hook writes the prompt to a file under `beautyfact/` and prints one line that points to it.
  - ⭐ **Recommended:** 🅱️. The parent's context gets one line, never the failing text. It needs a check of what each tool passes back from a hook.
- [ ] Q3 ❓ What does the watcher use?
  - 🔎 **Constraint:** no file-watching package is in the allowed dependencies of `.claude/rules/architecture.md`.
  - 🅰️ Node's built-in `fs.watch`, with no new dependency.
  - 🅱️ Add `chokidar`.
  - ⭐ **Recommended:** 🅰️. It keeps the dependency rule, and the watch list is a handful of files.
- [ ] Q4 ❓ How is "at most 1 s per write" checked?
  - 🔎 **Evidence:** slice 2's `500 ms` tests varied under load and cost return rounds.
  - 🅰️ By hand at acceptance on `specs.md`, plus an automated test that an unwatched write does no parsing at all.
  - 🅱️ An automated wall-clock test.
  - ⭐ **Recommended:** 🅰️.
- [ ] Q5 ❓ What happens to a write the watcher itself causes?
  - 🔎 **Gap:** a build writes a page under `beautyfact/`. No scenario says the watcher ignores that folder.
  - 🔎 **Gap:** no scenario covers a watched path that is a symlink, or a file written twice within a moment.
  - 🅰️ The watcher ignores `beautyfact/`, follows the same symlink rule as build, and rebuilds once per burst of writes.
  - 🅱️ Leave it to the implementer.
  - ⭐ **Recommended:** 🅰️, as three new scenarios under «File watcher».

## 3. «Security rows to add»

Slice 3 opens four surfaces that the design's Security section does not mention. Each needs one row before red.

- [ ] S1 🔒 «Hook input»
  - 📌 **Surface:** `bf hook` reads a tool call as JSON from stdin.
  - 📌 **Invariant:** any input, valid or not, exits 0 and builds nothing outside the watch list. A path in it follows the «Paths stay in the project» rules.
- [ ] S2 🔒 «Files init writes»
  - 📌 **Surface:** settings files and agent files that already hold your content.
  - 📌 **Invariant:** the answer to Q1. A second run changes nothing but the skill and the legend.
- [ ] S3 🔒 «Prompt content»
  - 📌 **Surface:** text from a source file is placed in a prompt for a model.
  - 📌 **Invariant:** the prompt carries the failing lines as quoted data, with the same cleaning as «Clean report lines».
- [ ] S4 🔒 «Watcher»
  - 📌 **Surface:** file events from the whole project.
  - 📌 **Invariant:** the answer to Q5.

## 4. «Before slice 3 starts»

- [ ] P1 🧰 `bf` can be started
  - 🔎 **Evidence:** `package.json` has no `bin` entry, and `start_command` in `.claude/tdd-config.json` is empty.
  - 📌 **Change:** add a task 3.0 to slice 3: a `bin` entry for `bf`, and the command you run to try it.
  - 💡 **Why:** without it the acceptance checklist has nothing for you to run.
- [ ] P2 ✅ Slice 2 is finished and committed
  - 📌 **Left in slice 2:** the red gate of the return round (T36.1 to T36.10), green, mutation, acceptance.
- [ ] P3 🧩 Two scenarios repeat earlier ones
  - 🔎 **Evidence:** «Manual flags a stale page» is already tested in slice 2 as «Manual edit is listed stale».
  - 🔎 **Evidence:** «Auto rebuilds a watched write» says the same as «Watched write rebuilds with no agent output».
  - 📌 **Change:** keep both, and test them through `bf init`: after init in each mode, the behavior holds. That tests the wiring, which is new.
- [ ] P4 🔧 Which kit runs slice 3
  - 🅰️ The new kit, once its engine has passed a run on the benchmark project.
  - 🅱️ The old kit, as slice 2.
  - ⭐ **Recommended:** 🅰️ if the engine is proven by then. Slice 3 is small enough for 🅱️ to work too.

## Order of work

1. Finish slice 2 and commit it (P2).
2. Answer Q1 to Q5 and approve S1 to S4 and P1.
3. One `/opsx:update 1` in a planning chat writes them into the specs, `design.md`, and `tasks.md`.
4. Install the kit version chosen in P4.
5. `/tdd 1` starts slice 3.

## Summary

- [ ] «Split or not»: D1 to D3
- [ ] «Settle before red»: Q1 to Q5
- [ ] «Security rows to add»: S1 to S4
- [ ] «Before slice 3 starts»: P1 to P4
