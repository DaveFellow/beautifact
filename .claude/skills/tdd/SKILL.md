---
name: tdd
description: "Implement a planned change slice by slice through the redesigned strict TDD workflow: test plan, red with mechanical anti-cheat gate, cheat-only oracle, cryptographic test lock, green with VERIFY, parallel scoped audits, diff-scoped mutation, and lean built-tool acceptance. Use for /tdd, /tdd <change number or name>, or when the user asks to implement, continue, or resume a change."
argument-hint: "[change number or name]"
---

# /tdd — strict TDD workflow

This skill mirrors `.agents/skills/tdd/SKILL.md`. Read and follow `.agents/skills/tdd/SKILL.md` for the complete step-by-step playbook, mechanical commands (`tests_lock.py`, `spec_guard.py`, `tdd_checks.py`), 3-tier Ask-vs-Assume policy, diff-scoped Stryker rules, lean acceptance format, and the **2027-01-04** model switch-back reminder.

## Key differences when run in Claude Code

- If an agent is listed in `agent_targets` in `.claude/tdd-config.json`, invoke it through T3 Code's `delegate_task` using the mandatory brief template in `.agents/skills/tdd/SKILL.md`.
- If an agent is not listed in `agent_targets`, invoke the matching Claude Code native subagent in `.claude/agents/<role>.md` (never `fork`).
- Keep `.claude/tdd/state.json` updated at every step boundary so you can cancel mid-slice and resume cleanly in a new chat.
- After accepting a slice, open the next slice's chat yourself, as «Working ahead across slices» in `.agents/skills/tdd/SKILL.md` describes.
