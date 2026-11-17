# Advance audit · Slice 2 «Parser»

Written on 2026-11-16. It lists what the rest of the `/tdd` run would find one step at a time, so it can be handled in one round.
Nothing in `src/`, `tests/`, or the specs was changed. The probes ran from a temporary folder.

## Decided on 2026-11-16

- **You accepted every recommendation:** F3 🅰️, and Q1 to Q6 as recommended.
- **F3 is done:** `npm run build` writes `dist/`, and `node dist/bin.js <verb>` starts `bf`. `npm run verify` still passes.
- **Q2 was wrong, and I corrected it.** `specs.md` and locked tests name `--from`, so the flag stays. The form nobody asked for is the bare version, `bf diff <file> v0001`. That one is removed, and the usage line is fixed.
- **Q1 to Q6 are in the specs** as `review.md` N8 to N11. G2 now uses `--from` in its inputs.

## What to check

- **One real bug** (F1 🔒): `bf identify` rewrites bytes that are not valid UTF-8. That breaks the rule "identify adds ids to hints only".
- **Eight test gaps break a promise** (G1 to G8). Without them, the next mutation step opens a third return round.
- **Six questions the specs do not answer** (Q1 to Q6). Each would arrive later as a «spec issue» or at acceptance.
- **The red gate will look wrong** (F2): the ten new tests already pass. That is correct for mutation gaps, and the gate does not say so.
- **Slice 2 is at red and unlocked**, so all of this can join the current round. After the lock it costs a new round.

## 1. «State today»

| Check | Result |
|---|---|
| Test suite | 220 of 220 pass, in 3 s |
| Types, lint, layers, secrets | pass |
| Coverage | 98.1% of lines. 43 statements never run |
| Dependency audit | pass |
| Lock baseline | no locked test changed |
| Scenario coverage | 102 of 102: 98 by tests, 4 by hand at acceptance |
| `openspec validate --strict` | fails on warnings only: 10 or more requirement texts are over 500 characters. None is new |
| Mutation, run today with T36 | 86.05%. 271 survived, 66 never reached, 115 timed out |

## 2. «Blockers»

- [ ] F1 🔒 «identify» changes bytes outside the hint
  - 🔎 **Probe:** `docs/a.md` holds `<!-- bf:sec -->`, then a line with the bytes `FF FE`. `bf identify docs/a.md` runs.
  - 💥 **Result:** the hint gets its id, and `FF FE` becomes `EF BF BD EF BF BD`. The source lost data.
  - 📌 **Cause:** `src/commands.ts` line 53 decodes the file as UTF-8, and line 72 writes the decoded text back.
  - 📌 **Promise broken:** `CLAUDE.md` «Rules that never break», and `parser` › «Paths stay in the project».
  - 📌 **Fix path:** one failing test first (T37.1), then the implementer. A byte order mark and CRLF line ends already survive.
- [ ] F2 🟨 The ten return-round tests pass before green
  - 🔎 **Evidence:** T36.1 to T36.10 are written and all pass against today's code.
  - 📌 **Why that is correct:** a mutation gap means the code is right and the test was missing. Such a test passes at once.
  - 💥 **What the workflow does with it:** the red gate reports "must fail" tests that do not fail, and green has nothing to build.
  - 📌 **Proposed:** in a return round, a new test may pass. The mutation step then proves it kills its mutant. I am changing the new engine to do this.
- [x] F3 🧰 You cannot start `bf` · **done, 🅰️**
  - 🔎 **Evidence:** `package.json` has no `bin` and no build script. `node src/bin.ts` fails with `Cannot find module …/src/cli.js`.
  - 🔎 **Evidence:** the e2e test builds `bf` itself with the TypeScript compiler, into a temporary folder.
  - 💥 **Effect:** the acceptance checklist has no command you can run. Your review of slice 2 cannot happen.
  - 🅰️ Add `npm run build` (compiler output to `dist/`, through a new `tsconfig.build.json`) and a `bin` entry for `bf`.
  - 🅱️ Add a dev runner package such as `tsx`.
  - ⭐ **Recommended:** 🅰️. It adds no dependency and leaves the locked `tsconfig.json` alone.

## 3. «Test gaps that break a promise»

Each is a place where a wrong implementation would still pass every test. The planner should turn each into entries of a new group 37.

- [ ] G1 🔒 «Stale page» · a symlinked page or page folder
  - 🔎 **Evidence:** `src/commands.ts` lines 110 to 112 never run in the suite.
  - 📥 **Input:** `beautyfact/docs/docs/login.html` is a symlink to a file outside the root. In a second case, `beautyfact/docs/docs` is a symlink to a folder.
  - 🎯 **Expected output:** status prints one warning line naming the link, reads nothing through it, and exits with code 0.
- [ ] G2 🔒 «Diff» · a version name that carries a path
  - 🔎 **Evidence:** removing either anchor of the version pattern survives (`src/commands.ts` line 178).
  - 📥 **Input:** `bf diff docs/login.md --from v0001/../../x`, then `--from v00012`, then `--from xv0001`.
  - 🎯 **Expected output:** one `E-bad-version` line each, exit code 1, and no file outside `beautyfact/history/` is read.
- [ ] G3 «Diff» · three saved versions
  - 🔎 **Evidence:** replacing "the last version" with "the second version" survives (lines 193 and 197). No test saves more than two.
  - 📥 **Input:** `v0001`, `v0002`, `v0003` exist, and the source equals `v0003`.
  - 🎯 **Expected output:** the diff compares the source with `v0002`.
- [ ] G4 «Variant events» · an unknown variant
  - 🔎 **Evidence:** `src/document.ts` line 183 never runs.
  - 📥 **Input:** `<!-- bf:req/tile k7m2 -->`, where `tile` is not a variant of `req`.
  - 🎯 **Expected output:** one report line naming `tile` and `req`. The block has no variant, and the page is written.
- [ ] G5 «Identify» · a proposed id that the same file already holds
  - 🔎 **Evidence:** emptying the set of ids in the file survives (`src/commands.ts` line 56, `src/ids.ts` line 26).
  - 📥 **Input:** one block holds `k7m2` and is not registered. The id source proposes `k7m2`, then `p9w3`, for the block with no id.
  - 🎯 **Expected output:** the second block gets `p9w3`.
- [ ] G6 «Stable ids» · a duplicate that was fixed
  - 🔎 **Evidence:** `src/ids.ts` line 60 never runs, and deleting the loop survives.
  - 📥 **Input:** two blocks share `k7m2` and are built. The source is fixed to `k7m2` and `x8r5`, and built again.
  - 🎯 **Expected output:** `ids.json` holds no replacement for that file. A replacement recorded for another file is still there.
- [ ] G7 🔒 «Clean report lines» · three shapes of escape sequence
  - 🔎 **Evidence:** 20 mutants survive in `src/text.ts` lines 24 to 32, and two of those lines never run.
  - 📥 **Input:** a title holding, in turn: `ESC ] 0 ; x ESC \ after`; `ESC [ 0 SP q after`; and `before ESC [ 3 1` at the end of the line.
  - 🎯 **Expected output:** the printed line holds no `ESC`, and `after` or `before` is still there.
- [ ] G8 «Plain Markdown» · a heading with closing hashes
  - 🔎 **Evidence:** `src/markdown.ts` lines 29 to 32 never run.
  - 📥 **Input:** `## Login ##`, and `## C# ##`.
  - 🎯 **Expected output:** the headings read «Login» and «C#».

## 4. «Questions the specs do not answer»

The code already chose an answer for each. No scenario states it, so no test holds it.

- [ ] Q1 ❓ What does `bf` do with an unknown verb?
  - 🔎 **Today:** it prints the usage line to the error stream and exits with code 1. `src/cli.ts` lines 73 to 84 never run in the suite.
  - 🅰️ Keep that, and add a scenario and a test.
  - 🅱️ Exit with code 0, as every other failure does.
  - ⭐ **Recommended:** 🅰️.
- [ ] Q2 ❓ Does `bf diff` take a `--from` flag?
  - 🔎 **Corrected:** `specs.md` names `bf diff <file> --from <version>`, and three locked tests use it. The flag is a promise.
  - 🔎 **Today:** the code also takes a bare version, `bf diff <file> v0001`, and the usage line shows only that form.
  - 📌 **Decision:** keep `--from`, remove the bare version, and fix the usage line. No locked test changes.
- [ ] Q3 ❓ What does status say about a page whose source was deleted?
  - 🔎 **Today:** nothing. `src/commands.ts` line 139 returns without a line, and no test reaches it.
  - 🅰️ Keep it silent, and add a scenario.
  - 🅱️ Print one line, such as `orphan: <page>`.
  - ⭐ **Recommended:** 🅱️. A page with no source is exactly what a reviewer needs to know about.
- [ ] Q4 ❓ What if two sources map to the same output file?
  - 🔎 **Probe:** `docs/a` and `docs/a.md` both write `beautyfact/docs/docs/a.html`. The second replaces the first with no line.
  - 🔎 **Probe:** `docs/a-b.md` and `docs/a/b.md` both export `beautyfact/features/docs-a-b.feature`.
  - 🅰️ Report one line and keep the first.
  - 🅱️ Leave it. The default watch lists only name `.md` files.
  - ⭐ **Recommended:** 🅰️ for the feature file, 🅱️ for the page.
- [ ] Q5 ❓ Are these two details promises?
  - 🔎 **Report prefix:** flipping a warning to an error, `W-` to `E-`, survives for 8 kinds of issue. No spec names the prefix.
  - 🔎 **Legend content:** dropping the modifiers, variants, and fields from the legend survives. The spec says only "lists every type".
  - 🅰️ Both are promises: add scenarios and tests.
  - 🅱️ Neither is.
  - ⭐ **Recommended:** 🅰️ for the legend, because the agent reads it to choose modifiers. 🅱️ for the prefix.
- [ ] Q6 ❓ Which lines go to the error stream?
  - 🔎 **Today:** the test helper merges both streams into one list. Only the e2e test sees them apart.
  - 🔎 **Why it matters:** slice 3's «Silent hook» depends on what reaches the agent.
  - 🅰️ State the rule in the design, and make the helper keep the streams apart for new tests.
  - 🅱️ Leave it to slice 3.
  - ⭐ **Recommended:** 🅰️.

## 5. «Carried to slice 3»

- [ ] N1 🔒 Commands that run at the same time lose registry entries
  - 🔎 **Probe:** eight `identify` commands at once, each on its own file. Eight files get an id, and `ids.json` keeps one.
  - 📌 **Why now:** slice 2 runs one command at a time. Slice 3's hook and watcher will run several.
  - 📌 **Change:** a new scenario for slice 3, «Two rebuilds at once keep both ids». It also covers the history folder and the log.
- [ ] N2 🧱 Code for `bf init` already exists and has no test
  - 🔎 **Evidence:** the default config in `src/config.ts` lines 19 to 46 survives every change to its values.
  - 📌 **Change:** slice 4's test plan pins those defaults. Nothing to do in slice 2.
- [ ] N3 🔒 Invisible characters that the cleaning does not cover
  - 🔎 **Evidence:** `cleanLine` drops control, bidi, and zero-width characters. It keeps tag characters (`U+E0000` to `U+E007F`) and `U+2060` to `U+2064`.
  - 📌 **Why it matters:** slice 3 places source text in a prompt. Tag characters are a known way to hide instructions there.
  - 📌 **Change:** slice 3's «Prompt content» rule names them.

## 6. «Checked and dismissed»

- **«Oversized source» and the huge-count tests look untested in the mutation report.** They are tested. Mutation runs leave those two files out on purpose.
- **About 120 survivors change only the wording of a report line.** No scenario promises wording.
- **Handlers for a file that cannot be read or written** (5 places) never run. The promise covers bad content, and the command line catches the rest.
- **`bin.ts` is never run in-process.** The e2e test runs it as a built command.

## Limits of this audit

- **I grouped the 337 unkilled mutants by line, and did not judge each one.** The 136 in `document.ts` and `markdown.ts` got the lightest look.
- **I read the paths, cleaning, commands, and config code in full,** and the parser core only where a mutant pointed.
- **So a later mutation step may still find a gap in list and link parsing.** It should not find one in the areas above.

## How to use it in the current round

1. In the `/tdd` chat, before the red gate, give this instruction:

   ```
   Before the red gate: have the test-planner add group 37 to the slice 2 test plan from SLICE-2-AUDIT.md (F1 and G1 to G8) and from the new scenarios listed in review.md N8 to N11. Then red covers T36 and T37 together.
   ```

2. The spec changes for Q1 to Q6 are already written. Tick N8 to N11 in `review.md`, or tell me what to change.

## Summary

- [ ] «Blockers»: F1 to F3
- [ ] «Test gaps that break a promise»: G1 to G8
- [ ] «Questions the specs do not answer»: Q1 to Q6
- [ ] «Carried to slice 3»: N1 to N3
