# Decisions · themes

Choices the AI made without asking. To change one, name its id.

- D1 «Near variation fix»: a variation one edit away from exactly one existing variation is fixed in the page with one fixed line; otherwise the default variation is used with one warning — it reuses the near-modifier fix that modifiers had. Change it in the variation lookup in `src/`. (change 004)
  - Other options: always fall back to the default with a warning (a one-letter typo loses the chosen look).
- D2 «Fallback data-variant value»: `"default"` on every plain `div` fallback (missing theme folder, type without `default.html`, or broken `default.html`) — keeps `data-type` and `data-variant` present on every rendered block root as «Root element» specifies. Change it in the theme block renderer in `src/`. (change 004, slice 1)
  - Other options: omit `data-variant` on fallback `div` (breaks the invariant that every rendered block carries `data-variant`).
- D3 «Fallback div heading content»: a heading-attached block that falls back to a plain `div` includes its heading element before its rendered body — keeps heading text visible as «Hint types the block» requires. Change it in the theme fallback renderer in `src/`. (change 004, slice 1)
  - Other options: drop the heading in the fallback `div` (loses section headings).
- D4 «Near-variation edit distance»: Damerau-Levenshtein distance 1 (insert, delete, substitute, or adjacent transposition) — matches the spec scenario `stesp` to `steps` and D1. Change it in the variation lookup in `src/`. (change 004, slice 1)
  - Other options: plain Levenshtein distance 1 (`stesp` to `steps` would be distance 2 and miss the spec scenario).
- D5 «Conditional-only variable warning»: testing `$name` in `{{#if $name}}` or `{{#if !$name}}` counts as using `$name` (no unused-variable warning when present) and does not print a missing-variable warning when absent — supports optional boolean flags such as `{{#if $elevated}}elevated{{/if}}`. Change it in the template variable checker in `src/`. (change 004, slice 1)
  - Other options: warn when an `{{#if $name}}` variable is omitted (breaks optional boolean attributes).
- D6 «Theme diagnostic prefixes»: `E-` for template errors and unknown types/themes, `W-` for theme symlink, unknown metadata key, unknown variation fallback, unused/missing/duplicate variable, and bad variable token warnings, and `fixed:` for near-variation fixes — matches `specs.md` §7 and `decisions/config.md` D19. Change it in the theme diagnostic emitter in `src/`. (change 004, slice 1)
  - Other options: use `E-` for every theme warning (mixes non-fatal warnings with errors).
- D7 «Missing theme suppresses unknown-type errors»: when the named theme folder is missing, the build reports only the missing theme and does not report block types as unknown — avoids noisy cascading errors when no theme is loaded. Change it in the theme loader and document linter in `src/`. (change 004, slice 1)
- D8 «Template diagnostic file path»: template error and unknown metadata key report lines name the file as `<type>/<variation>.html` (for example `req/card.html`) with its 1-based line number — concise and unique within the active theme. Change it in the theme loader and template parser in `src/`. (change 004, slice 1)
- D9 «Bare variable value»: the string `"true"` — a bare `$name` has to be text the template can write and test. Change it in `parseVariable` in `src/hint.ts`. (change 004, slice 1)
  - Other options: a boolean beside the string (two representations for one variable); the word `yes` (does not read as the spec's true).
- D10 «Near-variation candidate order»: alphabetical — the warning names every candidate and the line stays stable. Change it in `chooseVariation` in `src/theme.ts`. (change 004, slice 1)
  - Other options: directory order (the line changes when the folder is read in a different order).
- D11 «Symlinked or escaping theme folder when `theme` is not set in config»: returns `undefined` (legacy path, nothing is read, no warning) — keeps D12's additive activation intact. Change it in `openTheme` in `src/theme.ts`. (change 004, slice 1)
  - Other options: return a missing theme so the warning always shows (turns the theme engine on for projects that never opted in).
- D12 «Issues for a symlinked or escaping theme folder when `theme` is set»: one `W-symlink` warning (labelled with the first symlinked path part, or `beautifact/themes/<name>` when the real path escapes the root), followed by the existing `has no folder` error — the build still falls back to a missing theme. Change it in `openTheme` in `src/theme.ts`. (change 004, slice 1)
  - Other options: warning only (hides the build failure).
- D13 «URL scheme allow-list»: `#`, `http(s)://`, empty, or a relative path, the same targets as `linkTarget`. `mailto:`, `javascript:`, `data:`, and `//` or `\\` prefixes render empty. Change it in `safeUrl` in `src/template.ts`. (change 004, slice 1)
  - Other options: also allow `mailto:`/`tel:` (not allowed by `linkTarget`, so not done).
- D14 «Which placeholders get the URL check»: every placeholder that appears in a URL attribute before any literal non-blank text. This covers adjacent placeholders such as `{{$a}}{{$b}}`, so a scheme can't be split across two variables. Change it in `guardAttribute` in `src/template.ts`. (change 004, slice 1)
  - Other options: reject adjacent placeholders as a template error (more disruptive).
- D15 «Build-attribute check»: runs only on the root's opening tag. Quoted values are removed first, and the name match now also accepts a quote before the name, so `class="a"id="b"` is caught. Change it in `BUILD_ATTR` and `unquotedText` in `src/template.ts`. (change 004, slice 1)
- D16 «Unsafe URL placeholder replacement»: an unsafe URL at the start of a URL attribute placeholder renders as an empty string while preserving surrounding static template text (such as leading spaces in `href="  {{$url}}"`) — neutralizes disallowed schemes and protocol-relative targets without rewriting literal template characters or stopping the build. Change it in the URL placeholder sanitizer in `src/`. (change 004, slice 1)
- D17 «Missing variable check across conditional branches»: a template variable placeholder without a default prints a missing-variable warning even when it sits inside an untaken `{{#if}}` or `{{:else}}` branch — validates omitted variables statically across all declared template placeholders rather than only on the active branch. Change it in the template variable checker in `src/`. (change 004, slice 1)
