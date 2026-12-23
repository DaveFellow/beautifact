# Test plan · Slice 3 - Read blocks

AI-only. The user does not read this file.

Terms used below:
- «Payload»: Antigravity's stdin object: `toolCall` `{"name": "read_file", "args": {"Path": <absolute path>}}`, `cwd` `<root>`, `workspacePaths` `[<root>]`, `hookEventName` `PreToolUse`, `lastUserInput`.
- «Guard run»: `bf guard` with working folder `<root>/.agents` and a payload on stdin. Paths below are relative to `<root>`; the payload holds the absolute path, with the system's separators.
- «allow»: stdout is exactly one line that parses to `{"decision":"allow"}`, exit 0. «deny»: stdout is exactly one line that parses to `decision` `deny` plus a `reason`, exit 0.
- «Tool files», «both skills», `LINE`, and `freshWith` are those of slice 1 and `tests/support/agents.ts`.
- `GEMINI_LINES`: `beautifact/*`, then `!beautifact/themes/`.
- `OPENCODE_RULES`: `{"action":"read","resource":"beautifact/*","effect":"deny"}`, then `{"action":"read","resource":"beautifact/themes/*","effect":"allow"}`.
- `GUARD_ENTRY`: `{"matcher":"read_file","hooks":[{"type":"command","command":"npx --no-install bf guard","timeout":10}]}`, under `beautifact` › `PreToolUse`.

## bf guard

- T1.1 [logic] «A built page is refused»
  - Input: Guard run for `beautifact/docs/a.html`; the file does not exist.
  - Expect: deny. `reason` is one non-empty line of at most 200 characters that names `beautifact/`. No file is created or changed.

- T1.2 [logic] «A built page is refused»
  - Input: Guard runs for `beautifact/config.json`, `beautifact/history/x/v0001.html`, `beautifact/themes-old/x.html`, and `beautifact/themes.html`.
  - Expect: deny for each, so only the exact folder `themes` is open.

- T1.3 [logic] «A built page is refused»
  - Input: Guard runs whose raw path text holds `..`: `beautifact/themes/../docs/a.html` and `src/../beautifact/docs/a.html`.
  - Expect: deny for each.

- T1.4 [logic] «A built page is refused»
  - Input: Guard run whose `Path` is the relative text `beautifact/docs/a.html`.
  - Expect: deny, because a relative path starts at the project root and not at `.agents/`.

- T1.5 [logic] «A built page is refused»
  - Input: The root folder itself is named `beautifact`. Guard runs for `src/a.ts` and `beautifact/docs/a.html` inside it.
  - Expect: allow for the first, deny for the second.

- T1.6 [logic] «A built page is refused»
  - Input: Guard run for `beautifact/docs/a.html` in a project whose `beautifact/config.json` is `{`.
  - Expect: deny, with no other line on stdout, and the config bytes unchanged.

- T1.7 [logic] «A built page is refused»
  - Input: On Windows, guard runs for `Beautifact\DOCS\a.html`, `beautifact/docs/a.html` with `/` separators, and `BEAUTIFACT\Themes\default\theme.html`. Elsewhere, run only the `/` case.
  - Expect: deny, deny, allow. Choose the cases with `process.platform`; do not skip the test.

- T1.8 [logic] «A theme file is allowed»
  - Input: Guard runs for `beautifact/themes/default/theme.html` and `beautifact/docs/../themes/default/theme.html`.
  - Expect: allow for each.

- T1.9 [logic] «A theme file is allowed»
  - Input: Guard runs for `README.md` (with `lastUserInput` `read beautifact/docs/a.html`), `beautifact-new/docs/a.html`, `src/beautifact/docs/a.html`, `beautifact/../src/a.ts`, and `<root>/../other/beautifact/docs/a.html`.
  - Expect: allow for each. Only the path is judged, and only the project's own `beautifact/`.

- T1.10 [logic] «A theme file is allowed»
  - Input: `bf guard` with stdin: empty, `not json`, `null`, `[]`, `{}`, `toolCall` without `args`, `Path` missing, `Path` `5`, and `Path` empty.
  - Expect: allow for each, and nothing on stderr.

- T1.11 [logic] «A theme file is allowed»
  - Input: A payload with `toolCall.name` `write_to_file` and the path `beautifact/docs/a.html`.
  - Expect: allow, because it is not a read.

- T1.12 [logic] «A built page is refused»
  - Input: `bf nope`.
  - Expect: The usage line names the word `guard`, exit 1.

- T1.13 [logic] «A built page is refused»
  - Input: Guard run with working folder `<root>` itself, not `<root>/.agents`. The absolute `Path` is `beautifact/docs/a.html` under `<root>`; `cwd` and `workspacePaths` name another existing folder outside `<root>`. Then the same run for `beautifact/themes/default/theme.html`.
  - Expect: deny for the first, allow for the second.

## What init adds

- T2.1 [logic] «Gemini CLI gets ignore lines»
  - Input: `freshWith('gemini')` in a fresh project.
  - Expect: New files are exactly 12: the tool files, both `.agents/skills/` skills, `GEMINI.md`, and `.geminiignore`. Its non-empty lines are exactly `GEMINI_LINES`, in order.

- T2.2 [logic] «Init writes only its listed files»
  - Input: `freshWith('opencode')` in a fresh project.
  - Expect: New files are exactly 12: the tool files, both `.agents/skills/` skills, `AGENTS.md`, and `opencode.json`, which parses to exactly `{"permissions": OPENCODE_RULES}`, deny first.

- T2.3 [logic] «Init writes only its listed files»
  - Input: `freshWith('antigravity')` in a fresh project.
  - Expect: New files are exactly 12: the tool files, both `.agents/skills/` skills, `AGENTS.md`, and `.agents/hooks.json`, which parses to exactly `{"beautifact": {"PreToolUse": [GUARD_ENTRY]}}`.

- T2.4 [logic] «Codex gets a hint»
  - Input: `freshWith('codex')`, then `init` again with no flag.
  - Expect: Each run prints exactly one line starting `hint: Codex`, which holds `beautifact/` and `permission profile`. No line starts `hint: GitHub Copilot`.

- T2.5 [logic] «Codex gets a hint»
  - Input: `freshWith('copilot')`, and `freshWith('codex,copilot')`, each in its own project.
  - Expect: The first prints one `hint:` line, starting `hint: GitHub Copilot` and holding `beautifact/` and `content exclusion`. The second prints exactly two `hint:` lines, one per agent.

- T2.6 [logic] «Codex gets a hint»
  - Input: `freshWith('claude,cursor,gemini,opencode,antigravity')`.
  - Expect: No line starts with `hint:`.

## Files that already exist

- T3.1 [logic] «Init keeps what a settings file already holds»
  - Input: `freshWith('gemini')`; `.geminiignore` is `dist/` and `*.log` with CRLF and no final newline.
  - Expect: The old bytes are a prefix. After them, each of `GEMINI_LINES` appears once, in order, with CRLF ends.

- T3.2 [logic] «Init keeps what a settings file already holds»
  - Input: `freshWith('opencode')`; `opencode.json` uses tabs, has no final newline, and holds `model` and `permissions` with one rule: `read`, `*`, `allow`.
  - Expect: `onlyInserted` holds, and it parses. `model` is unchanged. `permissions` is the old rule followed by `OPENCODE_RULES`, since the last match wins.

- T3.3 [logic] «Init keeps what a settings file already holds»
  - Input: `freshWith('antigravity')`; `.agents/hooks.json` holds a `my-lock` group and a `beautifact` group whose `PreToolUse` has one other entry.
  - Expect: `onlyInserted` holds, and it parses. `my-lock` and the other entry are unchanged. `GUARD_ENTRY` is in `beautifact` › `PreToolUse` once.

- T3.4 [logic] «Init keeps what a settings file already holds»
  - Input: `freshWith('gemini,opencode,antigravity')` over the three starting files of T3.1 to T3.3, then `init` again with no flag.
  - Expect: The second run leaves all three files byte-identical and prints no `wrote:` line that names any of them.

- T3.5 [logic] «Gemini CLI gets ignore lines»
  - Input: `freshWith('gemini,opencode')`; `.geminiignore` holds only `!beautifact/themes/`, and `opencode.json` holds only the allow rule of `OPENCODE_RULES`.
  - Expect: Old bytes stay (`onlyInserted`). In each file, the last entry that matches `beautifact/docs/a.html` blocks it, and the last that matches `beautifact/themes/default/theme.html` keeps it readable.

- T3.6 [logic] «Gemini CLI gets ignore lines»
  - Input: `freshWith('gemini')`; `.geminiignore` holds `beautifact/`.
  - Expect: The old line stays, `GEMINI_LINES` are added once, and exactly one `W-init` line names `.geminiignore` and `beautifact/themes/`.

- T3.7 [logic] «Init leaves a target it cannot add to unchanged»
  - Input: `freshWith('opencode')`, one project per `opencode.json`: `{`, `[]`, `{"permissions": {}}`, JSON with a `//` comment, UTF-16 JSON, 5,000,001 bytes, and a folder.
  - Expect: Each stays unchanged, exactly one `W-init` line names it, the other 11 files are written, exit 0.

- T3.8 [logic] «Init leaves a target it cannot add to unchanged»
  - Input: `freshWith('antigravity')`, one project per `.agents/hooks.json`: `{`, `{"beautifact": []}`, and `{"beautifact": {"PreToolUse": {}}}`. Then `freshWith('gemini')` with `.geminiignore` as a folder and as UTF-16 text.
  - Expect: Each stays unchanged, exactly one `W-init` line names it, the other 11 files are written, exit 0.

- T3.9 [logic] [security] «Init refuses a symlinked target»
  - Input: `freshWith('gemini,opencode,antigravity')`; `.geminiignore`, `opencode.json`, and `.agents/hooks.json` are symlinks to files outside the root that hold `dist/`, `{}`, and `{}`.
  - Expect: The outside files keep their bytes, the links stay, one `W-init` line names each, both `.agents/skills/` skills and the tool files are written, exit 0.

- T3.10 [logic] [security] «Init leaves a hard-linked target unchanged»
  - Input: The case of T3.9, with hard links in place of the symlinks.
  - Expect: The files keep their bytes under both names, one `W-init` line names each, the other files are written, exit 0.

- T3.11 [logic] «A dropped agent loses its skills»
  - Input: Install `gemini,opencode,antigravity`, then run `init --agents claude`.
  - Expect: `.geminiignore`, `opencode.json`, and `.agents/hooks.json` keep their bytes. One line each reads `kept: <path> still holds what init added for <agent>`, for `gemini`, `opencode`, and `antigravity`. No `deleted:` line names them.

## Built command

- T4.1 [e2e] «A built page is refused»
  - Input: Built `bf init` with `freshWith('antigravity')`, then built `bf guard` from `<root>/.agents` with payloads for `beautifact/docs/a.html` and `beautifact/themes/default/theme.html`.
  - Expect: Every exit code is 0. The guard's whole stdout is one JSON line: `deny` with a reason, then `allow`. Its stderr is empty.

- T4.2 [e2e] «Codex gets a hint»
  - Input: Built `bf init` with `freshWith('codex,gemini')` and empty stdin.
  - Expect: Exit 0, stdout holds one `hint: Codex` line that names `beautifact/`, and `.geminiignore` holds `GEMINI_LINES`.

## Rewrites in red

Keep the test's id and its other assertions.

- `tests/wizard/agent-choice-gaps.test.ts`: 006-S01-T4.11, project A, first run only. Add `.geminiignore` for `gemini` to the expected `kept:` lines, and to the leading comment. The test compares the full set, and `.geminiignore` now still holds what init added.

## Assumptions

- [wizard] «OpenCode block»: the v2 form, a top-level `permissions` list with a deny for `beautifact/*` and then an allow for `beautifact/themes/*` — it is what the current release documents. Change it in `src/install-files.ts`. Other options: `permission.read` (the older form).
- [wizard] «OpenCode rule position»: added at the end of an existing list — the last matching rule wins. Change it in `src/install-files.ts`. Other options: at the start (an older broad rule would cancel the block).
- [wizard] «Antigravity hook»: group `beautifact`, command `npx --no-install bf guard`, timeout `10` — same command shape as `bf hook`, and it never downloads a package. Change it in `src/install-files.ts`.
- [wizard] «Hint lines»: one line for each chosen agent, `hint: Codex can still read beautifact/. To block it, deny that folder in a Codex permission profile.` and `hint: GitHub Copilot can still read beautifact/. To block it, add a content exclusion for that folder in the repository settings on GitHub.` — the two agents block a folder in different ways. Change it in `src/init.ts`. Other options: one shared line (it could not say how).
- [wizard] «When a hint prints»: on every init run while that agent is chosen — init cannot see whether you blocked the folder. Change it in `src/init.ts`. Other options: only on the first run (easy to miss).
- [wizard] «Old `beautifact/` line in `.geminiignore`»: kept, with one `W-init` line saying that it blocks the themes — matches decisions/wizard.md D28 and D33. Change it in `src/install-files.ts`.
- [wizard] «Deny reason»: `beautifact/ holds built pages and tool files, so read the Markdown source instead. Only beautifact/themes/ can be read.` — it tells the agent what to do next. Change it in `src/guard.ts`.
- [wizard] «Project root of the guard»: the working folder, or its parent when that folder is `.agents` — Antigravity starts the hook there, and decisions/agent.md D4 does not trust the input's `cwd`. Change it in `src/guard.ts`. Other options: the input's `cwd`.
- [wizard] «Letter case in the guard»: ignored on Windows only — file names there ignore case. Change it in `src/guard.ts`.
- [wizard] «Tools the guard judges»: `read_file` only; any other tool is allowed — the spec refuses reads only. Change it in `src/guard.ts`.
- [wizard] «Usage line»: it lists `guard` beside `hook` — every command is listed there. Change it in `USAGE` in `src/cli.ts`.
