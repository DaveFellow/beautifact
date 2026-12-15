# Acceptance · Slice 1 - Open tags and live diagrams

## What to check
- E1.1 «SVG renders live»: the SVG reaches the page as written.
- E1.5 «Only an svg element renders live»: `svg-chart` stays text.
- E1.6 «Unclosed SVG stays text»: an SVG with no `</svg>` stays text.
- E2.1 «Invalid tag is refused»: a bad tag is reported and becomes a `div`.
- E2.3 «Config drives the page»: the tag and modifiers come from the config.

## Start
```
npm run build && node dist/bin.js
```

This slice has no user walk. Every scenario is `[logic]`, and the evidence scripts run the built tool.

## Proven, with evidence

### E1 «Live diagrams and escaped text» — `acceptance/slice-01-open-tags-and-live-diagrams/E1.sh`
- 🧰 **Setup, once:** each check makes a new project with `bf init --framework none --mode manual --yes`. The `diagram` type tag is set to `figure`.

- ❌ E1.1 «SVG renders live» — tests T2.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` on a diagram hint over `<svg><circle onclick="go()" r="4"/></svg>`
  - 👀 **Should see:** the page holds that SVG exactly as written, with no escaping.
  - 📄 **Got:** does not match: the SVG is not on the page as written
    ```text
    (no output)
    ```
- ❌ E1.2 «Mermaid source is handed to Mermaid» — tests T2.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` on a diagram hint over a `mermaid` fence with `graph TD; A-->B`
  - 👀 **Should see:** `<pre class="mermaid">` holds `graph TD; A--&gt;B` with no `code` element inside.
  - 📄 **Got:** does not match: the mermaid pre does not hold the source text
    ```text
    (no output)
    ```
- ✅ E1.3 «SVG outside a diagram stays text» — tests T3.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` on an SVG under a «Login» section hint
  - 👀 **Should see:** the SVG source shows as text, and the page has no live `svg` or `circle`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.4 «Code stays escaped» — tests T3.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` on an `html` fence holding `<script>go()</script>`
  - 👀 **Should see:** the text shows as `&lt;script&gt;go()&lt;/script&gt;`, and no live script comes from it.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.5 «Only an svg element renders live» — tests T4.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` on a diagram hint over `<svg-chart onclick="go()"></svg-chart>`
  - 👀 **Should see:** the source shows as text, and the page has no `svg` or `svg-chart` element.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.6 «Unclosed SVG stays text» — tests T5.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` on a diagram hint over `<svg onclick="go()">` and a `rect` line, with no `</svg>`
  - 👀 **Should see:** both lines show as text, and the page has no `svg` or `rect` element.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-01-open-tags-and-live-diagrams/E1.sh`

### E2 «Config tags drive the page» — `acceptance/slice-01-open-tags-and-live-diagrams/E2.sh`
- 🧰 **Setup, once:** each check makes a new project with `bf init --framework none --mode manual --yes`, then edits `beautifact/config.json` for one type.

- ✅ E2.1 «Invalid tag is refused» — tests T1.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with the `req` tag set to `My Card`
  - 👀 **Should see:** a report names `config.json`, the page is written, and `k7m2` is a plain `div`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ❌ E2.2 «Any matching tag is accepted» — tests T1.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with the `sec` tag set to `script`
  - 👀 **Should see:** `m4q1` is a `script` element, and no report names `config.json`.
  - 📄 **Got:** does not match: m4q1 is not a script element; a report names config.json
    ```text
    (no output)
    ```
- ✅ E2.3 «Config drives the page» — tests T1.6
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with the `req` tag `md-outlined-card` and the mods `wide` and `warn`
  - 👀 **Should see:** `k7m2` is an `md-outlined-card` with the classes `card` and `wide`, and no `purple`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-01-open-tags-and-live-diagrams/E2.sh`

## Summary
- [ ] E1 «Live diagrams and escaped text» (6 checks)
- [ ] E2 «Config tags drive the page» (3 checks)
