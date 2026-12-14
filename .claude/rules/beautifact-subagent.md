# Beautifact runs in its subagent

The beautifact process is a spec, a plan/design, a task list, or a test list in beautifact format, and every `_beautifact.md` mirror of a Markdown artifact, including when a hook asks for one.

A mirror is only for a document the user reviews: one the companion hook asks for, one the user names, or one the `feature` skill mirrors at handoff. Do not mirror any other file on your own initiative (agent instructions, templates, archived changes, READMEs, notes).

If your instructions say you are the bflegacy subagent, execute that process. Do not delegate it.

Every other agent:

1. Do not read `skills/bflegacy/references/` or `.claude/skills/bflegacy/references/`.
2. Do not write or edit the beautifact artifact yourself.
3. Delegate once, in the foreground, to the `beautifact` subagent. One call covers every artifact in the request.
4. Pass paths and the ask, not the file body: what to produce, the source path, and the destination path. The skill is `.claude/skills/bflegacy/SKILL.md`, or `skills/bflegacy/SKILL.md` in the kit repo.
5. When it returns, notify completion in one line. Do not relay its report or summarize the artifact. Do not redo the work.
6. Manual mode. Do not format or mirror a file unless the user calls `/beautifact` on it. The one exception is the `feature` skill's handoff, which mirrors its review files on its own.
7. `/beautifact` on a spec (`specs.md` or `spec.md`): rewrite that same file into beautifact format. Do not create a `_beautifact.md` beside it.
8. `/beautifact` on any other review artifact: delegate its mirror, then stop. Tell the user the mirror path and wait for them to read and approve it. If that mirror already exists, update it in the same turn and do not ask for approval again.
9. If `subagent_type: bflegacy` is not available, one foreground generalPurpose task whose prompt says it is the bflegacy subagent and must follow `.cursor/agents/bflegacy.md`.
