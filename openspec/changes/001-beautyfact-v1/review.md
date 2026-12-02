# Review

AI-facing files were compiled from `specs.md`. This is the only file to review.

## What to check

- C1 and C2 are form changes. The behavior is the approved text.
- C3–C8 are slice 2 decisions. C3 changes the id rule and one `CLAUDE.md` rule.
- N1 is the one new choice: where the later UI files live.
- Section 8 was not dropped. It was already "not in this phase."
- C9, C10, and N4 to N7 are from the slice 3 review on 2026-11-16. They are not in `specs.md` yet.
- QR1 and QR2 were answered on 2026-11-16, both 🅰️.
- N8 to N11 are the answers to the slice 2 audit. They are not in `specs.md` yet.

## Changes

- [x] C1 ✏️ «Paths and matchers»
  - 📄 **Before:** `specs.md` names `beautyfact/`, `config.json`, `ids.json`, and the hook matchers inside the requirements.
  - ✏️ **After:** those strings live in `design.md` D2 and D4. The capability specs say "the tool directory."
  - 💡 **Why:** the OpenSpec spec rule keeps folders and matchers out of the capability specs.
- [x] C2 ✏️ «Command names»
  - 📄 **Before:** the same rule would also strip `bf build` and the other verbs.
  - ✏️ **After:** the verbs stay in `design.md` D3, and the specs say "a build", "init", "status", "the index command", and "export".
  - 💡 **Why:** a test needs the behavior, and the exact verb is a design value.

- [ ] C3 ✏️ «Ids and identify»
  - 📄 **Before:** the agent writes a new random id on every block. A missing id is reported.
  - ✏️ **After:** the agent writes an id only on a block it cites. `bf identify` gives the rest a free id, registers it, and prints a `wrote:` line. Build and lint never edit the source. A typed block with no id is normal and has no `id` attribute. An id is retired only when it appears in no watched file.
  - 💡 **Why:** ids cost tokens only where something cites them. Touches RF-02, RF-10, RF-14, RF-16, RF-17, RF-22, RF-27, RF-28, the legend, and the skill.
- [ ] C4 ✏️ «Byte-identical rule»
  - 📄 **Before:** no `bf` command changes a source file (RNF-05, `CLAUDE.md`).
  - ✏️ **After:** `bf identify` is the one exception, and it edits hints only.
  - 💡 **Why:** it is the only way an id reaches the source.
- [ ] C5 ✏️ «must-task»
  - 📄 **Before:** practice rule `must-task-test`: a must requirement needs a task and a test.
  - ✏️ **After:** `must-task`: a must requirement needs a task, a `steps` block that cites it. The test is optional.
  - 💡 **Why:** the tool does not track tests.
- [ ] C6 ✏️ «Config file name»
  - 📄 **Before:** `beautyfact/bf.json`.
  - ✏️ **After:** `beautyfact/config.json`. `framework` is absent when none is chosen.
  - 💡 **Why:** the name matches what it holds.
- [ ] C7 ✏️ «Citations and modifier-only hints»
  - 📄 **Before:** a citation becomes a sentence or mark. A modifier-only hint can sit anywhere.
  - ✏️ **After:** a citation is `data-depends`, `data-mentions`, or `data-builds`, with no visible sentence. A modifier-only hint works only inside a typed block, and is reported outside one.
  - 💡 **Why:** the later UI phase owns the visible text.
- [ ] C8 ✏️ «Export path and Spec Kit list»
  - 📄 **Before:** export has no path. The Spec Kit list is «that adapter's approval files».
  - ✏️ **After:** `beautyfact/features/<name>.feature`. Spec Kit watches `specs/*/{spec,plan,tasks}.md`.
  - 💡 **Why:** a test must name exact values.
- [ ] C9 ✏️ «Slice 3 is two slices»
  - 📄 **Before:** slice 3 «Project install» delivers 10 requirements.
  - ✏️ **After:** slice 3 «Rebuild on write» delivers the hook, the practice prompt, the watcher, and the two modes. Slice 4 «Project install» delivers the skill, the line, the read guard, and init.
  - 💡 **Why:** your instruction. This order needs no stub: slice 4 installs what slice 3 built.
- [ ] C10 ✏️ «Where the tool writes»
  - 📄 **Before:** the tool writes only under `beautyfact/`, except `bf identify`.
  - ✏️ **After:** `bf init` also writes a fixed list of files (design D9). It adds to them, never replaces, and never writes through a symlink.
  - 💡 **Why:** the old rule made «Detect framework» impossible. Your answer to Q1 of `SLICE-3-PLAN.md`.

## New

- [ ] N2 🆕 «Watch list command»
  - 📌 **New:** `bf watch add <glob>` adds a pattern to `watch`. It is idempotent and prints one line. The skill tells the agent to run it for an unmatched approval file.
  - 💡 **Why:** a framework-less project needs a way to approve a file without editing the config by hand.
- [ ] N3 🆕 «Diagram script escaping»
  - 📌 **New:** the parser escapes `<script>` and `on*` attributes in a diagram's SVG. Everything visual stays.
  - 💡 **Why:** an offline page must not run script from the source.

- [x] N1 🆕 «Later UI folder»
  - 📌 **New:** `src/ui/` holds the later shared script and styles. `ui.md` loads on that path.
  - 💡 **Why:** `specs.md` does not name the folder. D7 records the choice. Reject it here if you want it unnamed until the UI phase.
- [ ] N4 🆕 «Watcher rules»
  - 📌 **New:** the watcher uses Node's `fs.watch` (design D8), ignores the tool directory, follows the symlink rule of build, and rebuilds once per burst. Three scenarios.
  - 💡 **Why:** no scenario said what happens to a write the watcher itself causes. Your answers to Q3 and Q5.
- [ ] N5 🆕 «Rebuilds at the same time»
  - 📌 **New:** rebuilds that run together lose no id, history version, or log line. One requirement, two scenarios.
  - 💡 **Why:** a probe ran eight identify commands at once, and the registry kept one id of eight. See `SLICE-2-AUDIT.md` N1.
- [ ] N6 🆕 «Hook input»
  - 📌 **New:** hook input that is empty, malformed, or names a path outside the root builds nothing and exits 0. One scenario.
  - 💡 **Why:** the hook reads text it does not control.
- [ ] N7 🆕 «Prompt content»
  - 📌 **New:** source text in the practice prompt is quoted and cleaned, and invisible tag characters are removed. One scenario.
  - 💡 **Why:** that text reaches a model, and tag characters can hide instructions.
- [ ] N8 🆕 «Command line»
  - 📌 **New:** an unknown verb prints the usage line and exits 1. `diff` takes its version only as `--from <version>`. Lines with exit code 1 go to the error stream, all others to the standard output. One requirement, four scenarios.
  - 💡 **Why:** the code did all three with no scenario. It also took the version as a second argument, which `specs.md` never named. `SLICE-2-AUDIT.md` Q1, Q2, Q6.
- [ ] N12 🆕 «Diff with no --from»
  - 📌 **New:** with no `--from`, diff compares with the version before the latest one, or with the only version. One scenario.
  - 💡 **Why:** the code and test T37.5 assumed it, and no spec named it. `SLICE-2-AUDIT.md` G3.
- [ ] N9 🆕 «Orphan page»
  - 📌 **New:** status prints one `orphan:` line for a page whose source was deleted.
  - 💡 **Why:** it printed nothing. `SLICE-2-AUDIT.md` Q3.
- [ ] N10 🆕 «Feature file name clash»
  - 📌 **New:** when two sources give the same feature file name, export keeps the first file and prints one line.
  - 💡 **Why:** `docs/a-b.md` and `docs/a/b.md` replaced each other silently. `SLICE-2-AUDIT.md` Q4.
- [ ] N11 🆕 «Legend content»
  - 📌 **New:** the legend lists each type's modifiers, variants, and fields.
  - 💡 **Why:** the agent reads it to choose them, and no test held them. `SLICE-2-AUDIT.md` Q5.

## Questions

- [x] QR1 ❓ How does the practice prompt reach a subagent? **Decided: 🅰️.**
  - 🔎 **Conflict:** you chose a prompt file under `beautyfact/` with a one-line pointer. «Read guard» denies every agent read of that folder, so the subagent could not open the file.
  - 🅰️ The hook prints the short prompt itself. The parent passes it on and never gets the page.
  - 🅱️ The prompt file lives outside the guarded folder, and that path joins design D9.
  - 🅲 The read guard leaves out one subfolder for prompts.
  - ⭐ **Recommended:** 🅰️. It needs no new path and no hole in the guard. The prompt is a few lines.
- [x] QR2 ❓ How is "at most 1 s per write" checked? **Decided: 🅰️.**
  - 🅰️ By hand at acceptance on `specs.md`, plus an automated test that an unwatched write parses nothing.
  - 🅱️ An automated wall-clock test.
  - ⭐ **Recommended:** 🅰️. Slice 2's `500 ms` tests varied under load.

## Left as approved

- Section 8 stays backlog. No requirement from it is in this change.
- The legacy skill stays in this repo under the name `bflegacy`.

## Summary

- [x] C1 «Paths and matchers»
- [x] C2 «Command names»
- [x] N1 «Later UI folder»
- [ ] C3 «Ids and identify»
- [ ] C4 «Byte-identical rule»
- [ ] C5 «must-task»
- [ ] C6 «Config file name»
- [ ] C7 «Citations and modifier-only hints»
- [ ] C8 «Export path and Spec Kit list»
- [ ] N2 «Watch list command»
- [ ] N3 «Diagram script escaping»
- [ ] C9 «Slice 3 is two slices»
- [ ] C10 «Where the tool writes»
- [ ] N4 «Watcher rules»
- [ ] N5 «Rebuilds at the same time»
- [ ] N6 «Hook input»
- [ ] N7 «Prompt content»
- [ ] N8 «Command line»
- [ ] N9 «Orphan page»
- [ ] N10 «Feature file name clash»
- [ ] N11 «Legend content»
- [ ] N12 «Diff with no --from»
- [x] QR1 practice prompt delivery
- [x] QR2 the 1 s check
