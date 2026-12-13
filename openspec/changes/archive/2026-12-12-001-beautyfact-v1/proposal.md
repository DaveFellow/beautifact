**Status:** next · **Depends on:** nothing

# Proposal

## What to check

- The six capabilities match `specs.md` sections 4–7, and section 8 stays out.
- Draft acceptance follows the approved CA items, rewritten as when/then.
- Decisions D1–D6 are the ones already chosen. D7 is new and is also in `review.md`.

## Why

Agents already write SDD artifacts in Markdown. Reading them as structured HTML costs a second authoring pass. beautyfact adds a small hint and an offline parser so the page is produced without the agent writing HTML.

## What Changes

- A hint on its own line types the next block. The Markdown stays valid and byte-identical after every command.
- An offline parser writes one page per source, records ids, lints, diffs, and keeps history.
- A generated skill, one always-on line, and hooks rebuild watched files without sending the page back to the agent.
- A wizard detects an existing framework, or none, and writes config, skill, line, and hooks.
- Practice warnings are reported and fixed by one small subagent. They do not fail the build.

## Capabilities

### New Capabilities

- `hints`: hint syntax, modifiers, events, fields, citations, diagrams
- `adapters`: framework files stay untyped unless hinted, and supply the default watch list
- `config`: one JSON config and the legend generated from it
- `parser`: build, ids, lint, history, diff, index, practice, export, offline
- `agent`: generated skill, always-on line, read guard, silent hook, file watcher
- `wizard`: init, two modes, framework files left untouched, non-interactive flags

### Modified Capabilities

None. There is no main spec yet.

## Impact

- New library under `src/`, tests under `tests/`, tool output under `beautyfact/`.
- Stack is Node, TypeScript, npm, and Vitest. No new runtime dependency is chosen here.
- Claude Code and Cursor both receive the generated skill, the always-on line, and the hooks.
- `specs.md` stays the approved source. This change is the AI-facing copy.

## Out of Scope

- Section 8 of `specs.md`: shell, routes, popover, traceability matrix, live progress, version picker, print, find-in-page, diagram rendering, stale-page note, component script, and the accessibility floor.
- Becoming an SDD framework, editing framework files, a design server, and screenshots.
- Patch by id. That stays on the backlog after v1.

## Draft Acceptance Criteria

- **Build:** when a build runs on hinted Markdown, then a page is written at the mirrored path and the source bytes are unchanged.
- **Missing hint:** when a framework heading has no hint, then that block stays untyped and the miss is reported.
- **Hint types the block:** when a hint names a type, a modifier, and an id, then the page uses that type, class, and id.
- **Auto-fix:** when a modifier is one edit from one allowed modifier, then the page uses the allowed one, a `fixed:` line is printed, and the source is unchanged.
- **Ambiguous issue:** when a modifier is equally close to two allowed ones, then the element is unstyled and the issue is reported.
- **Gherkin fields:** when an acceptance block has Given, When, two Then, and But, then the page is a description list in that order.
- **Stable ids:** when a block's text changes and its hint id stays, then the diff marks that id changed.
- **Duplicate id:** when two blocks share an id, then the first keeps it, the second gets a free id, and both source hints stay as written.
- **Silent hook:** when auto mode writes a watched file, then the page rebuilds and the agent receives no build output.
- **Unwatched file:** when auto mode writes outside the watch list, then nothing is built.
- **Manual stale page:** when manual mode edits a built source, then status lists that page as stale.
- **Wizard:** when init runs in a project that has a framework folder, then it proposes that framework, says its files will not change, and writes that adapter's watch list.
- **Framework untouched:** when a framework project is built, then that framework's validation result is the same as without this tool.
- **Page hooks:** when a spec with sections and references is built, then every block has an id, every reference a reference attribute, every top-level section a route attribute, and the page embeds an index.
- **Read guard:** when the agent tries to read the tool directory, then the read is denied where the agent supports a deny rule.
- **Offline:** when a page is opened from disk with no network, then its content is present.
- **Cost:** when the reference spec is counted with and without one hint per block, then the hinted count is at most 110% of the plain count.

## Decisions

- [x] D1 🧭 «Stack»
  - 📌 **Decision:** Node, TypeScript, npm, Vitest.
  - ❌ **Rejected:** a UI framework that renders the page, and a local server.
  - 💡 **Why:** the parser writes the HTML. A page opens from disk.
- [x] D2 🧭 «Layout»
  - 📌 **Decision:** library source in `src/`, tests in `tests/`, tool output in `beautyfact/`.
  - ❌ **Rejected:** putting the library source in the tool directory.
  - 💡 **Why:** `specs.md` reserves that directory for config, pages, history, and the log.
- [x] D3 🧭 «Mutation»
  - 📌 **Decision:** Stryker with the Vitest runner, added by the setup slice. Details in `setup.md` S4.
  - ❌ **Rejected:** no mutation tool.
  - 💡 **Why:** mutation testing is what proves the TDD tests pin down the spec scenarios.
- [x] D4 🧭 «No design source»
  - 📌 **Decision:** no design server, no design auditor, no screenshots. `ui.md` stays a thin later-phase rule.
  - ❌ **Rejected:** installing the Figma path from the kit.
  - 💡 **Why:** section 8 is backlog and there is no design file.
- [x] D5 🧭 «Legacy skill»
  - 📌 **Decision:** the previous skill and both subagent copies are `bflegacy`.
  - ❌ **Rejected:** moving them to another repo in this install.
  - 💡 **Why:** they stay usable beside the new pipeline.
- [x] D6 🧭 «Planning copy»
  - 📌 **Decision:** this change compiles `specs.md`. The user reviews `review.md`.
  - ❌ **Rejected:** treating `specs.md` as the file `/tdd` reads.
  - 💡 **Why:** `/tdd` implements an OpenSpec change.
- [x] D7 🆕 «Later UI folder»
  - 📌 **Decision:** the later shared script and styles live in `src/ui/`.
  - ❌ **Rejected:** leaving the folder unnamed until the UI phase starts.
  - 💡 **Why:** `ui.md` needs a path so it loads when that code appears. See `review.md` N1.

## Open Questions

(none yet)

## Summary

- [x] «Why and capabilities»
- [x] «Draft acceptance»
- [x] D7 «Later UI folder»
