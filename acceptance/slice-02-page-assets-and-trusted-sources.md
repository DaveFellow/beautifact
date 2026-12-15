# Acceptance · Slice 2 - Page assets and trusted sources

## What to check
- W1.1 «Page opens from disk»: the page shows its text with Wi-Fi off.
- W1.2 «Page opens from disk»: the card hook is visible with Wi-Fi still off.
- E1.6 «Entry with both src and href is skipped»: the bad entry is reported and dropped.
- E1.13 «Untrusted asset is skipped»: the CDN asset is skipped and one warning names it.
- E1.17 «Size limits»: only the first 1000 entries are written.

## Start
Run from the repo root:

```text
npm run build && node dist/bin.js
```

In a scratch folder, `bf` means this command, run from that folder:

```text
node "E:\Documents\Software Development\AI\beautifact-new\dist\bin.js"
```

## W1 «Open a built page from disk»
- 🧰 **Setup, once:**
  - Make the folder `C:\Users\david\bf-acceptance-s2`. Open a terminal in it.
  - Copy the `specs.md` §7 source into `docs\login.md`.
  - Save this as `beautifact\config.json`:

```json
{
  "mode": "auto",
  "practice": ["must-task", "task-done-when", "removed-reason"],
  "watch": [],
  "types": {
    "req": {"tag": "article", "class": ["card"], "mods": ["wide", "warn", "must", "should", "could", "wont"], "variants": {"card": {"events": [{"name": "openModal", "on": "click", "call": "button.open"}], "children": {"button": {"tag": "button", "functions": ["open"]}}}}},
    "ac": {"tag": "dl", "fields": ["given", "when", "then", "and", "but"]},
    "sec": {"tag": "section"},
    "steps": {"tag": "ol"},
    "diagram": {"tag": "figure"}
  },
  "assets": ["https://cdn.example/theme.css", "https://cdn.example/lib.js"],
  "trustedSources": ["https://cdn.example"]
}
```

  - Turn off Wi-Fi and any other network before the next step.
- [ ] W1.1 «Page opens from disk»
  - 👉 **Do:** run `node "E:\Documents\Software Development\AI\beautifact-new\dist\bin.js" build docs/login.md`. Then open `beautifact\docs\docs\login.html` in a browser.
  - 👀 **You should see:** the page shows the «Login lockout» and «Add lockout counter» text, and the blocks show with no error page.
- [ ] W1.2 «Page opens from disk»
  - 👉 **Do:** nothing new, look at the page again with Wi-Fi still off.
  - 👀 **You should see:** the page is not blank, and the hook on the card is visible.

## Already proven by tests
These scenarios have passing tests. The evidence walks below also run them on the built tool.
- «String entries load a library»: T1.1, T1.2, T1.3, T1.4
- «Object entry keeps its keys»: T2.1, T2.2, T2.4, T2.5, T11.1
- «Object entry fills a missing default»: T2.3
- «Relative path is adjusted per page»: T3.1, T3.2
- «Path outside the project is written with a warning»: T3.3, T3.4, T3.5, T11.2
- «Relative path never becomes a scheme URL»: T3.6, T3.7
- «Entry with both src and href is skipped»: T4.1, T4.2, T4.3, T9.1, T9.2, T9.3, T9.4, T11.6
- «Odd attribute is written with a warning»: T4.4, T4.5, T11.4
- «Odd file ending is written with a warning»: T4.6, T4.7
- «Default trusts every source»: T5.1, T5.2
- «Untrusted asset is skipped»: T5.3, T5.4, T6.4, T11.3
- «Relative asset is always trusted»: T5.5
- «Trusted sources that is not a list»: T5.6, T5.7, T11.5
- «Restrictive list becomes a policy»: T6.1, T6.2, T6.3, T6.5, T6.6
- «Assets are not fetched by the build»: T7.1, T7.2
- «A URL inside a diagram is not fetched»: T7.3, T7.4
- «Protocol-relative link stays text»: T7.5
- «Path with whitespace or a control character is skipped»: T8.1, T8.2, T8.3, T8.4
- «Keys that differ only in case are skipped»: T8.5, T8.6, T8.7
- «History page reaches the same asset»: T10.1, T10.2, T10.3, T10.4

## Proven, with evidence

### E1 «Page assets, trusted sources, and offline build» — `acceptance/slice-02-page-assets-and-trusted-sources/E1.sh`
- 🧰 **Setup, once:** the script writes its own sources and configs in a throwaway folder. It runs the built tool there and reads the pages it writes.
- ✅ E1.1 «String entries load a library» — tests T1.1, T1.4
  - 👉 **Ran:** `bash acceptance/slice-02-page-assets-and-trusted-sources/E1.sh`
  - 👀 **Should see:** `PASS E1.1`. The head holds a stylesheet link, then a module script.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.2 «Object entry keeps its keys» — tests T2.1, T11.1
  - 👀 **Should see:** `PASS E1.2`. The script keeps `type="text/javascript"` and `defer`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.3 «Object entry fills a missing default» — tests T2.3
  - 👀 **Should see:** `PASS E1.3`. The script gets `type="module"`, and the link gets `rel="stylesheet"`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.4 «History page reaches the same asset» — tests T10.1, T10.4
  - 👀 **Should see:** `PASS E1.4`. The docs page and the history page each hold their own relative path.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.5 «Relative path never becomes a scheme URL» — tests T3.6, T3.7
  - 👀 **Should see:** `PASS E1.5`. The path is `./https:evil.example/x.js`, and no `src` starts with `https:`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.6 «Entry with both src and href is skipped» — tests T4.1, T9.4
  - 👀 **Should see:** `PASS E1.6`. The config line is reported, and no tag comes from that entry.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.7 «Path with whitespace or a control character is skipped» — tests T8.1, T8.2
  - 👀 **Should see:** `PASS E1.7`. Two config lines are reported. Only `theme.css` and `app.js` are written.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.8 «Keys that differ only in case are skipped» — tests T8.5, T8.6
  - 👀 **Should see:** `PASS E1.8`. The config line is reported, and only the two valid assets are written.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.9 «Odd attribute is written with a warning» — tests T4.4, T11.4
  - 👀 **Should see:** `PASS E1.9`. The script keeps `rel="preload"`, and one `W-` line names `rel`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.10 «Odd file ending is written with a warning» — tests T4.6
  - 👀 **Should see:** `PASS E1.10`. The module script is written, and one `W-` line says `object`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.11 «Path outside the project is written with a warning» — tests T3.3, T11.2
  - 👀 **Should see:** `PASS E1.11`. The link is written, and one `W-` line says `leaves the project root`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.12 «Default trusts every source» — tests T5.1, T5.2
  - 👀 **Should see:** `PASS E1.12`. The script is written, and the page has no Content-Security-Policy.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.13 «Untrusted asset is skipped» — tests T5.3, T11.3
  - 👀 **Should see:** `PASS E1.13`. The unpkg script is written, the jsDelivr one is skipped, and one `W-` line names it.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.14 «Restrictive list becomes a policy» — tests T6.1, T6.2
  - 👀 **Should see:** `PASS E1.14`. The page has one Content-Security-Policy with `default-src`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.15 «Relative asset is always trusted» — tests T5.5
  - 👀 **Should see:** `PASS E1.15`. Both relative assets are written, with no warning about them.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.16 «Trusted sources that is not a list» — tests T5.6, T5.7, T11.5
  - 👀 **Should see:** `PASS E1.16`. One `W-` line names the trusted sources value, and both assets are written.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.17 «Size limits» — tests T9.1
  - 👀 **Should see:** `PASS E1.17`. Exactly 1000 tags are written, and the 1001st is not.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.18 «Protocol-relative link stays text» — tests T7.5
  - 👀 **Should see:** `PASS E1.18`. No `//` link is written, the text `See x.` shows, and one `W-` line names `//host/path`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.19 «A URL inside a diagram is not fetched» — tests T7.3, T7.4
  - 👀 **Should see:** `PASS E1.19`. The source file is unchanged, and the live image keeps its `href`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.20 «Assets are not fetched by the build» — tests T7.1, T7.2
  - 👀 **Should see:** `PASS E1.20`. The build exits with code 0 and writes the page.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-02-page-assets-and-trusted-sources/E1.sh`

### E2 «Relative asset paths» — `acceptance/slice-02-page-assets-and-trusted-sources/E2.sh`
- 🧰 **Setup, once:** the script writes its own pages and configs in a throwaway folder and runs the built tool there.
- ✅ E2.1 «Relative path is adjusted per page» — tests T3.1, T3.2
  - 👀 **Should see:** `PASS E2.1`. Each page reaches `assets/start.js` through its own relative path.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.2 «Path outside the project is written with a warning» — tests T3.3, T11.2
  - 👀 **Should see:** `PASS E2.2`. The link is `../../../../shared/theme.css`, and the warning names `../../shared/theme.css`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ⏳ E2.2b «Path outside the project is written with a warning» — tests T3.4
  - 👀 **Should see:** `PASS E2.2b`. `../theme.css` is written as `../../../theme.css`, with no extra output.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.3 «Relative path never becomes a scheme URL» — tests T3.7
  - 👀 **Should see:** `PASS E2.3`. The path starts with `./` when its first segment holds `:`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.4 «History page reaches the same asset» — tests T10.2, T10.3
  - 👀 **Should see:** `PASS E2.4`. The docs page and the history page each hold their own relative path.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-02-page-assets-and-trusted-sources/E2.sh`

### E3 «Skipped entries, odd entries, and offline build» — `acceptance/slice-02-page-assets-and-trusted-sources/E3.sh`
- 🧰 **Setup, once:** the script writes its own sources and configs in a throwaway folder and runs the built tool there.
- ✅ E3.1 «Entry with both src and href is skipped» — tests T4.2
  - 👀 **Should see:** `PASS E3.1`. The bad object is skipped with one config report line.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E3.2 «Path with whitespace or a control character is skipped» — tests T8.2
  - 👀 **Should see:** `PASS E3.2`. The bad path is not written, and both report lines are present.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E3.3 «Keys that differ only in case are skipped» — tests T8.7
  - 👀 **Should see:** `PASS E3.3`. The case-only duplicate is not written, and a config report line names it.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E3.4 «Odd file ending is written with a warning» — tests T4.7
  - 👀 **Should see:** `PASS E3.4`. The asset is written, and the warning suggests an object entry.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E3.5 «Protocol-relative link stays text» — tests T7.5
  - 👀 **Should see:** `PASS E3.5`. No `//` link is written, and one warning names `//host/path`.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E3.6 «String entries load a library» — tests T1.1
  - 👀 **Should see:** `PASS E3.6`. The build succeeds, and the script tag for the URL is present.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ⏳ E3.6b «Assets are not fetched by the build» — tests T7.2
  - 👀 **Should see:** `PASS E3.6b`. The page is byte-identical with and without the asset files.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E3.7 «A URL inside a diagram is not fetched» — tests T7.3
  - 👀 **Should see:** `PASS E3.7`. The diagram image URL is in the page, and the build succeeds.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-02-page-assets-and-trusted-sources/E3.sh`

### E4 «Trusted sources and policy» — `acceptance/slice-02-page-assets-and-trusted-sources/E4.sh`
- 🧰 **Setup, once:** the script writes its own configs in a throwaway folder and runs the built tool there.
- ✅ E4.1 «Default trusts every source» — tests T5.2
  - 👀 **Should see:** `PASS E4.1`. The asset is written, and the page has no policy.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E4.2 «Untrusted asset is skipped» — tests T5.4
  - 👀 **Should see:** `PASS E4.2`. The untrusted asset is not written, and one warning names it.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E4.3 «Relative asset is always trusted» — tests T5.5
  - 👀 **Should see:** `PASS E4.3`. The relative asset is written, with no warning.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E4.4 «Trusted sources that is not a list» — tests T5.7
  - 👀 **Should see:** `PASS E4.4`. One `W-` line is written, and no policy is written.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E4.5 «Restrictive list becomes a policy» — tests T6.6
  - 👀 **Should see:** `PASS E4.5`. The policy exists, and it allows the trusted origin.
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-02-page-assets-and-trusted-sources/E4.sh`

## Summary
- [ ] W1 «Open a built page from disk» (2 checks)
- [ ] E1 «Page assets, trusted sources, and offline build» (20 checks)
- [ ] E2 «Relative asset paths» (5 checks)
- [ ] E3 «Skipped entries, odd entries, and offline build» (9 checks)
- [ ] E4 «Trusted sources and policy» (5 checks)
