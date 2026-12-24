# Test plan · Slice 9 - Show and patch

AI-only. The user does not read this file.

Fixture rules:

- Test IDs are `008-S09-T<g>.<n>`. Unless an entry says otherwise, `docs/login.md` is watched and built before the command, and block `k7m2` has a typed sibling before and after it.
- In-process runs use `runBfIn` from `tests/support/install.ts`, with `input` as the text for `bf patch`. Read the output of `bf show` as `out.join('\n')`, and ignore one final line ending there. T1.1 checks the exact bytes.
- «Refused» means: exit 1, nothing on the standard output, exactly one `E-` line on the error stream that names the id, and every file of the project keeps its bytes.
- «Outside bytes» means the bytes before and after the block, compared as buffers, never as decoded text.
- Existing tests: none breaks. No test pins the exact usage line. They look for parts of it, or compare two runs. `tests/wizard/agent-choice-gaps.test.ts` (006-S01-T5.4) needs the line to keep starting with `usage: bf init`. Edit no existing test.
- Every entry must fail in red. In a refusal test, the usage line that an unknown verb prints does not count as the `E-` line.
- Symlink tests use the helpers of `tests/support/outside-root.ts`.

## Show a block

- T1.1 [e2e] «One block is printed»
  - Input: `node dist/bin.js show k7m2`, then `show n1a2`; CRLF source; `k7m2` holds `é`, an ESC character, and an invalid UTF-8 byte; `n1a2` is last, with no final line ending
  - Expect: exit 0, empty stderr; each stdout buffer equals that block's bytes in the source, with nothing added

- T1.2 [logic] «One block is printed»
  - Input: `bf show` for a hint above a paragraph, a list, and a code fence; and for a hint inside a list item
  - Expect: each output is the hint line and that element only, indentation kept; no text of a sibling

- T1.3 [logic] «One block is printed»
  - Input: a closed range `k7m2` that holds a note, closed by `<!-- /bf k7m2 -->`; the same with a bare close; an unclosed note that ends at the close of the outer range
  - Expect: each range runs from its hint through its own closing hint, note included; the unclosed note does not include the outer closing hint

- T1.4 [logic] «One block is printed»
  - Input: `<!-- bf:req k7m2 -->` as a line in a code fence of another block, and the real block `k7m2` later
  - Expect: exit 0; the output is the real block only

- T1.5 [logic] «One block is printed»
  - Input: `bf show k7m2` after a build, comparing the whole project tree before and after
  - Expect: exit 0; no file is added, changed, or removed

- T1.6 [logic] «Section block starts at its heading»
  - Input: hint `k7m2` first under `### Log in`, with a `#### Fifth failure` child, then `### Log out`; one source where a `## Tasks` heading follows instead
  - Expect: the output starts with `### Log in`, holds the child, and ends with the last text line before the next heading

- T1.7 [logic] «Section block starts at its heading»
  - Input: hint `k7m2` first under `### Log in`, closed by `<!-- /bf k7m2 -->` before a last paragraph of that section
  - Expect: the output starts with `### Log in` and ends with the closing hint

- T1.8 [logic] «Unknown id»
  - Input: `bf show zzzz`; `constructor`; an id that is only cited; an id whose block was deleted from the source with no new build; the page-only id that a build gave a duplicate
  - Expect: each is refused

- T1.9 [logic] «Unknown id»
  - Input: `bf show k7m2` with two blocks `k7m2` in one source; then with one in `docs/a.md` and one in `docs/b.md`, both built
  - Expect: both are refused

- T1.10 [logic] «Unknown verb prints the usage line»
  - Input: `bf show`, `bf show k7m2 m4q1`, `bf patch`, `bf patch k7m2 m4q1`, and `bf nope`
  - Expect: each prints the same single usage line on the error stream, which holds `show <id>` and `patch <id>`; empty standard output; exit 1; no file changes

## Patch a block

- T2.1 [e2e] «One block is replaced»
  - Input: `node dist/bin.js patch k7m2` with a new version on stdin; the source starts with a BOM and holds an invalid UTF-8 byte outside the block
  - Expect: exit 0, empty stderr; outside bytes are unchanged; the source holds the new block; the page shows the new text and not the old text

- T2.2 [logic] «One block is replaced»
  - Input: property test with `hintedMarkdown(true)`: for each id that occurs once, pipe the output of `bf show <id>` into `bf patch <id>`
  - Expect: exit 0, and the source keeps every byte

- T2.3 [logic] «One block is replaced»
  - Input: new text with no final line ending, and with three final line endings; the block sits directly above the next hint, before a blank line, and at the end of a source with no final line ending
  - Expect: outside bytes are unchanged in all six cases, so the next hint keeps its own line

- T2.4 [logic] «One block is replaced»
  - Input: a longer section `k7m2` that gains a child block `n1a2`, in a project with mode `manual`
  - Expect: exit 0; the page shows `n1a2` inside `k7m2`; `beautifact/ids.json` lists `n1a2`

- T2.5 [e2e] «One block is replaced»
  - Input: two built `bf patch` processes started together on two blocks of the same source, five rounds
  - Expect: both exit 0 in every round; the source and the page hold both new texts

- T2.6 [logic] «Changed id is refused»
  - Input: new text for `k7m2` with the id `k7m3`; with no id; with no hint; with `k7m2` only in a code fence; with first block `k7m3` and `k7m2` second; with `k7m2` twice
  - Expect: each is refused, and the line says that the id must stay `k7m2`

- T2.7 [logic] «Changed id is refused»
  - Input: empty text, and text with only spaces and line endings
  - Expect: both are refused

- T2.8 [logic] «Unknown or repeated id is refused»
  - Input: `bf patch zzzz` with a valid block `zzzz`; `bf patch k7m2` with two blocks `k7m2` in one source, then in two sources
  - Expect: each is refused

- T2.9 [logic] [security] «Unknown or repeated id is refused»
  - Input: `beautifact/ids.json` edited so that `k7m2` names `../outside.md`, an absolute path outside the root, and an unwatched `notes/a.md`; each file holds a block `k7m2`, and no watched source does; for each, `bf patch k7m2` and then `bf show k7m2`
  - Expect: each is refused, the named file keeps its bytes, and no output line holds its text

- T2.10 [logic] «Unknown or repeated id is refused»
  - Input: `bf patch k7m2` in-process with no `input`, which is how a terminal with no pipe looks
  - Expect: refused at once, and the line says to pipe the new text

- T2.11 [logic] «Text that swallows the next block is refused»
  - Input: new text that opens a code fence and never closes it, with ``` and with `~~~`; another block follows
  - Expect: both are refused, and the line also names the open fence

- T2.12 [logic] «Text that swallows the next block is refused»
  - Input: new text that ends with an unclosed `<!--`; that ends with a second hint and no content, above the next element; that holds `<!-- /bf p1 -->` while `k7m2` sits inside range `p1`
  - Expect: each is refused

- T2.13 [logic] «Text that swallows the next block is refused»
  - Input: section `### Log in` with `k7m2`, followed by the typed section `### Log out`; the new text starts with `## Log in`
  - Expect: refused, because `### Log out` would move inside `k7m2`

- T2.14 [logic] «Line endings are kept»
  - Input: CRLF source with LF text; LF source with CRLF text; CRLF source with text that mixes both
  - Expect: every line of the new block has the line ending of the source; outside bytes are unchanged

- T2.15 [logic] [security] «Line endings are kept»
  - Input: a CRLF source and LF text that make a source of exactly 5,000,000 bytes after the change to CRLF; then text that makes 5,000,001 bytes there, but fewer with LF
  - Expect: the first is written with exit 0; the second is refused

- T2.16 [e2e] «Unknown or repeated id is refused»
  - Input: `node --import "data:text/javascript,process.stdin.isTTY=true" dist/bin.js patch k7m2`, with stdin piped and left open, and a kill timeout
  - Expect: exit 1 before the timeout; empty stdout; exactly one `E-` line on stderr that names `k7m2` and says to pipe the text; the source keeps its bytes

## Paths stay in the project

- T3.1 [logic] [security] «Symlink outside the root is skipped»
  - Input: `docs/login.md`, built while it was a regular file, becomes a symlink to a file outside the root with the same content; `bf show k7m2` and `bf patch k7m2` run
  - Expect: both are refused; the target keeps its bytes, and no text of it is printed

- T3.2 [logic] «Symlink inside the root is built»
  - Input: `docs/login.md` is a symlink to `notes/login.md`; `bf show k7m2`, then `bf patch k7m2`
  - Expect: show prints the block; after the patch, `beautifact/docs/login.html` shows the new text; exit 0 for both

- T3.3 [logic] «Identify writes through an inside symlink»
  - Input: `bf patch k7m2` with `docs/login.md` as a symlink to `../notes/login.md`, and with `docs` as a symlink to `notes`
  - Expect: exit 0; `notes/login.md` holds the new block, and the link is still a symlink with the same target

- T3.4 [logic] [security] «Write through a symlink is skipped»
  - Input: `beautifact/build.log` is a symlink to a file outside the root, and `bf patch k7m2` runs
  - Expect: exit 0; the target keeps its bytes; the source and the page hold the new text; one warning line names the log

- T3.5 [logic] [security] «Symlinked tool folder is not followed»
  - Input: `beautifact/history` is a symlink to a folder outside the root, and `bf patch k7m2` runs
  - Expect: exit 0; that folder stays empty; the source and the page hold the new text; one warning line

- T3.6 [logic] [security] «Symlinked page still records ids»
  - Input: `beautifact/docs/login.html` is a symlink to a file outside the root; the new text of `k7m2` adds a child block `n1a2`
  - Expect: exit 0; the target keeps its bytes; the source holds the new text; `beautifact/ids.json` lists `n1a2`; one warning line

- T3.7 [logic] [security] «Symlinked id registry is not read»
  - Input: `beautifact/ids.json` is a symlink to a registry outside the root that lists `k7m2` with the title `Secret title`; `bf show k7m2` and `bf patch k7m2`
  - Expect: exit 1 for both, with one `E-` line that names `k7m2`; no output line holds `Secret title`; the source and the registry file keep their bytes

- T3.8 [logic] [security] «Dangling symlink in the tool directory is not followed»
  - Input: `beautifact/ids.json` is a symlink to a path that does not exist, and `bf patch k7m2` runs
  - Expect: exit 1, with one `E-` line that names `k7m2`; nothing is created at that path; the source keeps its bytes

- T3.9 [logic] [security] «Path outside the root is refused»
  - Input: `bf show ../outside.md` and `bf patch ../outside.md`, where that file exists and holds a block
  - Expect: both are refused, because the argument is an id and never a path; no text of the file is printed

## Mutation gaps

These entries may pass on the current code. They go in `tests/parser/show-and-patch-mutation-gaps.test.ts`.

- T1.11 [logic] «One block is printed»
  - Input: `bf show k7m2` on two built sources: (a) the source starts with one empty LF line, then the block `k7m2`, a blank line, and the block `n1a2`; (b) the source starts with a byte order mark directly before the hint of `k7m2`, and `n1a2` follows
  - Expect: exit 0; each output is exactly the hint line and the text of `k7m2`, with no byte order mark and no text of `n1a2`

- T1.12 [logic] [security] «Symlinked id registry is not read»
  - Input: (a) `beautifact/ids.json` is a symlink to a registry outside the root; `bf show k7m2`, then `bf patch k7m2` with a valid new block; (b) the same two commands with `beautifact/config.json` as a symlink to a config outside the root; (c) `beautifact/.lock` is a folder, and `bf patch k7m2` gets a valid new block
  - Expect: (a) and (b): each run exits 1, standard output holds exactly one `W-` line, which names the linked file, the error stream holds exactly one `E-` line, which names `k7m2`, and the source keeps its bytes; (c): exit 0, exactly one `W-` line, which names `beautifact/.lock`, and the source holds the new block

- T2.17 [logic] «One block is replaced»
  - Input: a source that starts with a byte order mark directly before the hint of `k7m2`, with `n1a2` after it; `bf patch k7m2` with a new version that has no byte order mark
  - Expect: exit 0; the source is the byte order mark, the new block, and the unchanged rest, byte for byte

- T2.18 [logic] «One block is replaced»
  - Input: `docs/login.md` holds `m4q1`, `k7m2`, a blank line, and `n1a2` as the last block, with no line ending at the end of the file; `bf patch k7m2` with a valid new version; once with LF and once with CRLF
  - Expect: exit 0; the new block keeps its final line ending, the blank line stays, and the file still ends with no line ending

- T2.19 [logic] «Text that swallows the next block is refused»
  - Input: (a) `## Login` (`bf:sec m4q1`) holds `### Log in` (`bf:req k7m2`) and then `### Log out` (`bf:req n1a2`); the new text is `## Log in`, `<!-- bf:req k7m2 -->`, `The new rule.`, `<!-- /bf k7m2 -->`; (b) `### Intro` (`bf:req m4q1`), `### Log in` (`bf:req k7m2`), and `### Log out` (`bf:req n1a2`) are siblings, each with text; the new text for `k7m2` starts with `#### Log in`
  - Expect: both are refused: exit 1, one `E-` line that names `k7m2`, and no file changes

## Assumptions

- [parser] «End of a block»: a block ends with its last line that is not blank, line ending included; blank lines after it are outside — a patch then cannot remove the space before the next block. Change it in the block range code in `src/`. Other options: include the blank lines (text without them would join two blocks).
- [parser] «End of the new text»: its final blank lines are dropped, and its last line gets the ending that the old block had, or none — agents often leave out the final line ending. Change it in the patch command in `src/`. Other options: refuse such text (fails for a detail the tool can fix).
- [parser] «Same blocks»: every other block keeps its id, type, text outside the patched block, and parent, and the patched block ends where the new text ends — otherwise a changed heading level could swallow a sibling. Change it in the patch check in `src/`. Other options: compare only the ids (misses a block that moves).
- [parser] «New child blocks»: the new text may add blocks with other ids after the first one — the spec limits only the patched id. Change it in the patch check in `src/`.
- [parser] «Id not in the registry»: it counts as unknown until a build registers it, and the error line says to run `bf build` — the spec looks an id up in the registry first. Change it in the block lookup in `src/`. Other options: search every source for it (ignores the registry).
- [parser] «Source that is a symlink to the outside»: show and patch print one error line and exit with code 1, not the warning with code 0 of identify — the block was not printed or changed, and the agent must see that. Change it in `src/cli.ts`. Other options: exit code 0 (looks like a successful patch).
- [parser] «Raw output of show»: control characters in the block are printed as they are — the spec says byte for byte. Change it in the show command in `src/`. Other options: clean them as in report lines (patching the output back would change the source).
- [parser] «Mixed line endings»: the new text gets the first line ending of the source. Change it in the patch command in `src/`. Other options: the most common one (harder to predict).

## Checked at acceptance

- «Identify skips a symlink outside the root»: this slice does not change it; the locked tests T21.1 and T21.6 cover it.
- «Export skips a symlink outside the root»: this slice does not change it; the locked test T21.2 covers it.
- «Diff skips a symlink outside the root»: this slice does not change it; the locked test T21.3 covers it.
- «Status skips a symlink outside the root»: this slice does not change it; the locked test T21.4 covers it.
- «Symlinked history is not read»: this slice does not change it; the locked tests T25.3, T30.4, T35.21, and T38.10 cover it.
- «Symlinked config is not read»: this slice does not change it; the locked test T30.3 covers it.
- «Symlinked feature owner record is not read»: this slice does not change it; the locked test T38.6 covers it.
- «Backslash path cannot skip the symlink check»: this slice does not change it; the locked tests T38.4, T38.5, and T39.7 cover it.
- «Absolute path with a dot segment is refused»: show and patch take no path; the locked tests T39.1 to T39.6 cover it.
- «Stored page source with a backslash dot segment is not checked»: this slice does not change it; the locked tests T39.8 and T39.9 cover it.
- «Absolute path inside the root is accepted»: show and patch take no path; the locked tests T17.4 and T17.5 cover it.
