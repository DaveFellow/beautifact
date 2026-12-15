# Decisions · general

Choices the AI made without asking. To change one, name its id.

- D1 [E2 acceptance script] «sec type class»: the script sets `class: ["area"]` on `sec` after `bf init` — the checks and the plan config in specs.md §7 need it. Change it in `acceptance/slice-01-open-tags-and-live-diagrams/E2.sh`. (change 003, slice 1)
  - Other options: change the default `sec` type in `src/config.ts` (it would diverge from the locked `SHARED_CONFIG` in `tests/support/project.ts`).
