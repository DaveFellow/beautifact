# Tasks

## 1. Slice 1 · Gherkin shape

- **Status:** in progress
- **Delivers:** `hints` › «Gherkin fields»; `parser` › «Auto-fix», «Feature export»
- **Depends on:** nothing

- [ ] 1.1 Stop reporting a fields block for its Gherkin shape, for every type that has fields.
- [ ] 1.2 Keep filling present Given, When, Then, And, and But fields, and keep rendering them as a description list with a field attribute, in source order.
- [ ] 1.3 Keep other lint, including a missing hint, and leave source bytes unchanged.
- [ ] 1.4 Export the steps that are present, in source order, without inventing a missing When or Then.
