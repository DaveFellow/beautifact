# Workflow guide

How a change goes from approved plan to working code with `/tdd` on **Orchestrator (Neon)**. This guide is for you; the agent rules live in `AGENTS.md`, `.claude/rules/`, `.claude/tdd-config.json`, and `.agents/skills/tdd/SKILL.md`.

## What to check

- Greenfield work uses OpenSpec once; brownfield incremental features use `/feature`.
- `/tdd` runs on **Orchestrator (Neon)** without `tdd.py` loops or `openspec` CLI calls.
- Anti-cheating stays mechanical (`tests_lock.py`, Red-Gate, cheat-only `test-auditor`, diff-scoped Stryker).
- Hard-to-undo choices pause and ask you (`🟨 ***YOUR CALL***`) instead of auto-settling silently.

## 1. The cycle at a glance

```text
 PLANNING (/feature or OpenSpec)
   │
   ▼
 PER SLICE (/tdd on Orchestrator Neon, fresh subagent per step)
   TEST PLAN ─► RED + Mechanical Red-Gate ─► Cheat-Only ORACLE ─► 🔒 LOCK
   ─► GREEN + VERIFY ─► [REFACTOR] ─► Parallel Scoped AUDITS
   ─► Diff-Scoped MUTATION ─► Lean ACCEPTANCE (🟨 gate) ─► 🟩 new chat for next slice
```

- **Each step runs in its own fresh subagent across model families**, so the agent writing code never shares a context with the agent that wrote or audited the tests.
- **Tests and test config lock cryptographically** through `tests_lock.py` and `PreToolUse` hooks in Antigravity, Cursor, and Claude Code.
- **Each slice is self-contained via `.claude/tdd/state.json`.** You can cancel mid-slice and resume in a new chat at any time, and completed slices hand off to a fresh chat to save Google AI Pro quota.

## 2. Reading the agent's replies

| Marker | What it asks of you |
|---|---|
| 🟦 ***NEXT · same chat*** | Paste the fenced command in this chat. |
| 🟩 ***NEXT · new chat*** | Open a fresh chat, then paste the command. |
| 🟨 ***YOUR CALL*** | Paused until you approve, reject, or answer. |
| 🟧 ***YOU RUN*** | Run the fenced command yourself; the agent will not. |
| 🟥 ***STOP*** | Something blocks progress; the agent says what and why. |

## 3. Implementing (`/tdd`)

Open a new Antigravity chat on **Orchestrator (Neon)** and run:

```text
/tdd
```

Without a number, `/tdd` resumes `.claude/tdd/state.json` if a slice is in progress, or else starts the lowest-numbered open change folder under `openspec/changes/`.

### Anti-cheating without multi-hour loops

- **Mechanical Red-Gate runs first (5 seconds):** checks baseline lock, typecheck, lint, layers, JUnit red failures, and an anti-cheat scan (blocking `.skip`, `.only`, `.todo`, `@ts-ignore`, and `vi.mock` on `src/`).
- **Cheat-only `test-auditor` (max 1 retry):** blocks only on weak assertions, mocked code, missing scenario checks, or unauthorized diffs.
- **Diff-scoped Stryker (max 1 return pass):** runs `stryker run --mutate <slice changed src/*.ts>` (~1–2 minutes instead of repo-wide runs), skips `mutation-auditor` when zero survivors remain, and caps gap additions at one pass.

### Your gates and stops

- **Acceptance (mandatory per slice):** Shows `acceptance/slice-NN-*.md` with your manual/UI walks (`W1`, `W2`), 2 to 4 real `dist/bin.js` sample outputs (actual stdout and HTML), a compact locked-test map for every remaining scenario, recorded Tier-2 assumptions, and non-blocking audit notes.
- **Tier-3 pauses (`🟨 ***YOUR CALL***`):** Hard-to-undo choices (new public API, CLI flag, config key, saved format), unapproved packages, critical security choices, spec contradictions, unplanned locked-test conflicts, or any step still blocked past its retry cap.
- **Milestone commits only:** Local commits happen only when tests lock, before an explicit refactor, when a slice is accepted, and when the change archives. Nothing is ever pushed.

## 4. Writing and chat rules

- Chat replies follow `.claude/rules/chat-style.md` (light and casual tone, whole sentences, line breaks, bullet lists).
- Reviewable Markdown files follow `.claude/rules/writing.md` («What to check», structured IDs, short concrete lines, checkbox summary).
