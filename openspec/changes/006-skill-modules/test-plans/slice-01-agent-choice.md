# Test plan · Slice 1 - Agent choice

AI-only. The user does not read this file.

Terms used below:
- «Both skills» of a folder: `<folder>/beautifact/SKILL.md` and `<folder>/beautifact-themes/SKILL.md`.
- «Tool files»: `beautifact/config.json`, `beautifact/package.json`, and the six default theme files.
- Unless an entry says otherwise, a run is `FRESH_INSTALL` plus the given `--agents`, and it exits 0.

## Which files are written

- T1.1 [logic] «Only the chosen agent is installed»
  - Input: `--agents codex` in a fresh OpenSpec project.
  - Expect: New files are exactly 11: the tool files, both skills under `.agents/skills/`, and `AGENTS.md` holding `LINE` once. Config `agents` is `["codex"]`.

- T1.2 [logic] «Only the chosen agent is installed»
  - Input: `--agents claude`, and `--agents cursor`, each in its own project.
  - Expect: Claude: tool files, `.claude/` skills, `CLAUDE.md`, `.claude/settings.json`, nothing else. Cursor: tool files, `.cursor/` skills, `AGENTS.md`, `.cursor/hooks.json`, `.cursorignore`, nothing else.

- T1.3 [logic] «Only the chosen agent is installed»
  - Input: `--agents gemini`.
  - Expect: Both skills under `.agents/skills/`. `GEMINI.md` holds `LINE` once. No `AGENTS.md`, `CLAUDE.md`, `.claude/`, or `.cursor/`. Do not assert the exact file set (slice 3 adds a file).

- T1.4 [logic] «Only the chosen agent is installed»
  - Input: `--agents copilot`, `--agents opencode`, and `--agents antigravity`, each in its own project.
  - Expect: Each has both skills under `.agents/skills/` and `LINE` once in `AGENTS.md`, with no `GEMINI.md`, `CLAUDE.md`, `.claude/`, or `.cursor/`. Do not assert the exact file set.

- T1.5 [logic] «Only the chosen agent is installed»
  - Input: `--agents claude,cursor,codex,gemini,copilot,opencode,antigravity`.
  - Expect: All three skill folders hold both skills. `LINE` appears once in each of `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`. Exactly one `wrote:` line names `.agents/skills/beautifact/SKILL.md`, and one names `AGENTS.md`.

- T1.6 [logic] «Only the chosen agent is installed»
  - Input: `--agents claude,cursor,codex`; read the three `beautifact/SKILL.md` files.
  - Expect: The `.agents/` skill holds the line `After you write a watched file, run bf build <file>.`; the `.claude/` and `.cursor/` skills do not.

- T1.7 [logic] «Only the chosen agent is installed»
  - Input: `init --yes` with no `--agents`, in a fresh project.
  - Expect: Exactly the 17 `LISTED_FILES` are new, and config `agents` is `["claude", "cursor"]`.

## Questions

- T2.1 [logic] «Framework folder is proposed»
  - Input: `init` with stdin `y`, `auto`, `codex`, `gemini, copilot`.
  - Expect: Output holds the framework, mode, `AGENT_QUESTION`, and `OTHERS_QUESTION` in that order. Config has `framework` `openspec`, the OpenSpec watch list, and `agents` `["codex", "gemini", "copilot"]`. No `.claude/` or `.cursor/`.

- T2.2 [logic] «Only the chosen agent is installed»
  - Input: One project per marker: `.claude/x`, `.cursor/x`, `.codex/x`, `GEMINI.md`, `.github/copilot-instructions.md`, `opencode.json`, `.agents/hooks.json`; stdin is four Enters.
  - Expect: The agent question ends with that agent's name in brackets, such as `[codex] `, and config `agents` is that one name.

- T2.3 [logic] «Only the chosen agent is installed»
  - Input: No marker, then both `.cursor/x` and `GEMINI.md`; stdin is four Enters each.
  - Expect: The first suggests and saves `claude`. The second suggests and saves `cursor`, the first match in D3's order.

- T2.4 [logic] «Only the chosen agent is installed»
  - Input: Four runs answering the agent part: `foo`; `codex` then `foo`; `codex` then end of input; end of input at the agent question.
  - Expect: Each prints `init stopped: no usable answer, so nothing is written` once, writes no file, and exits 0.

- T2.5 [logic] «Only the chosen agent is installed»
  - Input: `init --agents codex` with no `--yes`, stdin two Enters.
  - Expect: The framework and mode questions are asked, neither agent question is, and config `agents` is `["codex"]`.

## The saved choice

- T3.1 [logic] «The choice is remembered»
  - Input: Install with `--agents claude,codex`, empty both `beautifact/SKILL.md` files, delete `LINE` from `AGENTS.md`, then run `init` with no flag and empty stdin.
  - Expect: No question is printed. Both skills are back to their first bytes, `AGENTS.md` holds `LINE` once, the config bytes are unchanged, and there is no `.cursor/`.

- T3.2 [logic] «The choice is remembered»
  - Input: Install `--agents codex`, then `init --yes` with no `--agents`.
  - Expect: Config `agents` stays `["codex"]`, and no `.claude/` or `.cursor/` appears.

- T3.3 [logic] «The choice is remembered»
  - Input: A hand-laid config (tab indent, no final newline, an unknown key) with no `agents`; run `init` with stdin `codex`, Enter.
  - Expect: Only the two agent questions are asked. The old config bytes stay in order (`onlyInserted`), it parses, and `agents` is `["codex"]`.

- T3.4 [logic] «The choice is remembered»
  - Input: A hand-laid config with `"agents": ["claude"]` between other keys; run `init --agents claude,codex`.
  - Expect: `agents` is `["claude", "codex"]`. The text before the `agents` key and after its `]` is byte-identical.

- T3.5 [logic] «The choice is remembered»
  - Input: `init` with no flag, one project per saved value: `"claude"`, `[]`, `["foo"]`, `[5]`; a `.cursor/skills/beautifact/SKILL.md` exists.
  - Expect: Exactly one `E-config` line naming `agents`, no question, no file created, changed, or deleted, exit 0.

- T3.6 [logic] «The choice is remembered»
  - Input: `init` with no flag and empty stdin, one project per saved value: `["claude", "foo"]` and `["claude", 5]`.
  - Expect: Exactly one `E-config` line naming `agents`, no question, no file created, changed, or deleted, exit 0.

- T3.7 [logic] «The choice is remembered»
  - Input: Install with framework `openspec`, mode `auto`, and `--agents claude`. Then run, in order: (a) `init --framework speckit`; (b) `init --framework speckit --agents claude`; (c) `init --mode manual --agents claude`; (d) `init --framework none --mode manual --agents claude`; (e) `init --framework openspec --mode auto`. In a second project installed with `--framework none --mode auto --agents claude --yes`, run (f) `init --framework none`.
  - Expect: The config bytes never change, and every run exits 0. Runs (a) to (d) each print exactly one `kept:` line, `kept: beautifact/config.json already holds its own choices, so <which> nothing`. `<which>` is (a) `the flags change`, (b) `--framework changes`, (c) `--mode changes`, (d) `--framework and --mode change`. Runs (e) and (f) print no `kept:` line.

## Dropping an agent

- T4.1 [logic] «A dropped agent loses its skills»
  - Input: Install `--agents claude,cursor`, then run `init --agents claude`.
  - Expect: Both `.cursor/skills/` skills are gone, with one `deleted: <path>` line each. `.cursor/hooks.json`, `.cursorignore`, and `AGENTS.md` keep their bytes. The Claude files remain. Config `agents` is `["claude"]`.

- T4.2 [logic] «A dropped agent loses its skills»
  - Input: The second run of T4.1.
  - Expect: Exactly one `kept:` line names each of `.cursor/hooks.json`, `.cursorignore`, and `AGENTS.md`. No `kept:` line names `CLAUDE.md` or `.claude/settings.json`.

- T4.3 [logic] «A dropped agent loses its skills»
  - Input: Install `claude,cursor`, add `.cursor/skills/beautifact/notes.md` and `.cursor/skills/mine/SKILL.md`, then run `init --agents claude`.
  - Expect: Both added files keep their bytes, and no `deleted:` line names them.

- T4.4 [logic] [security] «A dropped agent loses its skills»
  - Input: Saved `claude,cursor`; `.cursor/skills` is a symlink to a folder outside the root that holds both skills. Run `init --agents claude`.
  - Expect: The outside files keep their bytes, the symlink stays, one `W-init` line names each skill, no `deleted:` line, exit 0.

- T4.5 [logic] [security] «A dropped agent loses its skills»
  - Input: Saved `claude,cursor`; `.cursor/skills/beautifact/SKILL.md` is hard-linked to a file outside the root. Run `init --agents claude`.
  - Expect: Both names still exist with their bytes, one `W-init` line names the skill, the other Cursor skill is deleted, exit 0.

- T4.6 [logic] «A shared folder is kept»
  - Input: Install `--agents codex,copilot`, then run `init --agents codex`.
  - Expect: Both `.agents/skills/` skills exist, `AGENTS.md` keeps its bytes, and there is no `deleted:` or `kept:` line.

- T4.7 [logic] «A shared folder is kept»
  - Input: Install `--agents codex,gemini`, then run `init --agents gemini`.
  - Expect: Both `.agents/skills/` skills exist. One `kept:` line names `AGENTS.md`, and none names `GEMINI.md`.

- T4.8 [logic] «A shared folder is kept»
  - Input: Install `--agents claude,codex,copilot`, then run `init --agents claude`.
  - Expect: Both `.agents/skills/` skills are deleted, with exactly one `deleted:` line each, because no chosen agent uses them.

- T4.9 [logic] «A dropped agent loses its skills»
  - Input: Install `--agents claude,cursor`, hard-link `beautifact/config.json` to a file outside the root, then run `init --agents claude`.
  - Expect: The config keeps its bytes under both names, and one `W-init` line names it. Both `.cursor/skills/` skills keep their bytes. There is no `deleted:` line and no `kept:` line. Exit 0.

- T4.10 [logic] «A dropped agent loses its skills»
  - Input: Install `--agents claude,cursor`, overwrite `.cursor/skills/beautifact/SKILL.md` with 5,000,001 bytes, then run `init --agents claude`.
  - Expect: That file keeps its bytes. Exactly one `W-init` line names it and contains `larger than 5 MB`. The only `deleted:` line names `.cursor/skills/beautifact-themes/SKILL.md`. Exit 0.

- T4.11 [logic] «A dropped agent loses its skills»
  - Input: Project A: install `--agents claude,cursor,gemini`. Remove the whole `hooks` key from `.claude/settings.json` and keep its deny rules. Delete `.cursorignore`. Run `init --agents codex`, then run `init --agents gemini`. Project B: install `--agents claude,cursor`, replace `.claude/settings.json` with `{}`, then run `init --agents cursor`.
  - Expect: Compare the full sorted set of `kept:` lines for each run, each shaped `kept: <path> still holds what init added for <agent>`. A, first run: `CLAUDE.md` for claude, `.claude/settings.json` for claude, `GEMINI.md` for gemini, `.cursor/hooks.json` for cursor, and nothing else. A, second run: only `AGENTS.md` for codex. B: only `CLAUDE.md` for claude. Every named file keeps its bytes.

## Bad names

- T5.1 [logic] «Unknown agent name»
  - Input: `--agents foo`, and `--agents claude,foo`, each in a fresh project.
  - Expect: No file is created. Exactly one line is printed; it names `foo`. Exit 1.

- T5.2 [logic] «Unknown agent name»
  - Input: Saved `claude,cursor`; run `init --agents claude,foo`.
  - Expect: Every file keeps its bytes, nothing is deleted, exit 1.

- T5.3 [logic] «Unknown agent name»
  - Input: `init --agents` with no value, and `init --agents ""`.
  - Expect: Nothing is written, output holds the usage line with `--agents`, exit 1.

- T5.4 [logic] «Unknown agent name»
  - Input: `init --agent codex --yes`, `init --framework codex --yes`, and `init --mode codex --yes`, each in a fresh project.
  - Expect: No file is created, the output holds the usage line once, exit 1.

## Safety for the new targets

- T6.1 [logic] «Init keeps what a settings file already holds»
  - Input: `--agents codex,gemini`; `AGENTS.md` ends with no newline, `GEMINI.md` uses CRLF.
  - Expect: Each file starts with its old bytes, followed by `LINE` once, with a CRLF end in `GEMINI.md`.

- T6.2 [logic] «Init writes only its listed files»
  - Input: `--agents codex` in a project that holds `README.md`, `.claude/settings.json`, `.cursor/hooks.json`, and `.agents/skills/mine/SKILL.md`.
  - Expect: Those files and all of `openspec/` keep their bytes, and the created files are exactly the 11 of T1.1.

- T6.3 [logic] [security] «Init refuses a symlinked target»
  - Input: `--agents codex`; `.agents` is a symlink to an empty folder outside the root.
  - Expect: The outside folder stays empty, one `W-init` line names each of the two skills, and the other 9 files are written.

- T6.4 [logic] «Init leaves a target it cannot add to unchanged»
  - Input: `--agents gemini`; `GEMINI.md` is a folder in one project and UTF-16 text in another.
  - Expect: `GEMINI.md` is unchanged, one `W-init` line names it, both `.agents/skills/` skills and the tool files are written, exit 0.

- T6.5 [logic] [security] «Init leaves a hard-linked target unchanged»
  - Input: `--agents gemini`; `GEMINI.md` is hard-linked to a file outside the root.
  - Expect: The outside file keeps its bytes, one `W-init` line names `GEMINI.md`, the other files are written, exit 0.

- T6.6 [logic] «Unusable config stops init»
  - Input: `init --agents codex` with a config of `{`, and with a config that is a folder.
  - Expect: The config is unchanged, no other file is created, exactly one `E-config` line, exit 0.

- T6.7 [logic] [security] «Init writes only its listed files»
  - Input: `--agents claude,codex` saved; the config also holds `types.req.tag` `script-zz9`. Run `init` with no flag.
  - Expect: No skill file holds `zz9`, and the config bytes are unchanged.

## Built command

- T7.1 [e2e] «Only the chosen agent is installed»
  - Input: Built `bf init --framework openspec --mode auto --agents codex --yes`.
  - Expect: Exit 0, both `.agents/skills/` skills and `AGENTS.md` exist, no `.claude/` or `.cursor/`, and no question in the output.

- T7.2 [e2e] «A dropped agent loses its skills»
  - Input: Built install with `--agents claude,cursor`, then `bf init --agents claude` with empty stdin.
  - Expect: Exit 0, stdout holds a `deleted:` line for each `.cursor/skills/` skill, both are gone, and `.cursor/hooks.json` keeps its bytes.

- T7.3 [e2e] «Unknown agent name»
  - Input: Built `bf init --agents foo --yes`.
  - Expect: Exit 1, one output line naming `foo`, and no `beautifact/` folder.

## Rewrites in red

Keep each test's id and its other assertions.

- `tests/wizard/piped-init-answers.test.ts`: T12.2 answers become `n`, `manual`, `claude`, `cursor` and `y`, `manual`, `claude`, `cursor`. T12.1 stays as it is.
- `tests/wizard/prompted-init-answers.test.ts`: T13.1 answers become `y`, `auto`, `claude`, `cursor`, so the 17 files are still expected.
- `tests/e2e/bf-init.test.ts`: T3.1 stdin becomes four Enters, and the two agent questions must follow the mode question. T4.1 stays as it is.
- `tests/wizard/framework-detection.test.ts` (not in `tasks.md`, see NOTES): T3.2, T3.3, and T3.4 stdin becomes four Enters.

## Assumptions

- [wizard] «Agent question»: `Which agent do you use? claude, cursor, codex, gemini, copilot, opencode, or antigravity [claude] ` (`AGENT_QUESTION`), with the suggestion in brackets — same shape as the mode question. Change it in the init prompts in `src/init.ts`.
- [wizard] «Other agents question»: `Which others do you want? Names separated by commas [none] ` (`OTHERS_QUESTION`); Enter means none, and spaces around names are ignored — same names as `--agents`. Change it in `src/init.ts`.
- [wizard] «Question order»: framework, mode, agent, others — keeps the order people already know. Change it in `src/init.ts`. Other options: agent first (moves every existing answer).
- [wizard] «How an agent is found»: `.claude/` or `CLAUDE.md`, `.cursor/`, `.codex/`, `GEMINI.md` or `.gemini/`, `.github/copilot-instructions.md`, `opencode.json` or `.opencode/`, `.agents/hooks.json`; the first match in D3's order, else `claude` — `AGENTS.md` and `.agents/skills/` are shared, so they name no agent. Change it in `src/init.ts`.
- [wizard] «Unusable agent answer»: prints the existing `init stopped` line and exits 0 — matches decisions/wizard.md D12. Change it in `src/init.ts`. Other options: exit 1 as `--agents` does (differs from the other questions).
- [wizard] «`--agents` without `--yes`»: skips only the agent questions; framework and mode are still asked in a new project — each flag answers its own question. Change it in `src/init.ts`. Other options: skip every question (picks a framework without asking).
- [wizard] «Saving into an existing config»: init changes only the `agents` value, and every other byte stays — this narrows decisions/wizard.md D7 and D20 for `agents` only. Change it in `src/init.ts`. Other options: write the config again (reformats the user's file).
- [wizard] «Bad saved `agents`»: a value that is not a non-empty list of known names prints one `E-config` line, writes nothing, and exits 0 — matches decisions/wizard.md D21. Change it in `src/init.ts`. Other options: ask again (hides the mistake).
- [wizard] «Order of the saved list»: as given, without repeats — it shows what the person chose. Change it in `src/init.ts`.
- [wizard] «First choice in an older project»: a config with no `agents` drops nobody, so init deletes nothing — only a saved choice can be dropped. Change it in `src/init.ts`. Other options: treat it as `claude,cursor` (deletes files nobody asked to drop).
- [wizard] «Drop lines»: `deleted: <path>` for each skill, and `kept: <path> still holds what init added for <agent>` for each settings or instruction file that no chosen agent uses — matches `wrote:`. Change it in `src/install-files.ts`.
- [wizard] «Dropped skill that is a symlink or has a second hard link»: left in place with one `W-init` line — design.md Security. Change it in `src/install-files.ts`.
- [wizard] «Files beside a dropped skill»: kept; only the two `SKILL.md` files are deleted — init did not generate the others. Change it in `src/install-files.ts`.
- [wizard] «Unknown agent line»: one line that holds the name, without the usage line; a missing or empty `--agents` value prints the usage line — the spec asks for one line. Change it in `src/cli.ts`.
- [agent] «Build line»: `After you write a watched file, run bf build <file>.`, only in the main skill under `.agents/skills/` — same shape as the `bf watch add` line. Change it in `src/install-files.ts`.
