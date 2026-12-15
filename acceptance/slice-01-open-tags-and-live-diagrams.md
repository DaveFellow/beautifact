# Acceptance · Slice 1 - Open tags and live diagrams

## What to check
- E2.3: a hint line right after an unclosed SVG still starts its own section.
- E2.4: a hint line inside a fence in raw HTML stays text.
- E2.2: an SVG with no `</svg>` stays text.
- E1.1: an SVG in a diagram block renders live.
- E1.3: a code fence with `<script>` stays escaped.

## Start
```
npm run build && node dist/bin.js
```

This slice has no user walk.
No scenario is tagged 🟠 `[ui]` or 🟣 `[e2e]`, and every scenario has a passing test.
The evidence scripts below run the built tool on real files.

## Already proven by tests

These scenarios have no evidence script. Their passing tests prove them.

- *«Invalid tag is refused»* — tests 003-S01-T1.1, T1.2, T1.3
- *«Any matching tag is accepted»* — tests 003-S01-T1.4, T1.5
- *«Config drives the page»* — test 003-S01-T1.6

## Proven, with evidence

### E1 «Live diagrams and code» — `E:\Documents\Software Development\AI\beautifact-new\acceptance\slice-01-open-tags-and-live-diagrams\E1.sh`
- 🧰 **Setup, once:** the script writes `docs/login.md` in an empty folder, creates the config with `bf init`, then builds it with `bf build`.
- ✅ E1.1 «SVG renders live» — tests 003-S01-T2.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md`
  - 👀 **Should see:** the build exits with code 0, and the page holds `<svg><circle onclick="go()" r="4"/></svg>` as live markup.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.2 «Mermaid source is handed to Mermaid» — tests 003-S01-T2.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md`
  - 👀 **Should see:** the page holds `<pre class="mermaid">` with the text `graph TD; A-->B`, and no `code` element inside it.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.3 «Code stays escaped» — tests 003-S01-T3.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md`
  - 👀 **Should see:** the page shows `<script>go()</script>` as escaped text, and no live `<script>go()`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.4 «SVG outside a diagram stays text» — tests 003-S01-T3.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md`
  - 👀 **Should see:** the SVG line under a plain paragraph shows as escaped text, and the page has no live `circle`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash "E:\Documents\Software Development\AI\beautifact-new\acceptance\slice-01-open-tags-and-live-diagrams\E1.sh"`

### E2 «Live SVG bounds» — `E:\Documents\Software Development\AI\beautifact-new\acceptance\slice-01-open-tags-and-live-diagrams\E2.sh`
- 🧰 **Setup, once:** the script writes each `docs/login.md` in turn in an empty folder, creates the config with `bf init`, then builds it with `bf build`.
- ✅ E2.1 «Only an svg element renders live» — tests 003-S01-T4.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md`
  - 👀 **Should see:** `<svg-chart onclick="go()">` shows as escaped text, and the page has no live `svg-chart` element.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.2 «Unclosed SVG stays text» — tests 003-S01-T5.3
  - 👉 **Ran:** `node dist/bin.js build docs/login.md`
  - 👀 **Should see:** `<svg onclick="go()">` shows as escaped text, the page has no live SVG, and «Users sign in with email.» is in its own section.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.3 «Hint line right after an unclosed SVG» — tests 003-S01-T6.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md`
  - 👀 **Should see:** the section with the class `area` holds «Users sign in with email.», is not inside the diagram, and the page has no live SVG.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.4 «Hint line in a fence inside raw HTML stays text» — tests 003-S01-T6.7, T6.8
  - 👉 **Ran:** `node dist/bin.js build docs/login.md`
  - 👀 **Should see:** `<!-- bf:sec x8r5 -->` shows as escaped text inside the raw HTML, and only one element has the class `area`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash "E:\Documents\Software Development\AI\beautifact-new\acceptance\slice-01-open-tags-and-live-diagrams\E2.sh"`

## Summary
- [ ] Already proven by tests (3 scenarios)
- [ ] E1 «Live diagrams and code» (4 checks)
- [ ] E2 «Live SVG bounds» (4 checks)
