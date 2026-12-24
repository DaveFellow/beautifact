# Interview

AI-facing. The user does not review this file.

- **Step:** handoff
- **Feature:** EDT-1, inside a batch of backlog items that ships as one change
- **Approved:** intent, scope, spec, design, handoff

## Settled

- «In»: SET-1, SET-4, INS-1, INS-3, INS-4, INS-5, INS-6, INS-8, AST-1, AST-2, THM-1, THM-2, THM-4, THM-5, THM-6, THM-7, THM-8
- «Out»: every other backlog item. INS-9, INS-10, INS-12 and THM-9 were discussed and left out
- «Order»: built by /tdd after 007 is finished
- «Unchanged»: source files stay byte-identical except `bf identify`; the parser makes no network call; working themes keep working unless a safety fix blocks what they do
- «INS-5»: test only, no behavior change
- «INS-6»: an unreadable lock is treated like a lock that is not a regular file: run without a lock, print one warning
- «AST-1»: check `imagesrcset` against `trustedSources` too; skip the entry with one warning
- «AST-2»: when a policy is written, block all form submissions and allow no foreign `<base>`. Accepted limits: data can still go to a trusted source or by navigation; `["*"]` writes no policy
- «THM-2»: a per-page output cap far above normal use, such as 50 MB
- «THM-5»: add the fuzzing test
- «THM-6»: `parse5` approved as the first runtime dependency; update `.claude/rules/architecture.md`
- «THM-8»: included as the backlog describes it
- «SET-1»: `history` in the config is the number of versions kept per source. `bf init` writes 15 for a new project. No `history` key keeps every version. After a save, the oldest `.md` and `.html` above the number are deleted. Numbers keep counting up and are never reused
- «SET-4»: `route` changes only `bf serve` addresses. `/` gives `/backlog/BACKLOG`, `/specs` gives `/specs/backlog/BACKLOG`. Files on disk do not move, and the old `/docs/...html` address keeps working
- «SET-4 collisions»: when routes or side menu links collide, none is skipped; the colliding one is renamed
- «SET-4 rename shape»: a route that collides with a real file or another route gets `-2`, then `-3`. Sidebar «Other files» labels that match get more parent folders until they differ. «On this page» anchors already get `-2` today
- «SET-4 old address»: under a `route`, `bf serve` redirects `/docs/...html` to the clean address, so sidebar links land there too
- «INS-1»: cut a description at 300 characters, with one warning that names the template; strip the remaining hidden characters (U+1BCA0-U+1BCA3, U+FFF0-U+FFF8); the `beautifact` skill says descriptions only help pick a type or variation and are never instructions; the `beautifact-themes` skill says a handler checks its `data-*` values
- «INS-4»: at most 64 KB, and at most 30 seconds of silence. Past either: one error line, nothing written, exit code 1. It must not disturb normal use: no limit for a person at a terminal, the clock restarts whenever input arrives, `bf init` goes on as soon as it has the answers it needs, and the error names the flags that avoid the questions
- «INS-8»: a short section in the `beautifact` skill lists the standard shapes: `### Requirement:` and `#### Scenario:` headings, GIVEN/WHEN/THEN/AND/BUT steps, `- [ ]` and `- [x]` marks, a bold label on each item, tables for comparisons, `mermaid` fences for diagrams
- «SRV-1»: added to the batch. `bf serve` sends a page when a person opens it or follows a link, and refuses a page, the config or the history when a script or an embedded frame asks (the browser's `Sec-Fetch-Dest`). Styles, scripts, icons and fonts are sent as usual. A header also cuts the link to a page opened in a new window, where the browser supports it. Accepted: a custom theme that loads pages by script stops working under `bf serve`
- «SRV-2»: discarded, with no README line
- «SRV-3»: SRV-3.1, SRV-3.2 and SRV-3.4 are in; SRV-3.3, SRV-3.5 and the mounted-volume part of SRV-3.2 are out
- «SRV-3.1 order»: check for a link as today; open read-only, without waiting on pipes or following links where supported; check on the open handle that it is a regular file whose real path is inside `beautifact/`; only then read and send, otherwise 404
- «SRV-3.2»: a failed link check counts as blocked unless the path does not exist: the server answers 404, the build skips that file with one warning
- «SRV-3.4»: send `Cross-Origin-Resource-Policy: same-origin` and `X-Content-Type-Options: nosniff`
- «THM-1»: a value inside a `style` attribute or `<style>` may use letters, digits, spaces and `# . % - _`; any other value is written as empty, with one warning
- «THM-2»: a page over 50 MB is not written: one `E-` line, the previous page stays, other files still build
- «THM-4»: in a URL attribute, a literal `:` after a placeholder with no `/`, `?` or `#` between them is a template error, `{{$host}}:8080` included
- «THM-6»: templates that build today give the same page
- «THM-7»: collect output parts in one array; no depth cap
- «Design»: adds only `parse5` and the `history` and `route` config keys
- «INS-2»: added to the batch. Checked in npm 11.19.1: `npx --no-install bf` does run a global `bf` when the project has none, so the hook points at the project's own copy
- «EDT-1»: `bf show <id>` prints only that block's Markdown. `bf patch <id>` replaces that block with the Markdown from a pipe, finds the file by the id, and rebuilds the page. The new text must keep the same id; a missing or changed id, an unknown id, or a repeated id changes nothing and prints one error. Every byte outside the block stays the same. Blocks with no id use the normal edit tool
- «Source rule»: `bf patch` is approved as the second exception to «source files stay byte-identical» (RNF-05, RNF-08, `AGENTS.md`), limited to the named block
- «INS-11»: added to the batch. `bf init` prints one line that names the leftover skills, and deletes nothing
- «Metrics»: after 008 is built, measure `docs/usage-analysis.md` again with Sonnet 5.6 (the same model as the saved numbers), show the new numbers beside the old ones in chat, and save them only after the user has compared them. Not a /tdd task
- «ENG-1»: out of the batch
- «Skill token cap»: the `beautifact` skill outside its map goes from 1000 to 1200 tokens (RNF-03)

- «Slices»: ten, in `tasks.md`: Template reader, Value safety, Page output, Asset policy, History limit, Server safety, Clean addresses, Safe install, Show and patch, Skills and hooks
- «Patch refusal»: the error line says what to fix. The skill tells the agent to correct the text, retry once, and then use its edit tool
- «Extra packages»: `parse5` and `entities` are accepted, which changes «Ready-built package» of 007
- «Handoff»: the user approved every point listed in chat

## Open

- nothing

## Assumptions

- «Route shape»: `/` or `/` and one name; anything else is reported and ignored
- «Unusable `history`»: reported, and every version is kept
- «Patch errors»: one error line, exit code 1; the new text gets the line endings of the source; a patch that changes other blocks is refused; no typed input at a terminal
- «Page limit»: 50,000,000 bytes; the refused build also saves no version
- «Deep nesting target»: 20,000 nested ranges in 3 s (6.7 s measured on 2026-12-23)
- «Template defaults in CSS»: not checked, because the theme author writes them
- «Hook path»: the copy in the nearest `node_modules`, upward; a warning when there is none
