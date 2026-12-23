# Tasks

**Acceptance for this change only** (user, 2026-12-23):

- Slices 2 and 3 are pre-approved, so do not stop at the Step 8 gate.
- Write the acceptance file for the user to check your decisions, with no manual walks. The user tests the rest in real use.
- List anything you could not check yourself in that file.
- Then record the decisions, mark the slice accepted, commit, and hand off as usual.
- Tier-3 questions still pause. Other changes keep the gate.

## 1. Slice 1 · Agent choice

- **Status:** accepted
- **Delivers:** `wizard` › «Detect framework», «Agent choice»
- **Depends on:** nothing
- **Rewrites in red:** tests that script the answers to init's questions (`tests/wizard/piped-init-answers.test.ts`, `tests/wizard/prompted-init-answers.test.ts`, `tests/e2e/bf-init.test.ts`, and the typed answers only in `tests/wizard/framework-detection.test.ts`).

- [x] 1.1 Ask for the agents, save them, accept `--agents`, and write each agent's files.
- [x] 1.2 Remove a dropped agent's generated skills.
- [x] 1.3 Update `specs.md` to match.

## 2. Slice 2 · Skill modules

- **Status:** accepted
- **Delivers:** `agent` › «Main skill», «Skill modules»
- **Depends on:** Slice 1
- **Rewrites in red:** tests that expect variations inside `SKILL.md` (check `tests/wizard/themes-skill.test.ts`, `themes-init.test.ts`, `second-install-run.test.ts`, `themes-init-mutation-gaps.test.ts`, `tests/e2e/themes-cutover.test.ts`, `tests/wizard/generated-skill.test.ts`).

- [x] 2.1 Write the map in `SKILL.md` and one module per type with variations.
- [x] 2.2 Remove old generated modules.
- [x] 2.3 Add the warning for a module that cannot be opened.
- [x] 2.4 Update `specs.md` and `decisions/agent.md` D25 to match.

## 3. Slice 3 · Read blocks

- **Status:** accepted
- **Delivers:** `wizard` › «Read blocks»
- **Depends on:** Slice 1
- **Rewrites in red:** the `kept:` lines of 006-S01-T4.11 in `tests/wizard/agent-choice-gaps.test.ts`, which now also name `.geminiignore` for `gemini`.

- [x] 3.1 Add the blocks for Gemini CLI, OpenCode, and Antigravity, and the hint line for Codex and Copilot.
- [x] 3.2 Add `bf guard`.
- [x] 3.3 Check in the real agents: Antigravity's read tool name and `AGENTS.md`, and Gemini CLI with `.geminiignore`. Gemini CLI is not installed, so only its source was read.
- [x] 3.4 Update `specs.md` to match.
