# Decisions · themes

Choices the AI made without asking. To change one, name its id.

- D1 «Near variation fix»: a variation one edit away from exactly one existing variation is fixed in the page with one fixed line; otherwise the default variation is used with one warning — it reuses the near-modifier fix that modifiers had. Change it in the variation lookup in `src/`. (change 004)
  - Other options: always fall back to the default with a warning (a one-letter typo loses the chosen look).
