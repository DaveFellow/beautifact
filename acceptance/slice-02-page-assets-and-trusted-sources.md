# Acceptance · Slice 2 - Page assets and trusted sources

## What to check
- W1.1 *«Page opens from disk»*: the page shows its content with no network.
- E3.1 *«Entry with both src and href is skipped»*: one bad entry, one report line, the page is still written.
- E3.2 *«Path with whitespace or a control character is skipped»*: bad paths never reach the page.
- E4.5 *«Restrictive list becomes a policy»*: the page carries one Content-Security-Policy.
- E2.3 *«Relative path never becomes a scheme URL»*: `docs/https:evil.example/x.js` stays a relative path.

Most scenarios are proven by the evidence scripts below.
Only W1 needs your eyes, because it opens the built page in a browser.

## Start
Run from the repo root:

```
npm run build && node dist/bin.js
```

## W1 «Open a page with assets and trusted sources»
- 🧰 **Setup, once:**
  - Create the empty folder `E:\Temp\bf-w1`. It is outside the repo.
  - In `E:\Temp\bf-w1`, create `docs\login.md` with this text:

```markdown
## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req/card.must.warn k7m2|openModal ^m4q1 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked and a **timer** is shown
- **But** the failed-attempt counter is not reset

### Tasks
<!-- bf:steps t2n8 >k7m2 -->
1. Add lockout counter
2. Show the timer
```

  - In `E:\Temp\bf-w1`, create `beautifact\config.json` with this text:

```json
{
  "framework": "openspec",
  "mode": "auto",
  "practice": ["must-task", "task-done-when", "removed-reason"],
  "watch": ["docs/*.md"],
  "assets": ["https://cdn.example/theme.css", "https://cdn.example/lib.js"],
  "trustedSources": ["https://cdn.example"],
  "types": {
    "req": {
      "tag": "article",
      "class": ["card"],
      "mods": ["wide", "warn", "must", "should", "could", "wont"],
      "variants": {
        "card": {
          "events": [{ "name": "openModal", "on": "click", "call": "button.open" }],
          "children": { "button": { "tag": "button", "functions": ["open"] } }
        }
      }
    },
    "ac": { "tag": "dl", "fields": ["given", "when", "then", "and", "but"] },
    "sec": { "tag": "section", "class": ["area"] },
    "steps": { "tag": "ol" },
    "diagram": { "tag": "figure" }
  }
}
```

- [ ] W1.1 *«Page opens from disk»*
  - 👉 **Do:** open a terminal in `E:\Temp\bf-w1`. Run `node "E:\Documents\Software Development\AI\beautifact-new\dist\bin.js" build docs/login.md`.
  - 👀 **You should see:** the command ends with no error line, and the file `beautifact\docs\docs\login.html` exists.
  - 👉 **Do:** turn off the network if you can. Double-click `E:\Temp\bf-w1\beautifact\docs\docs\login.html` to open it in your browser.
  - 👀 **You should see:** the heading «Login» and the text «Users sign in with email.».
  - 👀 **You should see:** the text «Login lockout» and «Add lockout counter».
  - 👀 **You should see:** the page shows its content even though the two `cdn.example` files do not load.
  - 👉 **Do:** view the page source. Check that the element for block `m4q1` has `data-route`, and the element for block `k7m2` has `data-on` and `data-call`.
  - 👀 **You should see:** all three attributes are present.

## Proven, with evidence

Each script runs on the built tool in a throwaway folder.
Each script prints `PASS` or `FAIL` for every check.
Scripts are in `acceptance/slice-02-page-assets-and-trusted-sources/`.

### E1 «Asset tags and attributes» — `acceptance/slice-02-page-assets-and-trusted-sources/E1.sh`
- 🧰 **Setup, once:** the script writes its own config and source files in `$WORK`. It needs `dist/bin.js`, built by the start command.
- ❌ E1.1 «String entries load a library» — tests T1.1, T1.2, T1.3, T1.4
  - 👉 **Ran:** `bash acceptance/slice-02-page-assets-and-trusted-sources/E1.sh`
  - 👀 **Should see:** `PASS E1.1`. A stylesheet link and a module script, with the same output as no assets.
  - 📄 **Got:** does not match: string entries did not give a stylesheet link and a module script with the same output as no assets
    ```text
    (no output)
    ```
- ❌ E1.2 «Object entry keeps its keys» — tests T2.1, T2.2, T2.4, T11.1
  - 👉 **Ran:** the same script, check E1.2.
  - 👀 **Should see:** `PASS E1.2`. Every key stays, and no default is added.
  - 📄 **Got:** does not match: object entry lost a key, or a default was added
    ```text
    (no output)
    ```
- ⏳ E1.2b «Object entry keeps its keys» — tests T2.5
  - 👉 **Ran:** the same script, check E1.2b.
  - 👀 **Should see:** `PASS E1.2b`. The attribute values are escaped, and no `<b>` or `<script>` tag appears.
  - 📄 **Got:** does not match: object entry lost a key, or a default was added
    ```text
    (no output)
    ```
- ❌ E1.3 «Object entry fills a missing default» — tests T2.3
  - 👉 **Ran:** the same script, check E1.3.
  - 👀 **Should see:** `PASS E1.3`. A script gets `type="module"`, and a link gets `rel="stylesheet"`.
  - 📄 **Got:** does not match: a missing type or rel was not filled with its default
    ```text
    (no output)
    ```
- ❌ E1.4 «Odd attribute is written with a warning» — tests T4.4, T4.5, T11.4
  - 👉 **Ran:** the same script, check E1.4.
  - 👀 **Should see:** `PASS E1.4`. `rel="preload"` is kept, and one warning line names `rel`.
  - 📄 **Got:** does not match: rel was not kept, or the warning line does not name rel
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-02-page-assets-and-trusted-sources/E1.sh`

### E2 «Relative paths and history» — `acceptance/slice-02-page-assets-and-trusted-sources/E2.sh`
- 🧰 **Setup, once:** the script writes its own config and source files in `$WORK`.
- ❌ E2.1 «Relative path is adjusted per page» — tests T3.1, T3.2
  - 👉 **Ran:** `bash acceptance/slice-02-page-assets-and-trusted-sources/E2.sh`
  - 👀 **Should see:** `PASS E2.1`. The path is `../../assets/start.js` on the login page, with `/` separators.
  - 📄 **Got:** does not match: a relative path was not adjusted for the page folder, or holds a backslash
    ```text
    (no output)
    ```
- ❌ E2.2 «Path outside the project is written with a warning» — tests T3.3, T3.5, T11.2
  - 👉 **Ran:** the same script, check E2.2.
  - 👀 **Should see:** `PASS E2.2`. One warning line names `../../shared/theme.css`.
  - 📄 **Got:** does not match: the link is wrong, or the warning does not name ../../shared/theme.css
    ```text
    (no output)
    ```
- ⏳ E2.2b «Path outside the project is written with a warning» — tests T3.4
  - 👉 **Ran:** the same script, check E2.2b.
  - 👀 **Should see:** `PASS E2.2b`. `../theme.css` becomes `../../../theme.css`, with no extra output line.
  - 📄 **Got:** does not match: the link is wrong, or the warning does not name ../../shared/theme.css
    ```text
    (no output)
    ```
- ❌ E2.3 «Relative path never becomes a scheme URL» — tests T3.6, T3.7
  - 👉 **Ran:** the same script, check E2.3.
  - 👀 **Should see:** `PASS E2.3`. The path has no `https:` at its start.
  - 📄 **Got:** does not match: the path could be read as a scheme URL
    ```text
    (no output)
    ```
- ❌ E2.4 «History page reaches the same asset» — tests T10.1, T10.2, T10.3, T10.4
  - 👉 **Ran:** the same script, check E2.4.
  - 👀 **Should see:** `PASS E2.4`. The history page uses `../../../assets/start.js`, and the docs page uses `../../assets/start.js`.
  - 📄 **Got:** does not match: the history page or the docs page has the wrong asset path
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-02-page-assets-and-trusted-sources/E2.sh`

### E3 «Skipped entries and the offline build» — `acceptance/slice-02-page-assets-and-trusted-sources/E3.sh`
- 🧰 **Setup, once:** the script writes its own config and source files in `$WORK`, and never fetches a URL on purpose.
- ❌ E3.1 «Entry with both src and href is skipped» — tests T4.1, T4.2, T4.3, T9.1, T9.2, T9.3, T9.4, T11.6
  - 👉 **Ran:** `bash acceptance/slice-02-page-assets-and-trusted-sources/E3.sh`
  - 👀 **Should see:** `PASS E3.1`. One report line names the config line.
  - 📄 **Got:** does not match: the bad object was not skipped with one config report line
    ```text
    (no output)
    ```
- ❌ E3.2 «Path with whitespace or a control character is skipped» — tests T8.1, T8.2, T8.3, T8.4
  - 👉 **Ran:** the same script, check E3.2.
  - 👀 **Should see:** `PASS E3.2`. Two report lines, and the bad paths are not in the page.
  - 📄 **Got:** does not match: a bad path was written, or the two report lines are missing
    ```text
    (no output)
    ```
- ❌ E3.3 «Keys that differ only in case are skipped» — tests T8.5, T8.6, T8.7
  - 👉 **Ran:** the same script, check E3.3.
  - 👀 **Should see:** `PASS E3.3`. The case-only duplicate is skipped, with one config report line.
  - 📄 **Got:** does not match: the case-only duplicate was written, or no config report line
    ```text
    (no output)
    ```
- ❌ E3.4 «Odd file ending is written with a warning» — tests T4.6, T4.7
  - 👉 **Ran:** the same script, check E3.4.
  - 👀 **Should see:** `PASS E3.4`. The warning line holds the word `object`.
  - 📄 **Got:** does not match: the asset was not written, or the warning does not suggest an object entry
    ```text
    (no output)
    ```
- ✅ E3.5 «Protocol-relative link stays text» — tests T7.5
  - 👉 **Ran:** the same script, check E3.5.
  - 👀 **Should see:** `PASS E3.5`. The page shows `See x.`, with no link.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ❌ E3.6 «Assets are not fetched by the build» — tests T7.1
  - 👉 **Ran:** the same script, check E3.6.
  - 👀 **Should see:** `PASS E3.6`. The build exits with code 0, and the script tag for the URL is present.
  - 📄 **Got:** does not match: the build failed or the script tag for the URL is missing
    ```text
    (no output)
    ```
- ⏳ E3.6b «Assets are not fetched by the build» — tests T7.2
  - 👉 **Ran:** the same script, check E3.6b.
  - 👀 **Should see:** `PASS E3.6b`. The page is the same whether or not the asset files exist.
  - 📄 **Got:** does not match: the build failed or the script tag for the URL is missing
    ```text
    (no output)
    ```
- ✅ E3.7 «A URL inside a diagram is not fetched» — tests T7.3, T7.4
  - 👉 **Ran:** the same script, check E3.7.
  - 👀 **Should see:** `PASS E3.7`. The diagram image URL is in the page, and the build exits with code 0.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-02-page-assets-and-trusted-sources/E3.sh`

### E4 «Trusted sources and the policy» — `acceptance/slice-02-page-assets-and-trusted-sources/E4.sh`
- 🧰 **Setup, once:** the script writes its own config and source files in `$WORK`.
- ❌ E4.1 «Default trusts every source» — tests T5.1, T5.2
  - 👉 **Ran:** `bash acceptance/slice-02-page-assets-and-trusted-sources/E4.sh`
  - 👀 **Should see:** `PASS E4.1`. No policy is written.
  - 📄 **Got:** does not match: a policy was written, or the asset is missing
    ```text
    (no output)
    ```
- ❌ E4.2 «Untrusted asset is skipped» — tests T5.3, T5.4, T6.4, T11.3
  - 👉 **Ran:** the same script, check E4.2.
  - 👀 **Should see:** `PASS E4.2`. One warning line names the `cdn.jsdelivr.net` asset.
  - 📄 **Got:** does not match: the untrusted asset was written, or no warning names it
    ```text
    (no output)
    ```
- ❌ E4.3 «Relative asset is always trusted» — tests T5.5
  - 👉 **Ran:** the same script, check E4.3.
  - 👀 **Should see:** `PASS E4.3`. The relative assets are written, and no warning names them.
  - 📄 **Got:** does not match: a relative asset was skipped or reported
    ```text
    (no output)
    ```
- ❌ E4.4 «Trusted sources that is not a list» — tests T5.6, T5.7, T11.5
  - 👉 **Ran:** the same script, check E4.4.
  - 👀 **Should see:** `PASS E4.4`. One `W-` line names `https://cdn.jsdelivr.net`.
  - 📄 **Got:** does not match: the value was not written as one W- line, or a policy was written
    ```text
    (no output)
    ```
- ❌ E4.5 «Restrictive list becomes a policy» — tests T6.1, T6.2, T6.3, T6.5, T6.6
  - 👉 **Ran:** the same script, check E4.5.
  - 👀 **Should see:** `PASS E4.5`. The page has one `default-src` policy that allows the trusted origin.
  - 📄 **Got:** does not match: the policy is missing, or it does not allow the trusted origin
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-02-page-assets-and-trusted-sources/E4.sh`

## Summary
- [ ] W1 «Open a page with assets and trusted sources» (1 check)
- [ ] E1 «Asset tags and attributes» (5 checks)
- [ ] E2 «Relative paths and history» (5 checks)
- [ ] E3 «Skipped entries and the offline build» (8 checks)
- [ ] E4 «Trusted sources and the policy» (5 checks)
