# Test plan · Slice 4 - Asset policy

AI-only. The user does not read this file.

Fixture rules:

- Test IDs are `008-S04-T<g>.<n>`. Use `assetProject`, `buildLogin`, `buildAll`, and `expectMoreLines` from `tests/support/page-assets.ts`.
- «Preload(S)» is `{ "rel": "preload", "as": "image", "href": "https://cdn.jsdelivr.net/a.png", "imagesrcset": S }`.
- «The list» is `trustedSources: ["https://cdn.jsdelivr.net"]`.
- «Skipped, naming U» means: no tag for that asset; the run prints exactly one line more than the same project without the entry; that line starts with `W-` and holds U; the page is written; exit 0.
- «Written» means: one `link` with `imagesrcset` equal to the config value, and no line more than the project without the entry.
- These may pass before green, because they pin what must keep working: T1.4, T1.7, T1.8, T1.9, T2.3, and the gap tests T1.11 and T1.12. Every other entry must fail in red.

Rewrites in red, all caused by the helpers that expect one directive:

- `defaultSrcSources` in `tests/support/page-assets.ts`: expect exactly three directives, in any order: one `default-src`, `form-action 'none'`, and `base-uri 'self'`. Return the `default-src` sources as today.
  - Fixes 003-S02-T6.1, T6.2, T6.4, T6.5, and T6.6 in `tests/parser/content-security-policy.test.ts`, and 003-S02-T8.7 in `tests/parser/asset-whitespace-and-key-case.test.ts`.
  - In the leading comments of T6.1, T6.2, T6.4, and T6.5, change only the words that say the policy is one directive. No assertion in these six tests changes.
- `policySources` in `tests/parser/themes-shell-support.ts`: the same change.
  - Fixes 004-S02-T3.1 in `tests/parser/themes-page-shell.test.ts`, 004-S02-T3.3 in `tests/e2e/themes-page-shell.test.ts`, and 004-S02-T3.4 and T3.5 in `tests/parser/themes-page-shell-mutation-gaps.test.ts`. No test body changes.
- Keep both helpers strict: a fourth directive, a missing one, or a repeated one still fails.

## Untrusted URL in imagesrcset

- T1.1 [e2e] [security] «Untrusted URL in imagesrcset»
  - Input: `node dist/bin.js build docs/login.md` with the list and Preload(`https://tracker.example/b.png 1x`)
  - Expect: skipped, naming `https://tracker.example/b.png`; the page does not hold `tracker.example`

- T1.2 [logic] [security] «Untrusted URL in imagesrcset»
  - Input: the list; `https://tracker.example/b.png` as a later candidate: after `https://cdn.jsdelivr.net/a.png 1x,` with and without a space, after `https://cdn.jsdelivr.net/a.png, `, after `, `, after a line break, and after `data:image/png;base64,AAAA 1x, `
  - Expect: each is skipped, naming `https://tracker.example/b.png`

- T1.3 [logic] [security] «Untrusted URL in imagesrcset»
  - Input: the list; one candidate each: `http://cdn.jsdelivr.net/b.png`, `https://cdn.jsdelivr.net:8443/b.png`, `https://cdn.jsdelivr.net.evil.example/b.png`, `https://cdn.jsdelivr.net@evil.example/b.png`, `HTTPS://EVIL.EXAMPLE/b.png`
  - Expect: each is skipped, naming that candidate

- T1.4 [logic] «Untrusted URL in imagesrcset»
  - Input: the list; Preload of `https://cdn.jsdelivr.net/a.png 1x, https://cdn.jsdelivr.net/b,c.png 2x`, then of `b.png 1x, data:image/png;base64,AAAA 2x`
  - Expect: each is written

- T1.5 [logic] [security] «Untrusted URL in imagesrcset»
  - Input: the list; spellings a browser reads as another host: `//evil.example/b.png`, `\\evil.example\b.png`, `/\evil.example/b.png`, `https:\\evil.example\b.png`, `https:/evil.example/b.png`, `https:evil.example/b.png`, and U+0001 before `https://evil.example/b.png`
  - Expect: each is skipped, with a line that holds `evil.example`; the page does not hold `evil.example`

- T1.6 [logic] [security] «Untrusted URL in imagesrcset»
  - Input: the list; `https://tracker.example/b.png 1x` under the key `ImageSrcSet`; on an entry with `href` `assets/a.png`; and on an entry with `src` `https://cdn.jsdelivr.net/x.js` instead of `href`
  - Expect: each is skipped, naming `https://tracker.example/b.png`

- T1.7 [logic] «Untrusted asset is skipped»
  - Input: list `["https://unpkg.com"]`; Preload(`https://tracker.example/b.png 1x`), so both its `href` and its `imagesrcset` are not listed
  - Expect: skipped, naming `https://cdn.jsdelivr.net/a.png`, in one line and not two

- T1.8 [logic] «Default trusts every source»
  - Input: Preload(`https://tracker.example/b.png 1x`) with no trusted sources list, and with `["*"]`
  - Expect: written in both; the page has no Content-Security-Policy

- T1.9 [logic] «Trusted sources that is not a list»
  - Input: `trustedSources` is the string `https://cdn.jsdelivr.net`, with Preload(`https://tracker.example/b.png 1x`)
  - Expect: the `link` keeps its `imagesrcset`; one `W-` line names `https://cdn.jsdelivr.net` as the value; no line names `tracker.example`; no Content-Security-Policy

- T1.10 [logic] «Untrusted URL in imagesrcset»
  - Input: the list; Preload(`https://one.example/a.png 1x, https://two.example/b.png 2x`), then `assets/start.js` as the next asset
  - Expect: skipped, in one line that names `https://one.example/a.png`; the script for `../../assets/start.js` is still written

- T1.11 [logic] [security] «Untrusted URL in imagesrcset»
  - Input: the list; one Preload each of: U+0001 twice before `https://evil.example/b.png 1x`, and `file://evil.example/b.png 1x`
  - Expect: each is skipped, with exactly one more line, which starts with `W-` and holds `evil.example`; the page does not hold `evil.example`; the page is written; exit 0

- T1.12 [logic] «Untrusted URL in imagesrcset»
  - Input: the list; first Preload(`/images/b.png 1x`); then `{ "src": "https://cdn.jsdelivr.net/x.js", "data-home": "https://tracker.example/" }`
  - Expect: the first is written, with one `link` whose `imagesrcset` is `/images/b.png 1x`; the second is written, with one `script` that keeps its `src` and `data-home`; neither run prints a line more than the project without the entry; exit 0

## Policy

- T2.1 [e2e] [security] «Policy blocks forms and a foreign base»
  - Input: `node dist/bin.js build --all` on two sources with the list, for `docs/login.md` and `docs/signup.md`
  - Expect: exit 0; both pages and both `v0001.html` history pages have one policy with exactly `default-src …`, `form-action 'none'`, and `base-uri 'self'`

- T2.2 [logic] [security] «Restrictive list becomes a policy»
  - Input: trusted sources `[]`, then `["https://cdn.jsdelivr.net", "https://unpkg.com"]`
  - Expect: `default-src` holds the base sources plus only the listed origins; `form-action` holds only `'none'` and `base-uri` only `'self'`, with no listed origin in either

- T2.3 [logic] «Relative asset is always trusted»
  - Input: the list with `assets/start.js`
  - Expect: the page holds the script with `src="../../assets/start.js"`, and no line names it

## Assumptions

- [config] «URL in imagesrcset without a plain scheme»: with a restrictive list, a URL that a browser reads as another host, such as `//host/b.png` or `https:\\host\b.png`, counts as not listed, even when that host is listed — it follows D2 and leaves no way around the list. Change it in the trusted sources check in `src/assets.ts`. Other options: resolve it against `https:` (a page on `http` or on disk reads it differently).
- [config] «Several URLs that are not listed»: the one warning line names the `src` or `href` first, then the first URL of `imagesrcset` — one line per entry, as the spec says. Change it in the trusted sources check in `src/assets.ts`. Other options: name them all (a long line).
