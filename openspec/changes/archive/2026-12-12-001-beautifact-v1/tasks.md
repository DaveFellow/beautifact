# Tasks

## What to check

- Four slices. Slice 1 is setup and delivers no requirement.
- Slice 2 is the parser. Slice 3 rebuilds a page when a watched file is written. Slice 4 is what a project installs.
- Slices 3 and 4 were one slice until 2026-11-16. See `review.md` C9.
- A requirement name here matches a `### Requirement:` heading, and each requirement appears once. The one exception is «Rebuilds at the same time», which slices 3 and 4 both deliver (task 4.4).

## 1. Slice 1 · Project setup

- **Status:** accepted
- **Delivers:** none
- **Depends on:** nothing

- [x] 1.1 Add the Node package, TypeScript, and Vitest, and verify `npm test` runs. Follow `setup.md`.
- [x] 1.2 Add ESLint with the project rules, dependency-cruiser, secretlint, the coverage floor, fast-check, and the `verify` script with its six steps.
- [x] 1.3 Add Stryker, the `mutation` script, and `scripts/show-mutant.mjs`.
- [x] 1.4 Write the static, verify, and mutation commands and the longer `locked_config` into `.claude/tdd-config.json`.
- [x] 1.5 Prove the type, lint, and mutation canaries each fail, then pass once removed, and that `npm run verify` exits 0.

## 2. Slice 2 · Parser

- **Status:** accepted
- **Delivers:** `hints` › «Plain Markdown», «Hint types the block», «Block nesting», «Literal hint», «No inferred type», «Modifiers», «Variant events», «Gherkin fields», «Citations», «Diagram source»; `adapters` › «Framework heading stays untyped», «Default watch list»; `config` › «One config», «Legend», «Watch list command»; `parser` › «Command line», «Build writes a page», «Paths stay in the project», «Stable ids», «Page hooks», «Offline build», «Auto-fix», «Ambiguous issue», «History», «Diff by id», «Embedded index», «Stale page», «Index command», «Practice warnings», «Identify command», «Feature export», «Clean report lines», «Bad input never stops a command»
- **Depends on:** Slice 1

- [x] 2.1 Parse the hint language: types, nesting, fences, modifiers, events, acceptance fields, citations, and diagram source.
- [x] 2.2 Load one config, emit the legend, add a watch pattern, and leave an unhinted framework heading untyped.
- [x] 2.3 Write the page, record ids, lint, and keep the build offline. The source bytes stay unchanged.
- [x] 2.4 Add the identify command, the one that writes ids into hints. Save history, diff by id, embed the index, report practice warnings, and export the feature file.

## 3. Slice 3 · Rebuild on write

- **Status:** accepted
- **Delivers:** `agent` › «Silent hook», «Practice fix prompt», «File watcher», «Rebuilds at the same time»; `wizard` › «Two modes»
- **Depends on:** Slice 2

- [x] 3.1 Read a tool call from Claude Code or Cursor, rebuild a watched write with no agent output, and build nothing for any other input.
- [x] 3.2 Write one practice prompt that lists only the failing blocks, with source text cleaned and quoted.
- [x] 3.3 Watch the files written outside the hook: skip the tool directory, follow the symlink rule, and rebuild once per burst.
- [x] 3.4 Keep every id, history version, and log line when two rebuilds run at the same time.
- [x] 3.5 Rebuild in auto mode, and flag a stale page in manual mode.

## 4. Slice 4 · Project install

- **Status:** accepted
- **Delivers:** `agent` › «Generated skill», «Always-on line», «Read guard»; `wizard` › «Detect framework», «Framework files unchanged», «Non-interactive init»; `agent` › «Rebuilds at the same time»
- **Depends on:** Slice 3

- [x] 4.1 Generate the skill and the one line, and write the read guard for Claude Code and Cursor.
- [x] 4.2 Detect a framework folder and write the config, the skill, the line, and the hooks, into the listed files only and without replacing what they hold.
- [x] 4.3 Run without questions from flags, and re-sync the skill and the legend on a second run.
- [x] 4.4 Carried over from slice 3: in the red step, add a test that fails every time if the lock breaker skips its second stale check (`src/lock.ts`). It needs a way to pause a waiter between the two checks. See `design.md` «Same time». The test goes under «Two rebuilds at once keep both history versions». This plan also has its own test for «Two rebuilds at once keep both ids»; it may already pass, because slice 3 built that behavior.

## Workflow follow-up

- Archive the change after the last slice is accepted.
- Implementation is `/tdd`, not OpenSpec apply.

## Summary

- [x] Slice 1 setup
- [ ] Slice 2 parser
- [ ] Slice 3 rebuild on write
- [ ] Slice 4 project install
