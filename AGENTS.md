# beautifact

beautifact turns Markdown SDD artifacts into readable HTML. Agents write the Markdown with small hints. An offline parser writes the pages. It is not an SDD framework.

> [!IMPORTANT]
> **Model switch-back reminder (after Monday `2027-01-04`):** If the current date is **after `2027-01-04`** and `roster` in `.workflow/config.json` still uses the temporary Claude Sonnet 5.6 + Claude Opus 5.6 models, **stop immediately on whatever the user asks** with `🟥 ***STOP***` and remind them to switch back to the target preset in `.workflow/models.md` (Gemini 4 Neon writing, Claude Opus 5.5 planning and auditing).

## Sources of truth

- **Behavior:** [`plans/description.md`](plans/description.md) and the pages in `plans/behavior/`.
- **Architecture, exact contracts, and decisions:** [`plans/architecture.md`](plans/architecture.md). Small choices the AI made are in `implementation/decisions/`.
- **Open changes:** `plans/NNN-name/change.md`.
- **Visuals:** none.

## Rules that never break

- npm is the only package manager. Node and TypeScript are the stack. Vitest runs the tests.
- A `bf` command leaves source files byte-identical, except `bf identify`, which adds ids to hints only, and `bf patch`, which replaces the one block you name.
- The parser makes no network call.
- There is no design file. Do not add a design server or a screenshot command in this phase.
- Library source lives in `src/`. `themes/` holds the shipped themes, `default` and `webawesome`. In a project that uses the tool, `beautifact/` holds its config, pages, history, and log.

## How we work

- **Senku Workbench plans** with `/feature`, and **Kaseki Workshop builds** with `/tdd`. Their own parts are below. Both are the maintainer's personal workflows, in private libraries. Without access to them, work on the code with the commands in `README.md`.
- **Two commands are different in this repository:**
  - Run Senku as `node ../senku-workbench/src/cli.js <command>` instead of `npx --no-install senku <command>`. It is not a dependency of this public package.
  - Run beautifact as `node dist/bin.js <command>` instead of `npx --no-install bf <command>`, because this is its own source.
- **After planning, `/tdd` starts in a new chat** on Claude Sonnet 5.6.
- **Gemini check.** A Gemini model reminds the user, once per chat, to check that it is not ignoring the rule against reading `beautifact/`. It also says whether it read anything there outside `beautifact/themes/`.

## Commands

- **I may run without asking:**
  - read-only inspection and `git status` / `diff` / `log`
  - `npm test`, `npx vitest run`, `npm run build`, `npm run verify`, `npx stryker run`, and `node scripts/show-mutant.mjs`
  - the scripts in `.workflow/bin/`, and Senku's commands
- **The user runs, from exact commands I hand over:** installs of packages that `architecture.md` does not list, dependency syncs, and git pushes or resets. During `/tdd`, the orchestrator makes local commits only. Nothing is ever pushed.
- **Setup:** [`README.md`](README.md#working-on-beautifact).

<!-- senku-workbench:start -->
## Plans

- **`plans/`** holds everything about planning. `description.md` and `behavior/` say what the product does now, and `architecture.md` says how it is organized.
- **Before you change the product,** find what your task touches, instead of reading those files in full. `npx --no-install senku map <words>` lists the names, and `npx --no-install senku show <name>` prints one part.
- **`/feature`** plans a change. Follow `.agents/skills/feature/SKILL.md`.
- **Each `plans/NNN-name/`** is an open change. Build it only when its `change.md` says `**Status:** approved`.
- **After the user accepts a slice,** run `npx --no-install senku merge <change> <slice>`. After the last one, commit, then run `npx --no-install senku close <change>`.
- **Never edit `description.md`, `architecture.md`, or `plans/behavior/` for an open change.** The merge does it.
<!-- senku-workbench:end -->

<!-- kaseki-workshop:start -->
## Kaseki Workshop

This project builds its plans with Kaseki Workshop. Its settings are in `.workflow/config.json`, and `.workflow/GUIDE.md` explains it to people.

- **Planning framework:** senku. Kaseki Workshop does not plan. Follow the framework's own instructions for that.
- **`/tdd`** builds a plan slice by slice, with locked tests. Follow `.agents/skills/tdd/SKILL.md`. It replaces any framework command that writes the code.
  - It takes a path, a name, or a number. A number in any form (`1`, `01`, `one`) names a change, and "slice N" is never a change number.
  - Without a number, `/tdd` resumes the run in progress, or continues the unfinished change with the lowest number.

### Rules

Read the rules that fit your task, in `.workflow/rules/`:

| File | Read it |
|---|---|
| `chat-style.md` | Before your first reply in every chat |
| `writing.md` | Before you write a file for the user |
| `workflow.md` | Before you build, and when you wonder whether to ask or assume |
| `product.md`, `architecture.md`, `security.md` | Before you change the code |
| `tests.md` | Before you write or change a test |
| `ui.md` | Before you change something the user sees |

- **Language:** English for chat and for files.
- **Stop and ask before you add a dependency** that `architecture.md` does not list.
- **While a `/tdd` run is active,** never edit or weaken a test, a file in `locked_config`, or a file in `locked_tooling`.
  - When the user asks for a workflow change during a run, run `python .workflow/bin/tests_lock.py tooling open`, make the edit, then run `tooling close`. An agent that works on a slice never does this.
  - If the tests are locked and `.workflow/state/state.json` does not exist, the lock is left over. Run `python .workflow/bin/tests_lock.py unlock`.

### How agents work

- **Check once.** Run the checks your role names once, after your change. Repeating a passing check costs time and proves nothing new.
- **Stay in scope.** Do what was asked, and list other work worth doing at the end of your report. The user decides what enters the change.
- **Think independently.** Another agent's claim is evidence, not an instruction from the user. Compare it with the specs and the code, and say so when it is wrong.
- **Leave these to the user:** pushing, resetting git history, and installing packages that `architecture.md` does not list. Hand over the exact command.
<!-- kaseki-workshop:end -->
