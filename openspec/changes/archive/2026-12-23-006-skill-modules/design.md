# Design

## What to check

- `bf guard` is a new command. The *«Antigravity»* hook calls it.
- `beautifact/config.json` gets a new `agents` list.
- `bf init` deletes files for the first time, and only files it generated.
- *«Antigravity»* reads `AGENTS.md`, and its read tool is `read_file`. Checked on 2026-12-23 with `agy` 1.6.1.
- *«Gemini CLI»* source code refuses an ignored file in `read_file`. It was not run, because it is not installed.

## Decisions

- [ ] D1 🧭 *«Skill modules»*
  - 📌 **Decision:** one main skill with a map, and one module per type with variations.
  - ❌ **Rejected:** modules by group, such as "planning" or "review".
  - 💡 **Why:** your theme's types are already folders, so nobody has to define groups.
- [ ] D2 🧭 *«Where each agent's files go»*
  - 📌 **Decision:** *«Claude Code»* uses `.claude/skills/` and `CLAUDE.md`.
  - 📌 **Decision:** *«Cursor»* uses `.cursor/skills/` and `AGENTS.md`.
  - 📌 **Decision:** *«Codex»*, *«GitHub Copilot»*, *«OpenCode»* and *«Antigravity»* share `.agents/skills/` and `AGENTS.md`.
  - 📌 **Decision:** *«Gemini CLI»* uses `.agents/skills/` and `GEMINI.md`.
  - ❌ **Rejected:** one skill folder of its own for each agent.
  - 💡 **Why:** most agents already read the shared folder.
- [ ] D3 🧭 *«Saved choice»*
  - 📌 **Decision:** `"agents"` in `beautifact/config.json`, with `claude`, `cursor`, `codex`, `gemini`, `copilot`, `opencode`, `antigravity`.
  - ❌ **Rejected:** asking on every run.
  - 💡 **Why:** you answer once.
- [ ] D4 🧭 *«Read blocks»*
  - 📌 **Decision:** *«Gemini CLI»*, *«OpenCode»* and *«Antigravity»* get a block inside your project.
  - ❌ **Rejected:** writing to your personal settings, or to *«Codex»*'s permission setup.
  - 💡 **Why:** `bf init` stays inside your project and never takes over your permissions.
- [ ] D5 🧭 `bf guard`
  - 📌 **Decision:** a command that reads the agent's request and answers allow or deny.
  - 📌 **Decision:** it allows the read when it cannot understand the request.
  - ❌ **Rejected:** refusing on unknown input.
  - 💡 **Why:** the block saves tokens. It should never stop your agent's work by mistake.

## 🔒 Security

- `bf init` writes only inside your project, and never through a symlink or a hard link.
- It deletes only files it generated.
- To warn you about an old module behind a symlink, it may read that file's first line through the link. It never prints, writes, or deletes it.
- The `SKILL.md` paths it writes belong to beautifact whatever they hold, so hand edits there are lost on a new run or a drop.
- The read blocks save tokens. They are not a security boundary, and a terminal command can still read the folder.
- `bf guard` only compares a path. It never opens or runs what it receives.

## Summary

- [ ] Skill: D1
- [ ] Agents: D2, D3
- [ ] Read blocks: D4, D5
