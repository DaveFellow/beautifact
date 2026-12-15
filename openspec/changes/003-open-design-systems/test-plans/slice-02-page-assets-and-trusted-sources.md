# Test plan · Slice 2 - Page assets and trusted sources

## What to check
- ⚠️ T6.1–T6.6 assume the policy is a `meta` tag in the `head`, holding one `default-src` directive. The other choice is one directive per kind of file.
- T3.1–T3.7 pin each relative asset path as the shortest relative path with `/` separators. Example: `../../assets/start.js`, on Windows too. Only a path whose first segment holds `:` starts with `./`, as T3.6 and T3.7 check.
- T4.2 assumes the `src` or `href` of an object entry follows the same shape rules as a string entry. For example, `{"src": "//cdn.example/lib.js"}` is skipped.
- T5.4 expects lookalike origins to be skipped: `http` instead of `https`, another port, a subdomain, and a `user@host` URL.
- T6.4 expects `"trustedSources": []` to skip every web asset and to write a policy that allows no web origin.

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## Shared values
- **Config:** `beautifact/config.json` is the `specs.md` §7 config, with `watch` set to `["docs/*.md"]`. It adds these test types:
  - `sec`, tag `section`, class `area`
  - `steps`, tag `ol`
  - `diagram`, tag `figure`
- **Assets and trusted sources:** each entry gives the `assets` and `trustedSources` values it needs. A field the entry does not name is absent from the config.
- **One line per item:** each `assets` item and each `trustedSources` item sits on its own line of the config file.
- **Sources:**
  - `docs/login.md` holds `## Login`, with `<!-- bf:sec m4q1 -->` under it and the paragraph «Users sign in with email.». Its page is `beautifact/docs/docs/login.html`.
  - `docs/signup.md` holds `## Signup`, with `<!-- bf:sec s5p2 -->` under it and the paragraph «Users create an account.». Its page is `beautifact/docs/docs/signup.html`.
  - Unless an entry says otherwise, it builds `docs/login.md` with `bf build docs/login.md`.
  - "Both pages" means the entry runs `bf build --all`, which writes both pages.
- **Parsed:** the page is read by an HTML5 parser, the way a browser reads it. No script runs, and no file or URL is loaded.
- **Asset tag:** a `link` element, or a `script` element with a `src` attribute.
- **Policy:** a `meta` element whose `http-equiv` is `Content-Security-Policy`, compared without case.
- **Base sources:** `'self'`, `file:`, `'unsafe-inline'`, `'unsafe-eval'`, `data:`, and `blob:`.
- **Report line for a config item:** an output line that names `beautifact/config.json` and the line number of that item.
- **Fresh copy:** the same project, built with the config the entry names. "One more line" compares the output lines of the two builds.

## 1. «Asset tags»

- [x] T1.1 🔵 [logic] «String entries load a library»
  - 📥 **Input:** `"assets": ["https://cdn.example/theme.css", "https://cdn.example/lib.js"]`. The build writes both pages. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:** on both pages, when parsed:
    - the `head` holds exactly two asset tags
    - the first is a `link` whose only attributes are `rel="stylesheet"` and `href="https://cdn.example/theme.css"`
    - the second is a `script` whose only attributes are `type="module"` and `src="https://cdn.example/lib.js"`, with no text
    - the output has the same lines as the fresh copy's output, and the command exits with code 0

- [x] T1.2 🔵 [logic] «String entries load a library»
  - 📥 **Input:** `"assets": ["https://cdn.example/lib.js", "https://cdn.example/theme.css", "https://cdn.example/extra.mjs"]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:** when the page is parsed:
    - the asset tags in the `head`, in document order, are: the `script` for `lib.js`, the `link` for `theme.css`, then the `script` for `extra.mjs`
    - both scripts have `type="module"`, and the `link` has `rel="stylesheet"`
    - the output has the same lines as the fresh copy's output

- [x] T1.3 🔵 [logic] «String entries load a library»
  - 📥 **Input:** one case per build: the config has no `assets` field, or it has `"assets": []`
  - 🎯 **Expected output:**
    - when the page is parsed, the page has no `link` element and no `script` element with a `src`
    - no output line names `assets`
    - the page is written, and the command exits with code 0

- [x] T1.4 🔵 [logic] «String entries load a library»
  - 📥 **Input:** `"assets": ["https://cdn.example/a.css", "https://cdn.example/b.js", "https://cdn.example/c.mjs"]`. The build writes both pages. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - both pages hold the same three asset tags, in that order
    - `a.css` is a `link` with `rel="stylesheet"`, and `b.js` and `c.mjs` are each a `script` with `type="module"`
    - the output has the same lines as the fresh copy's output

## 2. «Object entries»

- [x] T2.1 🔵 [logic] «Object entry keeps its keys»
  - 📥 **Input:** `"assets": [{"src": "https://cdn.example/legacy.js", "type": "text/javascript", "defer": true}]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:** when the page is parsed:
    - the `head` holds one `script` whose only attributes are `src="https://cdn.example/legacy.js"`, `type="text/javascript"`, and `defer`
    - `defer` has an empty value
    - the page has no element with `type="module"`
    - the output has the same lines as the fresh copy's output

- [x] T2.2 🔵 [logic] «Object entry keeps its keys»
  - 📥 **Input:** `"assets": [{"href": "https://cdn.example/inter.woff2", "rel": "preload", "as": "font", "crossorigin": "anonymous", "integrity": "sha384-abc", "data-theme": "dark", "aria-hidden": "true"}]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - when the page is parsed, the `head` holds one `link` with exactly those 7 attributes and values
    - that `link` has `rel="preload"`, and the page has no element with `rel="stylesheet"`
    - the output has the same lines as the fresh copy's output

- [x] T2.3 🔵 [logic] «Object entry fills a missing default»
  - 📥 **Input:** `"assets": [{"src": "https://cdn.example/lib.js"}, {"href": "https://cdn.example/theme.css"}]`
  - 🎯 **Expected output:** when the page is parsed:
    - the first asset tag is a `script` whose only attributes are `src="https://cdn.example/lib.js"` and `type="module"`
    - the second asset tag is a `link` whose only attributes are `href="https://cdn.example/theme.css"` and `rel="stylesheet"`

- [x] T2.4 🔵 [logic] «Object entry keeps its keys»
  - 📥 **Input:** `"assets": [{"src": "https://cdn.example/lib.js", "async": false, "nomodule": true}]`
  - 🎯 **Expected output:** when the page is parsed:
    - the `script` for `lib.js` has the attribute `nomodule` with an empty value
    - it has no `async` attribute
    - it has `type="module"`

- [x] T2.5 🔵 [logic] 🔒 «Object entry keeps its keys»
  - 📥 **Input:** `"assets": [{"src": "https://cdn.example/lib.js", "data-x": "a\"><script>go()</script>", "title": "Tom & 'Jerry' <b>"}]`. A fresh copy builds with `"assets": [{"src": "https://cdn.example/lib.js"}]`.
  - 🎯 **Expected output:** when the page is parsed:
    - the `script` for `lib.js` has `data-x` equal to `a"><script>go()</script>` exactly
    - it has `title` equal to `Tom & 'Jerry' <b>` exactly
    - the page has as many `script` elements as the fresh copy's page, and no `b` element

## 3. «Relative paths»

- [x] T3.1 🔵 [logic] «Relative path is adjusted per page»
  - 📥 **Input:** `"assets": ["assets/start.js"]`. The project also holds `a.md` with `## A` and `<!-- bf:sec a1b2 -->` under it, and `specs/auth/spec.md` with `## Auth` and `<!-- bf:sec c3d4 -->` under it. `bf build a.md specs/auth/spec.md` runs. `beautifact/assets/start.js` does not exist.
  - 🎯 **Expected output:**
    - `beautifact/docs/a.html` holds a `script` with `src="../assets/start.js"` and `type="module"`
    - `beautifact/docs/specs/auth/spec.html` holds a `script` with `src="../../../assets/start.js"` and `type="module"`
    - each `src`, read from its page's folder, reaches `beautifact/assets/start.js`
    - no output line names `start.js`, and the command exits with code 0

- [x] T3.2 🔵 [logic] «Relative path is adjusted per page»
  - 📥 **Input:** `"assets": [{"href": "assets/theme.css", "media": "print"}, "./assets/start.js"]`
  - 🎯 **Expected output:** when `beautifact/docs/docs/login.html` is parsed:
    - it holds a `link` with `href="../../assets/theme.css"`, `media="print"`, and `rel="stylesheet"`
    - it holds a `script` with `src="../../assets/start.js"`
    - no `href` or `src` on the page holds `\`

- [x] T3.3 🔵 [logic] «Path outside the project is written with a warning»
  - 📥 **Input:** `"assets": ["../../shared/theme.css"]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - when the page is parsed, it holds a `link` with `rel="stylesheet"` and `href="../../../../shared/theme.css"`
    - the output has exactly one more line than the fresh copy's output, and that line names `../../shared/theme.css`
    - the page is written, and the command exits with code 0

- [x] T3.4 🔵 [logic] «Path outside the project is written with a warning»
  - 📥 **Input:** one case per build. Each path reaches `theme.css` at the project root, which is still inside it:
    - `"assets": ["../theme.css"]`
    - `"assets": ["assets/../../theme.css"]`
    - A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - when the page is parsed, it holds a `link` with `rel="stylesheet"` and `href="../../../theme.css"`
    - the output has the same lines as the fresh copy's output

- [x] T3.5 🔵 [logic] «Path outside the project is written with a warning»
  - 📥 **Input:** `"assets": ["assets/../../../x.css", "../../../a/b.js"]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - the page holds a `link` with `href="../../../../x.css"` and a `script` with `src="../../../../../a/b.js"`
    - the output has exactly two more lines than the fresh copy's output
    - one of those lines names `assets/../../../x.css`, and the other names `../../../a/b.js`

- [x] T3.6 🔵 [logic] 🔒 «Relative path never becomes a scheme URL»
  - 📥 **Input:**
    - `"assets": ["docs/https:evil.example/x.js"]`
    - the project holds `a.md` and `specs/auth/spec.md`, as in T3.1, and `bf build a.md specs/auth/spec.md` runs
    - one case per build: no `trustedSources` field, or `"trustedSources": ["https://cdn.example"]`
    - a fresh copy builds each case with no `assets`
  - 🎯 **Expected output:** in each case:
    - when `beautifact/docs/a.html` is parsed, its `head` holds one `script` whose only attributes are `type="module"` and `src="./https:evil.example/x.js"`
    - no element on that page has a `src` or `href` that starts with `https:`
    - that `src`, resolved with `new URL` against the `file:` URL of `beautifact/docs/a.html`, is a `file:` URL whose path ends in `/beautifact/docs/https:evil.example/x.js`
    - `beautifact/docs/specs/auth/spec.html` holds a `script` with `src="../../https:evil.example/x.js"`
    - the output has the same lines as the fresh copy's output, and the command exits with code 0

- [x] T3.7 🔵 [logic] «Relative path never becomes a scheme URL»
  - 📥 **Input:** `"assets": ["docs/x:y/z.js", "docs/sub/c:d.js", "assets/e:f.js"]`. The project holds `a.md`, as in T3.1, and `bf build a.md` runs. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:** when `beautifact/docs/a.html` is parsed:
    - its asset tags, in document order, are three `script` elements with `type="module"`
    - their `src` values are `./x:y/z.js`, `sub/c:d.js`, and `../assets/e:f.js`, exactly
    - the output has the same lines as the fresh copy's output, and the command exits with code 0

## 4. «Skipped and odd entries»

- [x] T4.1 🔵 [logic] «Entry with both src and href is skipped»
  - 📥 **Input:** `assets` holds three items, in order:
    - `"https://cdn.example/theme.css"`
    - `{"src": "https://cdn.example/a.js", "href": "https://cdn.example/a.css"}`
    - `"https://cdn.example/lib.js"`
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line number of the object item
    - when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `lib.js`
    - no element has an `href` or `src` that holds `a.js` or `a.css`
    - the page is written, and the command exits with code 0

- [x] T4.2 🔵 [logic] «Entry with both src and href is skipped»
  - 📥 **Input:** property: `assets` holds `"https://cdn.example/theme.css"`, then one item with the wrong shape, then `"https://cdn.example/lib.js"`. The item is one of:
    - an object with neither key: `{"type": "module"}` or `{}`
    - a string that is neither a web URL nor a relative path: `//cdn.example/lib.js`, `/assets/start.js`, `data:text/javascript,go()`, `file:///C:/lib.js`, `javascript:go()`, or `ftp://cdn.example/lib.js`
    - a value that is neither a string nor an object: `42`, `null`, `true`, or `["https://cdn.example/x.js"]`
    - an object whose path is not a string: `{"src": true}` or `{"href": 7}`
    - an object whose path has the wrong shape: `{"src": "//cdn.example/x.js"}` or `{"href": "/x.css"}`
    - an object with an attribute value that is not a string or a boolean: `{"src": "https://cdn.example/x.js", "defer": 1}` or `{"src": "https://cdn.example/x.js", "data-x": null}`
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line number of the bad item
    - when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `lib.js`
    - the page is written, and the command exits with code 0

- [x] T4.3 🔵 [logic] 🔒 «Entry with both src and href is skipped»
  - 📥 **Input:** property: `"assets": [{"src": "https://cdn.example/lib.js", "<name>": "v"}]`, where `<name>` is not a valid HTML attribute name. It is one of: `on load`, `a"b`, `a'b`, `x>y`, `a=b`, `/x`, or the empty string.
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line number of the object item
    - when the page is parsed, the page has no `script` with a `src`, and no element has an attribute whose name starts with `on`
    - the page is written, and the command exits with code 0

- [x] T4.4 🔵 [logic] «Odd attribute is written with a warning»
  - 📥 **Input:** `"assets": [{"src": "https://cdn.example/lib.js", "rel": "preload"}]`. A fresh copy builds with `"assets": [{"src": "https://cdn.example/lib.js"}]`.
  - 🎯 **Expected output:**
    - when the page is parsed, the `script` for `lib.js` has `rel="preload"` and `type="module"`
    - the output has exactly one more line than the fresh copy's output
    - that line names `https://cdn.example/lib.js` and `rel`
    - the command exits with code 0

- [x] T4.5 🔵 [logic] «Odd attribute is written with a warning»
  - 📥 **Input:** one case per build. A fresh copy builds the same item without the attribute that is listed for it.
    - odd: `{"href": "https://cdn.example/theme.css", "async": true}`, listed `async`
    - odd: `{"src": "https://cdn.example/lib.js", "as": "script"}`, listed `as`
    - not odd: `{"src": "https://cdn.example/lib.js", "id": "lib", "nonce": "n1", "data-theme": "dark", "aria-label": "Library", "crossorigin": "anonymous", "integrity": "sha384-abc", "referrerpolicy": "no-referrer", "async": true}`, listed every key but `src`
  - 🎯 **Expected output:**
    - every listed attribute is on the tag, with its value
    - for each odd case, the output has exactly one more line than the fresh copy's output, and that line names the listed attribute
    - for the case that is not odd, the output has the same lines as the fresh copy's output

- [x] T4.6 🔵 [logic] «Odd file ending is written with a warning»
  - 📥 **Input:** `"assets": ["https://cdn.example/inter.woff2"]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - when the page is parsed, it holds a `script` with `type="module"` and `src="https://cdn.example/inter.woff2"`
    - the output has exactly one more line than the fresh copy's output
    - that line names `https://cdn.example/inter.woff2` and holds the word `object`
    - the command exits with code 0

- [x] T4.7 🔵 [logic] «Odd file ending is written with a warning»
  - 📥 **Input:** `"assets": ["assets/start.ts", "https://cdn.example/lib"]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - the page holds a `script` with `type="module"` and `src="../../assets/start.ts"`
    - it holds a `script` with `type="module"` and `src="https://cdn.example/lib"`
    - the output has exactly two more lines than the fresh copy's output: one names `assets/start.ts`, and the other names `https://cdn.example/lib`

## 5. «Trusted sources»

- [x] T5.1 🔵 [logic] «Default trusts every source»
  - 📥 **Input:** `"assets": ["https://cdn.example/lib.js"]`, and no `trustedSources` field. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - when the page is parsed, it holds the `script` for `https://cdn.example/lib.js`
    - the page has no policy
    - the output has the same lines as the fresh copy's output

- [x] T5.2 🔵 [logic] «Default trusts every source»
  - 📥 **Input:** `"assets": ["https://cdn.example/lib.js", "https://unpkg.com/x/theme.css"]`. One case per build: `"trustedSources": ["*"]`, or `"trustedSources": ["https://unpkg.com", "*"]`. A fresh copy builds with no `trustedSources`.
  - 🎯 **Expected output:**
    - both pages hold both asset tags, and neither page has a policy
    - the output has the same lines as the fresh copy's output

- [x] T5.3 🔵 [logic] «Untrusted asset is skipped»
  - 📥 **Input:** `"trustedSources": ["https://unpkg.com"]` and `"assets": ["https://unpkg.com/x/lib.js", "https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs"]`. A fresh copy builds with only the `unpkg.com` asset.
  - 🎯 **Expected output:**
    - when the page is parsed, it holds the `script` for `https://unpkg.com/x/lib.js`
    - no element has an `href` or `src` that holds `cdn.jsdelivr.net`
    - the output has exactly one more line than the fresh copy's output, and that line names `https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs`
    - the page is written, and the command exits with code 0

- [x] T5.4 🔵 [logic] 🔒 «Untrusted asset is skipped»
  - 📥 **Input:** property: `"trustedSources": ["https://unpkg.com"]`, and `assets` holds one item. A fresh copy builds with no `assets`. The item is one of:
    - `http://unpkg.com/lib.js`
    - `https://unpkg.com:8443/lib.js`
    - `https://cdn.unpkg.com/lib.js`
    - `https://unpkg.com.evil.example/lib.js`
    - `https://evil.example/unpkg.com/lib.js`
    - `https://unpkg.com@evil.example/lib.js`
    - `{"src": "https://evil.example/x.js"}` or `{"href": "https://evil.example/x.css"}`
  - 🎯 **Expected output:**
    - when the page is parsed, it has no asset tag
    - the output has exactly one more line than the fresh copy's output, and that line names the item's URL
    - the command exits with code 0

- [x] T5.5 🔵 [logic] «Relative asset is always trusted»
  - 📥 **Input:** `"trustedSources": ["https://cdn.jsdelivr.net"]` and `"assets": ["assets/start.js", {"href": "assets/theme.css"}]`
  - 🎯 **Expected output:**
    - when the page is parsed, it holds a `script` with `src="../../assets/start.js"` and a `link` with `href="../../assets/theme.css"`
    - no output line names `assets/start.js` or `assets/theme.css`

- [x] T5.6 🔵 [logic] «Trusted sources that is not a list»
  - 📥 **Input:** `"trustedSources": "https://cdn.jsdelivr.net"` and `"assets": ["https://unpkg.com/x/lib.js", "https://cdn.jsdelivr.net/x/theme.css"]`. A fresh copy builds with no `trustedSources`.
  - 🎯 **Expected output:**
    - the output has exactly one more line than the fresh copy's output, and that line names `https://cdn.jsdelivr.net`
    - when the page is parsed, it holds both asset tags and has no policy
    - the command exits with code 0

- [x] T5.7 🔵 [logic] «Trusted sources that is not a list»
  - 📥 **Input:** property: `trustedSources` is one of `{}`, `{"0": "https://unpkg.com"}`, `42`, `true`, or `null`. `"assets": ["https://cdn.example/lib.js"]`. A fresh copy builds with no `trustedSources`.
  - 🎯 **Expected output:**
    - the output has exactly one more line than the fresh copy's output
    - when the page is parsed, it holds the `script` for `https://cdn.example/lib.js` and has no policy
    - the command exits with code 0

## 6. «Content-Security-Policy»

- [x] T6.1 🔵 [logic] «Restrictive list becomes a policy»
  - 📥 **Input:** `"trustedSources": ["https://cdn.jsdelivr.net"]` and `"assets": ["https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.esm.min.mjs"]`. The build writes both pages.
  - 🎯 **Expected output:** on both pages, when parsed:
    - the `head` holds exactly one policy, and the page has no other policy
    - its `content`, split at `;` with empty parts dropped, is one directive
    - that directive's first word is `default-src`
    - its other words, as a set, are exactly the base sources plus `https://cdn.jsdelivr.net`
    - the page holds the `script` for the Mermaid asset

- [x] T6.2 🔵 [logic] «Restrictive list becomes a policy»
  - 📥 **Input:** `"trustedSources": ["https://cdn.jsdelivr.net", "https://unpkg.com"]`, and no `assets` field. The build writes both pages.
  - 🎯 **Expected output:** on both pages, when parsed:
    - the page has one policy with one `default-src` directive
    - its sources, as a set, are exactly the base sources plus `https://cdn.jsdelivr.net` and `https://unpkg.com`
    - the page has no asset tag

- [x] T6.3 🔵 [logic] «Restrictive list becomes a policy»
  - 📥 **Input:** `"trustedSources": ["https://cdn.jsdelivr.net"]` and `"assets": ["https://cdn.jsdelivr.net/x/a.css", "assets/start.js"]`
  - 🎯 **Expected output:** when the page is parsed:
    - the policy is inside the `head`
    - it comes before every asset tag, in document order

- [x] T6.4 🔵 [logic] «Untrusted asset is skipped»
  - 📥 **Input:** `"trustedSources": []` and `"assets": ["https://cdn.jsdelivr.net/x/lib.js", "assets/start.js"]`. A fresh copy builds with only `assets/start.js`.
  - 🎯 **Expected output:**
    - when the page is parsed, it has one policy with one `default-src` directive, whose sources, as a set, are exactly the base sources
    - the page holds the `script` with `src="../../assets/start.js"` and no element whose `src` holds `cdn.jsdelivr.net`
    - the output has exactly one more line than the fresh copy's output, and that line names `https://cdn.jsdelivr.net/x/lib.js`
    - the command exits with code 0

- [x] T6.5 🔵 [logic] 🔒 «Restrictive list becomes a policy»
  - 📥 **Input:** property: `trustedSources` holds `"https://cdn.jsdelivr.net"`, then one item with the wrong shape. The item is one of:
    - `"cdn.jsdelivr.net"`, `"https://unpkg.com/npm"`, `"https://*.example.com"`, `"ftp://files.example"`, or `"**"`
    - `"https://a.example; script-src *"`, `"https://a.example 'unsafe-hashes'"`, or `"https://a.example,https://b.example"`
    - `42`, `null`, or `["https://unpkg.com"]`
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line number of the bad item
    - when the page is parsed, it has one policy with one `default-src` directive
    - its sources, as a set, are exactly the base sources plus `https://cdn.jsdelivr.net`
    - the page is written, and the command exits with code 0

- [x] T6.6 🔵 [logic] «Restrictive list becomes a policy»
  - 📥 **Input:** `"trustedSources": ["http://localhost:8080"]` and `"assets": ["http://localhost:8080/lib.js"]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - when the page is parsed, it holds the `script` for `http://localhost:8080/lib.js`
    - the policy's sources, as a set, are exactly the base sources plus `http://localhost:8080`
    - the output has the same lines as the fresh copy's output

## 7. «Offline build»

- [x] T7.1 🔵 [logic] 🔒 «Assets are not fetched by the build»
  - 📥 **Input:** `"assets": ["https://cdn.example/lib.js", "https://cdn.example/theme.css", "assets/start.js"]`. The build runs with every network and DNS entry point trapped.
  - 🎯 **Expected output:**
    - no connection and no lookup is attempted
    - when the page is parsed, it holds the `script` for `https://cdn.example/lib.js`
    - the bytes of `docs/login.md` are unchanged, and the command exits with code 0

- [x] T7.2 🔵 [logic] 🔒 «Assets are not fetched by the build»
  - 📥 **Input:** `"assets": ["assets/start.js", "assets/theme.css"]`. Two copies of the project build the same source:
    - in one, `beautifact/assets/start.js` and `beautifact/assets/theme.css` do not exist
    - in the other, `start.js` holds `globalThis.bfRan = 1` and `theme.css` holds `body{color:red}`
  - 🎯 **Expected output:**
    - the two pages are byte-identical
    - the two outputs have the same lines, and no line names `start.js` or `theme.css`
    - neither page text holds `bfRan` or `color:red`

- [x] T7.3 🔵 [logic] 🔒 «A URL inside a diagram is not fetched»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above `<svg viewBox="0 0 10 10"><image href="https://example.com/x.png" width="10" height="10"/></svg>`. The build runs with every network and DNS entry point trapped.
  - 🎯 **Expected output:**
    - no connection and no lookup is attempted
    - when the page is parsed, block `d3k8` holds a live `image` element with `href="https://example.com/x.png"`
    - the bytes of `docs/login.md` are unchanged

- [x] T7.4 🔵 [logic] 🔒 «A URL inside a diagram is not fetched»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above `<svg viewBox="0 0 10 10"><script>globalThis.bfRan = 1</script></svg>`. The build runs inside the test process.
  - 🎯 **Expected output:**
    - after the build, `globalThis.bfRan` is undefined
    - the page HTML holds `<script>globalThis.bfRan = 1</script>`

- [x] T7.5 🔵 [logic] 🔒 «Protocol-relative link stays text»
  - 📥 **Input:** `"assets": ["https://cdn.example/lib.js"]`. `docs/login.md` also holds the paragraph `See [x](//host/path).` inside block `m4q1`. A fresh copy builds the source without that paragraph.
  - 🎯 **Expected output:**
    - when the page is parsed, no element has an `href` or `src` that starts with `//`
    - the text of block `m4q1` holds `See x.`
    - the output has exactly one more line than the fresh copy's output, and that line names `//host/path`
    - the command exits with code 0

- [x] T7.6 🟣 [e2e] «Page opens from disk»
  - 📥 **Input:**
    - `"assets": ["https://cdn.example/theme.css", "https://cdn.example/lib.js"]` and `"trustedSources": ["https://cdn.example"]`
    - `docs/login.md` is the `specs.md` §7 source
    - the built tool runs `bf build docs/login.md`
    - `beautifact/docs/docs/login.html` is then read from disk, with no network, and parsed
  - 🎯 **Expected output:**
    - the page body holds the elements `m4q1`, `k7m2`, and `t2n8`
    - element `m4q1` carries `data-route`, and element `k7m2` carries `data-on` and `data-call`
    - the page text holds «Login lockout» and «Add lockout counter»

## 8. «Paths with spaces and keys in two cases»

In this group, a control character or a space other than U+0020 is written in the config file as a JSON `\u` escape, so each item stays on one line.

- [x] T8.1 🔵 [logic] 🔒 «Path with whitespace or a control character is skipped»
  - 📥 **Input:** `assets` holds four items, in order:
    - `"https://cdn.example/theme.css"`
    - `"assets/my theme.css"`
    - `"\u0009//cdn.example/lib.js"`, a tab and then `//cdn.example/lib.js`
    - `"https://cdn.example/app.js"`
  - 🎯 **Expected output:**
    - two report lines: one names `beautifact/config.json` and the line number of `assets/my theme.css`, the other the line number of the tab item
    - when the page is parsed, the asset tags are exactly the `link` for `https://cdn.example/theme.css` and the `script` for `https://cdn.example/app.js`
    - no element has an `href` or `src` that holds `theme.css` other than that `link`, or that starts with `//` or with a space or tab
    - the page is written, and the command exits with code 0

- [x] T8.2 🔵 [logic] 🔒 «Path with whitespace or a control character is skipped»
  - 📥 **Input:** property: `assets` holds `"https://cdn.example/theme.css"`, then one bad item, then `"https://cdn.example/app.js"`. The bad item is one of:
    - a leading or trailing space: `" https://cdn.example/x.js"` or `"https://cdn.example/x.js "`
    - a space inside: `"https://cdn.example/my lib.js"`
    - one character inside `assets/a<c>b.js`, where `<c>` is `\u0009`, `\u000A`, `\u000C`, `\u000D`, `\u0000`, `\u001F`, `\u007F`, `\u0085`, `\u00A0`, `\u2028`, or `\u3000`
    - an object path: `{"src": " https://cdn.example/x.js"}`, `{"src": "https://cdn.example/my lib.js"}`, or `{"href": "assets/a\u00A0b.css"}`
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line number of the bad item
    - when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`
    - the page is written, and the command exits with code 0

- [x] T8.3 🔵 [logic] «Path with whitespace or a control character is skipped»
  - 📥 **Input:** `"assets": [{"src": "https://cdn.example/lib.js", "integrity": "sha384-abc sha512-def", "class": "a b"}]`. A fresh copy builds with `"assets": [{"src": "https://cdn.example/lib.js"}]`.
  - 🎯 **Expected output:**
    - when the page is parsed, the `script` for `lib.js` has `integrity="sha384-abc sha512-def"` and `class="a b"`
    - the output has the same lines as the fresh copy's output

- [x] T8.4 🔵 [logic] «Path with whitespace or a control character is skipped»
  - 📥 **Input:** `"assets": ["assets/my%20theme.css"]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - when the page is parsed, it holds a `link` with `rel="stylesheet"` and `href="../../assets/my%20theme.css"`
    - no `href` on the page holds `%2520`
    - the output has the same lines as the fresh copy's output, and the command exits with code 0

- [x] T8.5 🔵 [logic] 🔒 «Keys that differ only in case are skipped»
  - 📥 **Input:** `assets` holds three items, in order:
    - `"https://cdn.example/theme.css"`
    - `{"src": "assets/start.js", "SRC": "https://cdn.example/lib.js"}`
    - `"https://cdn.example/app.js"`
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line number of the object item
    - when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`
    - no element has an `href` or `src` that holds `start.js` or `lib.js`
    - the page is written, and the command exits with code 0

- [x] T8.6 🔵 [logic] «Keys that differ only in case are skipped»
  - 📥 **Input:** property: `assets` holds `"https://cdn.example/theme.css"`, then one object item, then `"https://cdn.example/app.js"`. The object item is one of:
    - `{"src": "https://cdn.example/x.js", "Src": "https://cdn.example/y.js"}`
    - `{"href": "https://cdn.example/x.css", "HREF": "assets/x.css"}`
    - `{"src": "https://cdn.example/x.js", "defer": true, "DEFER": true}`
    - `{"src": "https://cdn.example/x.js", "type": "module", "Type": "text/javascript"}`
    - `{"src": "https://cdn.example/x.js", "data-x": "a", "DATA-X": "b"}`
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line number of the object item
    - when the page is parsed, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`
    - the page is written, and the command exits with code 0

- [x] T8.7 🔵 [logic] 🔒 «Keys that differ only in case are skipped»
  - 📥 **Input:** `"trustedSources": ["https://cdn.example"]`. One case per build, where `assets` holds one item:
    - `{"src": "https://cdn.example/x.js", "SRC": "https://evil.example/x.js"}`
    - `{"SRC": "https://evil.example/x.js", "src": "https://cdn.example/x.js"}`
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line number of the item
    - when the page is parsed, it has no asset tag, and no attribute value on the page holds `evil.example`
    - the page has one policy whose sources, as a set, are exactly the base sources plus `https://cdn.example`
    - the command exits with code 0

## 9. «Size limits»

- [x] T9.1 🔵 [logic] «Entry with both src and href is skipped»
  - 📥 **Input:** `assets` holds 1001 strings, `https://cdn.example/a1.js` through `https://cdn.example/a1001.js`, in that order. A fresh copy builds with only the first 1000. A second fresh copy builds with no `assets`.
  - 🎯 **Expected output:**
    - when the page is parsed, the `head` holds exactly 1000 asset tags: the scripts for `a1.js` through `a1000.js`, in that order
    - no element has `src="https://cdn.example/a1001.js"`
    - the output has exactly one more line than the first fresh copy's output, and that line names `beautifact/config.json` and `assets`
    - the first fresh copy's output has the same lines as the second fresh copy's output
    - the page is written, and the command exits with code 0

- [x] T9.2 🔵 [logic] «Entry with both src and href is skipped»
  - 📥 **Input:** one case per build. `assets` holds `"https://cdn.example/theme.css"`, then one item, then `"https://cdn.example/app.js"`. The item is `https://cdn.example/` followed by `a` characters and then `.js`:
    - 2048 characters in all
    - 2049 characters in all
    - A fresh copy builds with only the two other items.
  - 🎯 **Expected output:**
    - with 2048 characters, the page holds a `script` with that `src`, and the output has the same lines as the fresh copy's output
    - with 2049 characters, one report line names `beautifact/config.json` and the line number of the item
    - with 2049 characters, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`
    - both builds write the page and exit with code 0

- [x] T9.3 🔵 [logic] «Entry with both src and href is skipped»
  - 📥 **Input:** one case per build. `assets` holds `"https://cdn.example/theme.css"`, then `{"src": "https://cdn.example/x.js", "integrity": "<value>"}`, then `"https://cdn.example/app.js"`. `<value>` is `sha384-` followed by `a` characters:
    - 2048 characters in all
    - 2049 characters in all
    - A fresh copy builds with only the two other items.
  - 🎯 **Expected output:**
    - with 2048 characters, the `script` for `x.js` has that `integrity` value, and the output has the same lines as the fresh copy's output
    - with 2049 characters, one report line names `beautifact/config.json` and the line number of the object item
    - with 2049 characters, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`

- [x] T9.4 🔵 [logic] «Entry with both src and href is skipped»
  - 📥 **Input:** one case per build. `assets` holds `"https://cdn.example/theme.css"`, then one object item, then `"https://cdn.example/app.js"`. The object item has `"src": "https://cdn.example/x.js"` and the keys `data-k1`, `data-k2`, and so on, each set to `"v"`:
    - 64 keys in all, `src` included
    - 65 keys in all, `src` included
    - A fresh copy builds with only the two other items.
  - 🎯 **Expected output:**
    - with 64 keys, the `script` for `x.js` has all 63 `data-k` attributes and `type="module"`, and the output has the same lines as the fresh copy's output
    - with 65 keys, one report line names `beautifact/config.json` and the line number of the object item
    - with 65 keys, the asset tags are exactly the `link` for `theme.css` and the `script` for `app.js`

## 10. «History pages»

In this group, a history page is a `.html` file under `beautifact/history/<source path>/`, such as `beautifact/history/a.md/v0001.html`. Each project starts with no `beautifact/history/` folder.

- [x] T10.1 🔵 [logic] «History page reaches the same asset»
  - 📥 **Input:** `"assets": ["assets/start.js"]`. The project holds `a.md`, as in T3.1. `bf build a.md` runs once. `beautifact/assets/start.js` does not exist.
  - 🎯 **Expected output:**
    - `beautifact/history/a.md/v0001.html` exists
    - when that history page is parsed, its `head` holds one `script` whose only attributes are `type="module"` and `src="../../assets/start.js"`
    - when `beautifact/docs/a.html` is parsed, its `head` holds one `script` whose only attributes are `type="module"` and `src="../assets/start.js"`
    - each `src`, resolved with `new URL` against the `file:` URL of its own page, is the `file:` URL of `beautifact/assets/start.js`
    - the command exits with code 0

- [x] T10.2 🔵 [logic] «History page reaches the same asset»
  - 📥 **Input:** `"assets": ["assets/start.js"]`. The project holds `a.md`, as in T3.1.
    - `bf build a.md` runs.
    - The paragraph «Second version.» is added under `<!-- bf:sec a1b2 -->` in `a.md`.
    - `bf build a.md` runs again.
  - 🎯 **Expected output:**
    - `beautifact/history/a.md/` holds at least one history page
    - when each history page there is parsed, it holds exactly one `script` with a `src`, and that `src` is `../../assets/start.js`
    - no history page there holds `src="../assets/start.js"`
    - `beautifact/docs/a.html` holds a `script` with `src="../assets/start.js"`, and its text holds «Second version.»

- [x] T10.3 🔵 [logic] 🔒 «History page reaches the same asset»
  - 📥 **Input:** `bf build docs/login.md` runs once. `assets` holds five items, in order:
    - `"assets/start.js"`
    - `{"href": "assets/theme.css", "media": "print"}`
    - `"../../shared/theme.css"`
    - `"history/docs/login.md/c:d.js"`
    - `"https://cdn.example/lib.js"`
  - 🎯 **Expected output:**
    - when `beautifact/history/docs/login.md/v0001.html` is parsed, its asset tags, in document order, have these paths:
      - `src="../../../assets/start.js"`
      - `href="../../../assets/theme.css"`, with `media="print"` and `rel="stylesheet"`
      - `href="../../../../../shared/theme.css"`
      - `src="./c:d.js"`
      - `src="https://cdn.example/lib.js"`
    - no element on that history page has a `src` or `href` that starts with `c:`
    - when `beautifact/docs/docs/login.html` is parsed, its asset tags, in document order, have these paths:
      - `src="../../assets/start.js"`
      - `href="../../assets/theme.css"`
      - `href="../../../../shared/theme.css"`
      - `src="../../history/docs/login.md/c:d.js"`
      - `src="https://cdn.example/lib.js"`
    - each relative path, resolved with `new URL` against the `file:` URL of its own page, reaches the same file from both pages

- [x] T10.4 🔵 [logic] «History page reaches the same asset»
  - 📥 **Input:** `bf build docs/login.md` runs once. One case per build:
    - `"assets": ["assets/start.js", {"href": "assets/theme.css"}, "https://cdn.example/lib.js"]`
    - no `assets` field
  - 🎯 **Expected output:**
    - with `assets`, replace each `"../../../assets/` in `beautifact/history/docs/login.md/v0001.html` with `"../../assets/`. The result is byte-identical to `beautifact/docs/docs/login.html`.
    - with no `assets` field, `beautifact/history/docs/login.md/v0001.html` is byte-identical to `beautifact/docs/docs/login.html`

## Assumptions
- ⚠️ [config] «Policy shape»: the policy is a `meta` tag with `http-equiv="Content-Security-Policy"` in the `head`, holding one `default-src` directive with the base sources and the trusted origins — a page opened from disk has no HTTP headers, and `default-src` covers scripts, styles, images, fonts, and connections at once. Change it in the policy writer in `src/`. Other options: one directive per kind, such as `script-src` and `style-src` (longer, and a missed kind would be left open); a `default-src` plus a separate `script-src` (repeats the same sources).
- [config] «Relative path form»: a relative asset path is written as the shortest relative path from the page's folder, with `/` separators on every system, such as `../../assets/start.js`; only when its first segment holds `:` does it start with `./`, such as `./https:evil.example/x.js`, as `design.md` Security sets — it reads clearly and works in every browser. Change it in the asset path writer in `src/`. Other options: keep `./` and `..` segments as written (`../.././assets/start.js`, harder to read); use the system separator (a `\` path breaks in a browser); prefix `./` on every relative path (rejected in `decisions/to-review.md` R52).
- [config] «Object paths»: the `src` or `href` of an object entry follows the same shape, relative path, and trust rules as a string entry — otherwise `{"src": "//host/x.js"}` would open a network share from disk, which the `//` link rule forbids. Change it in the asset reader in `src/`. Other options: accept any value in an object (a `//host` path loads from a network share when the page opens from disk).
- [config] «How a warning names an asset»: an asset warning line names the entry by its path, the string or its `src` or `href`. The odd-ending warning also holds the word `object`, as a hint to use an object entry — the path is what you search for in the config. Change it in the asset reader in `src/`. Other options: name the entry by its config line number (you must count lines to find it).
- [config] «String entry attributes»: a string entry's tag has only `rel` and `href`, or only `type` and `src` — the spec names no other attribute. Change it in the asset tag writer in `src/`. Other options: add `crossorigin` to web assets (changes how some CDNs answer).
- [config] «Null trusted sources»: `"trustedSources": null` counts as a value that is not a list, with one warning line — the field is present, so a silent default would hide a mistake. Change it in the trusted sources reader in `src/`. Other options: treat `null` as an absent field (no warning).
- [config] «Whitespace and control characters in a path»: a path has the wrong shape when it holds, anywhere, a Unicode white space character (such as a space, a tab, U+00A0, U+2028, or U+3000) or a control character (U+0000–U+001F or U+007F–U+009F) — a browser drops or reads these in ways the filter cannot predict, and a space in a file name is written as `%20`. Only the `src` or `href` value is checked, so `integrity="sha384-abc sha512-def"` is still written. Change it in the asset path check in `src/assets.ts`. Other options: ASCII white space and C0 controls only (misses U+00A0 and U+2028, which look like a space); leading and trailing characters only (rejected in design.md Security, because it keeps raw spaces inside a path).
- [config] «Keys that differ only in case»: two keys differ only in case when they are equal after ASCII lowercasing, the way HTML compares attribute names, such as `src` and `SRC` or `data-x` and `DATA-X` — the browser uses the first of the two, which the filter may not have read. Change it in the asset reader in `src/assets.ts`. Other options: full Unicode case folding (HTML attribute names compare in ASCII only, so it adds nothing).
- [config] «Space in a file name»: a path that holds `%20` is written as given, such as `../../assets/my%20theme.css`, and is never encoded again to `%2520` — design.md Security names `%20` as the way to write a space. Change it in the asset path writer in `src/assets.ts`.
- [config] «Asset list length»: 1000 entries; one report line names the list, and the entries after the first 1000 are skipped — far above any design system, and it keeps the build fast. Matches the list limit already in `src/config.ts`. Change it in `MAX_ASSETS` in `src/assets.ts`. Other options: no limit (a huge list slows every page build).
- [config] «Asset value length»: 2048 characters for a path or an attribute value; a longer one makes its entry the wrong shape — fits a long CDN URL with an `integrity` hash. Change it in `MAX_VALUE` in `src/assets.ts`. Other options: no limit (one huge value is copied into every page).
- [config] «Asset object keys»: 64 keys in one object entry; more keys make the entry the wrong shape — far above the attributes a `<script>` or `<link>` uses. Change it in `MAX_KEYS` in `src/assets.ts`. Other options: no limit (one huge entry is copied into every page).
- [config] «Warning prefix»: an asset warning line and a trusted sources warning line start with `W-`, like the `W-path` and `W-symlink` lines — `specs.md` gives `E-` to issue lines only, and these lines do not stop the build. Change it in the asset reader and the trusted sources reader in `src/assets.ts`. Other options: start them with `E-` (reads as an issue, though the page is still written).

## Return round 4 · mutation gaps

- [ ] T11.1 🔵 [logic] «Object entry keeps its keys»
  - 📥 **Input:** `"assets": [{"src": "https://cdn.example/legacy.js", "type": "text/javascript", "defer": true}, {"href": "https://cdn.example/inter.woff2", "rel": "preload"}]`
  - 🎯 **Expected output:** the raw page text holds `type=` exactly once inside the `script` tag and `rel=` exactly once inside the `link` tag. The raw page text holds no `type="module"` and no `rel="stylesheet"`.

- [ ] T11.2 🔵 [logic] «Path outside the project is written with a warning»
  - 📥 **Input:** `"assets": ["../../shared/theme.css"]`. A fresh copy builds with no `assets`.
  - 🎯 **Expected output:** the one extra output line holds `../../shared/theme.css` and the words `leaves the project root`.

- [ ] T11.3 🔵 [logic] «Untrusted asset is skipped»
  - 📥 **Input:** `"trustedSources": ["https://unpkg.com"]`, `"assets": ["https://cdn.jsdelivr.net/x/lib.js"]`
  - 🎯 **Expected output:** the one extra output line starts with `W-` and names `https://cdn.jsdelivr.net/x/lib.js`. The command exits with code 0.

- [ ] T11.4 🔵 [logic] «Odd attribute is written with a warning»
  - 📥 **Input:** one build per item: `{"src": "https://cdn.example/lib.js", "rel": "preload"}`, `"https://cdn.example/inter.woff2"`, `"../../shared/theme.css"`
  - 🎯 **Expected output:** for each build, the one extra output line starts with `W-`.

- [ ] T11.5 🔵 [logic] «Trusted sources that is not a list»
  - 📥 **Input:** `"trustedSources": "https://cdn.jsdelivr.net"`, `"assets": ["https://cdn.example/lib.js"]`
  - 🎯 **Expected output:** the one extra output line starts with `W-` and names `https://cdn.jsdelivr.net`. The page holds the script and has no policy.

- [ ] T11.6 🔵 [logic] «Entry with both src and href is skipped»
  - 📥 **Input:** one build per item, with no `trustedSources`: `"ftp://cdn.example/https://x.js"`, `""`, `{"src": "ftp://cdn.example/https://x.js"}`
  - 🎯 **Expected output:** the page has no asset tag. One report line names the entry's config line. The page is written, and the command exits with code 0.

## Summary
- [ ] 1. «Asset tags» (4 tests)
- [ ] 2. «Object entries» (5 tests)
- [ ] 3. «Relative paths» (7 tests)
- [ ] 4. «Skipped and odd entries» (7 tests)
- [ ] 5. «Trusted sources» (7 tests)
- [ ] 6. «Content-Security-Policy» (6 tests)
- [ ] 7. «Offline build» (6 tests)
- [ ] 8. «Paths with spaces and keys in two cases» (7 tests)
- [ ] 9. «Size limits» (4 tests)
- [ ] 10. «History pages» (4 tests)
