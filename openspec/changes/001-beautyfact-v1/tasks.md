# Tasks

## What to check

- Three slices. Slice 1 is setup and delivers no requirement.
- Slice 2 is the parser. Slice 3 is what a project installs.
- A requirement name here matches a `### Requirement:` heading, and each requirement appears once.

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

- **Status:** in progress
- **Delivers:** `hints` › «Plain Markdown», «Hint types the block», «Heading nesting», «Literal hint», «No inferred type», «Modifiers», «Variant events», «Gherkin fields», «Citations», «Diagram source»; `adapters` › «Framework heading stays untyped», «Default watch list»; `config` › «One config», «Legend»; `parser` › «Build writes a page», «Stable ids», «Page hooks», «Offline build», «Auto-fix», «Ambiguous issue», «History», «Diff by id», «Embedded index», «Stale page», «Index command», «Practice warnings», «Feature export»
- **Depends on:** Slice 1

- [ ] 2.1 Parse the hint language: types, nesting, fences, modifiers, events, acceptance fields, citations, and diagram source.
- [ ] 2.2 Load one config, emit the legend, and leave an unhinted framework heading untyped.
- [ ] 2.3 Write the page, record ids, lint, and keep the build offline. The source bytes stay unchanged.
- [ ] 2.4 Save history, diff by id, embed the index, report practice warnings, and export the feature file.

## 3. Slice 3 · Project install

- **Status:** pending
- **Delivers:** `agent` › «Generated skill», «Always-on line», «Read guard», «Silent hook», «File watcher»; `wizard` › «Detect framework», «Two modes», «Framework files unchanged», «Non-interactive init»
- **Depends on:** Slice 2

- [ ] 3.1 Generate the skill and the one line, and install the read guard for Claude Code and Cursor.
- [ ] 3.2 Rebuild a watched write with no agent output, and catch a shell write with the watcher.
- [ ] 3.3 Detect a framework folder, write config, skill, line, and hooks, and re-sync the legend on a second run.

## Workflow follow-up

- Archive the change after the last slice is accepted.
- Implementation is `/tdd`, not OpenSpec apply.

## Summary

- [x] Slice 1 setup
- [ ] Slice 2 parser
- [ ] Slice 3 project install
