# Decisions · workflow

Choices the AI made without asking. To change one, name its id.

- D1 «Project terms in review files»: they take both marks, as in *«Order»*. The quotes inside OpenSpec headers and entry IDs stay as they are. Change it in `.claude/rules/writing.md`.
  - Other options: italics instead of quotes for some kinds of terms.
- D2 «`/tdd` without a number»: it resumes the run in progress, or else starts the open change with the lowest number. With no open change, it says so and stops. `/tdd <number>` still works. Change it in `default_change()` in `.claude/hooks/tdd.py`.
  - Other options: refuse when more than one change is open.
- D3 «Tooling edits without a change»: the five workflow edits were made directly, without an OpenSpec change, because none of them touches `src/`.
  - Other options: plan them with `/feature` and build them with `/tdd`.
