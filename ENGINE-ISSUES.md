# TDD engine issues found in change 003, slice 2

This report lists the problems that the `/tdd` engine (`.claude/hooks/tdd.py`) showed while it ran *«Slice 2 · Page assets and trusted sources»*.
Each entry gives what you saw, the cause, and the fix.

## What to check

- EI-2 is the important one. The mutation step passed slice 2 even though no mutant was tested.
- EI-1 was already fixed in a side chat, in commit `afa8337`.
- EI-2 to EI-8 are fixed in `.claude/hooks/tdd.py`, `.claude/tdd-config.json` and `vitest.stryker.config.mjs`.
- EI-9 is settled: mutation was run by hand on the fixed setup, and the six *«T11»* tests catch their mutants.
- EI-10 and EI-11 are now fixed in the engine.
- TK-1 to TK-5 are new. They cut the rounds and the reading that cost the most tokens. TK-1 changes a policy, so check it first.
- The acceptance gate for slice 2 still shows `0 total` for mutation, because the engine did not run that mutation itself.

## Stops and briefs

- [x] EI-1 🐞 «A stop with nothing to decide»
  - 👀 **What you saw:** the engine stopped with "the implementer needs your decision", but no package or security choice was involved.
  - 🔍 **Cause:** the engine read any `NOTES` text as a question for you. It also read a sentence after the report's closing fence as part of `NOTES`.
  - 🔧 **Fix:** the engine now stops only for a note about a package or a security choice. It ignores text after the closing fence. Fixed in the side chat, commit `afa8337`.
- [x] EI-4 🐞 «A file listed twice in the audit briefs»
  - 👀 **What you saw:** the audit briefs listed `src\assets.ts` twice, once with "(new)". After an evidence fix, they also listed the line `none (src/ unchanged; dist/ rebuilt with npm run build)` as a changed file.
  - 🔍 **Cause:** the engine copied each `CHANGED FILES` line as it was written. It kept notes in parentheses and did not skip a `none` line.
  - 🔧 **Fix:** the engine now drops a trailing note in parentheses and skips every `none` line. It also cleans the list it already holds.
- [x] EI-7 🐞 «The acceptance brief names a section that does not exist»
  - 👀 **What you saw:** the acceptance writer said twice that the brief asked for an *«Already proven by tests»* section, and its template has none.
  - 🔍 **Cause:** the brief text in the engine did not match `.claude/agents/acceptance-writer.md`, which uses an evidence walk under *«Proven, with evidence»*.
  - 🔧 **Fix:** the brief now names the evidence walk under *«Proven, with evidence»*.

## Mutation

- [x] EI-2 🐞 «A mutation run that tested nothing still passed»
  - 👀 **What you saw:** the gate said `🧬 Mutation: 0 total, 0 killed, 0 survived, 0 other. The tests catch wrong code.`
  - 🔍 **Cause:** Stryker stopped in its first test run. The timing test T27.6 in `tests/parser/large-sources.test.ts` runs past 500 ms when Stryker adds its tracking code. The engine looked only at `BLOCKING: 0`, so a run with 0 mutants passed.
  - 🔧 **Fix:**
    - The engine now refuses a mutation result with 0 mutants. It sends the implementer to fix the mutation setup in a new `mutation.fix` step, then runs mutation again.
    - `vitest.stryker.config.mjs` now leaves out `tests/parser/large-sources.test.ts`, next to the two large-input files it already leaves out. `npm test` and `npm run verify` still run that test.
    - The gate says "The tests catch wrong code" only when at least one mutant was killed.
    - `.claude/agents/implementer.md` now says that a mutation setup fix changes only the mutation setup, never `src/`, a test, or a locked config file.
  - ⚠️ **Effect on slice 2:** the six T11 tests were never shown to catch their mutants. See *«Slice 2 is still open»* below.

## Acceptance evidence

- [x] EI-3 🐞 «Evidence ran against an old build»
  - 👀 **What you saw:** every evidence check failed. The built page held no asset tags.
  - 🔍 **Cause:** the evidence scripts run `dist/bin.js`. The engine never ran `npm run build` first, so `dist/` was from 01:48, before the asset code existed.
  - 🔧 **Fix:** a new `build_command` in `.claude/tdd-config.json`, set to `npm run build`, runs before the evidence scripts. A failed build goes to the implementer.
- [x] EI-5 🐞 «Full audits after a fix that changed no source file»
  - 👀 **What you saw:** the reviewer and the security auditor ran twice more. The only changes were a rebuild of `dist/` and a fix to `E1.sh`.
  - 🔍 **Cause:** after every acceptance fix, the engine ran VERIFY and then the full audits.
  - 🔧 **Fix:** after an acceptance fix that changed nothing under `src/`, the engine runs VERIFY and skips the audits. It reads the changed files from git, so an unlisted change still counts.
- [x] EI-6 🐞 «The acceptance writer rewrote working evidence»
  - 👀 **What you saw:** after the implementer fixed the evidence, the engine started the acceptance writer again. It replaced the four working scripts with a new `E1.sh`, and that script failed in new ways.
  - 🔍 **Cause:** after an acceptance fix, the engine went back to `accept.agent`, which writes the checklist from the start.
  - 🔧 **Fix:**
    - After an acceptance fix, the engine now runs the existing evidence again, in `accept.evidence`.
    - When the writer must fix failed checks, the brief now tells it to change only what those checks need and to keep every other script and check.
- [x] EI-8 🐞 «The setup doc path is out of date»
  - 👀 **What you saw:** two agents said that `openspec/changes/001-beautifact-v1/setup.md` does not exist.
  - 🔍 **Cause:** change 001 was archived, and `setup_docs` in `.claude/tdd-config.json` still named its old folder.
  - 🔧 **Fix:** `setup_docs` now names `openspec/changes/archive/2026-12-12-001-beautifact-v1/setup.md`.

## Slice 2 mutation check

- [x] EI-9 ✅ «Mutation for slice 2»
  - 👀 **What you saw:** the gate's mutation line said `0 total`, so the six *«T11»* tests were never checked against their mutants.
  - 🔧 **What I did:** you chose to run `npm run mutation` by hand on the fixed setup. It took 8 minutes 28 seconds.
  - 📄 **Result:** 3,090 mutants killed, 150 timed out, 419 survived, 91 not covered. The score is 86.4%.
  - 📄 **`src/assets.ts`:** 65 mutants survive, and none is on a line the mutation auditor blocked on.
    - Three survivors near lines 224 and 228 change only an issue `code` or a message wording. The auditor had already put these under "stays".
  - ⚠️ **Not checked:** `init.ts` (67.9%), `lock.ts` (67.0%) and `json-insert.ts` (77.4%) score low. Slice 2 did not change them, and I did not read their survivors.
  - 📌 **Still true:** the gate in `.claude/tdd/state.json` shows the old `0 total` text. The report is at `reports/mutation/mutation.html`.

## Fixed after review

- [x] EI-10 🐞 «Leftover evidence scripts»
  - 👀 **What you saw:** the acceptance writer rewrote the evidence as one `E1.sh`. Its report says `E2.sh`, `E3.sh`, `E4.sh` and their `.evidence.txt` files stay in `acceptance/slice-02-page-assets-and-trusted-sources/`.
  - 🔍 **Cause:** the engine runs only the scripts a report lists. It never removes the old ones.
  - 💡 **Why it is open:** the last report listed all four scripts again, so they still run. I did not delete them without asking.
  - 🔧 **Fix:** after the acceptance writer reports, the engine removes each `.sh` script, and its `.evidence.txt` output, that the report no longer lists. It cleans only folders that hold a listed script. The engine commits before the writer runs, so a removed script stays in git.
  - 📌 **Slice 2:** its four scripts are kept. The slice is archived, and the clean-up applies from the next slice.
- [x] EI-11 🐞 «The non-blocking list repeats itself»
  - 👀 **What you saw:** the gate listed 53 non-blocking findings. Many are the same finding from a different audit round, such as the shared issue type in `src/assets.ts` that appears five times.
  - 🔍 **Cause:** the engine adds a finding only when its exact text is new. A reworded repeat counts as new.
  - 🔧 **Fix:**
    - Two findings are the same when one auditor names the same file and line, such as `src/assets.ts:224`.
    - A finding with no file and line is the same when its words match, ignoring case and punctuation.
    - Each audit brief now lists that auditor's earlier findings in the slice and asks it not to report them again.

## Token use

The ledger in `.claude/tdd/rounds.jsonl` shows where change 003 spent its agent runs.
*«Slice 1»* needed 7 rounds and *«Slice 2»* needed 5. A round reruns the planner, the test writer, the test auditor, the implementer, both audits, and mutation.

- [x] TK-1 🐞 «An audit's spec issue sent the whole slice back»
  - 👀 **What you saw:** 6 of the 10 extra rounds came from the audits. Each time, an auditor raised an `[easy]` spec issue, the spec-fixer added a scenario, and the new scenario needed a full round.
  - 🔍 **Cause:** the spec-fixer was told that a new scenario is a normal fix. Each new round then audited the whole slice again, and the auditors found new issues to add.
  - 🔧 **Fix:**
    - Spec issues from the audits now wait until the audits pass. The engine then settles all of them in one spec-fixer step.
    - That brief says the code already passes. An `[easy]` issue is settled in `design.md` wording or as a known limit, never with a new scenario.
    - A `[hard]` issue may still add a scenario, when the slice cannot be accepted without it.
  - ⚠️ **What changes for you:** fewer scenarios are added during a run. A behavior the code already has may be recorded in `design.md` instead of being pinned by a new test.
  - ⭐ **To undo:** remove the `spec_from_audit` text in `step_spec_fix` in `.claude/hooks/tdd.py`.
- [x] TK-2 🐞 «Every round audited the whole slice»
  - 🔍 **Cause:** the audit brief listed every file the slice changed, in every round.
  - 🔧 **Fix:** after an audit passes, the engine records the commit. The next audit reviews only the files changed since that commit. When none changed, the audits are skipped.
- [x] TK-3 🐞 «The mutation auditor read every survivor in the project»
  - 🔍 **Cause:** Stryker's text report printed all 510 survivors with their code, in every mutation run. The auditor judged survivors in files the slice never touched.
  - 🔧 **Fix:**
    - `mutation_command` is now `npm run mutation -- --reporters json,html`. It prints almost nothing. `npm run mutation` by hand is unchanged.
    - `node scripts/show-mutant.mjs --survivors <files>` prints one line per survivor. For `src/assets.ts` that is 65 lines.
    - The brief names the production files the slice changed, and the auditor judges only their survivors.
- [x] TK-4 🐞 «The mutation auditor judged the same survivors again»
  - 🔧 **Fix:** the brief of a later mutation run in the same slice quotes the last run's «STAYS» list. The auditor keeps those verdicts unless the line changed.
- [x] TK-5 🐞 «The mutation counts came from the agent»
  - 🔧 **Fix:** the engine now reads the counts from `reports/mutation/mutation.json`, which `mutation_report` names. A run that tested nothing is caught even when the agent reports it wrongly.

## Notes on how the run behaved

- **A stop needs your reply.** `resume` is refused until you send a message after the stop. This is by design. With EI-1 fixed, a stop with nothing to decide no longer happens, so the case should not come back.
- **One flaky failure.** The implementer reported one test failure in the first evidence-fix run that did not repeat. A rerun passed all 502 tests. I did not find the cause.
- **Git warnings in file lists.** My first version of the new `uncommitted_paths` function put a git line-ending warning into the list of changed files. I now filter lines that start with `warning:`, `hint:` or `fatal:`.

## Summary

- [x] Stops and briefs: EI-1, EI-4, EI-7
- [x] Mutation: EI-2, EI-9
- [x] Acceptance evidence: EI-3, EI-5, EI-6, EI-8
- [x] Fixed after review: EI-10, EI-11
- [x] Token use: TK-1, TK-2, TK-3, TK-4, TK-5
