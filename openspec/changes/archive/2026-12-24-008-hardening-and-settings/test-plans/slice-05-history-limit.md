# Test plan · Slice 5 - History limit

AI-only. The user does not read this file.

Fixture rules:

- Test IDs are `008-S05-T<g>.<n>`. Unless an entry says otherwise, the source is `docs/login.md`, and its versions sit in `beautifact/history/docs/login.md/`.
- To seed versions, build the source once, rename the saved pair to the highest number, and write every lower pair by hand with its own distinct text. The highest version then equals the source, as after a real build.
- «Build an edit» means: change the source, then build. That saves one new version.
- Compare the full sorted list of names in the history folder, `.md` and `.html`, so an extra or a missing file fails. Also check that each kept file has its earlier bytes.
- These pass before green, because they pin what must keep working: T1.5, T3.1, T5.3. Every other entry must fail in red.
- Existing tests: none breaks. No test pins the exact text of a new config; they use `toMatchObject`, check single keys, or compare a config with its own earlier bytes. Edit no existing test.

## Oldest version is deleted

- T1.1 [e2e] «Oldest version is deleted»
  - Input: `node dist/bin.js build docs/login.md` after an edit, with `"history": 15` and `v0001` to `v0015`
  - Expect: exit 0; the folder holds exactly the pairs `v0002` to `v0016`; `v0016.md` holds the edit; no output line names the history

- T1.2 [logic] «Oldest version is deleted»
  - Input: `history` is 2, no version yet; build a source, then build three more edits, each with its own text
  - Expect: after the last build the folder holds exactly the pairs `v0003` and `v0004`, with the third and the fourth text

- T1.3 [logic] «Oldest version is deleted»
  - Input: `history` is 1; `docs/a.md` and `docs/login.md` each have `v0001` to `v0003`; build an edit of `docs/login.md` only
  - Expect: `docs/login.md` keeps only the pair `v0004`; `docs/a.md` keeps its three pairs

- T1.4 [logic] «Oldest version is deleted»
  - Input: `history` is 2, with `v9998` and `v9999`; build an edit, build a second edit, then build again with no change
  - Expect: the folder holds exactly the pairs `v10000` and `v10001`, with the first and the second edit; the last build saves nothing

- T1.5 [logic] [security] «Oldest version is deleted»
  - Input: `history` is 1; `beautifact/history` is a symlink to an outside folder that holds `docs/login.md/` with `v0001` to `v0003`; build an edit
  - Expect: every file in the outside folder is unchanged, the page holds the edit, exactly one warning line names `beautifact/history`, exit 0

- T1.6 [logic] [security] «Oldest version is deleted»
  - Input: `history` is 2, with `v0001` to `v0003`; one file of `v0001` is a symlink to a file outside the root; build an edit. Once with `v0001.md` as the link, once with `v0001.html`
  - Expect: the link, its target, and the other file of `v0001` stay; the pair `v0002` is gone; `v0003` and `v0004` stay; one `W-` line names the link; exit 0

- T1.7 [logic] «Oldest version is deleted»
  - Input: `history` is 1, with `v0001` and `v0002`, and the files `notes.md`, `v1.md`, and `v0001.md.bak` in the same folder; build an edit
  - Expect: the only pair is `v0003`, and the three other files keep their bytes

## A lower limit applies at the next save

- T2.1 [logic] «A lower limit applies at the next save»
  - Input: `v0001` to `v0020` with no `history`; set `history` to 5, build with no edit, then build an edit
  - Expect: after the first build all 20 pairs are there; after the second, exactly the pairs `v0017` to `v0021`

## No limit keeps every version

- T3.1 [logic] «No limit keeps every version»
  - Input: the config has no `history`; `v0001` to `v0030`; build an edit
  - Expect: exactly the 31 pairs `v0001` to `v0031`, and no output line names `history`

- T3.2 [logic] «No limit keeps every version»
  - Input: the config has no `history`; only `v0003` and `v0005` exist; build an edit
  - Expect: exactly the pairs `v0003`, `v0005`, and `v0006`; the first two keep their bytes

## Unusable limit deletes nothing

- T4.1 [logic] «Unusable limit deletes nothing»
  - Input: `history` is `0`, `-1`, `2.5`, `"15"`, `null`, `true`, and `[5]`, one project each, on a known config line, with `history/*.md` in `watch` on an earlier line; `v0001` to `v0020`; build an edit
  - Expect: exactly one `W-` line names `beautifact/config.json`, `history`, and that line number; the pairs `v0001` to `v0021` are there; the page holds the edit; exit 0

## New project gets a limit

- T5.1 [e2e] «New project gets a limit»
  - Input: `node dist/bin.js init --framework openspec --mode manual --agents claude --yes` in a project with no config
  - Expect: exit 0; `beautifact/config.json` parses, and `history` is the number `15`

- T5.2 [logic] «New project gets a limit»
  - Input: `init --framework none --mode auto --yes`, and an init with answered questions, each with no config
  - Expect: in both configs `history` is the number `15`

- T5.3 [logic] «New project gets a limit»
  - Input: existing configs, one with no `history` and one with `"history": 40`; run `init --agents claude,codex` on each
  - Expect: `agents` is saved; the first config still has no `history` key, and the second still holds `40`

## Deleted version cannot be compared

- T6.1 [e2e] «Deleted version cannot be compared»
  - Input: `history` is 1; build, build an edit, then `node dist/bin.js diff docs/login.md --from v0001`
  - Expect: exit 1; the error stream is exactly one line that names `v0001`; the standard output is empty; no file changes

- T6.2 [logic] «Deleted version cannot be compared»
  - Input: `history` is 2, with `v9998` and `v9999`; build an edit of block `k7m2`, then run `diff` with no `--from`, with `--from v10000`, and with `--from v9998`
  - Expect: the first prints `k7m2 changed`, exit 0; the second prints no classification, exit 0; the third prints one error line, exit 1

## Assumptions

- [parser] «Version numbers past v9999»: `v10000`, and `--from` accepts it, while `v00012` stays refused — numbers must keep counting up, and a saved version should stay comparable. Change it in the version name check in `src/`. Other options: accept four digits only (newer versions could not be compared).
- [parser] «Symlinked version above the limit»: both files of that version stay, it does not take the place of a newer version, and each save prints one `W-` line that names the link — the same line as any other skipped write. Change it in the history cleanup in `src/`. Other options: no warning (hides why an old version stays).
- [parser] «Other files in a history folder»: a name that is not `v` and at least four digits, with `.md` or `.html`, is never counted or deleted — beautifact did not write it. Change it in the version name check in `src/`.
- [config] «Unusable `history` line»: one `W-` line that names `beautifact/config.json`, its line, and `history`; `null` counts as unusable — it follows D12 and D19 of `decisions/config.md`. Change it in the config reader in `src/`. Other options: an `E-` line, as for a bad `theme` (D19 keeps `E-` for issue lines).

## Added after the mutation audit

These pin code that exists, so they pass when written.

- T1.8 [logic] «Oldest version is deleted»
  - Input: `history` is 1, with `v0001` and `v0002`, and the files `draft-v0001.md`, `draft-v0001.html`, `v0001-note.md`, and `v0001-note.html` in the same folder; build an edit
  - Expect: the only version pair is `v0003`, and the four other files keep their bytes
- T1.9 [logic] «Oldest version is deleted»
  - Input: `history` is 2, with `v0001` and `v0002`, and `v0001.html` removed; build an edit
  - Expect: the folder holds exactly the pairs `v0002` and `v0003`; no `W-` line; exit 0
- T1.10 [logic] «Oldest version is deleted»
  - Input: `history` is 1, with `v0001` and `v0002`; `v0001.html` is replaced by a folder of that name that holds one file; build an edit
  - Expect: exactly one `W-` line, it starts with `W-history` and names `beautifact/history/docs/login.md/v0001.html`; that folder with its file and `v0001.md` keep their bytes; the pair `v0002` is gone; the pair `v0003` holds the edit; the page holds the edit; exit 0
- T3.3 [logic] «No limit keeps every version»
  - Input: the config has no `history`; `v0001` and `v0002` exist, and `v0002.md` is removed; build an edit
  - Expect: the folder holds exactly the pair `v0001`, `v0002.html`, and the pair `v0003`; `v0001` and `v0002.html` keep their bytes; `v0003.md` holds the edit
