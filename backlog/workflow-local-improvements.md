# Local workflow improvements, for the kit

## What to check

- These were in this project's old workflow. Kit 0.2.0 does not have them. None is active now.
- The question for each one: is it worth adding to the kit?
- Old files are in git. Example: `git show 01ce67b:.claude/rules/autonomy.md`.
- «Uncommitted» means the text is only in the git stash named «slice-3 revertido 2026-12-03».

## Fewer stops

- [ ] L1 🤖 «Autonomous spec fixes»
  - 📌 **What:** when an audit finds a spec gap that the agreed text already answers, the run fixes it without stopping.
  - 📌 **Limit:** four conditions. Each decision goes in a log and is reported at the next stop.
  - 📁 **Old file:** `.claude/rules/autonomy.md`
  - 🔗 **Kit plan:** close to D7 and D5.
- [ ] L2 🔴 «Clean red locks without a stop»
  - 📌 **What:** red locks on its own when the audit and all checks pass and there are no notes. In the kit, red always stops.
  - 💡 **Why:** seven red gates ended in an unchanged "yes".
  - 📁 **Old file:** `.claude/skills/tdd/SKILL.md`, red step 7
  - 🔗 **Kit plan:** C1.
- [ ] L3 🟡 «Red with caveats» (uncommitted, approved 2026-12-03)
  - 📌 **What:** red may also lock when its notes name weak tests, timing-dependent tests, or an assumed input format.
  - 📌 **Limit:** every other check passed, and no note asks for a decision.
- [ ] L4 🛠️ «Test plan correction» (uncommitted, approved 2026-12-03)
  - 📌 **What:** the planner fixes a plan entry that an audit proves wrong, without a stop.
  - 📌 **Limit:** no test is removed or loosened.
- [ ] L5 📦 «Reinstall» (uncommitted, approved 2026-12-03)
  - 📌 **What:** the agent may run `npm ci` when the installed packages cannot run on this machine.
  - 📌 **Limit:** `package.json` and `package-lock.json` stay unchanged.

## Replacing locked tests

- [ ] L6 🔀 «Superseded tests»
  - 📌 **What:** a plan entry may say `supersedes: <test id>`, and red may then replace that test.
  - 📁 **Old files:** test-planner, test-writer, and test-auditor in `.claude/agents/`
  - 🔗 **Kit plan:** B7. The kit's version always stops at red.
- [ ] L7 🧷 «Weakened check»
  - 📌 **What:** the lock keeps a copy of each test. `verify --baseline <file>` fails if a replacement has fewer checks, a skip, or a weaker matcher.
  - 📌 **What:** `diff` shows old and new tests to the test-auditor.
  - 📁 **Old file:** `.claude/hooks/tests_lock.py`

## Other

- [ ] L8 🎲 «Property tests in the plan»
  - 📌 **What:** a scenario that promises something for any input becomes one entry with `property:` inputs.
  - 📁 **Old file:** `.claude/agents/test-planner.md`
- [ ] L9 🔌 «Cursor port»
  - 📌 **What:** a Cursor copy of the `/tdd` skill and 9 agents, with a model per agent.
  - 📁 **Old files:** `.cursor/skills/tdd/`, `.cursor/agents/`
  - 🔗 **Kit plan:** D10.

## Kit problems found while installing 0.2.0

- [ ] P1 `INSTALL.md` step 7 says to delete `design-auditor.md` without a design source. `doctor` then reports an error, because the manifest lists it.
  - 📌 **Here:** the file stays. `/tdd` skips it.
- [ ] P2 `INSTALL.md` step 7 says to remove the `<!-- INSTALL -->` notes. `doctor` then warns that those files differ from the kit.
  - 📌 **Here:** the notes stay.
- [ ] P3 `templates/rules/workflow.md` names `yarn verify`, but `INSTALL.md` says to copy it as-is.
  - 📌 **Here:** changed to `npm run verify`.
- [ ] P4 `doctor` hashes raw bytes. With `core.autocrlf=true`, a fresh Windows checkout changes line endings, so `doctor` would warn and the test lock could fail.

## Summary

- [ ] L1 to L5 fewer stops
- [ ] L6, L7 replacing locked tests
- [ ] L8, L9 other
- [ ] P1 to P4 kit problems
