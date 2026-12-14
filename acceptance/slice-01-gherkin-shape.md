# Acceptance · Slice 1 - Gherkin shape

No user walks. Every scenario is proven by a test, and no screen is involved.
The checks run as evidence scripts on the built tool.

## What to check
- E1.11: a Given with `<img onerror>` shows as text, and no script runs.
- E1.14: a `wde` modifier is fixed in the page only, and the source keeps `.wde`.
- E1.12: a heading with no hint is still reported, and no Gherkin shape is reported.
- E1.15: a dangling hint is reported, and the source bytes stay the same.
- E2.3: two sources with one feature file name keep the first file, and print one line.

## Start
Run from the repo root. It builds the tool, which the evidence scripts need.

```bash
npm run build && node dist/bin.js
```

## Proven, with evidence

### E1 «Fields on the page and lint» — `acceptance/slice-01-gherkin-shape/E1.sh`
- 🧰 **Setup, once:** each check makes its own empty project with the default config.
- ✅ E1.1 «Given When two Then and But» — tests 002-S01-T1.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` on «Fifth failure» with Given, When, two Then, and But
  - 👀 **Should see:** exit 0; fields `given when then then but`; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.2 «Missing When or Then is reported» — tests 002-S01-T1.2
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with only «4 failed attempts» as Given
  - 👀 **Should see:** exit 0; one field `given`; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.3 «Missing When is not reported» — tests 002-S01-T1.3
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with Given and Then only
  - 👀 **Should see:** exit 0; fields `given then`; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.4 «Missing Then is not reported» — tests 002-S01-T1.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with Given and When only
  - 👀 **Should see:** exit 0; fields `given when`; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.5 «More than one When is not reported» — tests 002-S01-T1.5
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with Given, two When, and Then
  - 👀 **Should see:** exit 0; fields `given when when then`; both When texts in order; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.6 «Unusual order is not reported» — tests 002-S01-T1.6
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with Then, When, And
  - 👀 **Should see:** exit 0; fields `then when and`; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.7 «And or But first is not reported» — tests 002-S01-T2.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with And, When, Then
  - 👀 **Should see:** exit 0; fields `and when then`; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.8 «And or But first is not reported» — tests 002-S01-T2.2
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with But, When, Then
  - 👀 **Should see:** exit 0; fields `but when then`; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.9 «No steps is not reported» — tests 002-S01-T2.3
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with a paragraph and no step
  - 👀 **Should see:** exit 0; the page has id `p9w3` and the paragraph «The lockout rule is still open.»; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.10 «Custom type with fields is not reported» — tests 002-S01-T2.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with a `check` type that has the five fields
  - 👀 **Should see:** exit 0; fields `given then` for `c3v7`; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.11 «Missing When is not reported» (🔒 security) — tests 002-S01-T2.5
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with Given `<img src=x onerror=…>` and Then
  - 👀 **Should see:** exit 0; the page shows `&lt;img src=x` as text; no `img` element; no `on…` attribute; no shape report
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.12 «Other lint still reports» — tests 002-S01-T3.1
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with Given and Then, then a «Notes» heading with no hint
  - 👀 **Should see:** exit 0; exactly one missing-hint line naming «Notes»; no shape line
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.13 «Fields block shape is not linted» — tests 002-S01-T3.2
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with three acceptance blocks of wrong shape
  - 👀 **Should see:** exit 0; the page is written; no shape line; `docs/login.md` unchanged
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.14 «Near modifier is fixed in the page» — tests 002-S01-T3.3
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with `req.wde` above the Fifth failure block
  - 👀 **Should see:** exit 0; `k7m2` has class `wide`; exactly one `fixed:` line naming `wde` and `wide`; source still has `.wde`
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E1.15 «Dangling hint is reported» — tests 002-S01-T3.4
  - 👉 **Ran:** `node dist/bin.js build docs/login.md` with a block missing Then, then a final `z5c2` hint
  - 👀 **Should see:** exactly one line calling `z5c2` dangling; `docs/login.md` unchanged; no shape line
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-01-gherkin-shape/E1.sh`

### E2 «Feature export» — `acceptance/slice-01-gherkin-shape/E2.sh`
- 🧰 **Setup, once:** each check makes its own empty project with the default config.
- ✅ E2.1 «Acceptance blocks become a feature file» — tests 002-S01-T4.1
  - 👉 **Ran:** `node dist/bin.js export --feature docs/login.md` with two Fifth failure and Lock expires blocks
  - 👀 **Should see:** exit 0; `beautifact/features/docs-login.feature` holds both scenarios, all steps, in order
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.2 «Feature file name comes from the path» — tests 002-S01-T4.2
  - 👉 **Ran:** `node dist/bin.js export --feature openspec/changes/001-demo/specs/auth/spec.md`
  - 👀 **Should see:** exit 0; `openspec-changes-001-demo-specs-auth-spec.feature` is the only file in `beautifact/features/`
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.3 «Two sources with the same feature file name» — tests 002-S01-T4.3
  - 👉 **Ran:** `node dist/bin.js export --feature docs/a-b.md`, then `node dist/bin.js export --feature docs/a/b.md`
  - 👀 **Should see:** `docs-a-b.feature` keeps its first bytes; the second run prints one line naming both sources; both exit 0
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.4 «Export writes the steps that are present» — tests 002-S01-T4.4
  - 👉 **Ran:** `node dist/bin.js export --feature docs/login.md` on Given and Then, no When
  - 👀 **Should see:** exit 0; `Scenario: Fifth failure`, `Given 4 failed attempts`, `Then login is blocked`; no When line
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.5 «Export writes the steps that are present» — tests 002-S01-T4.5
  - 👉 **Ran:** `node dist/bin.js export --feature docs/login.md` on a paragraph and no step
  - 👀 **Should see:** exit 0; the line `Scenario: Fifth failure`; no step line
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- ✅ E2.6 «Export writes an unusual order as written» — tests 002-S01-T4.6
  - 👉 **Ran:** `node dist/bin.js export --feature docs/login.md` on Then, When, And
  - 👀 **Should see:** exit 0; step lines `Then login is blocked`, `When the user fails once more`, `And a timer is shown`, in that order
  - 📄 **Got:** matches
    ```text
    (no output)
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-01-gherkin-shape/E2.sh`

## Summary
- [ ] E1 «Fields on the page and lint» (15 checks)
- [ ] E2 «Feature export» (6 checks)
