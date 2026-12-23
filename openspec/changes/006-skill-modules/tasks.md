# Tasks

## 1. Slice 1 · Agent choice

- **Status:** in progress
- **Delivers:** `wizard` › «Detect framework», «Agent choice»
- **Depends on:** nothing
- **Rewrites in red:** tests that script the answers to init's questions (`tests/wizard/piped-init-answers.test.ts`, `tests/wizard/prompted-init-answers.test.ts`, `tests/e2e/bf-init.test.ts`, and the typed answers only in `tests/wizard/framework-detection.test.ts`).

- [ ] 1.1 Ask for the agents, save them, accept `--agents`, and write each agent's files.
- [ ] 1.2 Remove a dropped agent's generated skills.
- [ ] 1.3 Update `specs.md` to match.

## 2. Slice 2 · Skill modules

- **Status:** pending
- **Delivers:** `agent` › «Main skill», «Skill modules»
- **Depends on:** Slice 1
- **Rewrites in red:** tests that expect variations inside `SKILL.md` (check `tests/wizard/themes-skill.test.ts`, `themes-init.test.ts`, `second-install-run.test.ts`, `themes-init-mutation-gaps.test.ts`, `tests/e2e/themes-cutover.test.ts`).

- [ ] 2.1 Write the map in `SKILL.md` and one module per type with variations.
- [ ] 2.2 Remove old generated modules.
- [ ] 2.3 Add the warning for a module that cannot be opened.
- [ ] 2.4 Update `specs.md` and `decisions/agent.md` D25 to match.

## 3. Slice 3 · Read blocks

- **Status:** pending
- **Delivers:** `wizard` › «Read blocks»
- **Depends on:** Slice 1

- [ ] 3.1 Add the blocks for Gemini CLI, OpenCode, and Antigravity, and the hint line for Codex and Copilot.
- [ ] 3.2 Add `bf guard`.
- [ ] 3.3 Check in the real agents: Antigravity's read tool name and `AGENTS.md`, and Gemini CLI with `.geminiignore`.
- [ ] 3.4 Update `specs.md` to match.
