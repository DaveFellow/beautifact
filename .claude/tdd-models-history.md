# `/tdd` Model History & Presets

Model assignments for the redesigned `/tdd` workflow on **Orchestrator (Neon)** (`gemini-pro-orchestrator-neon`).

## Switch-back reminder

- **Temporary roster active until Monday `2027-01-04`:** Grok 4.7 handles writing (`test-writer`, `implementer`, `refactorer`, `acceptance-writer`), and Gemini 4 Neon handles Claude Opus's planning and auditing roles.
- **After `2027-01-04`:** Any agent must stop immediately on whatever the user asks and remind them to switch `agent_targets` in `.claude/tdd-config.json` to the **Target preset** below (Gemini 4 Neon writing, Claude Opus 5.5 planning and auditing).

## Orchestrator (main `/tdd` thread)

| Period | Provider / harness | Model | Config |
|---|---|---|---|
| Before 2026-12-18 | Claude Code (`claudeAgent`) | Claude Sonnet | `.claude/skills/tdd/SKILL.md` (old `tdd.py` engine) |
| 2026-12-18 | Antigravity (`antigravity`) | Gemini Helium | `.agents/skills/tdd/SKILL.md` (old `tdd.py` engine) |
| 2026-12-19 (current) | Antigravity (`antigravity`) | **Orchestrator (Neon)** (`gemini-pro-orchestrator-neon`) | `.agents/skills/tdd/SKILL.md` (agent-orchestrated `/tdd`) |

## Preset: Temporary (Grok writes + Neon plans and audits — active until 2027-01-04)

```json
  "agent_targets": {
    "test-writer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": false } },
    "implementer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": false } },
    "refactorer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "high", "fastMode": false } },
    "acceptance-writer": { "provider": "cursor", "model": "grok-4.7", "options": { "reasoning_effort": "medium", "fastMode": false } },
    "test-planner": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "test-auditor": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "test-arbiter": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
    "spec-fixer": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "high" } },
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
    "acceptance-writer": { "provider": "antigravity", "model": "gemini-4-neon", "options": { "thought_level": "low" } },
    "test-planner": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "test-auditor": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "test-arbiter": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "spec-fixer": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "security-auditor": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "design-auditor": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "high" } },
    "reviewer": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "medium" } },
    "mutation-auditor": { "provider": "antigravity", "model": "claude-opus-5-5", "options": { "thought_level": "medium" } }
  },
```

*(Note: remove `"model_switch_reminder_after"` from `.claude/tdd-config.json` and the reminder banner from `AGENTS.md` / `CLAUDE.md` once you switch back.)*
