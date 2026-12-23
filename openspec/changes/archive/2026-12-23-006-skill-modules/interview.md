# Interview

AI-facing. The user does not review this file.

- **Step:** done. The user approved the handoff on 2026-12-23 and added no other feature. Next is `/tdd`.
- **Feature:** the generated writing skill is a main skill plus one module per type
- **Approved:** intent, scope

## Settled

- «Intent»: content has no size limit. It is split into modules, with a main skill that maps them (user, 2026-12-23).
- «Structure»: `SKILL.md` holds the rules and one map line per type (name, default description, module). `types/<type>.md` holds the variations of that type. Approved 2026-12-23.
- «200 lines»: the maximum of any one file, not a target.
- «Batch opening»: the main skill tells the agent to open the modules it needs in one go, after it plans the document, and to open the module of every type it plans to use more than once.
- «Warn in chat»: the agent warns the user in the chat when it cannot open a module. Add it to the `## Problems` section of `MAIN_SKILL`.
- «Agent guidance»: the skill sentences are not code. Only what `bf init` writes goes through `/tdd`.
- «Change 005»: dropped by the user on 2026-12-23, and its folder was deleted. Do not reuse the number.

## Open

- Spec, waiting for approval: types without variations, old modules, and a module past 200 lines.

## Assumptions

- (none yet)

## Notes for design

- `agentFiles` in `src/install-files.ts` writes `SKILL.md` as `MAIN_SKILL` plus `legendLines(theme)` from `src/config.ts`. `bf legend` uses the same `legendLines`.
- `LISTED_FILES` in `tests/support/install.ts` pins 17 files for a fresh install. The default theme has no variations, so it stays valid when such types get no module.
- Tests that expect variations inside `SKILL.md` need `Rewrites in red` lines. Check `themes-skill.test.ts`, `themes-init.test.ts`, `second-install-run.test.ts`, `themes-init-mutation-gaps.test.ts`, and `themes-cutover.test.ts`.
- `applyChange` never deletes a file today. Removing an old module is new behavior and needs the same symlink guards.
- Type names match `^[a-z][a-z0-9-]*$`, so they are safe file names. Windows device names such as `con` need a check.
- Measured with `webawesome`: rules 745 tokens, map 561, whole legend 3,964.
- `decisions/agent.md` D25 and `specs.md` RF-14, RF-27, RF-35 and RNF-03 describe the legend inside the skill. Update them.

## Second feature: agent choice

- «Intent»: user, 2026-12-23: install for the user's agent, and ask which other agents they want. Not a fixed Claude Code and Cursor pair.
- Same change, own slice. Build it first, because it decides where the modules go.
- Approved scope: ask two questions in `bf init`; offer Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, OpenCode, Antigravity; `--agents` flag; `--yes` with no flag keeps today's pair; hooks stay Claude Code and Cursor only, other agents' skill says to run `bf build`.
- Docs checked 2026-12-23: `.agents/skills/` is read by Codex (developers.openai.com/codex/skills), Gemini CLI (geminicli.com/docs/cli/skills), Copilot (docs.github.com/en/copilot/concepts/agents/about-agent-skills), OpenCode (opencode.ai/docs/skills). Claude Code reads `.claude/skills/`.
- Still to check at design: Antigravity paths, which always-loaded file each agent reads (`AGENTS.md`, `GEMINI.md`, Copilot instructions), Cursor and `.agents/skills/`.
- Locked tests pin the fresh install at 17 files (`LISTED_FILES`).
- «Scope»: approved by the user on 2026-12-23, with the list of agents and with no automatic rebuild for the new ones yet. The hook findings above are for a later change.
- Hooks checked 2026-12-23: Codex `.codex/hooks.json` `PostToolUse` (project must be trusted), Gemini CLI `.gemini/settings.json` `AfterTool`, Copilot `.github/hooks/*.json` `postToolUse`, OpenCode plugin in `.opencode/plugins/` (`tool.execute.after`), Antigravity `.agents/hooks.json` (this repo uses it). Each sends its own payload to `bf hook`.
- «Module removal»: approved 2026-12-23. Init deletes only the modules it generated, and prints each one.
- Assumption: only modules are split. The main skill passes 200 lines only with far more types than any theme has today.
- Design: init needs a way to tell its own modules from the user's files.
- «Saved choice» and «dropped agent»: the user answered "A" on 2026-12-23, read as A for both questions, and the read was told to them.
- Design facts checked 2026-12-23: Gemini CLI reads `GEMINI.md` by default. Copilot reads `AGENTS.md`. Cursor reads `.cursor/skills/`, `.agents/skills/`, and `.claude/skills/`. Antigravity reads `.agents/skills/`; that it reads `AGENTS.md` is unconfirmed.
- New agents get no read guard. Only the always-on line tells them not to read `beautifact/`.
- Existing interactive init tests script the two current questions. New questions need `Rewrites in red` lines.
- Read guard, checked 2026-12-23 after the user asked why the other agents get none:
  - Gemini CLI: `.geminiignore` in the project. Docs do not say that `read_file` honors it, so verify it.
  - OpenCode: `permission.read` deny patterns in the project `opencode.json`.
  - Codex: only through a permission profile (beta) that replaces the whole sandbox setup. Project config loads only for a trusted project.
  - Antigravity: `read_file(...)` deny rules, documented in global user settings only.
  - Copilot: content exclusion is set on the GitHub website, for organization repositories.
- Proposed (not approved): guard Gemini CLI and OpenCode; for Codex, Antigravity, and Copilot, init prints one line that says how to block it yourself.
- Correction 2026-12-23: Antigravity can block reads from inside the project with a `PreToolUse` hook in `.agents/hooks.json` that answers `{"decision":"deny"}`. This repo's test lock already denies writes that way. Verify the read tool's name. It needs a `bf` command that the hook calls.
- T3 Code has permission modes per thread and no folder block that the docs search found.
- Approved 2026-12-23: the Antigravity hook block, with the blocks for Gemini CLI and OpenCode.
- Gemini check: the user wants a reminder to check that Gemini is not ignoring the read rule. Saved in memory and in `AGENTS.md`.
- Approved at handoff: the command name `bf guard`, and that it allows on unknown input.
