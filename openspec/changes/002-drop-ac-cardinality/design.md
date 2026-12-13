# Design

## Context

The stack, layers, allowed dependencies, and security baseline stay as `CLAUDE.md` and `.claude/rules/` already set them. This file records only the choices this feature adds. There is no design file.

## Decisions

- [x] D1 ✅ «Same product surface»
  - 📌 **Decision:** no new command, file, saved data, or dependency. Label matching, field rendering, and export of the steps that are present stay as they are.
  - ❌ **Rejected:** a new command or config switch for the old cardinality check.
  - 💡 **Why:** the user said everything stays the same, and the earlier instructions already cover the behavior.
- [x] D2 ✅ «Remove the shape report»
  - 📌 **Decision:** the Gherkin shape report is removed. It is not turned into a warning.
  - ❌ **Rejected:** keeping the check as a warning.
  - 💡 **Why:** a fields block never reports an error for its Gherkin shape.
- [x] D3 ✅ «Every type with fields»
  - 📌 **Decision:** the drop covers every type that has `fields`, not only `ac`.
  - ❌ **Rejected:** dropping it only for `ac`.
  - 💡 **Why:** the check currently runs on every type that has `fields`.

## Known limits

- [ ] K1 🧭 «Scenario name says the opposite»
  - 📌 **Decision:** in the `hints` spec, «Gherkin fields» keeps the scenario name «Missing When or Then is reported». Its THEN is the promise: the page shows the fields that are present, and the build does not report that shape.
  - 💡 **Why:** a MODIFIED requirement must keep every scenario name the main spec has. `openspec validate` reports a renamed one as an error, and archive refuses to drop it.
  - 📌 **Decision:** after the archive, rename it to «Missing When or Then is not reported» in `openspec/specs/hints/spec.md`. Tracked as `PAR-4` in `BACKLOG.md`.
  - ❌ **Rejected:** renaming it in this change (validation error, archive refuses). Merging it into «Missing When is not reported» and «Missing Then is not reported» (drops a scenario).

## Security

- Markdown stays untrusted input. Field text is escaped as it is today. The parser still makes no network call.
- Source bytes stay unchanged. Export still writes only under the tool directory, with the same path and symlink rules.

## Assumptions

Recorded in `decisions/parser.md`: D1 empty fields block export, D2 non-step list items.
