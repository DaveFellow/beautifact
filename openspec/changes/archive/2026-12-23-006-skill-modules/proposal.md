**Status:** next · **Depends on:** nothing

# Proposal

## Why

- The writing skill lists every variation of the active *«theme»*, and the agent reads the whole list each time.
- With the `webawesome` theme, that is about 4,700 tokens for each artifact.
- `bf init` always installs for Claude Code and Cursor, whichever agent you use.

## What changes

- `SKILL.md` becomes the main skill: the writing rules, and a map with one line per type.
- Each type with variations gets its own *«module»*, a file such as `types/diagram.md` that lists them.
- The agent opens only the *«modules»* it needs.
- `bf init` asks which agent you use, then which others you want, and installs only for those.
- You can choose Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, OpenCode, or Antigravity.
- `--agents claude,codex` skips the questions.
- *«Gemini CLI»*, *«OpenCode»* and *«Antigravity»* also get a block against reading `beautifact/`.

## Capabilities

- `agent`: the generated writing skill.
- `wizard`: the files `bf init` writes, and the new `bf guard` command.

## Impact

- `bf init` writes more files for a theme with variations, for Claude Code and for Cursor.
- A project with the *«default»* theme gets the same files as today, because its types have no variations.

## Out of scope

- The `beautifact-themes` skill and the theme files.
- The output of `bf legend`, which still prints the whole list.
- Automatic rebuild for Codex, Gemini CLI, GitHub Copilot, OpenCode, and Antigravity.
