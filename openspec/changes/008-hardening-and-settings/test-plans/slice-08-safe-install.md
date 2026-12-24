# Test plan · Slice 8 - Safe install

AI-only. The user does not read this file.

Fixture rules:

- Test IDs are `008-S08-T<g>.<n>`. Reuse `tests/support/install.ts`, `agents.ts`, `hook.ts`, and `split-run.ts`.
- These may pass before green, because they pin what must keep working: T1.5, T2.3, T3.1, T4.1, T4.2, T5.8, T6.3. Every other entry must fail in red.
- Swaps (groups 1 and 2):
  - Wrap `node:fs` and `node:fs/promises` as `tests/support/fs-call-trace.ts` does, call through, and swap once. Never mock `src/`.
  - «Swapped before the write»: swap inside the first call that opens or writes the target for writing (string or numeric flags), before calling through. Ignore read-only opens.
  - «Swapped before the delete»: swap right after the first call that inspects the named file (`lstat`, `stat`, or `open`) returns. Do not swap inside `unlink` or `rm`: no check can come after that. If the test passes in red, the swap came too early; use the next inspecting call.
  - Replace a folder by renaming it away and linking its path to the outside folder with type `junction`, which other systems treat as a normal link. Replace a file with a `file` symlink.
  - Assert that the swap ran.
- Piped input (group 5):
  - `main` takes an optional `input`: a Node `Readable` that may have `isTTY`. `dist/bin.js` passes `process.stdin`. Init reads its answers from `input` only; `hook` and `guard` keep `stdin`.
  - Smallest edit to existing support: `runBfIn` in `tests/support/install.ts` also passes `input: Readable.from([input])` when it has an input. No existing assertion changes.
  - Except in `[e2e]`, use a `PassThrough` and fake `setTimeout`, `clearTimeout`, `Date`, and `performance`. The wait must use the global `setTimeout`. Let real file work settle with an unfaked `setImmediate` before moving the clock.
- «Nothing is written» compares `rootTree` files and folders before and after.
- The branch «new settings text is not valid» cannot be reached from any known input, so it has no entry of its own. T4.2 accepts it as an outcome.

## Target swapped before a write

- T1.1 [logic] [security] «Target swapped after the check»
  - Input: `.claude/settings.json` holds `{}` and is swapped before the write for a symlink to `<root>/../outside.json`, which holds `{"mine":1}`; fresh install
  - Expect: `outside.json` keeps its bytes; exactly one `W-init` line names `.claude/settings.json`; the other listed files are written; exit 0

- T1.2 [logic] [security] «Target swapped after the check»
  - Input: `.claude` is swapped before the write of `.claude/settings.json` for a link to an outside folder whose `settings.json` has the same bytes as the original
  - Expect: the outside `settings.json` keeps its bytes; exactly one `W-init` line names `.claude/settings.json`; no outside file has any content from init; exit 0

- T1.3 [logic] [security] «Target swapped after the check»
  - Input: `.claude/skills/beautifact` is swapped, before init creates `SKILL.md`, for a link to an empty outside folder
  - Expect: every file in the outside folder, if any, is empty; exactly one `W-init` line names `.claude/skills/beautifact/SKILL.md`; no `wrote:` line names it; exit 0

- T1.4 [logic] [security] «Target swapped after the check»
  - Input: one run per target, each swapped for a symlink to an outside file: `CLAUDE.md`, `.cursorignore`, an existing generated `SKILL.md` with old text, and `beautifact/config.json` when `--agents` changes the saved list
  - Expect: each outside file keeps its bytes; exactly one `W-init` line names the target; in the config run there is no `deleted:` line

- T1.5 [logic] «Target swapped after the check»
  - Input: nothing is swapped, and init runs with a `cwd` that is itself a `junction` link to the project folder
  - Expect: all listed files are written; no `W-init` line; exit 0

## Folder swapped before a delete

- T2.1 [logic] [security] «Folder swapped before a delete»
  - Input: `claude,cursor` is saved, `--agents claude`; `.cursor/skills/beautifact` is swapped before the delete of its `SKILL.md` for a link to an outside folder with a copy of it
  - Expect: the outside `SKILL.md` keeps its bytes; exactly one `W-init` line and no `deleted:` line names `.cursor/skills/beautifact/SKILL.md`; exit 0

- T2.2 [logic] [security] «Folder swapped before a delete»
  - Input: a generated module `types/old.md`, for a type the theme no longer has, in `.claude/skills/beautifact/`; its `types` folder is swapped before the delete for a link to an outside copy
  - Expect: the outside `old.md` keeps its bytes; exactly one `W-init` line and no `deleted:` line names `types/old.md`; exit 0

- T2.3 [logic] «Folder swapped before a delete»
  - Input: the drop of T2.1 with no swap, from a `cwd` that is a `junction` link to the project folder
  - Expect: both `.cursor/skills/` skills are deleted, with one `deleted:` line each; no `W-init` line

## Tool folder is a junction

- T3.1 [logic] [security] «Tool folder is a junction»
  - Input: Windows only (`it.skipIf(process.platform !== 'win32')`): `.claude` is a `junction` to an outside folder that holds `settings.json` with `{}`; fresh install
  - Expect: the outside folder holds only that `settings.json`, unchanged; exactly one `W-init` line for each listed target under `.claude`; the other listed files are written; exit 0

## Edited settings stay valid

- T4.1 [logic] «Edited settings stay valid»
  - Input: `fast-check`: random valid JSON objects, in several formattings, whose keys and strings hold `{ } [ ] , : " \` and `//`, as `.claude/settings.json`, `.cursor/hooks.json`, `opencode.json`, and `.agents/hooks.json`; init with those four agents
  - Expect: each file parses; every old key keeps its value, and every old list entry is still there, once the entries of init are left out

- T4.2 [logic] «Edited settings stay valid»
  - Input: `.claude/settings.json` with `permissions` written twice; with the key spelled `"permi\u0073sions"`; with `[ \n ]` as `deny`; with `{}`
  - Expect: each file parses, and every value `JSON.parse` gave before is still there; either each deny rule is in the parsed `permissions.deny`, or the bytes are unchanged with exactly one `W-init` line

## Limits on piped answers

- T5.1 [e2e] «Pipe that stays open»
  - Input: `node dist/bin.js init` gets `y\nauto\ncodex\ngemini\n` on a pipe that stays open
  - Expect: exit 0 within 10 s, with the pipe still open; config `agents` is `["codex","gemini"]`

- T5.2 [e2e] [security] «Silent pipe»
  - Input: `node dist/bin.js init` with an open pipe that sends nothing, in real time
  - Expect: exit 1 after at least 29 s and at most 45 s; nothing is written; exactly one stderr line, which names `--framework`, `--mode`, `--agents`, and `--yes`

- T5.3 [logic] [security] «Silent pipe»
  - Input: the pipe sends `y\n`, then nothing; the clock moves 29,000 ms after that, then 1,000 ms more
  - Expect: still running at 29,000 ms; at 30,000 ms exit 1, nothing written, and exactly one error line that names the four flags

- T5.4 [logic] «Slow answers»
  - Input: `y\n`, `auto\n`, `codex\n`, and `gemini\n`, 20,000 ms apart; again with `co` and `dex\n` sent 20,000 ms apart
  - Expect: exit 0 both times; config `agents` is `["codex","gemini"]`

- T5.5 [logic] [security] «Endless input»
  - Input: on a pipe that stays open, with the clock not moved, each write read before the next: 70,000 `y` with no line end, as 7 writes of 10,000; and 40,000 `é` (80,000 bytes), as 8 writes of 5,000
  - Expect: each exits 1 with nothing written and exactly one error line that names the four flags

- T5.6 [logic] «Endless input»
  - Input: `y\nauto\ncodex\ngemini`, then spaces and a line end, 65,536 bytes in all; then the same with one more space
  - Expect: 65,536 bytes installs `["codex","gemini"]` with exit 0; 65,537 bytes writes nothing and exits 1

- T5.7 [logic] «Pipe that stays open»
  - Input: one chunk with `y\r\nauto\r\ncodex\r\ngemini\r\n` followed by 70,000 `x`, on a pipe that stays open
  - Expect: exit 0; config `agents` is `["codex","gemini"]`; no error line

- T5.8 [logic] «Flags skip the pipe»
  - Input: an open pipe that already holds `x`: with `--yes`; with `--framework none --mode auto --agents codex`; and with no flags and a config that has saved agents
  - Expect: each exits 0 with the clock not moved, prints no question, and leaves `x` unread in the pipe

- T5.9 [logic] «Slow answers»
  - Input: `input` has `isTTY` `true`; each answer comes 600,000 ms after the one before
  - Expect: exit 0 with those answers; no error line

## Unreadable lock

- T6.1 [e2e] «Lock with no read permission»
  - Input: `node dist/bin.js build docs/login.md` with a new `beautifact/.lock` made unreadable: `chmod 000`, or on Windows `icacls` with a deny of read data for everyone. Assert first that reading it fails. Skip as root. Restore access at the end
  - Expect: exit 0 within 10 s; the page is written; exactly one output line names `.lock`, and it is a warning; the lock is still there

- T6.2 [logic] «Lock with no read permission»
  - Input: the same unreadable lock with a modified time one hour ago, for `build`; and a new one for `identify` on a source with a hint that has no id
  - Expect: each finishes within 5 s with exit 0 and does its work; exactly one warning line names `.lock`; the lock is still there

- T6.3 [logic] «Lock that is briefly denied»
  - Input: a new `beautifact/.lock` with the id of a live process; every `node:fs` read or open of it fails with `EPERM` for 200 ms, then the test deletes it and restores the calls
  - Expect: exit 0 within 5 s; the page is written, and `.lock` exists at the moment it is; no output line names `.lock`; the lock is gone at the end

## Added after mutation

New file `tests/wizard/safe-install-mutation-gaps.test.ts`. These may pass before any code change, because they pin what green already does.

- T1.6 [logic] [security] «Target swapped after the check»
  - Input: `.claude/settings.json` holds `{}` and is swapped before the write (`swapBeforeWrite`) for a hard link (`linkSync`) to `<root>/../outside.json`, which holds `{"mine":1}`; fresh install
  - Expect: the swap ran; `outside.json` keeps its bytes; exactly one `W-init` line and no `wrote:` line names `.claude/settings.json`; the other listed files are written; exit 0

- T5.10 [logic] «Pipe that stays open»
  - Input: `\n\n\n\n` in one chunk on a pipe that stays open, with the clock not moved, in an OpenSpec project with no agent marker
  - Expect: exit 0; config has `framework` `openspec`, `mode` `auto`, and `agents` `["claude"]`; no error line

- T6.4 [logic] «Lock that is briefly denied»
  - Input: a new `beautifact/.lock` with the id of a live process; the first `node:fs` open or read of it deletes the lock and then calls through, so it fails with a real `ENOENT`; `build docs/login.md`
  - Expect: the deletion ran; exit 0 within 5 s; the page is written; no output line names `.lock`; the lock is gone at the end

- T6.5 [logic] «Lock with no read permission»
  - Input: a new `beautifact/.lock` with the id of a live process; every `node:fs` open or read of it fails with `EBUSY` for the whole run; `build docs/login.md`
  - Expect: exit 0 within 5 s; the page is written; exactly one output line names `.lock`, and it is a warning; the lock is still there

- T6.6 [logic] «Lock with no read permission»
  - Input: a readable `beautifact/.lock` with the id of an ended process and a modified time one hour ago, beside a new `beautifact/.lock.break` made unreadable with `denyRead`; skip as root; `build docs/login.md`
  - Expect: exit 0 within 5 s; the page is written; exactly one warning line names `beautifact/.lock.break`; both files are still there

## Assumptions

- [wizard] «Warning for a swapped target»: `W-init "<path>" is or sits under a symlink, so it is not written` (`not deleted` for a delete) — it follows D32. Change it in `src/install-files.ts`.
- [wizard] «One warning line for a linked folder»: one line for each target under it — D8, and 001-S04-T6.2 already pins it. Change it in `src/install-files.ts`. Other options: one line for the folder (differs from every other link warning).
- [wizard] «Empty file left outside»: when a swapped folder makes init create a new file outside, the file stays empty and is not removed — D10 checks after the open, and deleting outside the project is forbidden. Change it in the init writer in `src/install-files.ts`.
- [wizard] «64 KB»: 65,536 bytes, counted over all the input that init needs — the usual meaning of 64 KB. Change it in a named constant beside the init prompts in `src/`. Other options: 64,000 bytes (surprises who counts in powers of two).
- [wizard] «Extra input after the last answer»: ignored, also past 64 KB — init goes on as soon as it has its answers. Change it in the answer reader in `src/`. Other options: refuse it (depends on how the pipe splits its chunks).
- [wizard] «Limit error lines»: `E-init no answer came for 30 seconds, so nothing is written; answer with --framework, --mode, --agents, or --yes`, and `E-init the answers are larger than 64 KB, so nothing is written; …` with the same ending. Change them in `src/init.ts`.
- [wizard] «Pipe that closes too early»: still `init stopped: no usable answer, so nothing is written` with exit 0 — D12 and 006-S01-T2.4 settle it, and the new limits cover only silence and size. Change it in `src/init.ts`.
- [agent] «Wait for an unreadable lock»: 500 ms of continuous denial, whatever the age of the lock — it reuses D24. Change it in `DENIED_MS` in `src/lock.ts`. Other options: take over an old one (deletes a lock whose owner cannot be read).
