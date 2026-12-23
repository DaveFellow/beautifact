# Decisions · parser

Choices the AI made without asking. To change one, name its id.

- D1 «Empty fields block export»: a block with no Gherkin steps still writes its Scenario heading and no step lines — current export shape, and export writes the steps that are present. Change it in the feature export writer in `src/`. (change 002)
  - Other options: skip the Scenario (hides a block that is in the source); write placeholder When or Then lines (invents steps the source does not have).
- D2 «Non-step list items»: a list item that is not a Gherkin step still renders as it does today — this change drops the shape report and does not change field rendering. Change it in the fields renderer in `src/`. (change 002)
  - Other options: drop those items from the page (loses source text); report them (adds an error Gherkin shape does not need).
- D3 «Index title of an empty block»: the type name, such as `n1a2 note` — an empty block has no text to use. Change it in the block title code in `src/`. (change 004, slice 5)
- D4 T39.1 in dot-segments-in-paths: its no-page check now looks under beautifact/docs/ only, because the seeded default theme adds .html templates under beautifact/themes/ (task 7.7) (change 004, slice 7)
- D5 «Style-only change»: a slot change with the same text also counts, with variation and variable changes. Change it in snapshotOf in src/commands.ts. (change 004, slice 7)
  - Other options: ignore slots.
