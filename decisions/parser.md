# Decisions · parser

Choices the AI made without asking. To change one, name its id.

- D1 «Empty fields block export»: a block with no Gherkin steps still writes its Scenario heading and no step lines — current export shape, and export writes the steps that are present. Change it in the feature export writer in `src/`. (change 002)
  - Other options: skip the Scenario (hides a block that is in the source); write placeholder When or Then lines (invents steps the source does not have).
- D2 «Non-step list items»: a list item that is not a Gherkin step still renders as it does today — this change drops the shape report and does not change field rendering. Change it in the fields renderer in `src/`. (change 002)
  - Other options: drop those items from the page (loses source text); report them (adds an error Gherkin shape does not need).
- D3 «Index title of an empty block»: the type name, such as `n1a2 note` — an empty block has no text to use. Change it in the block title code in `src/`. (change 004, slice 5)
- D4 T39.1 in dot-segments-in-paths: its no-page check now looks under beautifact/docs/ only, because the seeded default theme adds .html templates under beautifact/themes/ (task 7.7) (change 004, slice 7)
- D5 «Style-only change»: a slot change with the same text also counts, with variation and variable changes. Change it in snapshotOf in src/commands.ts. (change 004, slice 7)
  - Other options: ignore slots.

- D104 «Version numbers past v9999»: `v10000` is a version and `--from` accepts it; `v00012` is refused; numbers stop at 15 digits — numbers must keep counting up, and a saved version should stay comparable. Change it in `VERSION_NAME` in `src/history.ts`. (change 008, slice 5)
  - Other options: four digits only (newer versions could not be compared).
- D105 «Symlinked version above the limit»: both files stay, it takes no place from a newer version, and each save prints one `W-symlink` line that names the link — the same line as other skipped writes. Change it in `deleteVersion` in `src/history.ts`. (change 008, slice 5)
  - Other options: no warning (hides why an old version stays).
- D106 «Version that cannot be deleted»: one `W-history` line, and the build goes on — a locked file must not fail the build. Change it in `deleteVersion` in `src/history.ts`. (change 008, slice 5)
  - Other options: fail the file with `E-build` (the ids would not be saved).
- D107 «Page left without its source»: a `vNNNN.html` with no `.md` still counts for the next number — a number is never used again. Change it in `saveVersion` in `src/history.ts`. (change 008, slice 5)
  - Other options: count `.md` only (could overwrite that page).
- D108 «Other files in a history folder»: a name that is not a version name with `.md` or `.html` is never counted or deleted — beautifact did not write it. Change it in `versionsIn` in `src/history.ts`. (change 008, slice 5)
- D109 «Output when an old version is deleted»: no line names the history — the limit is routine cleanup that you configured. Change it in the history cleanup in `src/history.ts`. (change 008, slice 5)
  - Other options: one line per deleted version (noise on every build).
- D110 «Link swapped before a delete»: a history delete checks for symlinks first, and a swap between that check and the delete is an accepted limit — whoever can do that can already write in the project, and the delete reaches only version file names. Change it in `deleteVersion` in `src/history.ts`. (change 008, slice 5)
- D116 «Page size line»: `E-page-size` names the source and says its page would be larger than `50,000,000 bytes`, so it is not written — it gives the reason and the number. Change it in `tooLargeLine` in `src/build.ts`. (change 008, slice 3)
- D117 «What the page size counts»: the UTF-8 bytes of the whole page, with the shell, the scripts, and the JSON index; exactly 50,000,000 is allowed — the spec says «at most» and «bytes». Change it in `MAX_PAGE_BYTES` in `src/page-parts.ts`. (change 008, slice 3)
  - Other options: count the blocks only (a shell could still pass the limit).
- D118 «History page over the limit»: when the docs page or its history page is over the limit, neither is written — a version always has both files. Change it in `buildFile` in `src/build.ts`. (change 008, slice 3)
  - Other options: check the docs page only (a history page could pass the limit).
- D119 «Refused page and ids»: a refused source saves no ids and reports no `fixed:` lines — the registry then still matches the page that stayed. Change it in `buildFile` in `src/build.ts`. (change 008, slice 3)
  - Other options: save the registry anyway (ids of a page that was not written).
- D120 «History page check»: the history page is rendered and checked on every build, also when no version is saved — both pages are known before the first write. Change it in `buildFile` in `src/build.ts`. (change 008, slice 3)
  - Other options: check it only when a version is saved (the check moves into `saveVersion`).
- D121 «Unwritten nested blocks count too»: nested blocks over 50,000,000 bytes are refused even when their parent template writes no body — the build must stop before memory runs out. Change the running total `PageRender.held` in `src/render.ts`. (change 008, slice 3)
- D143 «Warning for a source whose link check fails»: the line must not say «does not exist» — the file is there, and only a missing path counts as missing. Change it in `readSource` in `src/files.ts`. (change 008, slice 6)
- D144 «Warning for a failed link check»: one `W-` line that names the path part whose check failed, or the file under it. Change it where `src/files.ts` checks links. (change 008, slice 6)
- D145 «Warning words for a failed link check on a source or a write»: «cannot be checked for a symlink, so it is skipped» or «…so it is not written» — the symlink wording would be wrong there. Change it in `readSource` and `blockedWrite` in `src/files.ts`. (change 008, slice 6)
- D146 «Folder that cannot be listed»: known limit — `walk` in `src/files.ts` leaves out its sources with no warning, and a theme folder that cannot be listed stops the build. Change it in `walk` and in `readType` and `readTheme` in `src/theme.ts`. (change 008, slice 6)
