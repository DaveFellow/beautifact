<p align="center">
  <img alt="beautifact" src="docs/logo.svg" width="420">
</p>

Beautifact turns the Markdown files of your spec-driven development (SDD) work into readable HTML pages.

Your AI agent writes plain Markdown with small hints, which are HTML comments that name what a block is.
An offline parser, the `bf` command, turns them into pages.

- Building a page costs your agent no tokens, because the agent never writes HTML.
- Your Markdown stays valid for any other tool or framework.
- It works with [OpenSpec](https://github.com/Fission-AI/OpenSpec), Spec Kit, or no framework at all. It is not an SDD framework.

> [!NOTE]
> beautifact is early work. It is at version `0.1.0` and is not published on npm, so you install it from this repository. The `#dist` branch currently holds `v0.1.0`; newer changes on `master` (such as `bf show`, `bf patch`, `installDir`, and the `parse5` dependency) are not in a release yet.

## Demo

**[Open the demo site](https://davefellow.github.io/beautifact/)** to see five planning files, each beside the page built from it. The feature in them is invented.

| File | Base Markdown | Built page |
| --- | --- | --- |
| Proposal | [`1-proposal.md`](demo/waitlist/1-proposal.md?plain=1) | [Open](https://davefellow.github.io/beautifact/beautifact/docs/waitlist/1-proposal.html) |
| Specification | [`2-spec.md`](demo/waitlist/2-spec.md?plain=1) | [Open](https://davefellow.github.io/beautifact/beautifact/docs/waitlist/2-spec.html) |
| Design | [`3-design.md`](demo/waitlist/3-design.md?plain=1) | [Open](https://davefellow.github.io/beautifact/beautifact/docs/waitlist/3-design.html) |
| Tasks | [`4-tasks.md`](demo/waitlist/4-tasks.md?plain=1) | [Open](https://davefellow.github.io/beautifact/beautifact/docs/waitlist/4-tasks.html) |
| Review | [`5-review.md`](demo/waitlist/5-review.md?plain=1) | [Open](https://davefellow.github.io/beautifact/beautifact/docs/waitlist/5-review.html) |

To build the site yourself, run `npm ci` and `npm run demo` in a copy of the repository, and open `reports/demo/index.html`.

## Contents

- [Demo](#demo)
- [Install](#install)
- [Quick start](#quick-start)
- [Choose which files get pages](#choose-which-files-get-pages)
- [Writing hints](#writing-hints)
- [Supported agents](#supported-agents)
- [Commands](#commands)
- [Themes](#themes)
- [Token usage and cost](#token-usage-and-cost)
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
npm install --save-dev git+https://github.com/DaveFellow/beautifact.git#dist
```

This installs the newest release. Nothing is built. npm downloads only `bf` and the two small packages it needs, `parse5` and `entities`, so the install is short. Run the same command again to update.

npm 12 blocks packages from git by default. If you use it, first run the `.npmrc` command in [step 3 of `INSTALL.md`](INSTALL.md#3-install-the-package).

To install one exact release, name its tag instead of `dist`:

```sh
npm install --save-dev git+https://github.com/DaveFellow/beautifact.git#v0.1.0
```

Then continue with the quick start.

The agent hooks run the copy of `bf` in your project's `node_modules`, never a global one, so keep `bf` installed in the project like this.

If beautifact is installed somewhere else, such as the top folder of a monorepo, name that beautifact folder in `beautifact/config.json`:

```json
"installDir": "../../node_modules/beautifact"
```

- It names the beautifact folder itself, the one that holds `dist/bin.js`. The folder can have any name, so a checkout works too.
- The path is relative to the project folder, or absolute. An absolute path works only on computers that have that folder.
- Network paths, such as `//host/share`, are refused.
- Run `bf init` again after you change it, so that the hooks use the new path.

After an update from an earlier version, run `npx bf init` again. It updates the old hooks.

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
To serve pages at clean addresses without `docs/` and `.html`, set `"route"` in `beautifact/config.json` to `"/"` or a single segment such as `"/specs"`.

## Choose which files get pages

In auto mode, beautifact builds pages for the files on your watch list.

- With OpenSpec or Spec Kit, `bf init` adds the usual files for you.
- With your own workflow, add the files you want. Use one pattern per folder, so that new files are picked up too:

```sh
npx bf watch add "plans/**/*.md"
npx bf watch add "docs/decisions/*.md"
```

Add your patterns when you set up the project. A file that no pattern matches is not rebuilt automatically, and nothing warns you.

To stop watching files, remove their pattern from `watch` in `beautifact/config.json`.
If you delete a Markdown file, its page stays. `bf status` lists it as an `orphan`, and you can delete it.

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
| `bf identify <file>` | Gives each typed block an ID. It edits only your hints. |
| `bf show <id>` | Prints the Markdown of one block. |
| `bf patch <id>` | Replaces one block with the Markdown you pipe in, then builds the page. |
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

Each new config keeps the newest 15 versions of each source in `beautifact/history/`.
Set `"history"` in `beautifact/config.json` to another whole number of `1` or more to change that limit.

### Read or change one block

`bf show` and `bf patch` let an agent work on one block without reading the whole file.
The ID must be in a page you built, so run `bf build` first.

- `bf show <id>` prints the block exactly as your file has it: its hint and its content. A section starts at its heading.
- `bf patch <id>` reads the new block from standard input. Pipe it in, such as `npx bf patch k7m2 < block.md`.

`bf identify` and `bf patch` are the only commands that edit your Markdown.
`bf patch` changes nothing outside the block, and it gives the new text your file's line endings.
It writes nothing, and exits with code 1, when:

- the ID is unknown, or two blocks have it;
- the new text is empty, or does not keep the same ID on its first block;
- the new text would change how the rest of the file reads, such as a code fence that never closes;
- the file would grow past 5 MB;
- no text is piped in.

## Themes

A theme is a folder of HTML templates in `beautifact/themes/`, with one file for each type and variation.
The build reads them as text and never runs them.

- **`default`** is small and has no network dependency. `bf init` copies it into your project. It shows Markdown tables, checkboxes, and Mermaid diagrams as plain text.
- **`webawesome`** has many more types and variations, and it draws tables, checkboxes, and Mermaid diagrams. The demo uses it. It loads components from `cdn.jsdelivr.net`.

To use `webawesome`:

1. Copy `node_modules/beautifact/themes/webawesome/`, or `themes/webawesome/` from the folder `installDir` names, into your project's `beautifact/themes/`.
2. Set `"theme": "webawesome"` in `beautifact/config.json`, and add the Web Awesome files to `assets`:

   ```json
   "assets": [
     "https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist-cdn/styles/webawesome.css",
     "https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist-cdn/webawesome.loader.js"
   ]
   ```

3. Run `npx bf init` again, so your agent learns the new types.

The files in [`themes/webawesome/_examples/`](themes/webawesome/_examples/) show its hints in use.

## Token usage and cost

We measured an agent that writes four planning files and then edits them three times, in four ways.

- beautifact costs **41% less** than an agent that writes the Markdown and also an HTML page for each file.
- It costs **14% less** than an agent that writes only HTML, which leaves you no Markdown files.
- It costs **20% more** than plain Markdown, which gives you no pages. Most of that is the agent reading the guides to the hints.

### Average for one feature

| | Plain Markdown | With beautifact | HTML from scratch | Markdown + HTML |
| --- | --- | --- | --- | --- |
| Write 4 files | $0.35 | $0.52 | $0.57 | $0.79 |
| One edit | $0.23 | $0.25 | $0.30 | $0.45 |
| **One feature** | **$1.05** | **$1.26** | **$1.46** | **$2.14** |
| **Agent time** | **4 min 55 s** | **5 min 26 s** | **6 min 10 s** | **9 min 9 s** |

In the last two ways, the agent was asked for the same features that a beautifact page has. Simpler pages cost less: HTML from scratch with a simple design cost about the same as beautifact.

### Reasons to use beautifact

- **Your framework keeps its Markdown.** [OpenSpec](https://github.com/Fission-AI/OpenSpec), [Spec Kit](https://github.github.io/spec-kit/), and [Kiro](https://kiro.dev/docs/specs/) work on files such as `proposal.md` and `tasks.md`, so HTML pages have to come on top of them.
- **Pages add little to the cost.** They add $0.21 per feature with beautifact, and $1.09 when the agent also writes the HTML.
- **Edits stay cheap.** An edit costs 6% more than in plain Markdown. It costs 28% more with HTML from scratch, and 94% more with Markdown + HTML.
- **You get a page that is easier to take in.** An engineer on Anthropic's Claude Code team [prefers HTML over Markdown](https://claude.dev/blog/using-claude-code-the-unreasonable-effectiveness-of-html/) for this reason, and says that Markdown often uses fewer tokens.

Use something else when:

- **Nobody reads the files as pages:** plain Markdown is the cheapest.
- **You want a one-off page with its own design or controls,** and no Markdown to maintain: let the agent write the HTML.

### What other people report

| Source | HTML compared with Markdown |
| --- | --- |
| [Pasquale Pillitteri](https://pasqualepillitteri.it/en/news/2243/html-vs-markdown-claude-code-thariq-anthropic) (measured) | 2.4x to 4.8x the tokens |
| [Beginners in AI](https://beginnersinai.org/claude-code-html-beats-markdown/) (estimate) | 1.5x to 3x the tokens |
| [explainx.ai](https://explainx.ai/blog/unreasonable-effectiveness-html-claude-code-thariq-2026) (estimate) | 2x to 4x the tokens |
| [htmd](https://github.com/xyzbuilds/htmd) (estimate) | 2.5x the tokens |
| [Mixture of Experts](https://dev.to/mixture-of-experts/how-to-align-coding-agents-with-your-plans-better-than-markdown-without-burning-tokens-27ai) (estimate) | 4x to 6x the tokens |
| [The AI Architects](https://theaiarchitects.com/blog/markdown-vs-html-claude-code) (estimate) | 4x to 8x the token cost |
| Our test, first write | 2.0x the tokens |

Our numbers come from three runs per way with Claude Sonnet 5.6, on one feature, so treat them as rough.
See [the full analysis](docs/usage-analysis.md) for every run, the prompts, the sources, and the limits.

## Safety and limits

- **Build only files you trust.** An SVG inside a `diagram` block is written into the page as is, scripts included.
- **Themes can run scripts in your browser.** Read a theme before you use one from somewhere else.
- **The read block is not a security boundary.** A terminal command can still read `beautifact/`.
- **The parser makes no network call.** A page can still load assets from the network, if its theme or your config asks for them.
- **Asset origins are unrestricted by default.** Set `"trustedSources"` in `beautifact/config.json` to specific origins (instead of `["*"]`) to skip unlisted web assets and add a Content-Security-Policy to each page.
- **Warnings do not fail a build.** `bf` exits with code 0 and prints them.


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
| `themes/webawesome/` | The larger theme that you can copy into a project |
| [`demo/`](demo/) | The Markdown files and the viewer of the demo site |
| [`docs/`](docs/) | The token and cost comparison, and the README logo |
| [`plans/`](plans/) | What the tool does and how it is organized now, and the open changes |
| [`implementation/`](implementation/) | How each change was built, and the small choices made along the way |
| [`.workflow/`](.workflow/GUIDE.md) | How changes are built with AI agents |

`plans/`, `implementation/`, and `.workflow/` come from my personal workflows, Senku Workbench for planning and Kaseki Workshop for building. They live in my private libraries, so you can't install them. You don't need them to use beautifact or to work on it.

### Release a new version

1. Raise the version. This command changes `package.json` and `package-lock.json`:

   ```sh
   npm version 0.2.0 --no-git-tag-version
   ```

2. Commit both files, and push to `master`.

The [Install check](.github/workflows/install.yml) workflow builds the package and installs it on Linux, Windows, and macOS.
When the Linux and Windows checks pass, it adds a commit with the built package to the `dist` branch, and tags that commit `v0.2.0`.
A macOS failure does not hold back a release.

A push that keeps the version releases nothing.
A version that is lower than the newest release, or that has a suffix such as `-beta.1`, makes the release fail.

## License

[MIT](LICENSE)
