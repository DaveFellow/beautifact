# `/tdd` Model History & Presets

Model assignments for the redesigned `/tdd` workflow on **Claude Sonnet 5.6** (`claude-sonnet-5-6` on `claudeAgent`).

(`spec-fixer` and `acceptance-writer` were retired into `Orchestrator (Neon)` directly. `design-auditor` stays in the kit for UI projects and only runs when `design_mcp_server` is set in `.claude/tdd-config.json`.)

## Switch-back reminder

- **Temporary roster active until Monday `2027-01-04`:** Claude Sonnet 5.6 High on Claude Code (`claudeAgent`, `effort: "high"`) handles orchestrating and writing (`test-writer`, `implementer`, `refactorer`), and Claude Opus 5.6 on Claude Code (`claudeAgent`) handles planning and auditing (switched from Orchestrator Neon + Grok 4.7 on `2026-12-22`; the orchestrator moved from Claude Opus 5.6 to Claude Sonnet 5.6 on `2026-12-23`). (Switched from Claude Sonnet 5.5 on Antigravity on 2026-12-19 due to third-party quota limit.)
- **After `2027-01-04`:** Any agent must stop immediately on whatever the user asks and remind them to switch `agent_targets` in `.claude/tdd-config.json` to the **Target preset** below (Gemini 4 Neon writing, Claude Opus 5.5 planning and auditing).

## Decision to revisit on 2026-12-28

- Grok leaves the pool on `2026-12-28`. Gemini and Claude stay, and GPT may join.
- **Revisit the Stop hook then.** It was skipped on 2026-12-22 because a Claude Code Stop hook does not run for Grok on Cursor, which wrote the production code.
- A Claude Code Stop hook only helps if the `implementer` runs on Claude Code. Any other harness needs its own equivalent.

## Orchestrator (main `/tdd` thread)

| Period | Provider / harness | Model | Config |
|---|---|---|---|
| Before 2026-12-18 | Claude Code (`claudeAgent`) | Claude Sonnet | `.claude/skills/tdd/SKILL.md` (old `tdd.py` engine) |
| 2026-12-18 | Antigravity (`antigravity`) | Gemini Helium | `.agents/skills/tdd/SKILL.md` (old `tdd.py` engine) |
| 2026-12-19 | Antigravity (`antigravity`) | Orchestrator (Neon) (`gemini-pro-orchestrator-neon`) | `.agents/skills/tdd/SKILL.md` (agent-orchestrated `/tdd`) |
| 2026-12-22 | Claude Code (`claudeAgent`) | Claude Opus 5.6 (`claude-opus-5-6`) | `.claude/skills/tdd/SKILL.md` / `.agents/skills/tdd/SKILL.md` (agent-orchestrated `/tdd`) |
| 2026-12-23 (current) | Claude Code (`claudeAgent`) | **Claude Sonnet 5.6** (`claude-sonnet-5-6`) | `.claude/skills/tdd/SKILL.md` / `.agents/skills/tdd/SKILL.md` (agent-orchestrated `/tdd`) |

## Preset: Temporary (Claude Sonnet 5.6 High writes and orchestrates + Claude Opus 5.6 plans and audits — active until 2027-01-04)

```json
  "agent_targets": {
    "test-writer": { "provider": "claudeAgent", "model": "claude-sonnet-5-6", "options": { "effort": "high" } },
    "implementer": { "provider": "claudeAgent", "model": "claude-sonnet-5-6", "options": { "effort": "high" } },
    "refactorer": { "provider": "claudeAgent", "model": "claude-sonnet-5-6", "options": { "effort": "high" } },
    "test-planner": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "test-auditor": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "test-arbiter": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "security-auditor": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "high" } },
    "design-auditor": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "reviewer": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "mutation-auditor": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } }
  },
```

## Preset: Previous (Grok 4.7 High Fast writes + Claude Opus 5.6 plans and audits — replaced 2026-12-22)

```json
  "agent_targets": {
    "test-writer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": true } },
    "implementer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": true } },
    "refactorer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": true } },
    "test-planner": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "test-auditor": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "test-arbiter": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "security-auditor": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "high" } },
    "design-auditor": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "reviewer": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } },
    "mutation-auditor": { "provider": "claudeAgent", "model": "claude-opus-5-6", "options": { "effort": "medium" } }
  },
```

## Preset: Previous (Grok 4.7 High Fast writes + Neon plans and audits — replaced 2026-12-21)

```json
  "agent_targets": {
    "test-writer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": true } },
    "implementer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": true } },
    "refactorer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": true } },
    "test-planner": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "test-auditor": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "test-arbiter": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "security-auditor": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "design-auditor": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "reviewer": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "medium" } },
    "mutation-auditor": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "medium" } }
  },
```

## Preset: Target (Gemini Neon writes + Claude Opus 5.5 plans and audits — switch after 2027-01-04)

```json
  "agent_targets": {
    "test-writer": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "implementer": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "refactorer": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "test-planner": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "test-auditor": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "test-arbiter": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "security-auditor": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "design-auditor": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "reviewer": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "medium" } },
    "mutation-auditor": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "medium" } }
  },
```

*(Note: remove `"model_switch_reminder_after"` from `.claude/tdd-config.json` and the reminder banner from `AGENTS.md` / `CLAUDE.md` once you switch back.)*
