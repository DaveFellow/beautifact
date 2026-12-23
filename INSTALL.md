# Install beautifact in a project

These steps are for an AI agent. A person asked you to install beautifact from `https://github.com/DaveFellow/beautifact` in the project you are working in.

Run every command in that project's root folder.
You do not need to clone this repository.

On Windows PowerShell, use `npm.cmd` and `npx.cmd` if `npm` or `npx` is blocked.

## 1. Check the tools

```sh
node --version
git --version
```

- Node.js must be version 22 or newer. If it is missing or older, stop and tell the user.
- The repository may be private. If git cannot read it, ask the user to sign in to GitHub. Do not ask for a token in the chat.

## 2. Ask the user

Ask these in one message. Suggest an answer for each from what you see in the project.

| Question | Flag | Answers |
| --- | --- | --- |
| Which SDD framework? | `--framework` | `openspec` (there is an `openspec/` folder), `speckit` (there is a `.specify/` folder), or `none` |
| When should pages build? | `--mode` | `auto` or `manual`. Automatic rebuild works in Claude Code and Cursor only. |
| Which agents? | `--agents` | A comma-separated list of `claude`, `cursor`, `codex`, `gemini`, `copilot`, `opencode`, `antigravity`. Include yourself. |
| Which theme? | — | `default` (small, works offline) or `webawesome` (many more block types, loads from `cdn.jsdelivr.net`) |

## 3. Install the package

```sh
npm install --save-dev git+https://github.com/DaveFellow/beautifact.git
```

This builds `bf` during the install.
It creates a `package.json` if the project has none. Make sure `.gitignore` lists `node_modules/`.

Check that it worked:

```sh
npx --no-install bf legend
```

**If `bf` is not found,** npm blocked the build script. Tell the user that the script is `npm run build`, which compiles beautifact. With their approval, run:

```sh
npm install-scripts approve beautifact
npm rebuild beautifact
```

## 4. Set up the project

Use the user's answers:

```sh
npx --no-install bf init --framework openspec --mode auto --agents claude --yes
```

`bf init` adds to files that already exist and keeps what they hold.
Read its output, and tell the user about every `W-`, `E-`, `kept:`, and `hint:` line.

With `--framework none`, no files are watched yet. With a framework, only its usual files are.
Ask the user which other Markdown files their workflow uses. Then add one pattern per folder, because a file that no pattern matches is not rebuilt automatically:

```sh
npx --no-install bf watch add "specs/**/*.md"
```

## 5. Add the webawesome theme

Skip this step for the `default` theme.

Copy the theme on macOS or Linux:

```sh
mkdir -p beautifact/themes
cp -R node_modules/beautifact/themes/webawesome beautifact/themes/
```

Or in Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force beautifact/themes | Out-Null
Copy-Item -Recurse node_modules/beautifact/themes/webawesome beautifact/themes/
```

Select it, add the Web Awesome files it needs to `assets`, and refresh the skills. Without those two `assets` lines, pages open with no styling. Use the terminal for this, because your read guard blocks `beautifact/config.json`:

```sh
node -e "const fs=require('fs');const f='beautifact/config.json';const c=JSON.parse(fs.readFileSync(f));const w='https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist-cdn/';c.theme='webawesome';c.assets=[...new Set([...(c.assets||[]),w+'styles/webawesome.css',w+'webawesome.loader.js'])];fs.writeFileSync(f,JSON.stringify(c,null,2))"
npx --no-install bf init --yes
```

## 6. Finish

Tell the user:

- To start a new agent session, so that the skill and the hooks load.
- To run `npx bf build <file>` to build a page, and `npx bf serve` to open the pages.
- Which files changed, so that they can review and commit them.

From then on, do not read anything in `beautifact/` except `beautifact/themes/`.

## Update

```sh
npm install --save-dev git+https://github.com/DaveFellow/beautifact.git
npx --no-install bf init --yes
```

A theme you copied into `beautifact/themes/` is yours, so an update does not change it.
