# Design

## What to check

- D1–D4, D6 and D7 match the earlier choices. D5 and D2 changed with slice 2.
- D5 changed: ids are optional, and `bf identify` is the one command that edits a source.
- Paths and hook matchers live here. The capability specs name the behavior.
- The Security section is covered by «Offline build» in `specs/parser/spec.md`.
- D8 and D9 are new, from the slice 3 review on 2026-11-16. Security gained five lines for slices 3 and 4.

## Context

See `proposal.md` for why. The stack, layers, dependency policy, and security baseline are fixed by `CLAUDE.md` and `.claude/rules/`. This file records decisions only. There is no design file.

## Goals / Non-Goals

**Goals:**

- One offline parser. Source bytes never change.
- Pages, ids, history, and the log live in the tool directory.
- Claude Code and Cursor both get the generated skill, the line, and the hook.

**Non-Goals:**

- Section 8 UI, a design server, and screenshots.
- A component framework that replaces the element the parser wrote.

## Decisions

- [x] D1 ✅ «Stack»
  - 📌 **Decision:** Node, TypeScript, npm, Vitest. `npm test` runs the suite. The short run is `npx vitest run --reporter=dot`.
  - ❌ **Rejected:** `node:test` alone, and Bun as the only runtime.
  - 💡 **Why:** the later page tests need a DOM the same runner can load.
- [x] D2 ✅ «Directories»
  - 📌 **Decision:** source is `src/`. Tests are `tests/`. The tool directory is `beautifact/`. Config is `beautifact/config.json`. Ids are `beautifact/ids.json`. A feature file is `beautifact/features/<name>.feature`, where `<name>` is the source path without `.md`, folders joined by a dash. History is `beautifact/history/`. The log is `beautifact/build.log`. The owner of each feature file is recorded in `beautifact/feature-sources.json`. A page is `beautifact/docs/<source folders>/<name>.html`, the source's `.md` replaced by `.html`.
  - ❌ **Rejected:** library source inside `beautifact/`.
  - 💡 **Why:** that directory is what the tool owns when it runs.
- [x] D3 ✅ «Commands»
  - 📌 **Decision:** the command is `bf`. The verbs are `init`, `build`, `identify`, `watch`, `status`, `legend`, `index`, `diff`, `export`, and `hook`. `watch add <glob>` adds a watch pattern to the config. `diff` takes its version only as `--from <version>`. With no `--from`, `diff` compares with the version before the latest one when the source equals the latest; with the latest when the source differs from it; and with the only version when just one exists. An unknown verb prints the usage line and exits 1. A line that comes with exit code 1 goes to the error stream, and every other line goes to the standard output.
  - ❌ **Rejected:** a second prefix.
  - 💡 **Why:** `specs.md` names `bf`.
- [x] D4 ✅ «Hooks»
  - 📌 **Decision:** Claude Code runs `npx --no-install bf hook` after `Write`, `Edit`, and `MultiEdit`. Cursor runs it after `Write`, `StrReplace`, and `Edit`, and on `afterFileEdit`. The installed command is `npx --no-install bf hook` in both: `npx` finds a project install, and `--no-install` stops it from downloading an unrelated package named `bf`. Known limit, not confirmed against npm: in a project with no `bf` installed, `npx` may still run a global `bf`, and an unrelated one would then get the hook input. Install beautifact in the project. See `BACKLOG.md`. `bf hook` reads the tool call from stdin and exits 0. It prints nothing, except the short practice prompt of D6, which the parent passes to a subagent.
  - ❌ **Rejected:** sending lint output back to the parent agent.
  - 💡 **Why:** structural issues go to the person and to `beautifact/build.log`.
- [x] D5 ✅ «Ids»
  - 📌 **Decision:** the agent hints every block with a type and no id. It writes an id only on a block it cites, and uses the same id in the citation. `bf identify` gives every other typed block a free random id, registers all ids in `ids.json`, and prints one `wrote:` line per change. `bf build` and lint never edit the source. The first use of an id wins. A duplicate is replaced only in the page, remembered in `ids.json`, and reused for that same duplicate. A block with no id gets no `id` attribute. An id is retired only when it is the own id of no block in any watched file, and a retired id is never issued again. A citation never keeps an id alive.
  - ❌ **Rejected:** an id on every block from the agent, and matching a block by its title.
  - 💡 **Why:** an id costs tokens only where something cites it. A title edit must keep the id. `bf identify` is the one command allowed to edit a source, and only inside hints.
- [x] D6 ✅ «Practice fix»
  - 📌 **Decision:** one prompt, after the whole file is parsed, lists only the failing blocks. A small model rewrites that delta. The parent receives the result. The page is still written. Slice 2 reports and logs the lines; slice 3 delivers the prompt.
  - ❌ **Rejected:** stopping the user, and sending the HTML to the parent.
  - 💡 **Why:** practice warnings are not structural failures.
- [x] D7 🆕 «Later UI folder»
  - 📌 **Decision:** shared CSS and JS for the later phase live in `src/ui/`. Pages link to them with relative URLs. No server.
  - ❌ **Rejected:** a component framework that renders its own card in place of the parser's element.
  - 💡 **Why:** the parser writes `data-on`, `data-call`, `data-part`, and `data-fn`. The script only adds the function body.
- [ ] D8 🆕 «Watcher»
  - 📌 **Decision:** `bf watch` uses Node's built-in `fs.watch`. It ignores `beautifact/`.
  - ❌ **Rejected:** a file-watching package.
  - 💡 **Why:** no such package is in the allowed dependencies, and a watch list is a handful of files.
- [ ] D9 🆕 «Files init writes»
  - 📌 **Decision:** `bf init` writes `beautifact/config.json`, one skill file per tool, the one line in each tool's always-loaded file, and the hook and deny entries in each tool's settings file. Nothing else. The files are `beautifact/config.json`, `.claude/skills/beautifact/SKILL.md`, `.cursor/skills/beautifact/SKILL.md`, `CLAUDE.md`, `AGENTS.md`, `.claude/settings.json`, `.cursor/hooks.json`, and `.cursorignore`, which is Cursor's read guard.
  - ❌ **Rejected:** init that writes only under `beautifact/` and prints what to paste.
  - 💡 **Why:** the install is the product. The paths were set with the slice 4 test plan.
- [ ] D10 🆕 «Linux and Windows checks»
  - 📌 **Decision:** the tests run on both. A scenario whose behavior differs has separate Linux and Windows lines. A test whose setup Windows cannot create is skipped there. Linux keeps every check.
  - ❌ **Rejected:** running the tests on Linux only, through WSL.
  - 💡 **Why:** the user develops on Windows. Behavior that is skipped there is marked not verified, not assumed to work.
- [ ] D11 🆕 «Spec Kit name»
  - 📌 **Decision:** the framework is written `speckit`, in `--framework` and in `beautifact/config.json`.
  - ❌ **Rejected:** `spec-kit`, a second spelling to accept.
  - 💡 **Why:** one word, like `openspec`, and the code has used it since slice 2. Approved with the slice 4 test plan.

## Security

- **Untrusted input:** Markdown, SVG, and Mermaid are copied as escaped text, never as live markup. The parser does not fetch a URL found there and does not evaluate script. Components sanitize what they render in the later UI phase.
- **Writes:** the tool writes only under `beautifact/`, except `bf identify`, which edits hints in the source, and `bf init`, which writes the files of D9. A source path outside the project root is refused. A backslash counts as a folder separator in that check, and a path that keeps a `.` or `..` segment is refused, absolute paths too. A refused watched file is a warning (exit 0); a refused path the person names is an error (exit 1).
- **Init:** it adds to an existing file and never replaces what the file holds. The two `SKILL.md` files are the exception: beautifact owns them and rewrites them whole on every run, so a hand edit there is lost. Config text copied into them is cleaned as prompt content is, because the agent loads them. A type tag that is not allowed shows as `div` there. The skill always lists all three practice sentence shapes, even when `config.practice` turns a check off. See `BACKLOG.md`. Known limit: type, mod, variant, and field names are not limited to a name's shape, so ordinary text in them reaches the skill. See `BACKLOG.md`. It writes no file outside D9 and never writes through a symlink. The library exports `init`, the function behind `bf init`, and its `InitOptions` type. A target it cannot safely add to is left unchanged with one warning line, and the other files are written: one that is not a regular file, is over 5 MB, is JSON that is broken or not UTF-8, or holds another kind of value where the entry goes. A file with more than one hard link is such a target, because writing it also changes the file under its other name. An existing `beautifact/config.json` that cannot be used is different: init prints its one config line, writes nothing, and exits with code 0. A question that gets no usable answer, as when piped input ends, also stops init with one line, nothing written, and exit code 0. Known limits: init checks a target before it writes, so a local process that swaps the file in between is not covered; piped answers are read with no size limit or time limit, because they come from the person who runs init; init does not read an edited JSON file back before writing it, so a fault in the insert step would not be caught there, and the tests are what guard it. See `BACKLOG.md`.
- **Installed hook command:** the command init writes into `.claude/settings.json` and `.cursor/hooks.json` is `npx --no-install bf hook`. It must never download a package from the registry and run it. Without `--no-install`, an unrelated package named `bf` could run on every agent write.
- **Hook input:** `bf hook` treats its input as untrusted. Input that is empty, malformed, or names a path outside the root builds nothing and exits 0. The input has no size limit, because it comes from the user's own agent tool.
- **Prompt content:** source text in the practice prompt is quoted as data and cleaned as a report line is. Tag characters `U+E0000` to `U+E007F` and `U+2060` to `U+2064` are removed too. So are these invisible characters: the variation selectors `U+FE00` to `U+FE0F` and `U+E0100` to `U+E01EF`, and `U+00AD`, `U+034F`, `U+115F`, `U+1160`, `U+180E`, `U+2065`, `U+206A` to `U+206F`, `U+3164`, and `U+FFF9` to `U+FFFB`. Known limit: the quoted block text has no size cap, because a cap would hand the subagent cut-off text. A block id stands outside the quotes only when it has the shape `bf identify` generates: one lowercase letter, then three lowercase letters or digits. Any other block is named by its hint line, as `line <n>`.
- **Watcher:** it ignores `beautifact/`, follows the symlink rule of build, and rebuilds a file once per burst of writes.
- **Same time:** rebuilds that run together lose no id, history version, or log line. Build and identify take turns through `beautifact/.lock`. A command waits for its turn and does not give up, so the build always runs. The 1 s hook cap applies when no other `bf` command is running. Only one waiter at a time breaks a stale lock: one whose process is gone or that is too old. If `beautifact/.lock` itself is a symlink, the command runs without a lock, so commands that run together can then lose an id, a history version, or a log line. A `beautifact/.lock` or `beautifact/.lock.break` that is not a regular file, such as a folder or a pipe, is never read or waited on: the command runs without a lock and prints one warning line. A command deletes `beautifact/.lock` only while the file still holds its own process id. Known limit: when the lock cannot be created for lack of permission, or on a read-only disk, the command also runs without a lock. Second known limit: a regular `beautifact/.lock` that cannot be read, for lack of read permission or because it is too large to load, is never treated as stale, so every command, the hook included, waits until someone deletes the file. See `BACKLOG.md`. A waiter checks the lock is stale again after taking `beautifact/.lock.break`, before deleting it, and a test fails without that check. That test pauses between the two checks through `onLockBreak`, an optional field of the exported `BuildOptions`. It exists for tests only, carries no promise to library users, and no `bf` command can set it. A second such field, `onStaleCheck`, pauses inside that stale check, after it reads the lock and before it looks at the holder's process, under the same rules. A lock that Windows denies for a moment, as while it is being deleted, is retried for up to 500 ms before the command runs without a lock.
- **Symlinks:** every command that reads a source (build, identify, diff, export, status) reads a symlinked source only when its real path is inside the project root; otherwise it is skipped with one warning line. The tool never writes through a symlink under `beautifact/`, whether the file or a folder on its path is the link, and dangling links included; that write is skipped with a warning and the other writes go on. A Windows directory junction counts as a symlink, for `bf init` targets too. No test creates a junction; see `BACKLOG.md`. Reads under `beautifact/` follow the same rule: a symlinked `ids.json` or `feature-sources.json` counts as empty, a symlinked `config.json` as absent, and a symlinked pages folder is not walked. Identify writes ids into the real file of an inside link. Exit code 0.
- **Hostile Markdown:** a 100,000-character line of any content, or a 100,000-character source of any lines, builds within 500 ms, so a source cannot hang the hook. List nesting stops at 32 levels. No source content makes a build fail.
- **Report lines:** control characters, terminal escape sequences, bidi controls, and line separators from a source or path are removed before a line is printed, logged, or exported, so a source cannot fake or hide output.
- **Status:** a page whose stored source path resolves outside the root, or that has none, or that has no source hash, is skipped with a warning and its source never read and its path never checked for existence. A page file that is or sits under a symlink is not read.
- **Links:** a link target that starts with `//` renders as plain text, so a page opened from disk opens no network share.
- **Config:** a type or child tag must be a valid element name and never script, style, iframe, object, or embed. An invalid tag is reported, and its blocks render as a plain `div`. The page is still written.
- **Bad input:** no content of a source, page, `ids.json`, or `config.json` makes a command throw or exit non-zero. A bad file gets one line and the rest go on. Sources that are not regular files or exceed 5 MB are skipped. A malformed `ids.json` counts as empty and is left untouched. `feature-sources.json` counts as empty when it is linked, over 5 MB, malformed, or not an object of strings, with one warning. A history version over 5 MB is skipped with one warning. An absent, malformed, or linked `config.json` gives one warning and nothing is written.
- **No secrets:** the tool reads no credentials and sends nothing.
- **Covered by:** `parser` › «Offline build», «Paths stay in the project», «Build writes a page», «Clean report lines», «Bad input never stops a command»; `agent` › «Silent hook», «Practice fix prompt», «File watcher», «Rebuilds at the same time»; `wizard` › «Detect framework».

## Risks / Trade-offs

- [A shell write skips the agent hook] → `bf watch` rebuilds it, or `bf status` flags it.
- [Practice rewrite can touch more than the failing lines] → the prompt lists only those blocks, and a retry stays inside that delta.
- [The 1 s hook cap depends on the machine] → it is checked by hand at acceptance on `specs.md`. The automated test proves an unwatched write reads no source.
- [Token caps are estimates] → the hint, legend, skill, and line caps are estimated once at acceptance (characters ÷ 4) on the reference spec, which is `specs.md`, not in the automated tests.

## Migration Plan

There is no installed product to migrate. Slice 1 creates the toolchain. Slice 2 adds the parser. Slice 3 adds the rebuild on write. Slice 4 adds the project install. Rollback is deleting `src/` and `beautifact/` output from that slice.

## Open Questions

(none yet)

## Summary

- [x] D1–D6
- [x] D7 «Later UI folder»
