# Decisions · general

Choices the AI made without asking. To change one, name its id.

- D1 [E2 acceptance script] «sec type class»: the script sets `class: ["area"]` on `sec` after `bf init` — the checks and the plan config in specs.md §7 need it. Change it in `acceptance/slice-01-open-tags-and-live-diagrams/E2.sh`. (change 003, slice 1)
  - Other options: change the default `sec` type in `src/config.ts` (it would diverge from the locked `SHARED_CONFIG` in `tests/support/project.ts`).
- D2 ⚠️ [config] «Policy shape»: the policy is a `meta` tag with `http-equiv="Content-Security-Policy"` in the `head`, holding one `default-src` directive with the base sources and the trusted origins, plus `form-action 'none'` and `base-uri 'self'` (added by change 008, slice 4) — a page opened from disk has no HTTP headers, and `default-src` covers scripts, styles, images, fonts, and connections at once. Change it in the policy writer in `src/`. (change 003, slice 2)
  - Other options: one directive per kind, such as `script-src` and `style-src` (longer, and a missed kind would be left open); a `default-src` plus a separate `script-src` (repeats the same sources).
- D3 «Odd-attribute warning»: one warning line per entry, listing every odd attribute — the spec says one line per odd entry. Change it in `planAssets` in `src/assets.ts`. (change 003, slice 2)
  - Other options: one line per attribute (more output for one mistake).
- D4 «Warnings on a multi-file build»: asset and trusted-source report lines repeat for each built file, like the existing config issues — keeps one reporting path. Change it in `src/build.ts`. (change 003, slice 2)
  - Other options: print each line once per build (needs a dedupe step).
- D5 «File ending check ignores `?query` and `#fragment`»: `lib.js?v=2` counts as `.js` — a version suffix does not make a file odd. Change it in `planAssets` in `src/assets.ts`. (change 003, slice 2)
  - Other options: test the whole string (warns on every versioned URL).
- D6 «Object `false` value»: a `false` value leaves the key out, so `"type": false` writes no type and no default — "a key the entry gives replaces the default". Change it in `readObject` in `src/assets.ts`. (change 003, slice 2)
  - Other options: apply the default anyway (the entry could not remove `type`).
- D7 «Origin match»: trusted origins are compared as parsed URL origins, so `https://x.com:443` equals `https://x.com`. Change it in `src/assets.ts`. (change 003, slice 2)
  - Other options: compare the raw text (a default port would not match).
- D8 «A `//` target in a Markdown link»: the build now renders only the link text. The test T7.5 needed this, and the old code left the whole `[x](//host/path)` as text. An image `![x](//…)` keeps its `!`. Change it in `renderInline` in `src/markdown.ts`. (change 003, slice 2)
  - Other options: also drop the `!` for images (spec CA-26 says an image shows `x`; no test covers it).
- D9 «Which characters make a path wrong»: any whitespace or control character (`/[\s\p{Cc}]/u`) anywhere in the path — it covers the tab, newline, U+0085, U+00A0, U+3000 and similar cases in the tests. Change it in `UNSAFE_PATH` in `src/assets.ts`. (change 003, slice 2)
  - Other options: only leading and trailing whitespace (the tests also reject spaces inside a path).
- D10 SHARED_CONFIG in tests/support/project.ts loses its `as Config`, which the smaller Config type makes unnecessary (ESLint error). (change 004, slice 7)
