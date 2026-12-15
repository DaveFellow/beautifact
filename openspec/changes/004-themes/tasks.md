# Tasks

## 1. Slice 1 · Themes and templates

- **Status:** pending
- **Delivers:** `config` › «Settings config»; `themes` › «Theme folder», «Default variation», «Variation metadata», «Page shell», «Template placeholders», «Template conditions», «Placeholder escaping», «Root element», «Template errors»; `hints` › «Hint types the block», «Hint variables»; `parser` › «Page hooks», «Page-only fixes»; `agent` › «Silent rebuild»
- **Depends on:** change 003

- [ ] 1.1 Read `theme` from the config. Stop reading `types` and `practice`, and warn once for each.
- [ ] 1.2 Read the theme folder as text: type folders, variation files, metadata, and `theme.html`. Skip symlinks.
- [ ] 1.3 Parse templates: placeholders, conditions, escaping by position, raw script content, `\{{`, and one root element. Report template errors once.
- [ ] 1.4 Read hint variables and the `/variation` marker. Remove modifiers, `|event`, and their reports.
- [ ] 1.5 Render each block through its variation, with the default and the `div` fallbacks and the near-variation fix.
- [ ] 1.6 Add the build attributes to the root. Drop the hidden citation links.
- [ ] 1.7 Build every page through `theme.html`, with `{{root}}`, `{{theme.path}}`, and the build's head items first.
- [ ] 1.8 Remove practice checks, the practice prompt, and the hook output.
- [ ] 1.9 Update `specs.md` to match.

## 2. Slice 2 · Lists, fields, and the default theme

- **Status:** pending
- **Delivers:** `themes` › «Template loops», «Default theme»; `hints` › «Gherkin fields»
- **Depends on:** Slice 1

- [ ] 2.1 Loop over the first top-level list, with item label, name, body, index, and paired `{{id}}`.
- [ ] 2.2 Read item labels from bold text or from the first line, and look items up with `{{items.<name>}}`.
- [ ] 2.3 Write the default theme: `theme.html` and `default.html` for `req`, `ac`, `sec`, `steps`, and `diagram`, with descriptions.
- [ ] 2.4 Keep the live diagram behavior and the Gherkin export.
- [ ] 2.5 Update `specs.md` to match.

## 3. Slice 3 · Slots and closing hints

- **Status:** pending
- **Delivers:** `hints` › «Slot hint», «Closing hint»; `themes` › «Template slots»
- **Depends on:** Slice 1

- [ ] 3.1 Read `#name` in hints, including slot-only hints.
- [ ] 3.2 Read closing hints, by id and bare, with their reports.
- [ ] 3.3 Write slot content at `{{slot.name}}`, taken out of `{{body}}`, and warn when the template has no such slot.
- [ ] 3.4 Update `specs.md` to match.

## 4. Slice 4 · Theme events

- **Status:** pending
- **Delivers:** `themes` › «Theme events»
- **Depends on:** Slice 1

- [ ] 4.1 Rewrite `on:<event>` attributes as `data-on-<event>`.
- [ ] 4.2 Write the built-in event script first in every page's head, with `beautifact.on` and delegation.
- [ ] 4.3 Update `specs.md` to match.

## 5. Slice 5 · Agent guidance

- **Status:** pending
- **Delivers:** `config` › «Theme legend»; `agent` › «Main skill», «Themes skill», «Always-on line», «Read guard»; `wizard` › «Non-interactive init»
- **Depends on:** Slice 2

- [ ] 5.1 Generate the legend from the theme, with type and variation descriptions.
- [ ] 5.2 Generate the main skill with the new hint grammar and the closing-hint rule, and without practice sentences.
- [ ] 5.3 Write the `beautifact-themes` skill.
- [ ] 5.4 Let the agent read `beautifact/themes/` and keep the rest of `beautifact/` denied, for Claude Code and Cursor.
- [ ] 5.5 Make `bf init` write the default theme and `beautifact/package.json`, and keep existing ones.
- [ ] 5.6 Update `specs.md` to match.

## 6. Slice 6 · Local server

- **Status:** pending
- **Delivers:** `serve` › «Local server»; `parser` › «Offline build», «Command line»
- **Depends on:** nothing

- [ ] 6.1 Add `bf serve [--port <n>]` in `src/serve.ts`, started only from `src/cli.ts`.
- [ ] 6.2 Serve `beautifact/` on `127.0.0.1` with `GET` and `HEAD`, content types, and 404 or 405 for everything else.
- [ ] 6.3 Report a taken or invalid port on the error stream with exit code 1.
- [ ] 6.4 Update `specs.md` to match.
