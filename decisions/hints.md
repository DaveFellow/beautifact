# Decisions · hints

Choices the AI made without asking. To change one, name its id.

- D1 «Custom type with fields»: test type `check`, tag `section`, `"fields": ["given", "when", "then", "and", "but"]` — a type other than `ac` whose fields can be filled by Gherkin labels. Change it in the T2.4 test config. (change 002, slice 1)
  - Other options: `"fields": ["owner"]` (no Gherkin label could fill a field, so the scenario could not show Given and Then).
