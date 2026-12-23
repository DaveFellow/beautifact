# Test plan · Slice 2 - Skill modules

AI-only. The user does not read this file.

Terms used below:
- `<skill>`: the `beautifact/` folder under an agent's skills folder, such as `.claude/skills/beautifact`. Module paths such as `types/diagram.md` are relative to it.
- «Marker of `<file>`»: the exact first line `<!-- Written by bf init: types/<file>. Edits here are lost on the next run. -->`, with `<file>` such as `diagram.md`.
- «Diagram theme»: before install, the default theme gains `diagram/flow.html`, `diagram/layers.html`, and `code/default.html`, each with its own one-line description.
- «Risk theme»: the default theme gains `risk/default.html` and `risk/high.html`.
- «Outside the map»: the skill text without the `- <type>` lines of the theme's types.
- Unless an entry says otherwise, a run is `FRESH_INSTALL` (Claude Code and Cursor), a second run is the same command, and both exit 0.

## The map

- T1.1 [logic] «Skill carries the hint rules and the map»
  - Input: Diagram theme, `--agents claude,cursor,codex`.
  - Expect: Each of the three skills holds one line starting `- diagram: `, with the default description and `types/diagram.md`, and holds neither variation description. The hint-every-block and id-only-when-cited rule stays.

- T1.2 [logic] «Skill carries the hint rules and the map»
  - Input: Diagram theme, plus type `note` whose `default.html` has no description and which has one variation.
  - Expect: The `code` line has its description and no `types/`. The one `note` line names `types/note.md`. The skill never holds `undefined`.

- T1.3 [logic] «Skill carries the hint rules and the map»
  - Input: Default theme; read the Claude skill.
  - Expect: It holds the three module sentences under Assumptions, the last one after the `## Problems` heading. No line holds both `Mermaid` and `legend`.

- T1.4 [logic] [security] «Hidden characters stay out of the skill»
  - Input: U+E0041, U+FE0F, U+2060, U+E0100, U+202E, and U+0007 in the descriptions of `diagram/default.html` and `diagram/flow.html`.
  - Expect: Neither the skills nor `types/diagram.md` hold any of them. The map line and the `flow` module line keep the visible words. Theme files keep their bytes.

- T1.5 [logic] «Skill token cap»
  - Input: Default theme; then a theme with 60 added types, each with an 80-character description and two variations. Use `--agents claude,codex`.
  - Expect: Outside the map, every skill counts at most 1000 tokens, and each agent's count is equal for both themes. All 60 types have one whole map line.

## The modules

- T2.1 [logic] «One module per type with variations»
  - Input: Diagram theme, `--agents claude,cursor,codex`.
  - Expect: In all three `<skill>` folders, `types/` holds only `diagram.md`: the marker first, then one `- flow: <description>` and one `- layers: <description>` line. Each new file has one `wrote:` line.

- T2.2 [logic] «One module per type with variations»
  - Input: Default theme.
  - Expect: The new files are exactly the 17 `LISTED_FILES`, and no `types/` folder exists.

- T2.3 [logic] «One module per type with variations»
  - Input: Install the diagram theme. Append a line to `types/diagram.md`, change the `flow` description, add `diagram/tree.html`, and run again.
  - Expect: `types/diagram.md` has the new `flow` description and `tree`, without the appended line. It equals a fresh install of the same theme byte for byte.

- T2.4 [logic] «A long list continues in a second file»
  - Input: Type `note` with 198 variations, then in another project with 199.
  - Expect: 198 gives only `types/note.md`, with exactly 200 lines. 199 gives `types/note.md` with 200 lines and `types/note-2.md`, which starts with its own marker and holds the last variation.

- T2.5 [logic] «A long list continues in a second file»
  - Input: Type `note` with 450 variations.
  - Expect: `types/note.md`, `note-2.md`, and `note-3.md` each have at most 200 lines and hold every variation once in total. The single `note` map line names all three.

- T2.6 [logic] «A long list continues in a second file»
  - Input: Type `note` with 199 variations, and a type named `note-2` with one variation.
  - Expect: `types/note-2.md` holds only the variation of `note-2`. The rest of `note` is in `types/note-3.md`. Each map line names its own files only.

## Old modules

- T3.1 [logic] «An old module is removed»
  - Input: Install the risk theme, delete the `risk` folder from the theme, and run again.
  - Expect: `types/risk.md` is gone from both skills. The only `deleted:` lines are one `deleted: <skill>/types/risk.md` for each. No map line names `risk`.

- T3.2 [logic] «An old module is removed»
  - Input: Install with `note` at 199 variations. Remove one variation and run again, then remove all of them and run again.
  - Expect: The second run deletes and names only `types/note-2.md`. The third deletes and names only `types/note.md`, and the `note` map line stays with no `types/`.

- T3.3 [logic] «An old module is removed»
  - Input: Install the risk and diagram themes together. Rewrite both modules with CRLF line ends, delete `risk` from the theme, and run again.
  - Expect: `types/risk.md` is deleted and named. `types/diagram.md` is back to its first bytes, with no `W-init` line.

- T3.4 [logic] «A dropped agent loses its skills»
  - Input: Diagram theme installed with `--agents claude,cursor`; add `.cursor/skills/beautifact/types/notes.md` by hand; run `init --agents claude`.
  - Expect: The Cursor `types/diagram.md` is deleted with one `deleted:` line. `types/notes.md` keeps its bytes and is not named. The Claude module stays.

- T3.5 [logic] «A shared folder is kept»
  - Input: Diagram theme installed with `--agents codex,copilot`, then `init --agents codex`.
  - Expect: `.agents/skills/beautifact/types/diagram.md` keeps its bytes, and there is no `deleted:` line.

- T3.6 [logic] «A dropped agent loses its skills»
  - Input: Diagram theme installed with `--agents claude,cursor`; hard-link `beautifact/config.json` to a file outside the root; run `init --agents claude`.
  - Expect: The choice cannot be saved, so the Cursor `types/diagram.md` keeps its bytes, and there is no `deleted:` line.

## Your own files

- T4.1 [logic] «Your own file is kept»
  - Input: Diagram theme installed; add `types/notes.md` with plain text and `types/sub/risk.md` with a copy of a generated module; run again.
  - Expect: Both files keep their bytes, and no output line names either.

- T4.2 [logic] «Your own file is kept»
  - Input: Copy the generated `types/diagram.md` to `types/my-notes.md`. Add `types/old.md` with the marker of `old.md` on its second line, not its first. Run again.
  - Expect: Both files keep their bytes with no `deleted:` line, because neither starts with its own marker.

- T4.3 [logic] [security] «Your own file is kept»
  - Input: Before the first install of the diagram theme, `.claude/skills/beautifact/types/diagram.md` holds your own text.
  - Expect: It keeps its bytes, and exactly one `W-init` line names it. Both skills and the Cursor module are written, exit 0.

- T4.4 [logic] [security] «Init refuses a symlinked target»
  - Input: Risk and diagram themes installed. Move the Claude `types/` outside the root and link it back as a folder symlink. Delete `risk` from the theme, change the `flow` description, and run again.
  - Expect: Every outside file keeps its bytes, the symlink stays, and no `deleted:` line names a Claude module. One `W-init` line names the Claude `types/diagram.md`. The Cursor modules are updated, exit 0.

- T4.5 [logic] [security] «Init leaves a hard-linked target unchanged»
  - Input: Risk and diagram themes installed. Hard-link both Claude modules to files outside the root, delete `risk` from the theme, change the `flow` description, and run again.
  - Expect: All linked names keep their bytes. One `W-init` line names each Claude module, and no `deleted:` line does. The Cursor modules are updated, exit 0.

- T4.6 [logic] «Init leaves a target it cannot add to unchanged»
  - Input: Diagram theme; before install, the Claude `types/diagram.md` is a folder that holds a file, and the Cursor `types` is a regular file.
  - Expect: Both stay unchanged. One `W-init` line names each `types/diagram.md`. Both `SKILL.md` files are written, exit 0.

## Built command

- T5.1 [e2e] «One module per type with variations»
  - Input: Built `bf init --framework openspec --mode auto --agents codex --yes` with the diagram theme.
  - Expect: Exit 0. `.agents/skills/beautifact/types/diagram.md` lists `flow` and `layers`, the `SKILL.md` map line names it, and no `types/code.md` exists.

- T5.2 [e2e] «An old module is removed»
  - Input: Built install of the risk theme with `--agents claude`, add your own `types/notes.md`, delete `risk` from the theme, then run built `bf init` with empty stdin.
  - Expect: Exit 0. stdout holds `deleted: .claude/skills/beautifact/types/risk.md`, that file is gone, and `types/notes.md` keeps its bytes.

## Rewrites in red

Keep each test's id and its other assertions. Update the leading comment to match. No test is retired.

- `tests/wizard/themes-skill.test.ts`: `outsideLegend` requires the whole legend in the skill, so it becomes a helper that removes the map lines.
  - 004-S07-T5.1: assert one map line with the shipped description for each shipped type, not the whole legend. The two skills stay byte-identical.
  - 004-S07-T5.2, T5.3, T5.6: use the new helper only.
  - 004-S07-T5.5: `card` and its words move to `types/req.md` in both skills. The legend must still name `req` and `card`. The hidden-character check also covers both modules.
  - 004-S07-T5.7: use the new helper. The 60 types have no variations, so their whole descriptions stay in the map.
  - T5.4 and T6.1 to T6.5 stay as they are.
- `tests/wizard/generated-skill.test.ts` (not named in `tasks.md`): 001-S04-T1.1 requires the whole legend in both skills. Assert the two hint rules in each skill, and one map line for each shipped type. T1.2 and T1.3 stay.
- `tests/wizard/second-install-run.test.ts`: 001-S04-T7.1 requires `high` and the whole legend in the skill. Assert that the map names `risk` and `types/risk.md`, and that `types/risk.md` names `high`. T7.2, T7.3, and T7.4 stay.
- `tests/wizard/themes-init.test.ts`: 004-S07-T9.4 requires `high` and the whole legend in the skill. The legend keeps both names, the map line has `risk` with `A risk.`, and `types/risk.md` has `high` with `A high risk.` The others stay.
- Checked, and no change is needed, because the default theme has no variations: `tests/wizard/themes-init-mutation-gaps.test.ts`, `tests/e2e/themes-cutover.test.ts`, `tests/wizard/hidden-characters-in-skill.test.ts`, `tests/wizard/skill-hint-shape.test.ts`, and every test that uses `LISTED_FILES` or `CODEX_FILES`.
- `tests/parser/themes-legend.test.ts` must pass unchanged, because `bf legend` still prints the whole list.

## Assumptions

- [agent] «Map line»: `- <type>: <description> Variations: types/<type>.md, types/<type>-2.md`, without `Variations:` for a type that has none, and `- <type>` when it has no description — same shape as a legend line. Change it in the skill writer in `src/`.
- [agent] «Module marker»: the first line `<!-- Written by bf init: types/<file>. Edits here are lost on the next run. -->` — init deletes or overwrites a module only when its first line names that same file, so a copy under another name is yours. A CRLF line end still matches. Change it in `src/install-files.ts`. Other options: a list of modules in `beautifact/config.json` (a new config key), any file named after a type (could delete your own file).
- [agent] «Module layout»: the marker, one heading line, then one `- <variation>: <description>` line each in legend order, so a full file holds 198 variations — every line but two is a variation. Change it in the skill writer in `src/`.
- [agent] «Line count»: a final newline does not count as another line — editors count it that way. Change it in the skill writer in `src/`.
- [agent] «Continuation name already taken»: when another type with variations is named `<type>-2`, the continuation takes the next free number — otherwise one module would replace the other. Change it in the skill writer in `src/`.
- [agent] «Module sentences»: `After you plan the document, open the modules it needs in one go.`, `Open the module of every type you plan to use more than once.`, and `If you cannot open a module, warn the user in the chat.` — short imperative lines, as in decisions/agent.md D28. Change them in the main skill text in `src/`.
- [agent] «Your own file at a module path»: it stays, with one `W-init` line, and the map still names that path — the spec forbids replacing it. Change it in `src/install-files.ts`.
- [agent] «Old module that is a symlink, sits under one, or has a second hard link»: it stays — matches decisions/wizard.md D49. Change it in `src/install-files.ts`.
- [wizard] «Module delete line»: `deleted: <path>`, as for a dropped skill — matches decisions/wizard.md D46. Change it in `src/install-files.ts`.
