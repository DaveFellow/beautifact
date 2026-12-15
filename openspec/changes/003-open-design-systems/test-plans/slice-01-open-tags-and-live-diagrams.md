# Test plan · Slice 1 - Open tags and live diagrams

## What to check
- T1.4, T1.5, and T2.1–T2.3 reverse locked tests from change 001, slice 2. These are T4.6, T4.8, T18.1, T18.2, T18.3, and case 1 of T35.36. `proposal.md` approves that change.
- T2.2 expects script in a diagram SVG to be written live, as the Security section of `design.md` allows.
- T2.4–T2.6 assume `<pre class="mermaid">` holds the source text directly, with no `code` element. T3.6 pins `decisions/config.md` D7: only a `mermaid` fence becomes that `pre`. T6.8 assumes escaped raw HTML is written as `<pre class="html">`, with no `code` element.
- T4.1–T5.5 pin «Live SVG bounds». T5.2 expects the line after the `</svg>` line to stay text. T5.5 expects a `</svg>` after a hint line not to close the SVG.
- T6.1–T6.7 are new. A hint line ends raw HTML even with no blank line before it, but T6.7 expects a hint line inside a fence in raw HTML to stay text. Fence lines and nested hints inside a live SVG are written live, as `design.md` D2 says.

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## Shared values
- **Config:** `beautifact/config.json` is the `specs.md` §7 config, with `watch` set to `["docs/*.md"]` and no `assets` or `trustedSources`. It adds three test types:
  - `sec`, tag `section`, class `area`
  - `steps`, tag `ol`
  - `diagram`, tag `figure`
- **Source:** `docs/login.md`. Its page is `beautifact/docs/docs/login.html`. Each entry builds it with `bf build docs/login.md`.
- **Parsed:** the page is read by an HTML5 parser, the way a browser reads it.
- **Only the index script** means: every `script` element on the parsed page has `type="application/json"` and is the parser's own JSON index.
- **Hint placement:** a hint under a heading types that heading's section. A hint on the line above another element types that element.

## 1. «Config tags»

- [x] T1.1 🔵 [logic] «Invalid tag is refused»
  - 📥 **Input:** the shared config, with the `req` type set to `"tag": "My Card"` and `"class": ["card"]`. `docs/login.md` holds `### Requirement: Login lockout`, with `<!-- bf:req k7m2 -->` under it.
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json`, the line number of `"tag": "My Card"`, and the type `req`
    - `beautifact/docs/docs/login.html` is written
    - block `k7m2` is a plain `div` with the class `card`
    - the command exits with code 0

- [x] T1.2 🔵 [logic] «Invalid tag is refused»
  - 📥 **Input:** the shared config, with the `req/card` child `button` set to `"tag": "My Button"`. `docs/login.md` holds `### Requirement: Login lockout`, with `<!-- bf:req/card k7m2|openModal -->` under it.
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json`, the line number of `"tag": "My Button"`, and the child `button`
    - `beautifact/docs/docs/login.html` is written
    - the element with `data-part="button"` inside block `k7m2` is a plain `div`
    - block `k7m2` is still an `article`, and the command exits with code 0

- [x] T1.3 🔵 [logic] 🔒 «Invalid tag is refused»
  - 📥 **Input:** property: the `sec` type tag or the `req/card` child `button` tag is set to a value that does not match `^[a-z][a-z0-9-]*$`:
    - fixed values `Div`, `1x`, `-a`, `my tag`, `a_b`, `""`, `script>`, and `img onerror=x`
    - generated strings that start with a character other than `a` to `z`, or hold a character outside `a` to `z`, `0` to `9`, and `-`
    - `docs/login.md` holds `## Login` with `<!-- bf:sec m4q1 -->` under it and the paragraph «Users sign in with email.», then `### Requirement: Login lockout` with `<!-- bf:req/card k7m2|openModal -->` under it
  - 🎯 **Expected output:**
    - one report line names `beautifact/config.json` and the line of that tag
    - the page is written, and the command exits with code 0
    - each element from that type or child is a plain `div`
    - when the `sec` tag is the bad value, block `m4q1` is a plain `div` with the class `area`
    - when the page is parsed, no element has an attribute whose name starts with `on`

- [x] T1.4 🔵 [logic] «Any matching tag is accepted»
  - 📥 **Input:** the shared config, with `sec` set to `"tag": "script"` and `steps` set to `"tag": "iframe"`. `docs/login.md` holds, in order:
    - `<!-- bf:steps t2n8 -->` above `1. Add lockout counter`, so the list is top-level
    - `## Login` with `<!-- bf:sec m4q1 -->` under it, then the paragraph «Users sign in with email.»
    - A fresh copy builds the same source with `sec` as `section` and `steps` as `ol`.
  - 🎯 **Expected output:**
    - when the page is parsed, element `m4q1` is a `script` element and element `t2n8` is an `iframe` element
    - no output line names `script`, `iframe`, or `beautifact/config.json`
    - the output has the same lines as the fresh copy's output
    - the page is written, and the command exits with code 0

- [x] T1.5 🔵 [logic] «Any matching tag is accepted»
  - 📥 **Input:** property: the `sec` type tag or the `req/card` child `button` tag is set to one of:
    - `script`, `style`, `iframe`, `object`, or `embed`
    - a generated custom element name: a letter from `a` to `z`, then letters and digits, then `-`, then letters, digits, and `-`, such as `md-outlined-card` or `wa-card`
    - `docs/login.md` holds the T1.3 source. A fresh copy builds it with the shared config.
  - 🎯 **Expected output:**
    - when the page is parsed, element `m4q1`, or the element with `data-part="button"` inside block `k7m2`, has that tag name
    - no output line names `beautifact/config.json`
    - the output has the same lines as the fresh copy's output, and the command exits with code 0

- [x] T1.6 🔵 [logic] «Config drives the page»
  - 📥 **Input:** the shared config, with `req` set to `"tag": "md-outlined-card"`, `"class": ["card"]`, and `"mods": ["wide", "warn"]`. `docs/login.md` holds `### Requirement: Login lockout`, with `<!-- bf:req.wide.purple k7m2 -->` under it.
  - 🎯 **Expected output:**
    - element `k7m2` is an `md-outlined-card` element
    - it has the classes `card` and `wide`
    - it has no class `purple`

## 2. «Live diagrams»

- [x] T2.1 🔵 [logic] «SVG renders live»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above `<svg><circle onclick="go()" r="4"/></svg>`
  - 🎯 **Expected output:**
    - the page HTML holds the string `<svg><circle onclick="go()" r="4"/></svg>` exactly
    - when the page is parsed, element `d3k8` is a `figure` that holds one `svg` element
    - that `svg` holds one `circle` element with `onclick="go()"` and `r="4"`
    - the text of element `d3k8` does not hold `<svg`

- [x] T2.2 🔵 [logic] «SVG renders live»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above `<svg viewBox="0 0 10 10"><script>globalThis.bfRan = 1</script><rect width="10" height="10" onclick="globalThis.bfRan = 2"/></svg>`
  - 🎯 **Expected output:**
    - the page HTML holds that SVG string exactly
    - when the page is parsed, the `svg` in block `d3k8` holds a `script` element whose text is `globalThis.bfRan = 1`
    - it also holds a `rect` element with `onclick="globalThis.bfRan = 2"`
    - no output line names `d3k8`, and the command exits with code 0

- [x] T2.3 🔵 [logic] «SVG renders live»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above this SVG, with LF line endings and one blank line inside:
    - `<svg viewBox="0 0 20 10">`
    - `  <rect width="10" height="10"/>`
    - an empty line
    - `  <circle cx="15" cy="5" r="4"/>`
    - `</svg>`
  - 🎯 **Expected output:**
    - the page HTML holds those 5 lines byte for byte
    - when the page is parsed, block `d3k8` holds one `svg` element, which holds one `rect` and one `circle`
    - the text of element `d3k8` does not hold `<rect` or `<circle`

- [x] T2.4 🔵 [logic] «Mermaid source is handed to Mermaid»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above a `mermaid` fence that holds `graph TD; A-->B`
  - 🎯 **Expected output:** when the page is parsed:
    - element `d3k8` is a `figure` that holds exactly one `pre` element, and it has the class `mermaid`
    - that `pre` has no child element
    - its text is `graph TD; A-->B`, after removing at most one final line break

- [x] T2.5 🔵 [logic] 🔒 «Mermaid source is handed to Mermaid»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above a `mermaid` fence that holds two lines:
    - `graph TD`
    - `  A["</pre><img src=x onerror=go()>"] --> B`
  - 🎯 **Expected output:** when the page is parsed:
    - the `pre` element with the class `mermaid` in block `d3k8` has no child element
    - its text is those two lines, joined by one LF, after removing at most one final line break
    - the page has no `img` element, and no element has an attribute whose name starts with `on`

- [x] T2.6 🔵 [logic] «Mermaid source is handed to Mermaid»
  - 📥 **Input:** property: `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above a `mermaid` fence. The fence holds 1 to 6 generated lines with no backtick. The lines mix letters, spaces, `<`, `>`, `&`, `&amp;`, `"`, `'`, `-->`, and `;`.
  - 🎯 **Expected output:** when the page is parsed:
    - block `d3k8` holds exactly one `pre` element with the class `mermaid`, and it has no child element
    - its text equals the fence's lines joined by LF, after removing at most one final line break

## 3. «Escaped HTML and code»

- [x] T3.1 🔵 [logic] 🔒 «SVG outside a diagram stays text»
  - 📥 **Input:** `docs/login.md` holds `## Login` with `<!-- bf:sec m4q1 -->` under it, the paragraph «Users sign in with email.», a blank line, then `<svg><circle onclick="go()" r="4"/></svg>`
  - 🎯 **Expected output:** when the page is parsed:
    - the text of element `m4q1` holds `<svg><circle onclick="go()" r="4"/></svg>`
    - the page has no `svg` element and no `circle` element
    - no element has an attribute whose name starts with `on`

- [x] T3.2 🔵 [logic] 🔒 «SVG outside a diagram stays text»
  - 📥 **Input:** `docs/login.md` holds, in order:
    - `<!-- bf:diagram d3k8 -->` above `<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`
    - a blank line
    - `<!-- bf:sec x8r5 -->` above `<svg viewBox="0 0 4 4"><rect onclick="go()" width="4" height="4"/></svg>`
  - 🎯 **Expected output:** when the page is parsed:
    - block `d3k8` holds one live `svg` element
    - block `x8r5` is not inside block `d3k8`
    - the text of block `x8r5` holds its SVG string, and block `x8r5` holds no `svg` element
    - the page has exactly one `svg` element, and no element has an attribute whose name starts with `on`

- [x] T3.3 🔵 [logic] 🔒 «SVG outside a diagram stays text»
  - 📥 **Input:** property: one raw HTML fragment is placed in `docs/login.md`. A fresh copy builds the same source without the fragment.
    - Fragments: `<svg onload="go()"><rect width="4" height="4"/></svg>`, `<img src=x onerror="go()">`, `<iframe src="https://example.com"></iframe>`, `<script>go()</script>`, `<div onclick="go()">x</div>`, `<style>body{display:none}</style>`, `<object data="x.svg"></object>`, `<embed src="x.svg">`
    - Places: its own paragraph inside `sec` block `m4q1`, its own paragraph inside a `req` block `k7m2`, a top-level untyped paragraph, a list item, or after text on the same line
  - 🎯 **Expected output:** when the page is parsed:
    - the page text holds the fragment
    - only the index script exists
    - no element has an attribute whose name starts with `on`
    - the page has no more `svg`, `img`, `iframe`, `style`, `object`, or `embed` elements than the fresh copy's page

- [x] T3.4 🔵 [logic] 🔒 «Code stays escaped»
  - 📥 **Input:** `docs/login.md` holds `## Login` with `<!-- bf:sec m4q1 -->` under it, then a fence with the language `html` that holds `<script>go()</script>`
  - 🎯 **Expected output:** when the page is parsed:
    - the text of element `m4q1` holds `<script>go()</script>`
    - only the index script exists

- [x] T3.5 🔵 [logic] 🔒 «Code stays escaped»
  - 📥 **Input:** `docs/login.md` holds `## Login` with `<!-- bf:sec m4q1 -->` under it, then the paragraph ``Run `<script>go()</script>` now.``
  - 🎯 **Expected output:** when the page is parsed:
    - the text of element `m4q1` holds `Run <script>go()</script> now.`
    - only the index script exists

- [x] T3.6 🔵 [logic] 🔒 «Code stays escaped»
  - 📥 **Input:** `docs/login.md` holds `### Diagram: Login flow`, with `<!-- bf:diagram d3k8 -->` under it, then:
    - the paragraph ``See `<script>go()</script>` below.``
    - a fence with the language `html` that holds `<script>go()</script>`
    - `<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`
    - the raw HTML block `<img src=x onerror="go()">` on its own paragraph
    - the paragraph `Flow <script>go()</script> here.`, with inline HTML
  - 🎯 **Expected output:** when the page is parsed:
    - the text of element `d3k8` holds `<script>go()</script>` three times
    - the text of element `d3k8` holds `<img src=x onerror="go()">` and `Flow <script>go()</script> here.`
    - the page has no `img` element
    - only the index script exists
    - no element has an attribute whose name starts with `on`
    - block `d3k8` holds no `pre` element with the class `mermaid`
    - block `d3k8` holds one live `svg` element with one `rect`

- [x] T3.7 🔵 [logic] 🔒 «Code stays escaped»
  - 📥 **Input:** property: the content `<script>go()</script>` or `<svg onload="go()"></svg>` is placed in `docs/login.md`. A fresh copy builds the same source without it.
    - Forms: a backtick fence, a tilde fence, an indented code block, or inline code with one or two backticks
    - Fence language: none, `html`, `svg`, `js`, or `mermaid`
    - Block: inside `sec` block `m4q1`, or inside a `diagram` block `d3k8` that sits under `### Diagram: Login flow`
  - 🎯 **Expected output:** when the page is parsed:
    - the page text holds the content
    - only the index script exists
    - no element has an attribute whose name starts with `on`
    - the page has no more `svg` elements than the fresh copy's page

## 4. «Where a live SVG starts»

- [x] T4.1 🔵 [logic] 🔒 «Only an svg element renders live»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above `<svg-chart onclick="go()"></svg-chart>`
  - 🎯 **Expected output:**
    - the page is written, and the command exits with code 0
    - when the page is parsed, the text of element `d3k8` holds `<svg-chart onclick="go()"></svg-chart>`
    - the page has no `svg-chart` element and no `svg` element
    - no element has an attribute whose name starts with `on`

- [x] T4.2 🔵 [logic] 🔒 «Only an svg element renders live»
  - 📥 **Input:** property: `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above two lines, with LF line endings:
    - line 1 is `<svg`, then one character `c`, then `x onclick="go()">`
    - line 2 is `</svg>`
    - `c` is a fixed `:` or `-`, or a generated character from `a` to `z`, `0` to `9`, `_`, or `.`
  - 🎯 **Expected output:** when the page is parsed:
    - the page text holds line 1 and `</svg>`
    - the page has no `svg` element, and no element whose tag name starts with `svg`
    - no element has an attribute whose name starts with `on`
    - only the index script exists

- [x] T4.3 🔵 [logic] «Only an svg element renders live»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above one of these sources, one per build, with LF line endings:
    - `<` then `svg` then `>`: `<svg><rect width="10" height="10"/></svg>`
    - `<svg` then a space: `<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`
    - `<svg` then `/`: `<svg/></svg>`
    - `<svg` then the line end: the 4 lines `<svg`, `  viewBox="0 0 10 10">`, `  <rect width="10" height="10"/>`, and `</svg>`
  - 🎯 **Expected output:**
    - the page HTML holds the source lines byte for byte
    - when the page is parsed, block `d3k8` holds exactly one `svg` element
    - except for `<svg/></svg>`, that `svg` holds one `rect` element
    - the text of element `d3k8` does not hold `<svg`

## 5. «Where a live SVG ends»

- [x] T5.1 🔵 [logic] «SVG renders live»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above the line `<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg><span class="legend">Login flow</span>`
  - 🎯 **Expected output:** when the page is parsed:
    - block `d3k8` holds one `svg` element, which holds one `rect` element
    - block `d3k8` holds one live `span` element with the class `legend` and the text «Login flow»
    - the text of element `d3k8` does not hold `<span` or `<svg`

- [x] T5.2 🔵 [logic] 🔒 «Only an svg element renders live»
  - 📥 **Input:** `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above these two lines, with no blank line between them:
    - `<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`
    - `<img src=x onerror="go()">`
  - 🎯 **Expected output:** when the page is parsed:
    - block `d3k8` holds one `svg` element, which holds one `rect` element
    - the page text holds `<img src=x onerror="go()">`
    - the page has no `img` element
    - no element has an attribute whose name starts with `on`

- [x] T5.3 🔵 [logic] 🔒 «Unclosed SVG stays text»
  - 📥 **Input:** `docs/login.md` holds, in order, with no line holding `</svg>`:
    - `<!-- bf:diagram d3k8 -->` above the line `<svg onclick="go()">`
    - a blank line
    - `<!-- bf:sec x8r5 -->` above the paragraph «Users sign in with email.»
  - 🎯 **Expected output:**
    - the page is written, and the command exits with code 0
    - when the page is parsed, the page text holds `<svg onclick="go()">`
    - the page has no `svg` element, and no element has an attribute whose name starts with `on`
    - element `x8r5` is a `section` with the class `area`, and its text holds «Users sign in with email.»
    - block `x8r5` is not inside block `d3k8`, and its text does not hold `<svg`

- [x] T5.4 🔵 [logic] 🔒 «Unclosed SVG stays text»
  - 📥 **Input:** `docs/login.md` ends with `<!-- bf:diagram d3k8 -->` above these two lines, then one LF and the end of the file:
    - `<svg onclick="go()">`
    - `  <rect onclick="go()" width="4" height="4"/>`
  - 🎯 **Expected output:**
    - the page is written, and the command exits with code 0
    - when the page is parsed, the page text holds both lines
    - the page has no `svg` element and no `rect` element
    - no element has an attribute whose name starts with `on`

- [x] T5.5 🔵 [logic] 🔒 «Unclosed SVG stays text»
  - 📥 **Input:** `docs/login.md` holds, in order:
    - `<!-- bf:diagram d3k8 -->` above the lines `<svg onclick="go()">` and `  <rect onclick="go()" width="4" height="4"/>`
    - a blank line
    - `<!-- bf:sec x8r5 -->` above the paragraph «Users sign in with email.»
    - a blank line, then the line `</svg>`
  - 🎯 **Expected output:** when the page is parsed:
    - the page text holds `<svg onclick="go()">` and `</svg>`
    - the page has no `svg` element and no `rect` element
    - no element has an attribute whose name starts with `on`
    - element `x8r5` is a `section` with the class `area`, it is not inside block `d3k8`, and its text holds «Users sign in with email.»

## 6. «Hint lines and fences»

- [x] T6.1 🔵 [logic] 🔒 «Hint line right after an unclosed SVG»
  - 📥 **Input:** `docs/login.md` holds these 4 lines, with LF line endings, no blank line between them, and no line holding `</svg>`:
    - `<!-- bf:diagram d3k8 -->`
    - `<svg onclick="go()">`
    - `<!-- bf:sec x8r5 -->`
    - `Users sign in with email.`
  - 🎯 **Expected output:**
    - the page is written, and the command exits with code 0
    - when the page is parsed, element `x8r5` is a `section` with the class `area`
    - block `x8r5` is not inside block `d3k8`, and its text holds «Users sign in with email.»
    - the text of block `x8r5` does not hold `<svg` or `bf:sec`
    - the page text holds `<svg onclick="go()">`
    - the page has no `svg` element, and no element has an attribute whose name starts with `on`

- [x] T6.2 🔵 [logic] 🔒 «Hint line right after an unclosed SVG»
  - 📥 **Input:** ordinary raw HTML, not an SVG, followed at once by a hint line. `docs/login.md` holds these 5 lines, with LF line endings and no blank line between them:
    - `## Login`
    - `<!-- bf:sec m4q1 -->`
    - `<div onclick="go()">Draft`
    - `<!-- bf:steps t2n8 -->`
    - `1. Add lockout counter`
  - 🎯 **Expected output:**
    - the page is written, and the command exits with code 0
    - when the page is parsed, element `t2n8` is an `ol` element with one `li` whose text is «Add lockout counter»
    - the text of element `m4q1` holds `<div onclick="go()">Draft`
    - the text of element `t2n8` does not hold `<div` or `bf:steps`
    - no element has an attribute whose name starts with `on`

- [x] T6.3 🔵 [logic] 🔒 «Hint line right after an unclosed SVG»
  - 📥 **Input:** a `</svg>` line comes later, after the hint. `docs/login.md` holds these lines, with LF line endings:
    - `<!-- bf:diagram d3k8 -->`
    - `<svg onclick="go()">`
    - `<!-- bf:sec x8r5 -->`, with no blank line before it
    - `Users sign in with email.`
    - an empty line
    - `</svg>`
  - 🎯 **Expected output:** when the page is parsed:
    - the page text holds `<svg onclick="go()">` and `</svg>`
    - the page has no `svg` element
    - no element has an attribute whose name starts with `on`
    - element `x8r5` is a `section` with the class `area`, it is not inside block `d3k8`, and its text holds «Users sign in with email.»

- [x] T6.4 🔵 [logic] 🔒 «Unclosed SVG stays text»
  - 📥 **Input:** a hint line inside a code fence comes before the `</svg>` line. `docs/login.md` holds these 6 lines, with LF line endings and no blank line:
    - `<!-- bf:diagram d3k8 -->`
    - `<svg onclick="go()">`
    - a fence line of three backticks, with no language
    - `<!-- bf:sec x8r5 -->`, with no leading space
    - a fence line of three backticks
    - `</svg>`
  - 🎯 **Expected output:**
    - the page is written, and the command exits with code 0
    - when the page is parsed, the page text holds `<svg onclick="go()">`
    - the page has no `svg` element
    - no element has an attribute whose name starts with `on`
    - only the index script exists

- [x] T6.5 🔵 [logic] 🔒 «SVG renders live»
  - 📥 **Input:** a code fence with no hint line inside sits between the `<svg` line and the `</svg>` line. `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above these 5 lines, with LF line endings:
    - `<svg viewBox="0 0 10 10">`
    - a fence line of three backticks, with no language
    - `<rect width="10" height="10"/>`
    - a fence line of three backticks
    - `</svg>`
  - 🎯 **Expected output:**
    - the page HTML holds those 5 lines byte for byte
    - when the page is parsed, block `d3k8` holds one `svg` element, which holds one `rect` element
    - block `d3k8` holds no `pre` element and no `code` element
    - the text of element `d3k8` does not hold `<rect` or `<svg`

- [x] T6.6 🔵 [logic] 🔒 «SVG renders live»
  - 📥 **Input:** a nested hint sits between the `<svg` line and the `</svg>` line. `docs/login.md` holds `<!-- bf:diagram d3k8 -->` above 4 lines, one case per build, with LF line endings:
    - line 1 is `<svg viewBox="0 0 10 10">`
    - line 2 is `- <!-- bf:sec x8r5 -->` (after a list marker), or 4 spaces then `<!-- bf:sec x8r5 -->` (indented)
    - line 3 is `<rect width="10" height="10"/>`
    - line 4 is `</svg>`
  - 🎯 **Expected output:**
    - the page HTML holds those 4 lines byte for byte
    - when the page is parsed, block `d3k8` holds one `svg` element, which holds one `rect` element
    - the page has no element `x8r5`
    - block `d3k8` holds no `li` element

- [x] T6.7 🔵 [logic] 🔒 «Hint line in a fence inside raw HTML stays text»
  - 📥 **Input:** `docs/login.md` holds `## Login`, `<!-- bf:sec m4q1 -->` under it, and a blank line. Then come these 6 lines, with LF line endings and no blank line between them. One case per build:
    - `<div>`
    - a fence line: `~~~` in case 1, three backticks in case 2
    - `<!-- bf:sec x8r5 -->`, with no leading space
    - `Users sign in with email.`
    - the same fence line again
    - `</div>`
  - 🎯 **Expected output:**
    - the page is written, and the command exits with code 0
    - when the page is parsed, the text of element `m4q1` holds `<div>`, `<!-- bf:sec x8r5 -->`, `Users sign in with email.`, and `</div>`, in that order
    - the page has no element `x8r5`
    - element `m4q1` is the only element with the class `area`

## Assumptions
- [hints] «Mermaid markup»: `<pre class="mermaid">` holds the escaped source text directly, with no `code` element inside — Mermaid reads the element's content as its source. Change it in the diagram renderer in `src/`. Other options: `<pre class="mermaid"><code>…</code></pre>` (Mermaid would read the `code` tags as part of the diagram source).
- [hints] «Raw HTML markup»: escaped raw HTML is written as `<pre class="html">` holding its source lines joined by LF, with no `code` element inside — it keeps the line breaks and reads apart from a code fence. Change it in the renderer in `src/`. Other options: `<pre><code class="language-html">…</code></pre>` (looks the same as a code fence, so a reader cannot tell raw HTML from code); a `p` holding the text (loses the line breaks).

## Return round 3 · mutation gaps

- [x] T4.4 🔵 [logic] 🔒 «Only an svg element renders live»
  - 📥 **Input:** `docs/login.md` holds `### Diagram: Login flow`, with `<!-- bf:diagram d3k8 -->` under it, then the line `<img src=x onerror="go()">`, a blank line, and the line `<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`
  - 🎯 **Expected output:** when the page is parsed:
    - the text of element `d3k8` holds `<img src=x onerror="go()">`
    - the page has no `img` element
    - no element has an attribute whose name starts with `on`
    - block `d3k8` holds one live `svg` element with one `rect`

- [x] T2.7 🔵 [logic] «Mermaid source is handed to Mermaid»
  - 📥 **Input:** the shared config, with the `diagram` type given `"mods": ["wide"]`. `docs/login.md` holds `### Diagram: Login flow`, with `<!-- bf:diagram d3k8 -->` under it, then `<!-- bf:.wide -->` on the line above a `mermaid` fence that holds `graph TD; A-->B`
  - 🎯 **Expected output:** when the page is parsed:
    - block `d3k8` holds exactly one `pre` element, and its classes are `mermaid` and `wide`
    - that `pre` has no child element
    - its text is `graph TD; A-->B`, after removing at most one final line break

## Return round 6 · mutation gaps

- [ ] T6.8 🔵 [logic] 🔒 «Hint line in a fence inside raw HTML stays text»
  - 📥 **Input:** `docs/login.md` holds `## Login`, `<!-- bf:sec m4q1 -->` under it, and a blank line. Then come these 6 lines, with LF line endings and no blank line between them: `<div>`, `~~~`, `<!-- bf:sec x8r5 -->`, `Users sign in with email.`, `~~~`, `</div>`
  - 🎯 **Expected output:** when the page is parsed:
    - element `m4q1` holds exactly one `pre` element with the class `html`, and no `code` element, as the «Raw HTML markup» assumption says
    - the text of that `pre` is those 6 lines joined by LF
    - the page has no element `x8r5`

## Summary
- [ ] 1. «Config tags» (6 tests)
- [ ] 2. «Live diagrams» (6 tests)
- [ ] 3. «Escaped HTML and code» (7 tests)
- [ ] 4. «Where a live SVG starts» (3 tests)
- [ ] 5. «Where a live SVG ends» (5 tests)
- [ ] 6. «Hint lines and fences» (7 tests)
