# beautifact
<!-- bf:sec -->

## Summary
<!-- bf:sec -->

- **beautifact turns Markdown planning artifacts into readable HTML,** for the people who approve them.
- **AI agents keep writing plain Markdown.** Small hints, which are HTML comments, name what each block is.
- **An offline parser writes the pages,** so writing costs about the same as Markdown, and the conversion adds nothing to the agent's context.
- **It works with any SDD framework, or none,** and never becomes one.
- **The command and the hint prefix are `bf`.** Everything the tool owns in a project lives in `beautifact/`.
- **It runs on Linux, Windows, and macOS.** `bf init` sets up Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, OpenCode, and Antigravity.

## Behavior
<!-- bf:sec -->

- [Adapters](behavior/adapters.md): Framework files use the same hint rule as any other Markdown. Each adapter supplies the default list of files a person approves.
- [Agent](behavior/agent.md): The agent receives two generated skills and one short always-on line. A watched write rebuilds the page without sending the HTML or the structural issues back to the parent.
- [Config](behavior/config.md): One JSON config defines the mode, the framework, the watch patterns, the page assets, the trusted sources, and the theme. A command adds a watch pattern. The legend the agent reads is generated from the theme.
- [Hints](behavior/hints.md): Hints name the type, variation, id, variables, slots, and citations of a Markdown block without making the file invalid Markdown.
- [Install](behavior/install.md): A project installs a ready-built beautifact from the `dist` branch, and a new version is released only after the install checks pass.
- [Parser](behavior/parser.md): The parser turns hinted Markdown into one HTML page, with stable ids, lint, history, diff, and an index, and it makes no network call.
- [Serve](behavior/serve.md): The serve command shows the pages through a local web server, so a browser also loads the module scripts that it refuses from disk.
- [Themes](behavior/themes.md): A theme is a folder of HTML templates that decides how each block and each page looks, with no change to the source.
- [Wizard](behavior/wizard.md): Init detects a framework by its folder, confirms the framework and the mode, and writes the config, the default theme, the skills, the always-on line, and the hooks.

## Limits
<!-- bf:sec -->

- **It is not an SDD framework or a workflow,** and it does not change a framework's files or commands.
- **The AI never writes HTML.** It writes hints, and the theme decides the look.
- **It changes no source file,** except `bf identify`, which adds ids to hints, and `bf patch`, which replaces the one block you name.
- **It makes no network call.** A page can load the assets you configure, and `bf serve` listens on this computer only.
- **No hosting and no sync.**
- **Documents other than SDD artifacts** are not a goal.
- **What it accepts on purpose** in security is in [Accepted limits](architecture.md#accepted-limits).
