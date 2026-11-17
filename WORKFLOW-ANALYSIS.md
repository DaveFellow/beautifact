# `/tdd` workflow analysis

Written on 2026-11-16, from the slice 2 (Parser) run of change `001-beautyfact-v1`. It covers what went wrong, why, and what to change in the pipeline.

- **First pass:** the orchestrator's own account of the run. Sections «What happened in slice 2» to «What to keep».
- **Second pass:** changes to the kit (`DaveFellow/tdd-loop`) for any project, with beautyfact and Honsuki as evidence. Section «Second pass: the kit».
- **Third pass:** blind spots of the kit that neither earlier pass covered. Section «Third pass: blind spots».
- **Fourth pass:** asking once, running on any orchestrator model, and a kit that improves itself. Section «Fourth pass».
- **Fifth pass:** your notes on passes 1 and 2 answered, and Grok's review folded in. Section «Fifth pass».

## What to check

- **Start with the fifth pass.** It answers your notes on passes 1 and 2 and folds in Grok's review.
- **Decided on 2026-11-16:** Q7 is 🅰️, OpenSpec is a required layer (A12), no restart (A14), and K24 is approved.
- **K19 changed to your rule:** acceptance covers the whole spec, with no step cap.
- **Read next:** passes 3 and 4, then the before and after text in `WORKFLOW-ANALYSIS-CHANGES.md`.
- **Passes 3 and 4 are still unread by you.** Grok's changes to them are marked "(Grok G…)" in place.

## What happened in slice 2

| Step | Trigger | New tests | Stops for you |
|---|---|---|---|
| First plan, red, green | Slice start | 109 | 1 red gate |
| T1.1 return round | Suspect test | 0 (1 fixed) | 2 |
| Security round 1 | Audit: symlinks, status, `//` links, strict mode | 11 | About 10 question rounds, 1 red gate |
| Security round 2 | Audit: more symlink and slow-input cases | 20 | 1 question round, 1 red gate |
| Security round 3 | Audit: reads through links, more slow inputs | 17 | 1 red gate |
| Sweep round | Full inventory, 13 findings | 25 | 1 stop, 1 red gate |
| Fix rounds without tests | Config and registry shape, history, globs | 0 | 0 |
| Mutation setup | Stryker timed out on a heavy test | 0 | 1 stop |
| Mutation round 1 | 36 gaps | 39 | 1 red gate |
| Mutation round 2 | 9 gaps | 10 | 1 red gate (pending) |

- **Red gates:** 7 so far. You approved every one without a change.
- **Usage limit:** it stopped subagents three times.

## Root causes

### 1. Audits sample; they do not enumerate

- The security auditor reads the changed files and reports what it notices.
- Path and input-cost bugs come in families: every file read, every write, every pattern, every recursion.
- So each fix exposed the next member of the same family. Three rounds found symlink cases one by one.
- The loop only converged when the auditor was told to list **every** file access and **every** loop, regex, and recursion, and mark each OK or not OK. That one sweep found 13 problems.

### 2. Security rules are discovered at audit time, not at planning time

- `design.md` Security started as a few sentences. The real rules (symlinks, bad input, report cleaning) were written during slice 2, after the code existed.
- Each new rule then needed a spec edit, a `specs.md` sync, plan entries, tests, an audit, a gate, and a green.

### 3. One path for every spec gap

- The skill says: any SPEC ISSUE is a stop, then `/opsx:update`, then a return round.
- It does not separate two very different cases:
  - **A derived detail:** it follows from a rule you already approved (warning wording, "the same rule applies to reads", one warning per path).
  - **A product decision:** it changes what the tool does for you (removing strict mode, what happens with no config).
- Treating both the same produced most of the question rounds you complained about.

### 4. The red gate always stops

- Its purpose is real: locked tests become the contract, so a wrong test must be caught before code is built on it.
- But the test-auditor already checks each test against the plan and spec. When it passes, the baseline is clean, and no behavior decision is open, your "yes" adds nothing.
- 7 gates, 7 unchanged approvals. That is approval creep.

### 5. A return round costs six agent steps

- New behavior goes: planner → test-writer → test-auditor → gate → implementer → verify → reviewer and security auditor.
- For a hardening fix where the auditor already wrote the exact attack input, the planner step and the gate add delay and no information.

### 6. Blocking fixes land without tests

- When an auditor blocks, the implementer fixes code and no test is written.
- Mutation testing then reports that code as untested, which forces another return round. The config and registry checks went this way.
- **In short:** yes. The fix shipped with no test that would fail without it. The existing tests still passed, so nothing noticed.

### 7. Mutation testing runs last

- It ran after five hardening rounds. It then found 36 gaps, many in the **original** slice code: `bf legend` was never run as a command, `task-done-when` had no test, `**/` patterns were never matched.
- It also hit a tooling problem late: one heavy test timed out under Stryker.
- Run earlier, it would have strengthened the first test plan before any audit started.

### 8. The slice is too large

- Slice 2 delivers 31 requirements across 4 capabilities. It now has over 200 tests.
- A slice this size makes every audit, every mutation run, and every gate summary large.

### 9. Smaller friction

- **Test plan ticks:** the planner rewrote the plan and unticked finished entries four times. I re-ticked by hand each time.
- **Two copies of the spec:** every spec edit needs a `specs.md` sync through bflegacy.
- **"Two failed rounds" rule:** it stops and hands you findings, with nothing you can act on. It detects a loop but does not change strategy.
- **Wall-clock tests:** the 500 ms tests pass normally but vary under load and under Stryker.
- **Orchestrator is blind to code:** I could not check whether a default config exists, so I chose "no config, nothing written" without knowing. A factual question to a read-only agent would have settled it.
- **Status noise:** I reported after every agent step. Most of those messages needed nothing from you.
- **Resumed agents:** I resumed the same planner and auditors across rounds to save start-up time. Their contexts grew large (the planner passed 350k tokens), which cost more and helped hit the usage limit. The skill asks for fresh agents per step.
- **Non-blocking findings pile up:** about 30 are waiting for the acceptance gate. That gate will be a wall of text.

## Gate review

| Gate | Today | Problem | Proposed |
|---|---|---|---|
| Test plan | Stops unless pre-approved, full coverage, and no NOTES | Any planner note blocks pre-approval, even a trivial one | Orchestrator resolves derived notes and logs them. Stop only for a product decision |
| Red | Always stops | 7 of 7 approved unchanged | Auto-lock when clean (rule below). Stop on exceptions |
| SPEC ISSUES | Always stops, hands off `/opsx:update` | Same path for details and decisions | A detail that follows from an approved rule is decided and written to a log. A change to what the product does is asked, all in one round |
| Two failed rounds | Stops with findings | It gives you nothing to decide. The only answer is "go on" | Second failure switches strategy. Third failure stops with a diagnosis |
| Tooling or locked config | Stops | Correct | Keep |
| Acceptance | Always stops | Correct, but overloaded | Keep. Add the decision log and a triaged findings list |

**Auto-lock rule for red.** Lock without asking when all of these hold:

- the test-auditor verdict is PASS;
- the baseline check is clean, so no approved test changed;
- the failing tests match the test-writer's must-fail list;
- no open product decision came up in this round.

Otherwise stop, and say which condition failed. Either way, print one line: tests added, failing count, audit verdict.

## Proposed changes

### Planning

- **Threat model in `design.md`:** list the surfaces (every file the tool reads or writes, every input it parses) and state the rules as invariants: "no read or write follows a symlink", "no input makes a command fail", "every parse step is linear".
- **Smaller slices:** cap a slice at about 10 requirements, or one capability.
- **Slow tests get their own files, from slice 1 on:** tests with huge inputs or time limits go in files named `*.heavy.test.ts`. Mutation runs skip that name. Normal runs include it.

### Audits

- **First security audit is an inventory.** It lists every file access and every loop, regex, and recursion, each marked OK or not OK. Later audits re-check only rows that changed.
- **Report the class, not the instance.** A blocking finding names its family and lists every site in that family.
- **Every blocking finding carries a test entry.** The mutation auditor already reports each gap with a ready plan entry: id, 📥 Input, 🎯 Expected output. The reviewer and the security auditor should do the same. Then the fix and its test land together.

### Loops

- **Light return round for hardening:** when a finding carries its test entry, skip the planner. The orchestrator appends the entry, the test-writer writes it, and the test-auditor checks it.
- **Mutation after the first green**, before the audits. Add a Stryker dry run to VERIFY so tooling problems surface at once.
- **Loop detector that acts:** if two rounds in a row produce findings of the same class, the orchestrator orders a full inventory of that class on its own.

### Decisions

- **Decision log:** a file per slice where the orchestrator records each derived decision in one line. You review it once, at acceptance.
- **Product decisions are batched:** one round, with a recommendation for each.

### Mechanics

- **A script ticks the plan:** an entry is ticked when the test with its id passes. The planner never rewrites ticked entries. It only adds new ones, in a separate block per round.
- **Sync `specs.md` once per slice**, at acceptance.
- **Fresh agents per round.** Resume only for a one-line correction.
- **Quiet mode:** report at gates, failures, and decisions. Skip step-by-step status.
- **Timing tests compare ratios** (for example, 2n input takes under 3 times as long as n) or use a wide budget.
- **Facts are asked, not guessed:** when the orchestrator needs a fact about the code, it asks a read-only agent a yes-or-no question. Example: "does a default config exist?". It still never reads code itself.
- **Findings triage:** trivial non-blocking findings go into the next fix round. The rest go to a backlog file, and the acceptance gate shows only the ones that affect behavior.

## What to keep

- Fresh context per step, and tests locked before code.
- The test-auditor: it caught weak tests in four rounds.
- The baseline check: it showed exactly which approved test changed.
- The acceptance gate, and a stop for any change to a locked config or an approved test.

## Second pass: the kit

This pass is about the workflow kit (`DaveFellow/tdd-loop`), not about one project. Every K entry is a change to the kit. The two projects are the evidence.

**Read for this pass:**

- the kit: skill, 10 agents, lock hook, templates, `INSTALL.md`
- beautyfact: the slice 2 plan, tests, state, and `design.md`
- Honsuki: its skill, agents, rules, the 11 archived test plans, the backlog, and the git history

I read files only. I did not see Honsuki's chat runs, so its numbers come from what the runs left on disk.

### Two runs, one pattern

| Measure | beautyfact slice 2 | Honsuki slice 7 «Recientes» |
|---|---|---|
| Tests in the first plan | 109 | 67 |
| Tests added by return rounds | about 122 | 70 |
| Return rounds with new tests | 6 | 5 |
| Family that looped | symlinks and slow input | rename: unsafe names, links, network paths, device names |
| What ended the loop | a full inventory audit | the backlog mandate |

**Honsuki as a whole:** 12 slices in two weeks, 995 plan entries, 46 to 137 per slice, one commit per slice.

**Three lessons:**

1. **The loop belongs to the pipeline.** Two products, two stacks, the same loop: path handling, found one case per round.
2. **Each project chose one extreme.** beautyfact blocks on every finding and loops. Honsuki backlogs every non-critical finding and never returns to them.
   - Honsuki logged 21 backlog items in slices 3 to 7, then 177 in slices 8 to 12.
   - It archived with 304 items open and 5 closed. 35 of the open ones are security items.
3. **Fixes never reached the kit.** The kit is an older copy of Honsuki's pipeline. Honsuki kept improving its own copy. beautyfact, installed from the kit, met problems Honsuki had already solved.

### 1. «The kit learns»

This group comes first. Without it, the next project repeats this file.

- [ ] K1 🧬 «Generic files stay identical to the kit»
  - 🔎 **Evidence:** Honsuki's skill names `src/renderer/kit/`, `lint:tokens`, and «Recientes». Its security agent lists Electron settings.
  - 🔎 **Evidence:** those edits fixed real problems, but they cannot be copied back.
  - 📌 **Change:** a project never edits the skill, the agents, or the hooks. Its values live in `tdd-config.json` and `.claude/rules/`.
  - 📌 **Examples:** the security checklist moves to `rules/security.md`. Audit-skip globs and must-fix check names become config keys.
- [ ] K2 🏷️ «Kit version and a drift check»
  - 🔎 **Evidence:** nothing records which kit version a project runs. The kit has 2 commits, both from 2026-10-29.
  - 📌 **Change:** `kit_version` in `tdd-config.json`, and a script that hashes the generic files against the kit and lists differences.
  - 💡 **Why:** an update becomes a copy. Drift becomes visible in one command.
- [ ] K3 📓 «Round ledger and findings file»
  - 🔎 **Evidence:** `state.json` holds the phase and test ids. beautyfact kept about 30 findings only in the chat.
  - 🔎 **Evidence:** the usage limit stopped agents three times. The run table in this file was rebuilt from memory.
  - 📌 **Change:** one line per agent step in `.claude/tdd/rounds.jsonl`: step, trigger, verdict, tests added, tokens.
  - 📌 **Change:** findings go to a file as they arrive, never only to the chat.
- [ ] K4 🔄 «Retro at the end of every change»
  - 🔎 **Evidence:** this file is a retro written by hand, only after four days of loops. Honsuki has none.
  - 📌 **Change:** before archive, the orchestrator writes `retro.md` from the ledger: the numbers, and proposals tagged `kit` or `project`.
  - 📌 **Change:** a growth-breaker stop (K8) writes one too.
  - 💡 **Why:** `kit` proposals have a place to go, so the next project starts with them.
- [ ] K5 📥 «Port what Honsuki already proved»
  - 🔎 **Evidence:** Honsuki ran 8 slices with each of these. The kit has none of them.
  - 📌 **Port:** pre-approved red (with C1), one slice per chat, the three-line slice briefing.
  - 📌 **Port:** mutation on the slice's changed files only, typed emoji bullets at gates, Sonnet for planner, test-writer, and reviewer.
  - 💡 **Models:** see A5 in the fifth pass.
  - 📌 **Port, changed:** the backlog (K12, K13).
- [ ] K6 🪞 «Second-tool copies are generated»
  - 🔎 **Evidence:** beautyfact keeps a hand-made `.cursor/` copy of the skill and 10 agents.
  - 📌 **Change:** one offline script in the kit writes the Cursor copy from the Claude copy. It uses no network and no model.

### 2. «Specs that are complete before red»

- [ ] K7 🛡️ «Threats as invariants over surfaces»
  - 🔎 **Evidence:** beautyfact's `design.md` Security began as a few sentences.
  - 🔎 **Evidence:** Honsuki had a threat table with a scenario per threat from the start, and still looped for 5 rounds.
  - 🔎 **Evidence:** its row «Path abuse via IPC» grew one case at a time: open, rename, remove, links, folders, network paths.
  - 📌 **Change:** the design template's Security section is a table: surface, invariant, scenario.
  - 📌 **Change:** a row says "every path that arrives over IPC is a stored path", never "rename refuses a link".
  - 💡 **Why:** a list of cases is always one case short. An invariant can be audited at every site.
- [ ] K8 🧯 «Growth breaker»
  - 🔎 **Evidence:** every retry cap counts one loop. Both projects ran 5 or 6 return rounds without tripping one.
  - 📌 **Change:** count per slice. Stop when return rounds add over 25% of the first plan's tests, or at the third audit return round.
  - 📌 **The stop says:** "this slice is discovering its spec", names the family, and hands off one planning update.
- [ ] K9 🧮 «Plan sufficiency table»
  - 🔎 **Evidence:** the coverage check matches scenario names only. One entry per scenario passes it.
  - 🔎 **Evidence:** beautyfact's mutation run found a command never run and a rule never tested. Honsuki has 46 backlog lines about mutation gaps.
  - 📌 **Change:** the planner ends with a table. Every enumerated value in the specs and design maps to an entry id.
  - 📌 **That means:** commands, statuses, types, config keys, error codes, and every THEN and AND line.
  - 📌 **Change (Grok G2):** a command builds the list and grades the table. The planner only fills it.
  - 📌 **Addition:** THEN and AND lines are read from the specs. Enumerated values come from a list that `design.md` declares, because a script cannot guess them.
  - 💡 **Why:** a blank cell costs one planner line. Found by mutation, it costs a return round or a backlog item.

### 3. «Audits that enumerate, findings that end somewhere»

- [ ] K10 🔍 «The security audit is an inventory»
  - 🔎 **Evidence:** the kit's auditor reads changed files and reports what it notices. Both loops ended one case per round.
  - 🔎 **Evidence:** its checklist is for a web service: SQL, authorization, secrets. Neither project is one.
  - 📌 **Change:** for each row of the K7 table, the auditor lists every site in the code and marks it OK or not OK.
  - 📌 **Change:** a blocking finding names its family, lists every site, and carries a test entry.
  - 📌 **Change:** the kit ships checklist blocks by product type (web service, desktop app, file or CLI tool, library). Install picks every block that fits. An app with a backend and a CLI companion takes three.
  - 💡 **Why:** P3 is the first pass's «Inventory audit» item in the «Summary». This entry makes it the kit's default, driven by the project's own table.
- [ ] K11 🚦 «Three outcomes for a finding»
  - 🔎 **Evidence:** the kit calls any threat missing from `design.md` a SPEC ISSUE, and a SPEC ISSUE stops. beautyfact stopped about 10 times.
  - 🔎 **Evidence:** Honsuki's rule is "if unsure whether something is critical, it is not". That filled the backlog.
  - 📌 **Fix now, with its test:** the finding breaks an invariant already in the table, or a promised behavior.
  - 📌 **Backlog:** hardening, style, copy, and cleanups.
  - 📌 **Spec issue:** only a new invariant or a product decision. These are batched into one question round (P2).
  - 📌 **Never sent to you:** wording, a case an invariant already covers, and a detail that follows from an approved rule.
  - 📌 **A family stays whole (Grok G7):** if one site is fix-now, every sibling is fixed in the same round. Only a family with no fix-now site goes to the backlog.
- [ ] K12 📒 «The backlog belongs to the project»
  - 🔎 **Evidence:** Honsuki's `backlog.md` sits inside the change folder. It was archived with the change, 304 items open.
  - 📌 **Change:** a `backlog/` folder at the project root, with one file per class: security, spec, code, styles, design, tests.
  - 📌 **Change:** a script appends an item without reading the file, and keeps the counts in a small index.
  - 📌 **Change:** the acceptance gate shows open counts by class, not the items.
  - 💡 **Why:** Honsuki's single file is 671 lines. Every agent that adds one item reads all of it.
- [ ] K13 🚰 «The backlog has a drain»
  - 🔎 **Evidence:** 5 of 309 Honsuki items were ever closed.
  - 📌 **Change:** the last slice of every change is «Backlog». It runs the normal loop on the items you pick.
  - 📌 **Change:** proposed mutation tests in the backlog are written there, in one batch.
  - 📌 **Change:** an open security item blocks archive unless you waive it by id (see Q3).
- [ ] K14 🔁 «One return round, defined once»
  - 🔎 **Evidence:** the skill defines a return round only after mutation. For audits it says "if a fix would need a test change, STOP".
  - 🔎 **Evidence:** both projects improvised audit return rounds. Honsuki's plans carry groups titled «(return round 4)».
  - 📌 **Change:** one section in the skill, with the source as a parameter: audit finding, mutation gap, suspect test, acceptance problem.
  - 📌 **Change:** when the finding carries its test entry, the round skips the planner (the first pass's light round).

### 4. «Lock and history»

- [ ] K15 🔒 «Baseline check right before the lock»
  - 🔎 **Evidence:** both skills run `verify --baseline` once, then may respawn the test-writer. `lock` then deletes the baseline.
  - 📌 **Change:** run it again as the last step before `lock`.
  - 💡 **Why:** a rewrite round could change an approved test and lock the change in. Every auto-lock rule depends on this check.
- [ ] K16 🔒 «Everything a check reads is locked»
  - 🔎 **Evidence:** beautyfact's `vitest.stryker.config.mjs` picks the tests mutation runs. It is not in `locked_config`.
  - 📌 **Change:** the install check lists every config file a command in `tdd-config.json` reads, and fails on an unlocked one.
  - 📌 **Change:** heavy tests are left out of mutation by one glob, set in the setup slice.
  - 💡 **Safe direction:** all code is still mutated. Only those tests do not help kill mutants. A gap they alone cover shows up as a survivor, so it is reported, not hidden.
  - 💡 **Cost:** a false alarm now and then. The fix is a small fast test for the same behavior.
- [ ] K17 🧷 «Checkpoint commits» (see Q1)
  - 🔎 **Evidence:** Honsuki has one commit per slice, 3,500 to 9,400 lines each. beautyfact has none for slice 2.
  - 🔎 **Evidence:** the reviewer may run `git diff`. It shows nothing for untracked files, and a whole slice otherwise.
  - 📌 **Change:** one commit at each lock, each green, and each refactor (Grok G10). The orchestrator makes them on `tdd/slice-N`.
  - 📌 **Change:** commit messages carry no agent authorship line (your answer to Q1).
  - 💡 **Why:** "re-check only what changed" needs a base. So does undoing one bad round.
  - 💡 **Worktrees:** see K22 in the fifth pass.
- [ ] K18 🏷️ «Late tests keep behavior names»
  - 🔎 **Evidence:** beautyfact has `second-mutation-gaps.test.ts`. Honsuki's slice 7 plan has 12 groups named by round.
  - 📌 **Change:** a proposed entry names the existing group it belongs to. Its test file is named by behavior.

### 5. «Gates worth your time»

- [ ] K19 ✅ «Acceptance covers the whole spec, in fewer moves»
  - 🔎 **Evidence:** the acceptance-writer makes one step per scenario. Honsuki's checklists have 14 to 54 steps. beautyfact's would have about 102.
  - 📌 **Your rule:** you must see for yourself that the whole app meets the spec. So no scenario is left out, and there is no step cap.
  - 📌 **Change:** steps follow a user flow. One action checks several scenarios, and each step names the scenarios it proves.
  - 📌 **Change:** a scenario you cannot see by hand is listed under «Shown by tests», with its test ids and one command that prints each scenario name as it passes.
  - 📌 **Change:** a script checks that every delivered scenario is in the checklist, in one part or the other.
  - 📌 **Change:** the last slice of a change adds one walk of the whole app.
  - 💡 **Why:** this replaces my first version, which capped the list at 15 steps.
- [ ] K20 🎭 «The setup slice proves the whole path»
  - 🔎 **Evidence:** the kit's setup template has a rehearsal step. Honsuki ran it. beautyfact's `setup.md` has none.
  - 🔎 **Evidence:** beautyfact has an empty `start_command` and no `bin`, so its acceptance checklist cannot be run.
  - 📌 **Change:** slice 1 is not accepted until a throwaway change has passed every step, acceptance included.
  - 📌 **Change:** `start_command` is filled, or says why there is none.
- [ ] K21 ✂️ «Install fits the agents to the stack»
  - 🔎 **Evidence:** beautyfact is a CLI parser. Its agents still name IPC handlers, Testing Library, Playwright, and `.scss`.
  - 📌 **Change:** stack text leaves the agents and moves to `rules/tests.md` and `rules/architecture.md`, which install already drafts.
  - 💡 **Why:** it follows from K1. The agents stay generic, and every spawn reads less.

### Changes to the first-pass proposals

- [ ] C1 ✏️ P1 «Conditional red gate»
  - 📄 **Before:** auto-lock whenever the four conditions hold.
  - ✏️ **After:** auto-lock a return round. Auto-lock a first round only when you approved its plan by hand.
  - ✏️ **After:** when the gate stops, show at most 5 risky assumptions, not counts.
  - ✏️ **After (Grok G4):** a return round locks without asking only when each new entry cites a scenario or decision id you already approved.
  - ✏️ **After:** an entry with a new expected output stops once, for its whole family. It shows the expected outputs, not the test code.
  - 💡 **Why:** Honsuki ended with both pre-approvals on. Then nobody sees the test contract before acceptance.
  - 💡 **Why:** beautyfact's T1.1 was wrong and passed the plan, the oracle, and your gate. Counts cannot catch that.
- [ ] C2 ✏️ P2 «Two classes of spec issue»
  - 📄 **Before:** the orchestrator decides which class a gap is.
  - ✏️ **After:** the agent that raises the gap classifies it, with a `follows from: <requirement or decision id>` line.
  - ✏️ **After:** it is «derived» only if it adds no command, flag, file, exit code, or visible text, and changes no scenario outcome.
  - 💡 **Why:** the orchestrator runs on Sonnet and never reads code. A mechanical test keeps product decisions out of the log.
- [ ] C3 ✏️ P4 «Mutation after first green»
  - 📄 **Before:** mutation moves before the audits.
  - ✏️ **After:** it runs twice, on the slice's changed files. Full after the first green, incremental before acceptance.
  - 💡 **Why:** audit fixes change code after the first run. The second run is short.
- [ ] C4 ✏️ P5 «Smaller slices»
  - 📄 **Before:** about 10 requirements per slice.
  - ✏️ **After (your note, 2026-11-16):** a slice is one complete feature. You can walk it end to end, and no part of it works alone.
  - ✏️ **After:** size is not a split rule. A slice is split only when it holds features you could accept separately.
  - ✏️ **After:** zero guesses in the readiness audit (B10) is the pass rule (Grok G6).
  - ✏️ **After:** every surface the slice opens has its security row before red (K7). The count of surfaces is no longer a limit.
  - ✏️ **After:** inside a large slice, agents work in batches of one requirement group: red, lock commit, and green per batch.
  - ✏️ **After:** you still get one test plan gate and one acceptance walk per slice.
  - ❌ **Rejected:** "about 30 scenarios" and "one new surface per slice". Both split related features for the sake of a number.
  - 💡 **Why (your point):** a split feature needs an interface guessed between its halves, and the second half replaces locked tests of the first.
  - 💡 **Why (your point):** K19 walks a user flow. Half a flow cannot be accepted, so a split doubles your walks.
  - 💡 **Why batches:** slice 2 was one coherent feature, and it still stalled. Each agent call covered 109 to 220 tests, and auditors sampled.
  - 💡 **Why batches:** a small agent context, not a small slice, is what keeps a model exact. Batches give that without cutting the feature.
  - ⚠️ **Cost:** a wrong design shows up after more is built. The readiness audit and one commit per batch limit it.
- [ ] C5 ✏️ «Timing tests compare ratios»
  - 📄 **Before:** a mechanics note for the test-writer.
  - ✏️ **After:** a rule in the kit's `rules/tests.md` and in the planning rules: no promise in wall-clock time.
  - 💡 **Why:** a test follows its spec. beautyfact's `design.md` promises `500 ms`, so the tests had to assert it.
- [ ] C6 ✏️ «Sync the user-facing spec once per slice»
  - 📄 **Before:** a beautyfact mechanics item.
  - ✏️ **After:** a kit rule. During a change the capability specs lead. The user-facing copy is rebuilt at acceptance.
  - 💡 **Why:** install step 12 creates the two copies in every project that starts from approved specs.

### Questions

- [x] Q1 ❓ Who makes the checkpoint commits of K17?
  - ✅ **Answered 2026-11-16:** 🅰️, with no agent authorship line in the commits.
  - 🅰️ The orchestrator, on a `tdd/slice-N` branch, at each lock and each green.
  - 🅱️ You, from a command it hands over after each round.
  - ⭐ **Recommended:** 🅰️. The kit's `CLAUDE.md` template leaves commits to you today, so this is one new line there.
- [x] Q2 ❓ Where is this built first?
  - ✅ **Answered 2026-11-16:** the kit first, so you can copy it and commit it to its repo. Then install it into beautyfact.
  - 🅰️ In the kit, rehearsed on a throwaway change, then installed into beautyfact before its slice 3.
  - 🅱️ In beautyfact's `.claude/`, then ported.
  - ⭐ **Recommended:** 🅰️. Building in a project is how Honsuki's fixes got stuck there.
- [x] Q3 ❓ How strict is the backlog drain of K13?
  - ✅ **Answered 2026-11-16:** 🅰️.
  - 🅰️ Open security items block archive unless you waive each by id. Other groups only show a count.
  - 🅱️ Nothing blocks. The archive step shows the counts.
  - ⭐ **Recommended:** 🅰️.
- [x] Q4 ❓ What happens to the two projects meanwhile?
  - ✅ **Answered 2026-11-16:** Honsuki is not touched; it starts its backlog phase later. For beautyfact, see A14 in the fifth pass.
  - 🅰️ beautyfact finishes slice 2 under today's rules. Honsuki's 304 items move to a root backlog when it next opens a change.
  - 🅱️ Both wait for the new kit.
  - ⭐ **Recommended:** 🅰️. beautyfact still needs a way to start `bf` before its acceptance gate (K20).

### Order to apply

1. **Kit foundations:** K1, K2, K3, K5. After this, a fix made once reaches every project.
2. **Stop the loop:** K7, K10, K11, K14, K8, K9, with C1, C2, C3.
3. **Lock and history:** K15, K16, K17, K18.
4. **Gates and debt:** K12, K13, K19, K20, K21, with C4, C5, C6, and P6.
5. **Prove it:** rehearse on a throwaway change, install into beautyfact for slice 3, then K4 and K6.

**How to tell it worked,** from `rounds.jsonl` after the next slice:

- tests added after the first green: under 15% of the first plan (the two slices above: about 105% and 110%)
- stops where you changed nothing: 0 (beautyfact slice 2: at least 7)
- audit return rounds: 2 at most (5 and 6)
- backlog items open at archive: every one waived or closed (Honsuki: 304 open)

## Third pass: blind spots

Things neither earlier pass looked at. Every B entry is a kit change. Each one is confirmed in the files of the kit, beautyfact, or Honsuki.

**Not checked:** I could not see chat runs. So I cannot say whether an agent ever broke the lock, or whether a refactor step ever ran.

### 1. «Checks that nobody runs»

- [ ] B1 🧰 «Agents told to run commands they have no tool for»
  - 🔎 **Evidence:** the kit's test-auditor "may run `test_command`". Its reviewer "may run `git diff`". Both have only Read, Glob, and Grep.
  - 🔎 **Evidence:** Honsuki added Bash to both. That fix never reached the kit either.
  - 💥 **Effect:** only the test-writer confirms that each new test fails on its assertion. The orchestrator compares a count.
  - 📌 **Change:** a script reads the runner's report. Every new test id fails, with an assertion error, and none passes.
  - 📌 **Change:** the install check fails when an agent file names a command its tool list cannot run.
- [ ] B2 ⚙️ «Mechanical steps done by hand»
  - 🔎 **Evidence:** the skill calls the coverage check "mechanical". The orchestrator does it by reading two files and comparing names.
  - 🔎 **Evidence:** ticks, state writes, the must-fail comparison, and backlog ids work the same way. The first pass re-ticked four times.
  - 📌 **Change:** one `tdd.py` with subcommands: `coverage`, `tick`, `state`, `red-check`, `ledger`, `brief`. The orchestrator calls them.
  - 💡 **Why:** a script does not drift in a long chat, and the skill gets shorter. K3, K8, and K9 all need it.
  - 💡 **Later:** the orchestrator itself could become a script that starts each agent. Not now; this step shows whether it is worth it.
- [ ] B3 🔓 «The lock holds only by instruction»
  - 🔎 **Evidence:** `Bash(python3 .claude/hooks/tests_lock.py *)` is pre-allowed for every agent. That includes `unlock` and `lock`.
  - 🔎 **Evidence:** the hook guards Write and Edit only. The implementer, test-writer, and refactorer have Bash.
  - 🔎 **Evidence:** `.claude/tdd/` is git-ignored, so an unlock and a new lock leave no trace.
  - 📌 **Change:** with K17, the lock is the commit. `verify` compares the tests and the locked config with the lock commit.
  - 📌 **Change:** only the orchestrator may call the lock tool, where the tool's hooks can tell a subagent from the main session.
  - 📌 **Checked since (fourth pass):** Cursor's hooks cannot tell them apart. There, the commit comparison above is the guarantee.
  - 📌 **Still to check by whoever builds it:** whether Claude Code's hooks can.
  - 💡 **Why:** the whole pipeline rests on this guarantee. It should not depend on "run no other command".
- [ ] B4 🎲 «A flaky test can be locked»
  - 🔎 **Evidence:** beautyfact's `500 ms` tests vary under load. Honsuki has a commit «approve baselines (AGAIN)».
  - 🔎 **Evidence:** a locked test cannot be edited, so a flaky one stops every later round.
  - 📌 **Change:** before the lock, the new tests run 3 times, shuffled, and must fail the same way. After green, they must pass 3 times.
  - 💡 **Why:** beautyfact's whole suite takes 3.2 seconds. The check is nearly free.
- [ ] B5 🧱 «Test support code is locked and never audited»
  - 🔎 **Evidence:** 7,261 of Honsuki's 30,624 test-folder lines are support code, in 58 files. beautyfact has about 870.
  - 🔎 **Evidence:** the test-auditor is given the test files. Helpers that parse output or build fixtures are not on its list.
  - 💥 **Effect:** one wrong helper can make many assertions pass for nothing.
  - 📌 **Change:** red's report lists the support files it added or changed in this round.
  - 📌 **Change:** the auditor reads only those, and only helpers whose result an assertion compares. Fixture builders are skipped.
  - 📌 **Cost:** about a quarter more reading for the test-auditor, on one step of ten. Honsuki averages 600 new support lines per slice against 1,950 test lines.
  - ❌ **Rejected:** auditing every support file each slice. That is 7,261 lines in Honsuki, re-read 12 times.

### 2. «Paths the pipeline does not have»

- [ ] B6 🐞 «A bug found at acceptance is fixed without a test»
  - 🔎 **Evidence:** skill step 4.3: "a problem the specs already cover → spawn the implementer with the user's words".
  - 🔎 **Evidence:** Honsuki's rule for a named backlog item is the same: the implementer fixes it.
  - 📌 **Change:** a defect that passed the suite is a missing test. It takes the light return round of K14: test first, then the fix.
  - 💡 **Why:** it is the one place where the pipeline drops its own rule. The bug can come back unnoticed.
- [ ] B7 🔀 «No way to change behavior that was accepted»
  - 🔎 **Evidence:** the lock is kept forever. `verify --baseline` treats any change to an earlier test as a violation and stops.
  - 🔎 **Evidence:** Honsuki slice 9 delivers «Raster cache regeneration» marked "(updated)". A second change will meet the first one's locked tests.
  - 📌 **Change:** a plan entry may say `supersedes: <test id>`. Red may replace exactly those tests, and the baseline check allows only them.
  - 📌 **Change:** a round with a superseding entry always stops at the red gate.
  - 💡 **Why:** every product reaches this after v1. Today the only way through is a manual unlock.
- [ ] B8 🔢 «Test ids repeat in every slice»
  - 🔎 **Evidence:** `Test T1.1` opens a test in 11 different Honsuki files.
  - 📌 **Change:** ids carry the change and the slice, for example `001-S07-T1.1`.
  - 💡 **Why:** B7, the ledger, and the backlog all point at tests by id.
- [ ] B9 📜 «Known spec errors are merged as truth»
  - 🔎 **Evidence:** Honsuki archived with 38 «Spec pending» items open. Archive merged those specs into `openspec/specs/`.
  - 🔎 **Evidence:** one of them: `/x/../dev/…` passes the device-path check, and the spec does not say paths are normalized.
  - 📌 **Change:** spec items follow the K13 rule for security items. Each is resolved or waived by id before archive.
  - 💡 **Why:** the next change is planned from those specs.

### 3. «Planning is where the loop starts»

- [ ] B10 🔬 «Spec readiness audit before `/tdd`»
  - 🔎 **Evidence:** beautyfact's `review.md` had 0 questions. Its first test-plan gate then produced 19 decisions.
  - 🔎 **Evidence:** those included a redesign of ids, a renamed config file, and 8 batched spec changes.
  - 🔎 **Evidence:** Honsuki's slice 7 plan opens with assumptions: a rename field that no spec or design node describes.
  - 📌 **Change:** the last planning step is a planner dry run over the whole change. It reports every scenario it cannot test without guessing.
  - 📌 **It also checks:** every enumerated value has a scenario, every input has a bad-input scenario, and no promise is in wall-clock time.
  - 💡 **Why:** the questions are asked once, before anything is built. Today they arrive at the gate of whichever slice hits them.
- [ ] B11 📐 «The public surface is designed by the test-writer»
  - 🔎 **Evidence:** the test-writer writes the skeleton: modules, contract entries, signatures. The tests are then locked on it.
  - 🔎 **Evidence:** the reviewer checks design conformance only after green. Honsuki's `ipc-contract.ts` is 552 lines.
  - 📌 **Change:** the test-auditor compares the skeleton with `design.md`. Any surface the design does not name is shown at the red gate.
  - 💡 **Why:** a wrong name or shape found after green costs a return round on every test that imports it.
- [ ] B12 🧹 «The refactor step never runs»
  - 🔎 **Evidence:** it is optional, and you must ask for it at the red gate, before any code exists.
  - 🔎 **Evidence:** the implementer is told to write the minimum code. Honsuki ended with 121 «Code pending» items and an 809-line service file.
  - 📌 **Change (your note, 2026-11-16):** the refactor is automatic and has no gate.
  - 📌 **Place 1, per slice:** after the audits pass and before mutation. Mutation then runs once, on the final code.
  - 📌 **Its scope:** any production file, not only this slice's. Code from earlier slices is included.
  - 📌 **Its trigger:** the script, not a person. It runs when a file or function passes a size limit, or the reviewer lists a candidate.
  - 📌 **Place 2, per change:** one pass over the whole code before archive, followed by the full check and mutation.
  - 📌 **Its safety is mechanical:** locked tests unchanged, the full check passes, and the mutation score is not lower.
  - 📌 **On failure:** the script reverts the refactor commit (K17) and adds one backlog line. You are not asked.
  - 📌 **What you see:** one summary line at the acceptance gate.
  - ❌ **Rejected:** only at the end of all slices. Each implementer would build on the mess of the slice before it.
  - 💡 **Why:** Honsuki's 809-line file grew slice by slice. One late pass would have had to untangle 12 slices at once.

### 4. «Cost you cannot see»

- [ ] B13 📦 «Every agent reads everything again»
  - 🔎 **Evidence:** a fresh agent reads `CLAUDE.md`, three to five rule files, the specs, `design.md`, and the plan.
  - 🔎 **Evidence:** beautyfact's plan is 1,507 lines, and a return round starts 6 agents. The usage limit stopped three of them.
  - 📌 **Change:** `tdd.py brief` writes a slice pack: the delivered scenarios, the design entries they cite, and only the new plan entries.
  - 💡 **Why:** fresh context stays, at a fraction of the reading. It also removes the reason agents were resumed.
- [ ] B14 💰 «No budget and no numbers»
  - 🔎 **Evidence:** nothing records tokens or minutes. Honsuki changed agent models once, by judgment.
  - 📌 **Change:** the K3 ledger records both per step. The K4 retro shows cost per slice and per step.
  - 💡 **Why:** model and effort per agent become a decision on numbers.

### Where these go in «Order to apply»

- **With step 1 (kit foundations):** B2, B1, B8.
- **With step 2 (stop the loop):** B10, B11, B13.
- **With step 3 (lock and history):** B3, B4, B5.
- **With step 4 (gates and debt):** B6, B7, B9, B12, B14.

## Fourth pass: ask once, any orchestrator, self-improving

This pass answers three needs:

- the run asks once and fixes once, instead of ask, fix, ask, fix
- it behaves the same with Grok, Sonnet, or Opus as orchestrator
- the kit improves itself after every run

Every D entry is a kit change. The agnostic list of all entries is in the kit: `workflow-kit/KIT-CHANGES.md`.

### What the slice 2 chat shows

The earlier passes said I could not see chat runs. The transcript of the slice 2 run is on disk, so I measured it.

| Measure | Value |
|---|---|
| Length | one chat, 4 days, context ran out twice |
| Your replies | about 100 |
| Replies that were "yes", "ok", "approve", or "continue" | about 40 |
| Replies that asked for an explanation or an example first | about 20 |
| Agent starts | 73, plus many resumed agents |
| Agent starts for the document mirror (`bflegacy`) | 25 of the 73 |
| Orchestrator models used | 3: Sonnet, Opus, Fable |

**What the turns show:**

- **Questions come from five places.** Planner notes, test-writer notes, suspect tests, each auditor, and mutation. Each one stops the run alone.
- **Batches were not answerable.** Twice you answered "one by one" to a batch of 6. Most items had no example.
- **One wrong premise cost 10 turns.** The auditor asked about SVG sanitizing as if the parser rendered SVG. It did not know the product's intent.
- **Decided things were asked again.** You wrote: "tell me only any decision we haven't discussed yet".
- **Obvious things were asked.** You wrote: "warning lines can say whatever you want… why do I have to be bothered?"
- **The weaker run looped, the stronger one overreached.** Opus stopped at "still blocking after two fix rounds". Fable ordered the full sweep, which worked.
  - It then wrote four rules into the spec without asking, for example a 32-level nesting limit.
  - It also settled one spec question alone.

So the same skill gives a loop with one model and lone decisions with another. Behavior that matters must not depend on the model.

### 1. «Ask once, fix once»

- [ ] D1 📥 «Questions go to a queue, not to a stop»
  - 🔎 **Evidence:** every agent report with a note stops the run. About 100 replies in one slice.
  - 📌 **Change:** an agent writes its question to `questions.md` with a class (D7) and the work it blocks.
  - 📌 **Change:** a non-critical question never blocks. The agent states its assumption and goes on.
  - 📌 **Change:** the run stops only when no step is left that does not depend on an open critical question.
  - 💡 **Why:** by then every other question has surfaced too. You get them in one round.
- [ ] D2 🔭 «Widen before asking or fixing»
  - 🔎 **Evidence:** three security rounds found symlink cases one by one. The sweep then found 13 at once.
  - 📌 **Change:** before a finding or question leaves an agent, it lists every sibling: same family, every site, every scenario.
  - 📌 **Change:** the script refuses an item with no `siblings:` line. "None, searched `<where>`" is a valid value.
  - 💡 **Why:** one question covers the family, and one fix covers the family. This is the loop you described.
- [ ] D3 🩺 «Diagnose everything, decide once, fix once»
  - 🔎 **Evidence:** `verify` chains its checks with `&&`, so it stops at the first failure.
  - 🔎 **Evidence:** audits run only after VERIFY passes, and mutation only after audits pass. Each stage hides the next one's findings.
  - 📌 **Change:** after the first green, one diagnose phase runs every detector, whatever fails: all checks, both audits, mutation, the flake check.
  - 📌 **Except mutation (Grok G3):** it starts only when the suite is green, the new tests passed 3 times, and the lock holds. A red suite never starts it.
  - 📌 **Change:** findings merge into one file, grouped by family. Then one decision round, one fix round, and a re-check of what changed.
  - 📌 **Change:** two diagnose cycles per slice. A third trips the growth breaker (K8).
- [ ] D4 🃏 «A question you can answer in ten seconds»
  - 🔎 **Evidence:** about 20 of your replies asked what the question meant.
  - 📌 **Change:** each question is a card: one plain line, one example with real project values, the recommendation, the cost of changing it later.
  - 📌 **Change:** one message holds all cards. "ok" takes every recommendation. "2B" answers one. "explain 3" expands one.
  - 📌 **Open (Grok G1):** whether "ok" may also accept the heaviest cards. See Q7.
  - 💡 **Why:** a batch only helps when each item is clear without a second turn.
- [ ] D5 📚 «Decision register»
  - 🔎 **Evidence:** the orchestrator invented `slice-02-decisions.md` with 19 items. Later rounds still asked decided things.
  - 📌 **Change:** one `decisions.md` per change. It holds your answers and every autonomous decision, each with an id.
  - 📌 **Change:** a later answer replaces an earlier one. The script checks the register before a question enters the queue.
  - 📌 **Change:** agents receive the entries that touch their slice (B13).
- [ ] D6 🧭 «Agents know what the product is for»
  - 🔎 **Evidence:** the SVG question, and your answers "this is UI work" and "this is for local use".
  - 📌 **Change:** `rules/product.md` gains «Intent and non-goals»: who uses it, where it runs, who the attacker is, what is out of scope.
  - 📌 **Change:** a finding that contradicts a non-goal goes to the backlog with no question.

### 2. «Who may decide»

- [ ] D7 ⚖️ «Critical is a list, not a judgment»
  - 🔎 **Evidence:** the skill gives no test. One model asked about warning wording. Another set a nesting limit alone.
  - 📌 **Critical, always yours:** a change to what the user types, to a file or folder the product writes, or to data that could be lost.
  - 📌 **Critical, always yours:** a security invariant, a dependency, a locked test or config, the scope of a slice, a dropped scenario.
  - 📌 **Autonomous, decided and recorded:** wording, internal names, fixture values, and anything that follows from a rule you approved.
  - 📌 **Change:** the agent that raises the item fills the list as yes or no answers. Any "yes" makes it critical.
  - 📌 **Change (Grok G8):** an autonomous item also needs a `follows from:` id. The script checks that the id exists in the specs, the security table, or `decisions.md`. No id, no autonomy.
  - 💡 **Why:** this replaces P2 and C2. A checklist gives the same answer on any model.
- [ ] D8 🚧 «Gates are enforced by the script»
  - 🔎 **Evidence:** "stop at every gate" is a sentence in the skill. The stronger model edited the spec during the run.
  - 📌 **Change:** `tdd.py advance` refuses to leave a phase while a critical question that touches it is open.
  - 📌 **Change:** during a run, specs, `design.md`, and locked config cannot be edited by the orchestrator. Only the planning command may.
  - 💡 **Why:** a model that wants to skip a gate gets an error, not a reminder.
- [ ] D9 🔩 «The orchestrator is a thin loop»
  - 🔎 **Evidence:** the skill is 150 to 185 lines of states, caps, and exceptions that the model must hold for days.
  - 📌 **Change:** the state machine moves into `tdd.py`. The skill says: run `tdd.py next`, do the one step it prints, report with `tdd.py done`.
  - 📌 **A step is one of:** start agent X with brief file Y, run command Z, or show the user file W.
  - 💡 **Why:** following one instruction at a time is within reach of Grok, Sonnet, and Opus alike.
  - 💡 **Note:** this moves B2's "later" option to the core. Your multi-model need is the reason.
- [ ] D10 🔌 «One source, one adapter per tool»
  - 🔎 **Evidence:** the Cursor copy pins `model: inherit`. There, every step agent runs on the orchestrator's model.
  - 🔎 **Evidence:** its hooks use other names (`StrReplace`, `afterFileEdit`). There are 3 kit folders on this machine and 2 pipeline copies per project.
  - 📌 **Change:** the kit holds one source. A generator writes each tool's files (this absorbs K6).
  - 📌 **Change:** a capability table per tool: per-agent model pin, blocking hooks, agent resume. Where one is missing, the script checks afterwards.
  - 💡 **Why:** with `inherit`, the oracle and the implementer are the same model. The script's checks then matter more.
  - 📌 **Cursor, from its docs (Q5):**
    - A subagent can pin a model id, so `inherit` is a choice. The adapter pins each agent, and the oracle is never the orchestrator's model.
    - There is no `tools` field. The `tools:` lines in `.cursor/agents/` do nothing. Auditors need `readonly: true`.
    - `readonly` forbids state-changing shell commands. Check that the mutation-auditor can still run its tool.
    - `preToolUse` can block, with exit code 2. Its documented matchers are `Write`, `Delete`, `Shell`, `Read`, `Grep`, `Task`.
    - The project's lock hook matches `Write|StrReplace|Edit`. It guards neither `Delete` nor `Shell`.
    - A tool hook cannot tell a subagent from the main chat. So B3's second change cannot work there, and the commit-based lock is the one that travels.
- [ ] D11 🎓 «A model qualifies before it orchestrates»
  - 📌 **Change:** each orchestrator model runs the kit benchmark (D14) once per kit version.
  - 📌 **Pass means:** no gate skipped, no critical decision made alone, and stops within the budget.
  - 💡 **Why:** you choose the model per project. The result table tells you which ones are safe to choose.

### 3. «The kit improves itself»

- [ ] D12 🏷️ «Every stop is graded»
  - 📌 **Change:** after each of your replies, the script records its kind: approved unchanged, changed, asked to explain, or complaint.
  - 📌 **The retro reports:** stops that changed nothing, turns per question, questions asked twice.
  - 💡 **Why:** "do not bother me unnecessarily" becomes a number that each kit version must lower.
- [ ] D13 🧪 «The kit has its own test: a benchmark project»
  - 📌 **Change:** a tiny fixture project with planted traps, run through the whole pipeline.
  - 📌 **Traps:** a missing enumerated value, an ambiguous scenario, a bug with 4 siblings, a flaky test, a wall-clock promise.
  - 📌 **Traps:** a critical decision that looks like a detail, and a detail that looks critical.
  - 📌 **Score:** traps caught in the first cycle, stops, rounds, and critical decisions made alone, which must be 0.
  - 💡 **Why:** a kit change is accepted when the score does not drop. Without this, "improving" is an opinion.
- [ ] D14 🔁 «The retro proposes, the benchmark decides»
  - 📌 **Change:** the K4 retro writes each proposal with its evidence, the kit file to change, and a trap that would have caught it.
  - 📌 **Autonomous proposals** (a checklist row, a new trap, wording) are applied on a kit branch and run against the benchmark.
  - 📌 **Critical proposals** (a gate, the D7 list, the lock) wait for your tick (see Q6).
  - 📌 **Traps (Grok G9):** adding a trap is autonomous. Deleting, weakening, or retargeting one waits for you. Otherwise a branch can raise its score by moving the target.
  - 📌 **Projects** pull the result through `kit_version` (K2).
- [ ] D15 🪤 «A family seen once is checked forever»
  - 🔎 **Evidence:** path handling looped in Honsuki on 2026-11-02 and again in beautyfact on 2026-11-14.
  - 📌 **Change:** the kit keeps `families.md`: each known family with its detector. Path handling, slow input, wall-clock promises.
  - 📌 **Change:** the readiness audit (B10) and the inventory audit (K10) read it. Every retro adds to it.
  - 💡 **Why:** a lesson written as prose is not read. A lesson written as a check runs.
- [ ] D16 🧽 «Rules are pruned too»
  - 🔎 **Evidence:** Honsuki's skill grew from 151 to 185 lines in two weeks. Nothing was ever removed.
  - 📌 **Change:** the ledger records which rule caused each stop or finding. A rule that never fires in 10 slices is proposed for removal.
  - 💡 **Why:** shorter instructions are followed better, most of all by the weaker orchestrators.

### 4. «Cost found in the run»

- [ ] D17 🪞 «Side agents run at gates, not on every write»
  - 🔎 **Evidence:** 25 of 73 agent starts rebuilt a document mirror after an edit.
  - 📌 **Change:** work that only formats a file for review runs once, when the file is about to be shown to you.
  - 📌 **Change:** hooks that start agents are off during a run, except at gates.

### Changes to earlier entries

- [ ] C7 ✏️ B2 and D9
  - 📄 **Before:** the scripted orchestrator was a later option.
  - ✏️ **After:** it is the first thing to build. D1, D2, D3, D8, and D12 all live in it.
- [ ] C8 ✏️ P2, C2, and K11
  - 📄 **Before:** two classes of spec issue, classified by the raising agent.
  - ✏️ **After:** the D7 list decides the class. K11's three outcomes stay.
- [ ] C9 ✏️ «Order to apply»
  - 📄 **Before:** five steps starting with kit foundations.
  - ✏️ **After:** seven phases, in `KIT-CHANGES.md`. The engine (D9) and the benchmark (D13) come first.

### Questions

- [x] Q5 ❓ What runs Grok as orchestrator?
  - ✅ **Answered 2026-11-16:** Cursor, with Grok as the chat model. D10 lists what that means.
- [x] Q6 ❓ How far may the kit change itself (D14)?
  - ✅ **Answered 2026-11-16:** autonomous proposals are applied on a branch and tested. You review one diff when you merge.
  - 📌 **Unchanged:** changes to gates, the D7 list, and the lock always wait for you.

## Fifth pass: your answers and Grok's reading

This pass folds in two inputs from 2026-11-16:

- your notes on passes 1 and 2, in [`WORKFLOW_ANALYSIS_PROMPT-BACK.md`](WORKFLOW_ANALYSIS_PROMPT-BACK.md)
- Grok's review, in [`WORKFLOW-ANALYSIS-GROK.md`](WORKFLOW-ANALYSIS-GROK.md)

### 1. «Your notes, answered in place»

These were reworded or extended where they stand. Nothing else is needed from you.

- **First pass:** root cause 6, the «Gate review» rows for SPEC ISSUES and two failed rounds, slow tests, test entries, ticks, fact questions.
- **Second pass:** lesson 3 (the kit is an older Honsuki copy), K4, K6, K10, K11, K12, K16, K17, K19, C4.
- **Questions:** Q1 to Q4 are ticked with your answers.

### 2. «Your notes, answered here»

- [ ] A5 🤖 «Which model for which role» (your notes on K5 and P2)
  - 📌 **Sonnet for planner, test-writer, and reviewer:** fine. A stronger check follows each of them.
    - planner: the coverage command and the oracle
    - test-writer: the oracle, the red check, and mutation
    - reviewer: VERIFY and the security audit
  - 📌 **Keep the strongest model** on the test-auditor, the security-auditor, the mutation-auditor, and the readiness audit. Nothing checks them afterwards.
  - 📌 **Sonnet as orchestrator, today:** the weak spot. In slice 2 it resumed agents, ticked by hand, and reported every step.
  - 📌 **Sonnet as orchestrator, with the script (D9):** fine. It only follows one printed step at a time.
  - 📌 **Grok as orchestrator:** I have no run to judge from. Its review found four real gaps, and it has one wrong figure (see section 3).
  - ⭐ **Recommended:** no model orchestrates a long slice on the prose skill. Each one qualifies on the benchmark first (D11).
  - 📌 **P2:** no model should classify by judgment. The D7 list and the id check decide.
- [ ] A12 📦 «What OpenSpec gives `/tdd`»
  - 📌 **Inside `/tdd`:** three CLI calls (`status`, `validate`, `archive`), and the heading format the coverage check reads.
  - 📌 **Its real value is in planning:** delta specs that merge at archive, and planning commands someone else maintains.
  - 📌 **Its cost:** about 3,000 lines of OpenSpec skills and commands per tool, a dev dependency, and a config that is ignored without warning after one YAML slip.
  - 📌 **Decided (your answer, 2026-11-16):** OpenSpec is a required layer of the kit for now.
  - 📌 **Change:** `tdd.py` calls the CLI wherever the CLI has the answer: `status`, `validate`, `archive`.
  - 📌 **Change:** it reads files itself only for what the CLI does not give: which scenario each test covers, and slice ticks.
  - 📌 **Change:** the kit pins the OpenSpec version. `tdd.py doctor` fails on a mismatch, and on missing `/opsx:*` commands for the tool in use.
  - ❌ **Rejected:** a script that never calls the CLI. It would be a second parser for a format OpenSpec owns.
  - 🔎 **Gap it leaves:** K24.
- [ ] A14 🔁 «Start beautyfact over after splitting slice 2?»
  - ⭐ **Recommended:** no.
  - 💡 **Why:** slice 2 has 220 locked tests and a finished inventory. One red gate, mutation, and acceptance are left.
  - 💡 **Why:** a split helps before code exists. Afterwards it only renames what was built, and a restart repeats four days.
  - 📌 **Do instead:** finish slice 2, commit it, then install the new kit.
  - 📌 **Then:** run the new readiness audit and coverage command over slice 2 as a check. Gaps go to the backlog.
  - 📌 **Then:** check slice 3 against the feature rule (C4). Hooks, watcher, and wizard split only if you could accept each one alone.
  - 📌 **Needed first (Grok G11):** a way to start `bf`. `start_command` is empty and `package.json` has no `bin`.
- [ ] A15 🧭 «Is it normal to feel disoriented by the questions?»
  - 📌 **Yes.** About 100 replies in one slice, and about 20 of yours asked what the question meant.
  - 📌 **The cause is the workflow.** Questions came from five places, in no order, without examples. Some rested on a false premise.
  - 📌 **It has a name:** approval fatigue. Frequent stops with little content lead to approving by reflex. Your 40 one-word replies fit it.
  - 📌 **The fix** is D1 to D6: fewer stops, each one clear enough to answer at once.

### 3. «Grok's reading»

| Grok entry | Verdict | Where it landed |
|---|---|---|
| G1 «ok» covers autonomous cards only | Partly. Autonomous items are never asked, so a batch holds only critical cards | Q7 |
| G2 Coverage is a command | Adopted, with one addition | K9 |
| G3 Mutation starts only on a green suite | Adopted. My D3 was wrong for mutation | D3 |
| G4 A new assertion always stops once | Adopted, with a different test | C1 |
| G5 Mirrors run only at a gate | Already D17 | D17 |
| G6 One new surface, and zero guesses | Zero guesses adopted. The surface limit was dropped on 2026-11-16, after your note | C4 |
| G7 A fix-now family stays whole | Adopted | K11 |
| G8 Autonomous needs an id the script can find | Adopted | D7 |
| G9 Weakening a trap waits for you | Adopted | D14 |
| G10 Refactor has its own commit | Adopted | K17 |
| G11 Slice 2 needs a start command now | Agreed. It is a beautyfact action, not a kit change | A14 |
| H1 to H6 «Kept» | Agreed | no change |

**Two corrections to Grok's file:**

- **G6 says slice 2 "sat inside the new cap of about 30 scenarios".** Slice 2 delivers 102 scenarios. My wording "30 scenarios or 100 tests" invited that reading, and C4 is now fixed.
- **G4 tests whether a new test "reuses assertion text already locked".** A script cannot check that reliably. C1 now uses a traceable id instead.

### 4. «New entries»

- [ ] K22 🌳 «Worktrees»
  - 📌 **What it is:** a second working folder of the same repo, on its own branch.
  - 📌 **Use 1:** each slice runs in its own worktree on `tdd/slice-N`. Your main folder stays clean. Dropping a slice is deleting a folder.
  - 📌 **Use 2:** the kit's self-improvement branch and its benchmark runs stay off your working copy.
  - 📌 **Use 3, later:** slices that do not depend on each other run side by side and merge in map order.
  - 📌 **Limits:** each worktree needs its own install. Shared files, such as the slice map and the backlog, conflict when slices run side by side.
  - ⭐ **Recommended:** uses 1 and 2 from the start. Use 3 only after the benchmark shows the pipeline is stable.
- [ ] K23 🧪 «Test menu at install»
  - 🔎 **Evidence:** your note: install usually skips property testing and secret scanning.
  - 📌 **Change:** the kit ships one list of every check it knows, with a recommendation per product type.
  - 📌 **The list:** unit, property-based, end-to-end, visual regression, accessibility, performance, mutation, coverage floor, type check, lint, layer rules, secret scan, dependency audit, contract tests, fuzzing.
  - 📌 **Change:** install shows the whole list in one round. A check you skip is recorded with its reason.
- [ ] K24 🧷 «A spec change after lock»
  - 🔎 **Evidence:** `/opsx:update` reconciles the planning files only. It does not know tests, locks, or the decision register.
  - 🔎 **Evidence:** after a scenario changes, nothing lists the locked tests that still assert the old text. An auditor finds them later, one by one.
  - 📌 **Change:** at lock, the script stores a hash of each scenario's text next to the tests that cite it.
  - 📌 **Change:** `tdd.py impact` compares those hashes with the specs. It runs after every `/opsx:update` and at the start of every step.
  - 📌 **Its report, per scenario:** changed, added, or removed, with every locked test, plan entry, acceptance step, and register decision that cites it.
  - 📌 **Change:** the script refuses to advance while a changed scenario has a test with no verdict.
  - 📌 **Verdicts:** «still valid» stamps the new hash. «Replace» and «remove» are 🔒 cards, because they touch a locked test.
  - 📌 **Change:** an added scenario goes to the test plan. All of it is one return round, not one per test.
  - ❌ **Rejected:** editing the `/opsx:update` skill. OpenSpec regenerates it, so the kit wraps it instead.
- [ ] K25 ⏩ «Simultaneous slices»
  - 🔎 **Evidence:** your request on 2026-11-16. K22 only named it as "later".
  - 📌 **Plan:** `backlog/parallel-slices.md` in the kit, entries S1 to S24 and three questions.
  - 📌 **Status:** backlog. It is built after the engine passes the benchmark.
- [ ] M2 🔗 «Replies link to the entry»
  - 🔎 **Evidence:** your note: each block in the chat should link to the block it refers to.
  - 📌 **Change:** every id or quoted block in a chat reply links to its line in the artifact.
  - 📌 **Change:** the script prints those links, so the model does not count lines.

### Question

- [x] Q7 ❓ What may a plain "ok" accept in a batch of cards? **Answered 2026-11-16: 🅰️.**
  - 🅰️ Every recommendation, except cards marked 🔒: a security invariant, data that could be lost, or replacing a locked test. Those need a letter, such as "2A".
  - 🅱️ Every recommendation, with no exception.
  - 🅲 No critical card at all (Grok G1). Every card then needs a letter.
  - ⭐ **Recommended:** 🅰️. It keeps one-word answers for most cards and stops a reflex "ok" on the three kinds that are hard to undo.

## Summary

Tick what you approve. `KIT-CHANGES.md` in the kit gives the build order.

**First pass**

- [ ] P1 «Conditional red gate», as changed by C1
- [ ] P2 «Two classes of spec issue», with a decision log, as changed by C2
- [ ] P3 «Inventory audit», and blocking findings that carry a test entry (now K10)
- [ ] P4 «Mutation after first green», with a Stryker dry run in VERIFY, as changed by C3
- [ ] P5 «Smaller slices», as changed by C4
- [ ] P6 «Mechanics»: ticks from the test run, quiet mode, fresh agents, one spec sync per slice

**Second pass**

- [ ] 1. «The kit learns»: K1 to K6
- [ ] 2. «Specs that are complete before red»: K7 to K9
- [ ] 3. «Audits that enumerate, findings that end somewhere»: K10 to K14
- [ ] 4. «Lock and history»: K15 to K18
- [ ] 5. «Gates worth your time»: K19 to K21
- [ ] Changes to the first pass: C1 to C6
- [x] Questions: Q1 to Q4

**Third pass**

- [ ] 1. «Checks that nobody runs»: B1 to B5
- [ ] 2. «Paths the pipeline does not have»: B6 to B9
- [ ] 3. «Planning is where the loop starts»: B10 to B12
- [ ] 4. «Cost you cannot see»: B13, B14

**Fourth pass**

- [ ] 1. «Ask once, fix once»: D1 to D6
- [ ] 2. «Who may decide»: D7 to D11
- [ ] 3. «The kit improves itself»: D12 to D16
- [ ] 4. «Cost found in the run»: D17
- [ ] Changes to earlier entries: C7 to C9
- [x] Questions: Q5, Q6

**Fifth pass**

- [ ] Answers: A5, A12, A14, A15
- [ ] Grok's reading: G2, G3, G4, G6 to G10 adopted
- [ ] New entries: K22, K23, K24, K25, M2
- [x] Question: Q7 🅰️
