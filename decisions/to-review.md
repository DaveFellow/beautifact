# Choices to review

## What to check

- R3 and R4 change or skip earlier locked tests.
- R6 is a likely fix for lost ids. It is not confirmed.
- R9 and R10 leave security limits open.
- R24 leaves a hang in place. Check this one first.
- R32 rewrites six locked tests from change 001.

These were taken on your standing approval, or when you asked me to decide. To change one, name its id, such as "change R9".

## Slice 4 · Project install

- [ ] R1 🧭 «Windows and Linux checks»
  - 📌 **Decision:** Windows skips 8 earlier tests whose setup it cannot create. Linux keeps every check. See `design.md` D10.
  - 💡 **Why:** you chose to split the acceptance criteria. Skipped behavior is marked not verified on Windows.
- [ ] R2 🧭 «Two per-platform values»
  - 📌 **Decision:** `T25.1` expects `\` separators on Windows. `001-S03-T5.14` holds another running process id there.
- [ ] R3 🧭 «Test lock record»
  - 📌 **Decision:** the record was reset once for the 8 edited test files.
- [ ] R4 🧭 «Later test edits»
  - 📌 **Decision:** `001-S04-T1.3`, the hook entry tests, and `001-S04-T9.1` changed after the tests were first locked, then locked again.
- [ ] R5 🧭 «Spec Kit name»
  - 📌 **Decision:** `speckit`. See `design.md` D11.
- [ ] R6 🧭 «Lost ids on Windows»
  - 📌 **Decision:** fixed during implementation in `src/lock.ts`, with a 500 ms retry when Windows denies the lock.
  - 💡 **Why:** it was found by reading the code. No test targets either cause.
- [ ] R7 🔒 «Hook command»
  - 📌 **Decision:** `npx --no-install bf hook`. You chose `npx`; I added `--no-install`.
  - 💡 **Why:** plain `npx` can download an unrelated package named `bf` and run it.
- [ ] R8 🧭 «Skill description»
  - 📌 **Decision:** the value is in double quotes, so the skill header is valid YAML. Not tried in Claude Code or Cursor.
- [ ] R9 🔒 «Names in the skill file»
  - 📌 **Decision:** names from the config are not limited to a name's shape. Recorded in `BACKLOG.md`.
  - ❌ **Rejected:** limiting them now.
- [ ] R10 🔒 «Other audit hardening»
  - 📌 **Decision:** not done now: the check-then-write race, a few more invisible characters, and re-reading an edited settings file as JSON before it is written. Hard links moved to R12.
  - 💡 **Why:** the audits rated neither as exploitable by a cloned project alone.
- [ ] R11 🔒 «Targets init cannot add to»
  - 📌 **Decision:** added a scenario and tests. Such a file stays unchanged, with one warning line.
  - 💡 **Why:** a settings file left unchanged also misses the read guard. The warning line is the only sign.

- [ ] R12 🔒 «Hard-linked targets»
  - 📌 **Decision:** init leaves a file with more than one hard link unchanged, with one warning line.
  - 💡 **Why:** writing it also changes a file that may be outside the project.
  - ❌ **Rejected:** writing it anyway.
- [ ] R13 🧭 «Unusable existing config»
  - 📌 **Decision:** init writes nothing and prints the config error line. This is what the code already did.
  - ❌ **Rejected:** writing the other files from default choices, which would not match your config.
- [ ] R14 🔒 «Invalid tag in the skill»
  - 📌 **Decision:** the skill shows `div` for it. Names stay as in R9.
  - ❌ **Rejected:** listing tags under the known limit.

- [ ] R15 🧭 «Test hook in the public API»
  - 📌 **Decision:** `onLockBreak` stays an optional field of `BuildOptions`, written in `design.md` as test-only.
  - 💡 **Why:** it is already built and tested, and no `bf` command can set it.
  - ❌ **Rejected:** hiding it from the exported types, which changes code and a locked test.

- [ ] R16 🧭 «Hint rule wording»
  - 📌 **Decision:** the two existing hint-rule lines in the skill are now an assumption, and `001-S04-T13.4` checks them word for word.
  - 💡 **Why:** without a check, the skill could lose the hint rule and every test would still pass.
  - ❌ **Rejected:** checking only that some hint rule is there.

- [ ] R17 🧭 «Second test pause point in the lock»
  - 📌 **Decision:** the engine queued `001-S04-T15.3`, which needs a second test-only pause point inside the stale check. I let it go ahead.
  - 💡 **Why:** it checks that a running holder's lock is not deleted, so no id or history version is lost.
  - ❌ **Rejected:** leaving the re-read of the lock with no test.

- [ ] R18 🔒 «Write race and piped answers»
  - 📌 **Decision:** both are written in `design.md` as known limits and added to `BACKLOG.md`. No code changed.
  - 💡 **Why:** the race needs a local process already able to write in the project. The piped input comes from you.
  - ❌ **Rejected:** safer writes and a stdin cap now, which reopens the code and the test loop.
- [ ] R19 🧭 «No usable answer»
  - 📌 **Decision:** `design.md` now says init stops and writes nothing, as the code already does.

- [ ] R20 🔒 «Global `bf` in the hook»
  - 📌 **Decision:** written in `design.md` as a known limit and added to `BACKLOG.md`. The hook command stays `npx --no-install bf hook`, which you chose.
  - 💡 **Why:** not confirmed against npm. If it is true, an unrelated global `bf` would receive what the agent writes, in a project without beautifact installed.
  - ❌ **Rejected:** pointing the hook at the project's own copy now, which changes your choice of `npx`, a locked test, and the code.

- [ ] R21 🔒 «Edited settings are not read back»
  - 📌 **Decision:** written in `design.md` as a known limit. It is already in `BACKLOG.md`. No code changed.
  - 💡 **Why:** no insert fault is known. If one appeared, init could write a settings file without the read guard and still report success.
  - ❌ **Rejected:** adding the check now. It is small, but no test can reach it and it reopens the code and test loop.

- [ ] R22 🧭 «`init` in the library»
  - 📌 **Decision:** `init` and `InitOptions` stay exported from the library, and `design.md` now says so. No code changed.
  - 💡 **Why:** it is already built, and removing a public function later is the harder change, so check this one.
  - ❌ **Rejected:** keeping `init` internal, which changes code and may break locked tests.

- [ ] R23 🔒 «Windows junctions»
  - 📌 **Decision:** `design.md` now says a junction counts as a symlink. Added a test to `BACKLOG.md`. No code changed.
  - 💡 **Why:** Node on this machine reports a junction as a symbolic link. `bf init` itself was not run against one.
  - ❌ **Rejected:** adding the scenario and test now, which reopens the code and test loop.

- [ ] R24 🔒 «Unreadable lock hangs every command»
  - 📌 **Decision:** written in `design.md` as a known limit and added to `BACKLOG.md`. No code changed.
  - 💡 **Why:** it needs a lock file you cannot read, for example one left by another user. The security audit found it by reading the code; it was not run.
  - ⚠️ **Risk:** until the file `beautifact/.lock` is deleted, every command and the hook wait forever.
  - ❌ **Rejected:** fixing it now, which reopens the locked tests and the code loop.

- [ ] R25 🔒 «Hook command rule»
  - 📌 **Decision:** `design.md` Security now says the installed hook command never downloads a package. No code or test changed.
  - 💡 **Why:** the code and a test pin `npx --no-install bf hook`, but nothing said why.
  - ❌ **Rejected:** leaving it unwritten, so a later edit could drop `--no-install`.

- [ ] R26 🧭 «Practice sentences in the skill»
  - 📌 **Decision:** the skill always lists all three. Written in `design.md` and `BACKLOG.md`. No code changed.
  - 💡 **Why:** a turned-off check only means the agent is told one rule nobody checks.
  - ❌ **Rejected:** following `config.practice` now, which reopens the tests and code.

## Change 002 · Slice 1 · Gherkin shape

- [ ] R27 🧭 «Delivers line separator» ↩️ easy to undo
  - 📌 **Decision:** in `openspec/changes/002-drop-ac-cardinality/tasks.md`, the **Delivers** line now separates capabilities with `;`: `hints` › «Gherkin fields»; `parser` › «Auto-fix», «Feature export».
  - 💡 **Why:** the engine reads each `;` part as one capability. With commas, it looked for «Auto-fix» and «Feature export» in `hints`. Both are in `parser`. The scope is unchanged. Change 001 used the same `;` form.
  - ❌ **Rejected:** copying the two requirements into the `hints` spec (they are parser behavior, and would duplicate scenarios). Changing how the engine reads the line (that is code, outside a spec fix).
- [ ] R28 🧭 «Scenario name says the opposite» ↩️ easy to undo
  - 📌 **Decision:** the scenario keeps the name «Missing When or Then is reported» in this change. Its THEN, which says the shape is not reported, is the promise.
  - 📌 **Decision:** written as known limit K1 in `openspec/changes/002-drop-ac-cardinality/design.md`, and as `PAR-4` in `BACKLOG.md`: rename it in `openspec/specs/hints/spec.md` after the archive.
  - 💡 **Why:** I tried the rename. `openspec validate` then reports an error: a MODIFIED requirement must keep every scenario name of the main spec, and archive refuses to drop one.
  - 💡 **Why:** the plan entries T1.2, T4.3, and T4.4 keep the old name too, so they still match the scenario. No test plan or test changed.
  - ❌ **Rejected:** renaming it now (validation error, archive refuses). Merging it into «Missing When is not reported» and «Missing Then is not reported» (drops a scenario). Editing the main spec now (it changes only when the change is archived).

## Change 002 · Slice 1 · Gherkin shape

- [ ] R29 ⚠️ «spec issue settled without asking»
  - 📌 **Decision:** spec issue settled without asking: coverage: [hard] `hints` has no requirement «Auto-fix»
  - 💡 **Why:** taken by the agents without asking; hard to undo later, so check it.

- [ ] R30 ⚠️ «spec issue settled without asking»
  - 📌 **Decision:** spec issue settled without asking: coverage: [hard] `hints` has no requirement «Feature export»
  - 💡 **Why:** taken by the agents without asking; hard to undo later, so check it.

- [ ] R31 ⚠️ «test corrected by the test-arbiter»
  - 📌 **Decision:** test corrected by the test-arbiter: Change 002 `hints` «Gherkin fields» says "The build SHALL NOT report an error for the block's Gherkin shape, including a missing When, a missing Then", and `parser` «Auto-fix» says lint "SHALL NOT check a fields block for its Gherkin shape". `design.md` D2 removes the shape report, and `proposal.md` Impact approves changing these locked tests.
  - 💡 **Why:** taken by the agents without asking; hard to undo later, so check it.

## Change 003 · Slice 1 · Open tags and live diagrams

- [ ] R32 🧭 «Six locked tests from change 001 are rewritten» ⚠️ hard to undo
  - 📌 **Decision:** the slice 1 red round rewrites only T4.6, T4.8, T18.1, T18.2, T18.3, and T35.36 from change 001, slice 2. Each keeps its legacy id.
  - 📌 **Decision:** their corrected entries replace the old ones in `openspec/changes/archive/2026-12-12-001-beautifact-v1/test-plans/slice-02-parser.md`. Written as D10 in `openspec/changes/003-open-design-systems/design.md`.
  - 💡 **Why:** `proposal.md` approves changing these tests, but red can rewrite a test only from a plan entry, and the slice 1 plan has none for them.
  - ❌ **Rejected:** new ids in the slice 1 plan, which leaves the six old tests failing. Deleting the six tests, which drops checks that still apply.
- [ ] R33 🧭 «Legacy entries cite this change's scenarios» ↩️ easy to undo
  - 📌 **Decision:** T4.6, T4.8, and T35.36 cite «SVG renders live». T18.1 and T18.3 cite «Any matching tag is accepted». T4.7 cites «Mermaid source is handed to Mermaid», with no test change. Written as D11 in `design.md`.
  - 📌 **Decision:** the coverage check is not changed. It reads only the slice 1 plan, and each name above is a scenario slice 1 delivers. The gap is `ENG-1` in `BACKLOG.md`.
  - 💡 **Why:** the old names, «Diagram source is copied» and «Diagram script stays text», left with the removed requirement «Diagram source».
  - ❌ **Rejected:** a map from legacy ids inside the coverage check, which is engine code with nothing to map today. Keeping the old names, which point at nothing.
- [ ] R34 🔒 «Markdown inside a `script` or `style` tag» ↩️ easy to undo
  - 📌 **Decision:** a type or child tag of `script` or `style` holds the block's rendered Markdown as its body, as is. The browser reads it as script or CSS. Written in `design.md` Security. No code or test changed.
  - 📌 **Decision:** `.claude/rules/security.md` was not edited. This step may edit only planning text, so the matching line is in `design.md` Security.
  - 💡 **Why:** you approved any tag in D1, and the config chooses the tag, as it chooses the live SVG in a diagram block.
  - 💡 **Why:** a restrictive `trustedSources` still allows inline script (D8). It limits only where that script loads files from.
  - ❌ **Rejected:** a `script` or `style` tag that renders no Markdown body, only its attributes and parts. It adds a limit you asked not to have, and changes code.
- [ ] R35 🔒 «Where the live SVG starts and ends» ↩️ easy to undo
  - 📌 **Decision:** the live SVG is the whole HTML block from the `<svg` line through the first `</svg>` line, with other HTML on those lines. Only `<svg` followed by a space, `>`, `/`, or the line end starts it.
  - 📌 **Decision:** when a hint line or the end of the file comes first, the `<svg` line is ordinary raw HTML and stays escaped.
  - 📌 **Decision:** written in `design.md` D2 and Security, and as a new requirement «Live SVG bounds» in the `hints` spec, delivered by slice 1. Its scenarios are «Only an svg element renders live» and «Unclosed SVG stays text». Tasks 1.6 and 1.7 in `tasks.md` cover the code and `specs.md` RF-09.
  - 💡 **Why:** a separate requirement keeps «Live diagram» short, as `openspec validate --strict` asks.
  - 💡 **Why:** today `<svg-chart>` starts a live block, and an unclosed SVG makes every later block live HTML.
  - ❌ **Rejected:** an unclosed SVG that stays live up to the end of the file. Wording only, with no scenario, which leaves the code change untested.
- [ ] R36 🧭 «Acceptance criterion for the live SVG bounds» ↩️ easy to undo
  - 📌 **Decision:** `specs.md` has a new entry, CA-56 «Live SVG bounds» (RF-09). It covers both scenarios of the `hints` requirement «Live SVG bounds».
  - 📌 **Decision:** `<svg-chart onclick="go()"></svg-chart>` and an unclosed `<svg onclick="go()">` both stay text. After the unclosed one, the next hinted block renders on its own.
  - 💡 **Why:** CA-21 covered only the live case, so the two escaped cases had no acceptance check.
  - ❌ **Rejected:** widening CA-21, which mixes the live case with the escaped ones. Two separate entries, which repeat one GIVEN shape twice.
- [ ] R37 🔒 «Live SVG search stays linear» ↩️ easy to undo
  - 📌 **Decision:** `design.md` Security now says the search from a `<svg` line to `</svg>` or a hint line runs in one pass over the file. A 5 MB source cannot stall the build. No code or test changed.
  - 💡 **Why:** earlier slices kept every scan over untrusted Markdown linear (RNF-07). Nothing said the new search must too.
  - ❌ **Rejected:** a new timing scenario, which widens the slice. The existing large-source checks already bound the build time.
- [ ] R38 🔒 «Unbalanced live SVG changes later blocks» ↩️ easy to undo
  - 📌 **Decision:** accepted, and written in `design.md` Security. An unclosed `<g>` or `<script>` in a live SVG can make the browser nest, or run, the escaped blocks after it.
  - 📌 **Decision:** the D2 promise covers the source text only. Later blocks are still written escaped.
  - 💡 **Why:** the diagram author can already run script in the page, so this adds no new power. The parser does not balance or check live markup (D2).
  - ❌ **Rejected:** balancing or sanitizing the live SVG, which is the check you asked not to have and changes code.
- [ ] R39 🧭 «Raw HTML ends at a hint line» ↩️ easy to undo
  - 📌 **Decision:** ordinary raw HTML ends at a blank line or at a hint line, whichever comes first. A hint line right after it starts its own block.
  - 📌 **Decision:** written in `design.md` D2 and in the `hints` requirement «Live SVG bounds». Task 1.8 makes `readHtml` stop before a hint line. Task 1.9 updates `specs.md` RF-09.
  - 💡 **Why:** today an unclosed `<svg` line takes the next hint and its block into the escaped HTML, so «Unclosed SVG stays text» fails.
  - 💡 **Why:** RF-08 already says a hint on its own line is a hint. Only a hint in a code fence, in inline code, or inside a line is plain text.
  - ❌ **Rejected:** stopping at a hint line only after an unclosed `<svg` line. It gives raw HTML two different ends for no reason.
- [ ] R40 🔒 «Code fence inside a live SVG» ↩️ easy to undo
  - 📌 **Decision:** every line from the `<svg` line through the first `</svg>` line is written live, code fence lines included. Written in `design.md` D2 and Security, and in «Live SVG bounds». No code or test changed.
  - 📌 **Decision:** a hint line before that `</svg>` line keeps the `<svg` line escaped, even when it sits inside a code fence.
  - 💡 **Why:** the diagram author can already run script in the page, so a live fence adds no new power.
  - 💡 **Why:** RF-09 said "a code fence ... stays escaped text", which could be read the other way.
  - ❌ **Rejected:** escaping a fence inside a live SVG, which cuts the SVG into pieces and changes code.
- [ ] R41 🔒 «Mermaid `securityLevel`» ↩️ easy to undo
  - 📌 **Decision:** the parser does not set Mermaid's `securityLevel`. The Mermaid asset you configure in slice 2 owns that choice. Written in `design.md` Security. No code or test changed.
  - 💡 **Why:** each library handles its own safety (D1, D2). Mermaid's default level, `strict`, keeps click callbacks and HTML labels from running script.
  - ❌ **Rejected:** writing a Mermaid setting into each page, which ties the parser to one library and limits your own setup.
- [ ] R42 🧭 «Hint line right after an unclosed SVG» ↩️ easy to undo
  - 📌 **Decision:** the `hints` requirement «Live SVG bounds» has a new scenario, «Hint line right after an unclosed SVG». It pins task 1.8.
  - 📌 **Decision:** `<svg onclick="go()">` in block `d3k8` is followed at once by `<!-- bf:sec x8r5 -->`, with no blank line. Block `x8r5` is a `section` outside `d3k8`, and the page has no `svg` element.
  - 💡 **Why:** the test plan had no entry for task 1.8. A scenario makes the coverage check send the planner back for one. This step may not edit the test plan.
  - ❌ **Rejected:** rewording «Unclosed SVG stays text» to say "no blank line". Its locked tests T5.3 and T5.5 use a blank line, so they would no longer match it.
- [ ] R43 🔒 «`script` or `style` tag missing from `security.md`» ↩️ easy to undo
  - 📌 **Decision:** `design.md` Security no longer says `security.md` records the whole model. It names the missing third path as a known limit, and says the auditor treats it as approved.
  - 📌 **Decision:** `.claude/rules/security.md` is still not edited. `RUL-1` in `BACKLOG.md` holds the one-line edit.
  - 💡 **Why:** this step may edit only planning text, as R34 already found. The false claim in `design.md` was the part it could fix.
  - ❌ **Rejected:** editing `security.md` here, which breaks this step's limits. Leaving `design.md` as it was, so later audits flag the path again.
- [ ] R44 🔒 «Nested hint inside a live SVG» ↩️ easy to undo
  - 📌 **Decision:** only a hint line at the SVG's own level ends the search for `</svg>`. It is a line of the same container, a hint on its own, with at most 3 leading spaces.
  - 📌 **Decision:** a hint in a list item, or indented 4 or more spaces, is nested. Before `</svg>`, it is written live with the SVG. Written in `design.md` D2 and Security, and in «Live SVG bounds».
  - 💡 **Why:** the diagram author can already run script in the page, so a nested hint adds no new power. The code already reads hints this way.
  - ❌ **Rejected:** ending the search at a nested hint too, which changes code. A nested hint belongs to its list item, not to the container that holds the SVG.
- [ ] R45 🧭 «Hint line in a fence inside raw HTML» ↩️ easy to undo
  - 📌 **Decision:** a hint line inside a code fence within ordinary raw HTML stays text (RF-08) and does not end the block. This is what the code already does.
  - 📌 **Decision:** written in `design.md` D2 and in the `hints` requirement «Live SVG bounds». Task 1.10 in `tasks.md` adds the same sentence to `specs.md` RF-09.
  - 📌 **Decision:** a new scenario, «Hint line in a fence inside raw HTML stays text», pins it. Lines `<div>`, `~~~`, `<!-- bf:sec x8r5 -->`, `Users sign in with email.`, `~~~`, `</div>` give no block `x8r5`.
  - 💡 **Why:** RF-09 said raw HTML ends at any hint line, and RF-08 said a hint in a fence is text. Nothing said which one wins.
  - 💡 **Why:** the scenario makes the coverage check send the planner back for an entry. This step may not edit the test plan.
  - ❌ **Rejected:** letting the hint line end the raw HTML, which changes code and lets a fence split a block. Wording only, with no scenario, which leaves the rule untested.
- [ ] R46 🔒 «Live SVG script written by an agent» ↩️ easy to undo
  - 📌 **Decision:** `design.md` Security now says the diagram author is often an AI agent. Live SVG script from agent-written Markdown is accepted under the same approval as D1 and D2.
  - 📌 **Decision:** it also says that in `"mode": "auto"`, `bf hook` and `bf watch` rebuild pages with no human step. `"mode": "manual"` is how you review a source before its page is built. No code or test changed.
  - 💡 **Why:** text that reaches the agent through prompt injection can write a diagram block with an SVG `<script>`, which runs when you open the page. The Security section did not say so.
  - ❌ **Rejected:** making manual mode the default, or escaping live SVG built in auto mode. Both change approved behavior, code, and locked tests.

## Change 003 · Slice 1 · Open tags and live diagrams

- [ ] R47 ⚠️ «test corrected by the test-arbiter»
  - 📌 **Decision:** test corrected by the test-arbiter: The hints spec «Live diagram» says a diagram SVG is written "as live markup, exactly as the source holds it, including script elements and event-handler attributes". The config spec «One config» says any tag matching `^[a-z][a-z0-9-]*$` is accepted, "including script, style, iframe, object, and embed".
  - 💡 **Why:** taken by the agents without asking; hard to undo later, so check it.

- [ ] R48 ⚠️ «spec issue settled without asking»
  - 📌 **Decision:** spec issue settled without asking: reviewer: none
  - 💡 **Why:** taken by the agents without asking; hard to undo later, so check it.

## Change 003 · Slice 2 · Page assets and trusted sources

- [ ] R49 🧭 «Asset size limits» ↩️ easy to undo
  - 📌 **Decision:** an assets list holds at most 1000 entries. A path or attribute value holds at most 2048 characters. An object entry holds at most 64 keys.
  - 📌 **Decision:** an entry over a limit is reported with its config line and skipped. Past 1000 entries, one report line names the list. The page is still written.
  - 📌 **Decision:** written as three assumption lines under `## Assumptions` in `openspec/changes/003-open-design-systems/design.md`. The «Page assets» requirement now says an entry over a size limit has the wrong shape.
  - 📌 **Decision:** the slice 2 test plan was not edited, because this step may not edit test plans. Copy the three lines into `decisions/config.md` when you accept the slice.
  - 💡 **Why:** you can see these limits, so each needs a recorded assumption. The code already has them as `MAX_ASSETS`, `MAX_VALUE`, and `MAX_KEYS` in `src/assets.ts`.
  - ❌ **Rejected:** no limits, which lets one huge config entry be copied into every page. A new scenario per limit, which adds three tests for values you can change in one line.
- [ ] R50 🔒 «Trusted sources filter is best effort» ↩️ easy to undo
  - 📌 **Decision:** `design.md` Security now says the build-time `trustedSources` filter only catches your mistakes. The Content-Security-Policy is the only thing that enforces origins (D7).
  - 📌 **Decision:** the filter reads only `src` or `href`. Other URL attributes, such as `imagesrcset`, are a known limit, `AST-1` in `BACKLOG.md`.
  - 💡 **Why:** without this sentence, a reader may trust the filter to block every untrusted origin.
  - ❌ **Rejected:** checking every URL attribute now, which widens the slice for a check the policy already makes.
- [ ] R51 🔒 «Paths with whitespace, and keys that differ only in case» ↩️ easy to undo
  - 📌 **Decision:** a path with a control character or whitespace has the wrong shape. It is reported and skipped. A file name with a space is written with `%20`.
  - 📌 **Decision:** an object entry with two keys that differ only in case, such as `src` and `SRC`, has the wrong shape. It is reported and skipped.
  - 📌 **Decision:** written in the `config` requirement «Page assets», with two new scenarios: «Path with whitespace or a control character is skipped» and «Keys that differ only in case are skipped». Tasks 2.7 and 2.8 in `tasks.md` cover the code and `specs.md` RNF-04.
  - 💡 **Why:** a browser drops a leading tab, so a tab before `//cdn.example/lib.js` loads from another host that the filter read as a relative path.
  - 💡 **Why:** with `SRC` written first, the browser loads that URL, but the filter checked only `src`.
  - ❌ **Rejected:** rejecting only leading and trailing whitespace, which keeps raw spaces inside a path. It is a narrower rule than the audit asked for. Keeping the first of two keys and dropping the other, which hides your mistake.
  - ❌ **Rejected:** wording only, with no scenario, which leaves the code change untested.
- [ ] R52 🔒 «Relative path that turns into a scheme URL» ↩️ easy to undo
  - 📌 **Decision:** a relative asset path is always written into a page as a relative reference. When the path a page gets has `:` in its first segment, it starts with `./`.
  - 📌 **Decision:** written in `design.md` Security and in the `config` requirement «Page assets», with a new scenario, «Relative path never becomes a scheme URL». Task 2.9 in `tasks.md` covers the code.
  - 📌 **Decision:** the scenario uses `docs/https:evil.example/x.js` and the page `beautifact/docs/a.html`. That page must hold `src="./https:evil.example/x.js"`.
  - 📌 **Decision:** the slice 2 test plan was not edited, because this step may not edit test plans. The new scenario makes the coverage check send the planner back for its entry.
  - 💡 **Why:** today that page gets `https:evil.example/x.js`. A page opened from disk loads it from `https://evil.example`, and the `trustedSources` filter read it as a trusted relative path.
  - 💡 **Why:** `./` is the smallest change. Every other path keeps the shortest form that the test plan assumes, so no locked test changes.
  - ❌ **Rejected:** giving a relative path with `:` in any segment the wrong shape, which refuses a file name you may really use. Prefixing `./` on every relative path, which changes the paths that locked tests T3.1–T3.5 pin. Wording only, with no scenario, which leaves the code change untested.
- [ ] R53 🧭 «Asset paths in a history page» ↩️ easy to undo
  - 📌 **Decision:** a history page, `beautifact/history/<source path>/vNNNN.html`, gets relative asset paths computed for its own folder. It no longer copies the paths of the page under `beautifact/docs/`.
  - 📌 **Decision:** for `assets/start.js` and the source `a.md`, `beautifact/docs/a.html` gets `../assets/start.js`, and `beautifact/history/a.md/v0001.html` gets `../../assets/start.js`.
  - 📌 **Decision:** written in `design.md` D5 and Security, and in the `config` requirement «Page assets», with a new scenario, «History page reaches the same asset». Task 2.10 in `tasks.md` covers the code and `specs.md` RNF-04.
  - 📌 **Decision:** the slice 2 test plan was not edited, because this step may not edit test plans. The new scenario makes the coverage check send the planner back for its entry.
  - 💡 **Why:** a history page sits one folder deeper than its page under `beautifact/docs/`. With the same paths, each relative asset loads the wrong file, or no file.
  - ❌ **Rejected:** saving the `beautifact/docs/` page unchanged and recording a known limit, which leaves every history page without its design system. Wording only, with no scenario, which leaves the code change untested.
- [ ] R54 🔒 «Policy limits loads, not where page data goes» ↩️ easy to undo
  - 📌 **Decision:** `design.md` Security now says the policy limits where a page loads files from, not where page data can be sent (D7, D8).
  - 📌 **Decision:** it says `default-src` does not cover `base-uri`, `form-action`, or navigation. A live SVG or an asset can post a form or add a `<base>` for any origin.
  - 📌 **Decision:** it records this as a known limit, `AST-2` in `BACKLOG.md`. No spec, scenario, or code changed.
  - 💡 **Why:** a reader could take a restrictive `trustedSources` as a limit on where page data goes. It limits only where files load from.
  - ❌ **Rejected:** leaving the Security section as it was, so later audits flag the same gap again.
- [ ] R55 🔒 «`base-uri` and `form-action` wait for a later change» ⚠️ hard to undo
  - 📌 **Decision:** the policy keeps one `default-src` directive in this slice. `base-uri 'self'; form-action 'self'` goes to `AST-2.3` in `BACKLOG.md`.
  - 📌 **Decision:** this departs from the security-auditor's fix, which also added the two directives to the policy that `src/assets.ts` writes.
  - 💡 **Why:** six locked tests pin a policy with exactly one directive: T6.1, T6.2, T6.4, T6.5, T6.6, and T8.7. Adding a directive would change them, and `CLAUDE.md` says locked tests are never edited.
  - 💡 **Why:** script in a live SVG can already move the page to any origin, and no policy directive limits that. The two directives close only the paths that need no script.
  - 💡 **Why:** a later change you approve can add them, and its approval covers updating those six tests.
  - ❌ **Rejected:** adding the directives now through a spec change, which makes six locked tests fail on purpose so the test-arbiter rewrites them. Using `base-uri 'none'`, which the auditor did not ask for and still changes the same tests.
  - ⚠️ Marked hard to undo because adding the directives later means changing six locked tests. Say «add them now» at acceptance if you want them in this slice.
- [ ] R56 🧭 «Decision ids in «What to check» of `design.md`» ↩️ easy to undo
  - 📌 **Decision:** «What to check» now names D4 and D5 for the *«assets»* entry shape and the start of a relative path, and D7 and D8 for *«trustedSources»*.
  - 💡 **Why:** it named D3–D6, which are other decisions. This was an unseen issue, fixed under the standing approval of 2026-12-15.

## Approval state

- [ ] Slice 4 · Project install (R1 to R26)
- [ ] Change 002 · Slice 1 · Gherkin shape (R27 to R28)
- [ ] Change 002 · Slice 1 · Gherkin shape (R29 to R31)
- [ ] Change 003 · Slice 1 · Open tags and live diagrams (R32 to R46)
- [ ] Change 003 · Slice 1 · Open tags and live diagrams (R47 to R48)
- [ ] Change 003 · Slice 2 · Page assets and trusted sources (R49 to R56)
