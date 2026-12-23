# Tasks

## 1. Slice 1 · Themes and templates

- **Status:** accepted
- **Delivers:** `themes` › «Theme folder», «Default variation», «Variation metadata», «Template placeholders», «Template conditions», «Placeholder escaping», «Root element», «Template errors»; `hints` › «Hint types the block», «Hint variables»
- **Depends on:** change 003

- [x] 1.1 Read `theme` from the config (default `default`, reporting invalid values). Activate the theme engine whenever `beautifact/themes/<theme>/` exists on disk or `theme` is set in `config.json`; keep the legacy `config.types`/`practice` path temporarily when neither is present until Slice 7 cutover.
- [x] 1.2 Read the theme folder as text: type folders, variation files, and metadata. Skip symlinks.
- [x] 1.3 Parse templates: placeholders, `{{#if}}` with `{{:else}}` and `!x`, escaping by position, raw script content, `\{{`, and one root element. Report template errors once.
- [x] 1.4 Read hint variables and the `/variation` marker (keeping modifiers and `|event` working temporarily on legacy non-themed projects until Slice 7 cutover).
- [x] 1.5 Render each block through its variation, with the default and the `div` fallbacks and the near-variation fix.
- [x] 1.6 Add the build attributes (`id`, `data-type`, `data-variant`, `data-route`, citations) to the template root element, without hidden citation links on themed pages.
- [x] 1.7 Update `specs.md` to match.

## 2. Slice 2 · Page shell

- **Status:** accepted
- **Delivers:** `themes` › «Page shell»
- **Depends on:** Slice 1

- [x] 2.1 Build every themed page through `theme.html`, with `{{root}}`, `{{theme.path}}`, and the build's head items first.
- [x] 2.2 Update `specs.md` to match.

## 3. Slice 3 · Lists, fields, and the default theme

- **Status:** accepted
- **Delivers:** `themes` › «Template loops», «Default theme»; `hints` › «Gherkin fields»
- **Depends on:** Slice 2

- [x] 3.1 Loop over the first top-level list, with item label, name, body, index, and paired `{{id}}`.
- [x] 3.2 Read item labels from bold text or from the first line, and look items up with `{{items.<name>}}`.
- [x] 3.3 Write the default theme: `theme.html` and `default.html` for `req`, `ac`, `sec`, `steps`, and `diagram`, with descriptions.
- [x] 3.4 Keep the live diagram behavior and the Gherkin export.
- [x] 3.5 Update `specs.md` to match.

## 4. Slice 4 · Slots

- **Status:** accepted
- **Delivers:** `hints` › «Slot hint»; `themes` › «Template slots»
- **Depends on:** Slice 1

- [x] 4.1 Read `#name` in hints, including slot-only hints.
- [x] 4.2 Write slot content at `{{slot.name}}`, taken out of `{{body}}`, and warn when the template has no such slot.
- [x] 4.3 Update `specs.md` to match.

## 5. Slice 5 · Closing hints

- **Status:** accepted
- **Delivers:** `hints` › «Closing hint»
- **Depends on:** Slice 4

- [x] 5.1 Read closing hints, bare and by id, and match them like nested HTML elements.
- [x] 5.2 End the hints still open inside a hint closed by id, and report a close with nothing to close.
- [x] 5.3 Update `specs.md` to match.

## 6. Slice 6 · Theme events

- **Status:** accepted
- **Delivers:** `themes` › «Theme events»
- **Depends on:** Slice 2
- **Rewrites in red:** `004-S02-T1.3` and `004-S02-T1.6`, only the assertions that count or list the page's scripts, because every page now has the event script

- [x] 6.1 Rewrite `on:<event>` attributes as `data-on-<event>`.
- [x] 6.2 Write the built-in event script first in every page's head, with `beautifact.on` and delegation.
- [x] 6.3 Update `specs.md` to match.

## 7. Slice 7 · Cutover and agent guidance

- **Status:** accepted
- **Delivers:** `config` › «Settings config», «Theme legend»; `parser` › «Page hooks», «Page-only fixes»; `agent` › «Main skill», «Themes skill», «Always-on line», «Read guard», «Silent rebuild»; `wizard` › «Non-interactive init»; `themes` › «Rest of the content»
- **Depends on:** Slice 3, Slice 5, and Slice 6

- [x] 7.1 Stop reading `types` and `practice` from `config.json` (ignore like unknown keys); remove the temporary legacy fallback, modifiers, `|event`, practice checks, practice prompt, hook output, and hidden citation links.
- [x] 7.2 Generate the legend from the theme, with type and variation descriptions.
- [x] 7.3 Generate the main skill with the new hint grammar and the closing-hint rule, and without practice sentences.
- [x] 7.4 Write the `beautifact-themes` skill.
- [x] 7.5 Let the agent read `beautifact/themes/` and keep the rest of `beautifact/` denied, for Claude Code and Cursor.
- [x] 7.6 Make `bf init` write the default theme and `beautifact/package.json`, and keep existing ones.
- [x] 7.7 Update `tests/support/project.ts` to seed the default theme and retire/rewrite the D12 locked tests in Red.
- [x] 7.8 Update `specs.md` to match.
- [x] 7.9 Add `{{rest}}` to the template language for every type, and write the heading and `{{rest}}` in the default `ac` and `steps` templates.

## 8. Slice 8 · Local server

- **Status:** in progress
- **Delivers:** `serve` › «Local server»; `parser` › «Offline build», «Command line»
- **Depends on:** nothing

- [ ] 8.1 Add `bf serve [--port <n>]` in `src/serve.ts`, started only from `src/cli.ts`.
- [ ] 8.2 Serve `beautifact/` on `127.0.0.1` with `GET` and `HEAD`, content types, and 404 or 405 for everything else.
- [ ] 8.3 Report a taken or invalid port on the error stream with exit code 1.
- [ ] 8.4 Update `specs.md` to match.
