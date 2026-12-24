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

## 2. Ask the user

Ask these in one message. Suggest an answer for each from what you see in the project.

| Question | Flag | Answers |
| --- | --- | --- |
| Which SDD framework? | `--framework` | `openspec` (there is an `openspec/` folder), `speckit` (there is a `.specify/` folder), or `none` |
| When should pages build? | `--mode` | `auto` or `manual`. Automatic rebuild works in Claude Code and Cursor only. |
| Which agents? | `--agents` | A comma-separated list of `claude`, `cursor`, `codex`, `gemini`, `copilot`, `opencode`, `antigravity`. Include yourself. |
| Which theme? | — | `webawesome` (suggest this one: many more block types, tables, and drawn diagrams, but it loads from `cdn.jsdelivr.net`) or `default` (small and works offline, but shows tables, checkboxes, and Mermaid diagrams as plain text) |

## 3. Install the package

First, allow the project to install packages from git, because npm 12 refuses them by default. This command adds `allow-git=root` to the project's `.npmrc`.
In a workspace, run it in the monorepo's top folder, because npm reads the `.npmrc` there:

```sh
node -e "const fs=require('fs');const f='.npmrc';const t=fs.existsSync(f)?fs.readFileSync(f,'utf8'):'';if(/^\s*allow-git\s*=/m.test(t)===false)fs.appendFileSync(f,(t===''||t.endsWith('\n')?'':'\n')+'allow-git=root\n')"
```

The command leaves an `allow-git` line that is already there. If `.npmrc` has `allow-git=none`, the project blocks git packages on purpose. Ask the user before you change that line.

Then install the package:

```sh
npm install --save-dev git+https://github.com/DaveFellow/beautifact.git#dist
```

This installs the newest release of `bf`. Nothing is built. npm downloads only `bf` and the two small packages it needs, `parse5` and `entities`, so the install is short.
It creates a `package.json` if the project has none. Make sure `.gitignore` lists `node_modules/`.

Check that `bf` runs. It prints an `E-config` line, because the project is not set up yet. That line means the install worked:

```sh
npx --no-install bf legend
```

### If beautifact is installed in another folder

Skip this when `node_modules/beautifact` is in the project's root folder.

In a workspace, npm puts beautifact in the `node_modules` of the monorepo's top folder.
Unless the config names that copy, the hooks run only the one in the project's root folder, and `bf init` prints a `W-hook` line.
The config key is `installDir`:

```json
"installDir": "../../node_modules/beautifact"
```

It names the folder that holds `dist/bin.js`, whatever it is called. The path is relative to the project's root folder, or absolute.
The examples here use `../../node_modules/beautifact`. Your folder can differ in depth and name.

In step 4, before your read guard exists:

- Replace `node_modules/beautifact` with the relative path to your copy, in the copy commands and in the command that writes the config.
- In the command that writes the config, also add `installDir:'../../node_modules/beautifact',` before `theme:'webawesome'`, with your path.

If you skip step 4, or `beautifact/config.json` already exists, you cannot count on writing that file.
Finish step 5, then ask the user to add the `installDir` line to it.
Then run `bf init` again from that copy, with the same folder as in `installDir`:

```sh
node ../../node_modules/beautifact/dist/bin.js init --yes
```

## 4. Add the webawesome theme

Skip this step for the `default` theme.

Do this before `bf init`. After it, your read guard blocks `beautifact/config.json`, so you can no longer write that file.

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

Then write the config. Put the user's framework (`openspec`, `speckit`, or `none`) and mode (`auto` or `manual`) in it:

```sh
node -e "import('./node_modules/beautifact/dist/config.js').then(({createConfig,configText})=>{const fs=require('fs');const f='beautifact/config.json';if(fs.existsSync(f))throw new Error(f+' already exists');const w='https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist-cdn/';fs.writeFileSync(f,configText({...createConfig({framework:'none',mode:'auto'}),theme:'webawesome',assets:[w+'styles/webawesome.css',w+'webawesome.loader.js']}))})"
```

The two `assets` lines load the styling. Without them, pages open with no styling.

If the file already exists, beautifact is already set up. Ask the user to follow [the theme steps in the README](https://github.com/DaveFellow/beautifact#themes), because they edit the config by hand.

## 5. Set up the project

Use the user's answers:

```sh
npx --no-install bf init --framework openspec --mode auto --agents claude --yes
```

If you wrote the config in step 4, leave out `--framework` and `--mode`, because `bf init` keeps the ones in it.

`bf init` adds to files that already exist and keeps what they hold.
Read its output, and tell the user about every `W-`, `E-`, `kept:`, and `hint:` line.

With `--framework none`, no files are watched yet. With a framework, only its usual files are.
Ask the user which other Markdown files their workflow uses. Then add one pattern per folder, because a file that no pattern matches is not rebuilt automatically:

```sh
npx --no-install bf watch add "specs/**/*.md"
```

## 6. Finish

Tell the user:

- To start a new agent session, so that the skill and the hooks load.
- To run `npx bf build <file>` to build a page, and `npx bf serve` to open the pages.
- Which files changed, so that they can review and commit them.

From then on, do not read anything in `beautifact/` except `beautifact/themes/`.

## Update

A project that was set up earlier may not allow git packages yet, so run the command of step 3 again.
In a workspace, run it in the monorepo's top folder:

```sh
node -e "const fs=require('fs');const f='.npmrc';const t=fs.existsSync(f)?fs.readFileSync(f,'utf8'):'';if(/^\s*allow-git\s*=/m.test(t)===false)fs.appendFileSync(f,(t===''||t.endsWith('\n')?'':'\n')+'allow-git=root\n')"
```

If `.npmrc` has `allow-git=none`, ask the user before you change that line.

Then install the newest release:

```sh
npm install --save-dev git+https://github.com/DaveFellow/beautifact.git#dist
npx --no-install bf init --yes
```

A theme you copied into `beautifact/themes/` is yours, so an update does not change it.
