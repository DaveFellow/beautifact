---
paths:
  - "openspec/**"
  - ".claude/tdd/**"
  - "acceptance/**"
---

# Workflow details

## Planning (one phase for the whole product)

- One OpenSpec change holds:
  - the proposal
  - one `design.md` (architecture and decisions)
  - every capability spec
  - `tasks.md`, which is the **slice map**: each slice names the requirements it delivers
- The user approves it once. Slices get their detail from these global documents; nothing is planned per slice.
- The capability specs are compiled from the user's approved specs. They are AI-facing: the user reviews only what changed or is uncertain, through a review file.
- OpenSpec skills and commands in `.claude/` stay vanilla; project rules live in `openspec/config.yaml` and here.

## Implementation (`/tdd`)

- It replaces OpenSpec apply, which is never used. It runs the slices of the change **in order**: approving a slice's acceptance starts the next slice automatically.
- Per slice: `test-planner` → `test-writer` (red) → `test-auditor` (oracle) → `implementer` (green) → optional `refactorer` → VERIFY → audits (`reviewer`, `design-auditor` for UI, `security-auditor`) → `mutation-auditor` → `acceptance-writer`.
- Each step runs in its own fresh subagent. Never write tests and production code in the same context. The main session only orchestrates and stops at the user's gates.
- After the last slice is accepted, `/tdd` archives the change (`openspec archive`). A later feature becomes a new change with the same single planning phase.

## Gates and the pre-approval toggle

- Each slice has three gates: the **test plan**, **red**, and **acceptance**.
- **Test plans can be pre-approved.**
  - When the user says "pre-approve test plans" (or similar) at any prompt, record it in `.claude/tdd/prefs.json` and keep doing what you were doing. It applies from the next test plan on.
  - "Manual test plans again" turns it off the same way.
  - A pre-approved plan still stops if its coverage check finds a gap or the planner reports NOTES.
- **A clean red locks without a stop.** Clean means: audit PASS, baseline check passed, failures match the MUST FAIL line, STATIC passed, red's NOTES say "none", and every entry that supersedes an earlier test passed the mechanical `WEAKENED` check and the auditor's strengthened-or-equal judgment. Anything else stops at the red gate, because approving red locks the tests.
- **Acceptance always stops.** Approving it moves on to the next slice.

## Other rules

- **Scope:** stay inside the slice. If something it needs is missing or wrong, say so and propose an edit to the planning artifacts (`/opsx:update`) instead of quietly widening it.
- **Code meets the gates up front:**
  - Write code that already satisfies the rules in `.claude/rules/`, `npm run verify`, and the auditors' checklists. They are the same rules.
  - The implementer runs `verify_command` before reporting.
  - Every retry loop is capped at 2 rounds, then stops for the user.
