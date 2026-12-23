# beautifact

beautifact turns the Markdown files of your spec-driven development (SDD) work into readable HTML pages.

Your AI agent writes plain Markdown with small hints, which are HTML comments that name what a block is.
An offline parser, the `bf` command, turns them into pages.

- Building a page costs your agent no tokens, because the agent never writes HTML.
- Your Markdown stays valid for any other tool or framework.
- It works with [OpenSpec](https://github.com/Fission-AI/OpenSpec), Spec Kit, or no framework at all. It is not an SDD framework.

> [!NOTE]
> beautifact is early work. It is at version `0.0.0` and is not published on npm, so you install it from this repository.

## Contents

- [Install](#install)
- [Quick start](#quick-start)
- [Writing hints](#writing-hints)
- [Supported agents](#supported-agents)
- [Commands](#commands)
- [Themes](#themes)
- [Safety and limits](#safety-and-limits)
- [Working on beautifact](#working-on-beautifact)

## Install

You need Node.js 22 or newer, and git.

### Ask your agent

Paste this to your agent, in your project:

```text
Install https://github.com/DaveFellow/beautifact in this project.
```

The agent follows [`INSTALL.md`](INSTALL.md). It asks you a few questions, installs the package, and runs `bf init`.

### Or install it yourself

Run this in your project folder:

```sh
npm install --save-dev git+https://github.com/DaveFellow/beautifact.git
```

This builds `bf` during the install. Then continue with the quick start.

The agent hooks run `npx --no-install bf`, so keep `bf` installed in the project like this.

## Quick start

**1. Set up your project.**

```sh
npx bf init
```

`bf init` asks for your SDD framework, your mode, and your agents.

- **Auto mode** rebuilds a page each time your agent writes a watched file (Claude Code and Cursor).
- **Manual mode** builds pages only when you ask.

It then writes the `beautifact/` folder, a skill that teaches your agent the hints, and each agent's settings.
It adds to files that already exist and keeps what they hold.

**2. Write a file with hints.** Save this as `specs/login.md`:

```markdown
# Login
<!-- bf:sec -->

## Lockout
<!-- bf:req -->

The system locks an account for 15 minutes after 5 failed sign-ins.

### Fifth failure
<!-- bf:ac -->

- **Given** 4 failed sign-ins
- **When** the user fails once more
- **Then** the account is locked
```

Normally your agent writes these hints for you.

**3. Build the page.**

```sh
npx bf build specs/login.md
```

The page is written to `beautifact/docs/specs/login.html`.

**4. Open it.**

```sh
npx bf serve
```

Then visit `http://127.0.0.1:9562/docs/specs/login.html`.
You can also open the file from disk, but a browser does not load local module scripts that way.

## Writing hints

A hint is a comment on its own line. It goes first under a heading, or above any other element.

```text
<!-- bf:type/variation id ^depends ~mentions >builds #slot $variable:value -->
```

Only the `type` is required.

- **Types** in the default theme are `req` (requirement), `ac` (scenario), `sec` (section), `steps`, and `diagram`.
- **Variations** change how a type looks, such as `diagram/flow`.
- **IDs and citations** link blocks. You write an ID only on a block that you cite.
- **Closing hints** (`<!-- /bf -->`) end a block earlier or later than it would end on its own.

List every type and variation of your theme:

```sh
npx bf legend
```

## Supported agents

| Agent | `--agents` name | Instructions | Skills folder | Read block | Auto rebuild |
| --- | --- | --- | --- | --- | --- |
| Claude Code | `claude` | `CLAUDE.md` | `.claude/skills/` | `.claude/settings.json` | Yes |
| Cursor | `cursor` | `AGENTS.md` | `.cursor/skills/` | `.cursorignore` | Yes |
| Codex | `codex` | `AGENTS.md` | `.agents/skills/` | You add it | No |
| Gemini CLI | `gemini` | `GEMINI.md` | `.agents/skills/` | `.geminiignore` | No |
| GitHub Copilot | `copilot` | `AGENTS.md` | `.agents/skills/` | You add it | No |
| OpenCode | `opencode` | `AGENTS.md` | `.agents/skills/` | `opencode.json` | No |
| Antigravity | `antigravity` | `AGENTS.md` | `.agents/skills/` | `.agents/hooks.json` | No |

The **read block** stops your agent from reading built pages, which saves tokens. It leaves `beautifact/themes/` readable.

To skip the agent questions, name them:

```sh
npx bf init --agents claude,codex
```

## Commands

| Command | What it does |
| --- | --- |
| `bf init` | Sets up the project. Run it again after you change the theme. |
| `bf build <file>` or `bf build --all` | Builds pages. |
| `bf identify <file>` | Gives each typed block an ID. This is the only command that edits your Markdown, and only its hints. |
| `bf watch` | Rebuilds pages as files change. |
| `bf watch add <glob>` | Adds files to the watched list. |
| `bf status` | Lists pages that are older than their source. |
| `bf diff <file> [--from <version>]` | Shows what changed since an earlier version. |
| `bf index` | Lists block IDs and titles. |
| `bf legend` | Lists the types and variations of your theme. |
| `bf export --feature <file>` | Writes scenarios to a Gherkin `.feature` file. |
| `bf serve [--port <n>]` | Serves `beautifact/` on your own computer. |

`bf hook` and `bf guard` also exist. Your agent's hooks call them, so you do not.

Run each command with `npx` in your project, such as `npx bf status`.

## Themes

A theme is a folder of HTML templates in `beautifact/themes/`, with one file for each type and variation.
The build reads them as text and never runs them.

- **`default`** is small and has no network dependency. `bf init` copies it into your project.
- **`webawesome`** has many more types and variations. It loads components from `cdn.jsdelivr.net`.

To use `webawesome`:

1. Copy `node_modules/beautifact/beautifact/themes/webawesome/` into your project's `beautifact/themes/`.
2. Set `"theme": "webawesome"` in `beautifact/config.json`.
3. Run `npx bf init` again, so your agent learns the new types.

The files in [`beautifact/themes/webawesome/_examples/`](beautifact/themes/webawesome/_examples/) show its hints in use.

## Safety and limits

- **Build only files you trust.** An SVG inside a `diagram` block is written into the page as is, scripts included.
- **Themes can run scripts in your browser.** Read a theme before you use one from somewhere else.
- **The read block is not a security boundary.** A terminal command can still read `beautifact/`.
- **The parser makes no network call.** A page can still load assets from the network, if its theme or your config asks for them.
- **Warnings do not fail a build.** `bf` exits with code 0 and prints them.

The known gaps are listed in [`BACKLOG.md`](BACKLOG.md).

## Working on beautifact

```sh
npm ci
npm test
npm run verify
```

`npm run verify` runs the type check, lint, layer rules, secret scan, tests with coverage, and dependency audit.

| Path | What is there |
| --- | --- |
| `src/` | The parser and the commands, in TypeScript |
| `tests/` | The Vitest tests |
| `themes/default/` | The theme that `bf init` copies |
| `beautifact/` | This repository's own beautifact folder, with the `webawesome` theme |
| [`specs.md`](specs.md) | What the tool does, requirement by requirement |
| [`decisions/`](decisions/) | Choices made along the way, and why |
| [`openspec/`](openspec/) | Capability specs and past changes |
| [`WORKFLOW.md`](WORKFLOW.md) | How changes are planned and built with AI agents |

## License

[MIT](LICENSE)
