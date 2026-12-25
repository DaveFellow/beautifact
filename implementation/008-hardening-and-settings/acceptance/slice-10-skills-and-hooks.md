# Acceptance · 008 slice 10 «Skills and hooks»

## What to check

- *«Project copy in hooks»*: `bf init` uses your project's copy, or the beautifact folder `installDir` names (S1, S3).
- A network path in `installDir` is refused (S4).
- Cursor and Antigravity keep their `node` commands.
- *«Framework message»*: init says that *«builds»* never change your framework files (S1).
- *«Leftover skills»*: init names old skill folders and deletes nothing (S2).
- There is no manual walk, because every scenario has locked tests.

## Start

```powershell
npm.cmd run build; node dist/bin.js
```

## Built-tool sample

The samples ran in a throwaway project with an `openspec/` folder and no installed copy of beautifact.

### S1 «Update an old hook»

👉 **Ran:** `node dist/bin.js init --agents claude --yes`, with an old `node node_modules/beautifact/dist/bin.js hook` hook in `.claude/settings.json`.

📄 **CLI output** (shortened):

```text
beautifact builds never change OpenSpec files, so its commands and validation keep working.
bf patch changes one block, only when you run it.
wrote: .claude/settings.json
W-hook beautifact is not in a node_modules folder of this project, so the hooks cannot run; install it in the project
```

📄 **`.claude/settings.json`** (the hook part):

```json
{"type":"command","command":"node","args":["${CLAUDE_PROJECT_DIR}/node_modules/beautifact/dist/bin.js","hook"]}
```

### S2 «Leftover skills»

👉 **Ran:** `node dist/bin.js init --agents claude --yes`, with a config that has no `agents` and a skill left in `.cursor/`.

📄 **CLI output** (shortened):

```text
leftover: no chosen agent uses .cursor/skills/beautifact/, so you can delete it
```

This slice writes no HTML, so there is no page snippet.

🔁 **Rerun it yourself:** run the commands above in an empty folder, with the full path to `dist/bin.js`.

### S3 «Configured folder»

👉 **Ran:** `node dist/bin.js init --agents claude,cursor --yes`, with `"installDir": "../bf checkout"`, a folder that holds `dist/bin.js`.

📄 **The written hooks:**

```text
claude  "command":"node","args":["${CLAUDE_PROJECT_DIR}/../bf checkout/dist/bin.js","hook"]
cursor  node "../bf checkout/dist/bin.js" hook
```

### S4 «Network share is refused»

👉 **Ran:** the same command, with `"installDir": "//host.invalid/share"`.

📄 **CLI output** (shortened):

```text
W-installDir beautifact/config.json:4 "//host.invalid/share" is not a folder path that init can use, so the project root is used
W-hook beautifact is not in a node_modules folder of this project, so the hooks cannot run; install it in the project
```

## Proven by locked tests

- Main skill: 008-S10-T1.1 to T1.5.
- Themes skill: T2.1 and T2.2.
- Theme descriptions: T3.1 to T3.5.
- Project copy in hooks: T4.2, T4.4 to T4.19, T4.20, T5.1 to T5.10 and T5.12 to T5.25.
- Leftover skills: T6.1 to T6.3.
- Framework message: 001-S04-T3.3 and T3.4.

```powershell
npx.cmd vitest run tests/e2e/project-copy-hooks.test.ts tests/agent/hook-project-root.test.ts tests/wizard/claude-hook-root.test.ts tests/wizard/claude-hook-root-mutation-gaps.test.ts tests/wizard/install-dir-limits.test.ts tests/wizard/absolute-install-dir.test.ts tests/wizard/install-dir-folder-name.test.ts tests/wizard/old-hook-and-dropped-agent-mutation-gaps.test.ts tests/wizard/hook-commands.test.ts tests/wizard/leftover-skills.test.ts tests/wizard/skill-shapes.test.ts tests/wizard/theme-descriptions.test.ts tests/wizard/skills-hooks-mutation-gaps.test.ts tests/wizard/framework-detection.test.ts
```

## Summary

- [x] Main skill and themes skill
- [x] Theme descriptions
- [x] Project copy in hooks
- [x] Leftover skills
- [x] Framework message
