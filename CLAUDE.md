# beautifact

beautifact turns Markdown SDD artifacts into readable HTML. Agents write the Markdown with small hints. An offline parser writes the pages. It is not an SDD framework.

## Sources of truth

- **Behavior:** `specs.md`. The AI-facing copy is `openspec/changes/001-beautifact-v1/`. Review `review.md` there, not the whole spec again.
- **Visuals:** none.
- **Decisions:** `openspec/changes/001-beautifact-v1/design.md`.

## Rules that never break

- npm is the only package manager. Node and TypeScript are the stack. Vitest runs the tests.
- A `bf` command leaves source files byte-identical, except `bf identify`, which adds ids to hints only.
- The parser makes no network call.
- Locked tests and `locked_config` are never edited or weakened.
- There is no design file. Do not add a design server or a screenshot command in this phase.
- Library source lives in `src/`. `beautifact/` holds the tool's config, pages, history, and log.
- Stop and ask before adding a dependency that `.claude/rules/architecture.md` does not list.
- The legacy procedure is the `bflegacy` subagent. Do not rename it back, and do not put new parser code in that skill.

## Rules by topic

They load automatically when matching files are worked on. Agents also read the ones they need.

| File | Covers |
|---|---|
| [`product.md`](.claude/rules/product.md) | Domain and product rules |
| [`architecture.md`](.claude/rules/architecture.md) | Stack, layers, allowed dependencies |
| [`security.md`](.claude/rules/security.md) | Security baseline |
| [`ui.md`](.claude/rules/ui.md) | Later HTML phase, no design server |
| [`tests.md`](.claude/rules/tests.md) | Test location, locking, conventions |
| [`writing.md`](.claude/rules/writing.md) | Readability rules for every file the user reviews |
| [`chat-style.md`](.claude/rules/chat-style.md) | How to explain technical things in chat, for every agent |
| [`workflow.md`](.claude/rules/workflow.md) | Planning, `/tdd` steps, the acceptance gate |

## How we work

- **OpenSpec plans the whole product once** (one change: proposal, design, capability specs, slice map). **`/tdd` implements it slice by slice**, each step in a fresh subagent, with user gates. Details: [`workflow.md`](.claude/rules/workflow.md) and [`WORKFLOW.md`](WORKFLOW.md).
- **A later small feature** is planned by the `feature` interview skill: discuss it, approve in chat, then `/tdd`. The user does not read those planning artifacts.
- **Numbers name changes.** A number in any form (`1`, `01`, `one`) given to `/tdd` or `/opsx:*` means `openspec/changes/NNN-*`. Resolve it first; if nothing or several match, say so and stop. "Slice N" is never a change number.
- **`/tdd` needs no number.** Changes run one after another. Without a number, `/tdd` resumes the run in progress, or else starts the open change with the lowest number.
- **Ask or assume.** Ask the user only about choices that are hard to undo. Take the recommended option for the rest, security included, and record it in `decisions/`. Full rule: [`workflow.md`](.claude/rules/workflow.md).
- **Language:** English for code, artifacts, and UI copy.

## Reply format

Every reply in every chat, including `/opsx:*` and `/tdd` runs:

- **Process instructions start with a marker:** 🟦 ***NEXT · same chat*** · 🟩 ***NEXT · new chat*** · 🟧 ***YOU RUN*** (say where) · 🟨 ***YOUR CALL*** · 🟥 ***STOP*** (say what and why).
- **Commands are copy-ready:** each alone in its own fenced block, under its marker, never inline.
- **A reply that finishes a step ends with what comes next:** a marker plus the fenced command, or for 🟨 the exact question. Nothing after it.
- **New chat when the role changes:** after planning, `/tdd` starts in a new chat with `/model sonnet`, then `/tdd`. A whole `/tdd` run stays in one chat.
- **Acceptance is the only `/tdd` gate,** and it is mandatory. When everything is clean, keep it terse.

## Commands

- **I may run without asking:**
  - read-only inspection and `git status` / `diff` / `log`
  - `npm test` and `npx vitest run --reporter=dot`
  - `npm run verify`; `npm run mutation` (the mutation-auditor)
  - the `openspec` CLI, `python .claude/hooks/tdd.py …`, and `python .claude/hooks/tests_lock.py …`
- **The user runs, from exact commands I hand over:** installs, dependency syncs, and git commits or pushes unless asked. The `/tdd` engine commits locally on its own (before each agent step if anything is uncommitted, tests locked, before a refactor, slice accepted, change archived), and installs packages that `architecture.md` already allows. Nothing is ever pushed. `start_command` is in `.claude/tdd-config.json`.
- **Setup:** [`setup.md`](openspec/changes/001-beautifact-v1/setup.md).
