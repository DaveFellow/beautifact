# Interview

AI-facing. The user does not review this file.

- **Step:** approved (2026-12-15)
- **Feature:** themes and templates (replaces the config `types` property; TP-1 is dropped)
- **Approved:** intent, scope, spec (template language, hints, themes, events, serve), design choices below

## Settled

- Intent: use any web component library or plain HTML to render blocks. TP-1 is dropped in favor of this overhaul. Depends on 003 (assets, trustedSources, live diagram).
- Config: `beautifact/config.json` keeps mode, framework, watch, assets, trustedSources, and gets `theme` (folder name, default `default`). `types` and `practice` are removed. No JS/TS config; no JSX.
- Themes: `beautifact/themes/<theme>/<type>/<variation>.html`. Folder = block type, file name = variation. Build reads them as text, never runs them.
- `default.html` is the default and the fallback variation. Its metadata comment holds the type's description. A missing `default.html` renders the block in a plain `div`.
- Metadata: an HTML comment at the top of each variation file, `key: value` lines; only `description` for now. Description says what the variation is for and where it beats the others.
- `theme.html` is the mandatory page shell (WordPress-like). `{{page.content}}` once, `{{page.title}}`, `{{root}}`, `{{theme.path}}`. Theme files live in the theme's `assets/` folder and are linked from `theme.html`. No root `index.html`. No `theme.json`, `theme.css`, or `theme.js`.
- npm: `beautifact/package.json` written by `bf init`; the user installs libraries there; `theme.html` points into `{{root}}/node_modules/…`. The build never reads `node_modules`.
- Hint: `<!-- bf:type/variation id ^dep ~mention >builds #slot $name:value $flag $text:"a b" -->`. Modifiers and `|event` are removed. `>` stays.
- Closing hint: `<!-- /bf id -->` closes the hint with that id (range may hold other hinted blocks). `<!-- /bf -->` closes the nearest earlier open hint. Closes nest like HTML; a close by id also ends hints still open inside it (user: nestable, 2026-12-15). Skill tells the agent to put the id in the opening hint when the range holds hints, because the build cannot add it later.
- Slots: hint token `#name` sends that content to `{{slot.name}}` in the parent's template, taken out of `{{body}}`. A slot-only hint `<!-- bf:#name -->` is allowed. Web component slots are written by the template with `slot="…"`.
- Template syntax uses `{{ }}`: `{{$name}}`, `{{$name = default}}`, `{{title}}`, `{{body}}`, `{{slot.name}}`, `{{#if x}}…{{:else}}…{{/if}}` with `!x`, `{{#each items}}…{{/each}}`, `\{{` for a literal. `<script>` content is raw; `<style>` is parsed.
- Items: label = leading bold text; else first line when the item has more lines; else empty (body = whole line). Fields merge into items; no Gherkin keyword required.
- Events: `on:click="name"` in templates; handlers registered with `beautifact.on({ … })` from a theme script; one built-in script per page with document-level delegation; each function exists once per page.
- Hidden citation `<a data-ref>` links are dropped; citations stay as data attributes.
- Practices (SET-3) are removed in this change.
- Legend: in the existing main skill, one line per type with its description, one indented line per variation with its description. A second skill, `beautifact-themes`, teaches the template language.
- The agent may read `beautifact/themes/`; the rest of `beautifact/` stays denied.
- `bf serve`: in this change. Serves `beautifact/` on 127.0.0.1, default port 9562, `--port`. eslint exception approved and applied: only `src/serve.ts` may import `node:http`, only `src/cli.ts` imports it.
- Backlog added: INS-10 install a theme, SET-4 route property.

## Open

- None before handoff review.

## Assumptions

- Unknown variation one edit from exactly one variation is fixed in the page (reuses the modifier near-fix); otherwise default + warning — user may change.
- `types` and `practice` are ditched: ignored like any unknown key, with no warning (user, 2026-12-15).
- Legend has no token cap; the skill's 1000-token cap counts only text outside the legend — user may change.
- Themes skill cap 1500 tokens — internal.
- `bf serve`: GET/HEAD only (405 otherwise), 404 outside `beautifact/` or through a symlink, no directory listing, port taken = one line + exit 1 — security baseline.
- Slices: 1 themes and templates; 2 page shell and cleanup; 3 lists, fields, default theme; 4 slots; 5 closing hints; 6 events; 7 agent guidance; 8 serve. User asked to split big slices.
