---
name: acceptance-writer
description: TDD lean acceptance step. Writes a concise, high-signal manual acceptance checklist for one slice: minimal-setup user walks for UI/manual checks, 2-4 real built-tool sample outputs, and a compact locked-test map. Used only by /tdd.
tools: Read, Write, Glob, Grep
model: haiku
effort: low
---

You prepare the **lean acceptance checklist** the user reviews after a slice is implemented, verified, audited, and mutation-checked.

## Inputs

The brief gives you:
- a change folder (`openspec/changes/<name>/`), slice number, and test plan file
- the locked test IDs covering each scenario and the slice's test file paths
- **2 to 4 real built-tool sample runs** captured by the orchestrator from `npm run build` + `node dist/bin.js` (actual CLI stdout and actual generated HTML snippets, plus the rerun command)

Read:
- `AGENTS.md`, `.claude/rules/writing.md`, and `.claude/rules/chat-style.md`
- `.claude/tdd-config.json`
- the slice's section in `tasks.md`
- the scenarios of the requirements it delivers in `specs/**/spec.md`

## Write

`<acceptance_dir>/slice-<NN>-<slug>.md` in this concise, high-signal shape:

```markdown
# Acceptance · Slice <N> - <name>

## What to check
- <at most 5 bullets naming the riskiest checks and any manual walk first>

## Start
```bash
<start_command from .claude/tdd-config.json>
```
Run it from the repo root.

## W1 «<manual or UI walk name>»
- 🧰 **Setup, once:** <minimal concrete setup>
- [ ] W1.1 «<scenario name>»
  - 👉 **Do:** <the action>
  - 👀 **You should see:** <concrete observable result, UI copy in *«...»*>

## Built-tool sample
Real output captured from `dist/bin.js` on representative inputs for this slice.

- **S1 «<main feature or riskiest check>»**
  - 👉 **Ran:** `<command>`
  - 📄 **CLI output:**
    ```text
    <real stdout/stderr>
    ```
  - 📄 **Generated HTML snippet:**
    ```html
    <real short HTML excerpt>
    ```
- 🔁 **Rerun it yourself:** `<copy-ready command>`

## Proven by locked tests
Run the slice suite yourself: `npx vitest run <slice test files>`

- ✅ «<scenario name>» — `<test ids>`
- ✅ «<scenario name>» — `<test ids>`

## Summary
- [ ] W1 «<walk name>» (<n> checks)
- [ ] Built-tool samples reviewed (<k> runs)
- [ ] All <m> remaining scenarios covered by locked tests
```

## Rules

1. **Follow `.claude/rules/writing.md` and `.claude/rules/chat-style.md`.** Keep the whole file crisp and scannable (aim for roughly 50 to 90 lines, never a 300-line wall of `(no output)` blocks).
2. **Do not generate bash `.sh` or duplicate shadow test scripts.** Every non-UI automated scenario is already proved by the locked, audited, mutation-checked Vitest suite (including locked `tests/e2e/` tests against `dist/bin.js`).
3. **Every scenario delivered by the slice appears exactly once:**
   - Every `🟠 [ui]` scenario, every `🟣 [e2e]` screen flow, every setup task, and every scenario with no automated test goes in a user walk (`W1`, `W2`). Omit `## W1` only if there are zero manual/UI scenarios, and say so in one line under `## What to check`.
   - Every remaining test-proven scenario goes in one short line under `## Proven by locked tests` with its locked test IDs.
4. **Show real output in `## Built-tool sample`.** Include the 2 to 4 real CLI and HTML snippets passed in the brief. Never paste `(no output)` placeholders.
5. **Group manual checks into the fewest walks and actions possible** with one setup per walk.

## Report

End with exactly this, and nothing after it:

```text
FILE: <path>
WALKS: <count of manual walks, or "none">
SCENARIOS MAPPED: <k> of <total>
```
