# Decisions · config

Choices the AI made without asking. To change one, name its id.

- D1 «Origin match»: an asset is trusted when its scheme, host, and port equal one `trustedSources` entry; `http` and `https` differ — the standard meaning of an origin, and the one the Content-Security-Policy uses. Change it in the trusted sources check in `src/`. (change 003)
  - Other options: host only (would trust `http` for an `https` entry); prefix match on the URL (different from the policy, so the filter and the browser would disagree).
- D2 «Asset URL shapes»: an asset string is a web URL (`http://` or `https://`) or a relative path; `//host`, `/root`, and other schemes such as `data:` or `file:` have the wrong shape and are reported — matches the `//` link rule and keeps pages portable. Change it in the asset reader in `src/`. (change 003)
  - Other options: accept any string (a root path breaks when a page opens from disk).
- D3 «Boolean attributes»: in an object entry, `true` writes a bare attribute, `false` leaves it out, and a string is written escaped; any other value has the wrong shape — lets you write `"defer": true`. Change it in the asset reader in `src/`. (change 003)
  - Other options: strings only (`"defer": ""` is less natural).
- D4 «Standard attribute lists»: the odd-attribute warning uses the HTML standard attributes of `<script>` and `<link>`, plus global, `data-*`, and `aria-*` attributes, kept in one named constant — easy to extend when a library needs a new one. Change it in that constant in `src/`. (change 003)
- D5 «Policy for pages on disk»: a restrictive policy allows `'self'` and `file:` for the page's own files — a page opened from disk has no usable `'self'` in some browsers. Change it in the policy writer in `src/`. (change 003)
  - Other options: `'self'` only (relative assets fail from disk in Chromium).
- D6 «Tag order in the head»: the policy comes first, then the asset tags in list order, after the page title and meta tags — a policy only covers what comes after it. Change it in the page writer in `src/`. (change 003)
- D7 «Mermaid fence only»: inside a diagram block, only a code fence whose language is `mermaid` goes into `<pre class="mermaid">`; other content renders as it does elsewhere — the fence is how Mermaid source is marked in Markdown. Change it in the diagram renderer in `src/`. (change 003)
- D8 «Relative path form»: a relative asset path is written as the shortest relative path from the page's folder, with `/` separators on every system, such as `../../assets/start.js`; only when its first segment holds `:` does it start with `./`, such as `./https:evil.example/x.js`, as `design.md` Security sets — it reads clearly and works in every browser. Change it in the asset path writer in `src/`. (change 003, slice 2)
  - Other options: keep `./` and `..` segments as written (`../.././assets/start.js`, harder to read); use the system separator (a `\` path breaks in a browser); prefix `./` on every relative path (rejected earlier).
- D9 «Object paths»: the `src` or `href` of an object entry follows the same shape, relative path, and trust rules as a string entry — otherwise `{"src": "//host/x.js"}` would open a network share from disk, which the `//` link rule forbids. Change it in the asset reader in `src/`. (change 003, slice 2)
  - Other options: accept any value in an object (a `//host` path loads from a network share when the page opens from disk).
- D10 «How a warning names an asset»: an asset warning line names the entry by its path, the string or its `src` or `href`. The odd-ending warning also holds the word `object`, as a hint to use an object entry — the path is what you search for in the config. Change it in the asset reader in `src/`. (change 003, slice 2)
  - Other options: name the entry by its config line number (you must count lines to find it).
- D11 «String entry attributes»: a string entry's tag has only `rel` and `href`, or only `type` and `src` — the spec names no other attribute. Change it in the asset tag writer in `src/`. (change 003, slice 2)
  - Other options: add `crossorigin` to web assets (changes how some CDNs answer).
- D12 «Null trusted sources»: `"trustedSources": null` counts as a value that is not a list, with one warning line — the field is present, so a silent default would hide a mistake. Change it in the trusted sources reader in `src/`. (change 003, slice 2)
  - Other options: treat `null` as an absent field (no warning).
- D13 «Whitespace and control characters in a path»: a path has the wrong shape when it holds, anywhere, a Unicode white space character (such as a space, a tab, U+00A0, U+2028, or U+3000) or a control character (U+0000–U+001F or U+007F–U+009F) — a browser drops or reads these in ways the filter cannot predict, and a space in a file name is written as `%20`. Only the `src` or `href` value is checked, so `integrity="sha384-abc sha512-def"` is still written. Change it in the asset path check in `src/assets.ts`. (change 003, slice 2)
  - Other options: ASCII white space and C0 controls only (misses U+00A0 and U+2028, which look like a space); leading and trailing characters only (rejected in design.md Security, because it keeps raw spaces inside a path).
- D14 «Keys that differ only in case»: two keys differ only in case when they are equal after ASCII lowercasing, the way HTML compares attribute names, such as `src` and `SRC` or `data-x` and `DATA-X` — the browser uses the first of the two, which the filter may not have read. Change it in the asset reader in `src/assets.ts`. (change 003, slice 2)
  - Other options: full Unicode case folding (HTML attribute names compare in ASCII only, so it adds nothing).
- D15 «Space in a file name»: a path that holds `%20` is written as given, such as `../../assets/my%20theme.css`, and is never encoded again to `%2520` — design.md Security names `%20` as the way to write a space. Change it in the asset path writer in `src/assets.ts`. (change 003, slice 2)
- D16 «Asset list length»: 1000 entries; one report line names the list, and the entries after the first 1000 are skipped — far above any design system, and it keeps the build fast. Matches the list limit already in `src/config.ts`. Change it in `MAX_ASSETS` in `src/assets.ts`. (change 003, slice 2)
  - Other options: no limit (a huge list slows every page build).
- D17 «Asset value length»: 2048 characters for a path or an attribute value; a longer one makes its entry the wrong shape — fits a long CDN URL with an `integrity` hash. Change it in `MAX_VALUE` in `src/assets.ts`. (change 003, slice 2)
  - Other options: no limit (one huge value is copied into every page).
- D18 «Asset object keys»: 64 keys in one object entry; more keys make the entry the wrong shape — far above the attributes a `<script>` or `<link>` uses. Change it in `MAX_KEYS` in `src/assets.ts`. (change 003, slice 2)
  - Other options: no limit (one huge entry is copied into every page).
- D19 «Warning prefix»: an asset warning line and a trusted sources warning line start with `W-`, like the `W-path` and `W-symlink` lines — `specs.md` gives `E-` to issue lines only, and these lines do not stop the build. Change it in the asset reader and the trusted sources reader in `src/assets.ts`. (change 003, slice 2)
  - Other options: start them with `E-` (reads as an issue, though the page is still written).
- D20 «Legend layout»: one line per type, with each other variation indented on the lines under it, as `name: description` — it puts a variation right under its type. Change it in the legend writer in `src/`. (change 004, slice 7)
  - Other options: one line per type with every variation inline (long lines with descriptions).
- D21 «New config and `theme`»: init writes no `theme` key — a missing key already means `default`. Change it in the config writer in `src/`. (change 004, slice 7)
  - Other options: write `"theme": "default"` (easier to discover, but one more key).
- D22 «Type with no default.html in the legend»: listed by name only, with its variations under it. Change it in the legend writer in src/. (change 004, slice 7)
- D23 «Legend header and order»: header `Types, each with its other variations (write type/variation):`, sorted by name; a type folder with no template is listed by name; with no theme folder only the hint rule prints. Change it in legendLines in src/config.ts. (change 004, slice 7)

- D111 «Unusable `history` line»: one `W-history` line with the config line and the value, once per built file; `null` counts as unusable — it follows D12 and D19. Change it in `historyLimitOf` in `src/config.ts`. (change 008, slice 5)
  - Other options: an `E-` line (D19 keeps `E-` for issue lines); one line per build (differs from the other config lines).
