# Test plan · Slice 1 - Gherkin shape

## What to check
- T1.2, T1.3, and T1.4 reverse locked tests T4.3 and T4.4 from change 001, slice 2. `proposal.md` approves that change.
- «No shape report» (defined below) is the test for "the build does not report". It checks the block id and the old `missing-when` and `missing-then` codes.
- T2.4 assumes a test type `check` that has the same five fields as `ac`.
- T4.5 pins `decisions/parser.md` D1: a block with no steps still exports its Scenario line and no step lines.

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

**Shared setup:** a fresh project with the default `beautifact/config.json`. The `ac` type has the fields `given`, `when`, `then`, `and`, and `but`.

**Base block:** `docs/login.md` holds `#### Scenario: Fifth failure`, then `<!-- bf:ac p9w3 -->` on the next line, then the list items each entry names.

**No shape report** means all of these:
- `bf build docs/login.md` exits with code 0
- it writes `beautifact/docs/docs/login.html`
- no line on the standard output, on the error stream, or in `beautifact/build.log` holds the block's id, `missing-when`, or `missing-then`

## 1. «Fields on the page»

- [x] T1.1 🔵 [logic] «Given When two Then and But»
  - 📥 **Input:** the base block with these items:
    - `**Given** 4 failed attempts`
    - `**When** the user fails once more`
    - `**Then** login is blocked`
    - `**Then** a timer is shown`
    - `**But** the counter is not reset`
  - 🎯 **Expected output:**
    - block `p9w3` is a `dl`
    - its fields carry `data-field` set to `given`, `when`, `then`, `then`, and `but`, in that order
    - no shape report

- [x] T1.2 🔵 [logic] «Missing When or Then is reported»
  - 📥 **Input:** the base block with one item only, `**Given** 4 failed attempts`. It has no When and no Then.
  - 🎯 **Expected output:**
    - block `p9w3` is a `dl` with one field, `data-field="given"`, holding «4 failed attempts»
    - no shape report

- [x] T1.3 🔵 [logic] «Missing When is not reported»
  - 📥 **Input:** the base block with `**Given** 4 failed attempts` and `**Then** login is blocked`. It has no When.
  - 🎯 **Expected output:**
    - block `p9w3` is a `dl` whose fields are `given` then `then`
    - they hold «4 failed attempts» and «login is blocked»
    - no shape report

- [x] T1.4 🔵 [logic] «Missing Then is not reported»
  - 📥 **Input:** the base block with `**Given** 4 failed attempts` and `**When** the user fails once more`. It has no Then.
  - 🎯 **Expected output:**
    - block `p9w3` is a `dl` whose fields are `given` then `when`
    - they hold «4 failed attempts» and «the user fails once more»
    - no shape report

- [x] T1.5 🔵 [logic] «More than one When is not reported»
  - 📥 **Input:** the base block with these items:
    - `**Given** 4 failed attempts`
    - `**When** the user fails once more`
    - `**When** the user waits 1 min`
    - `**Then** login is blocked`
  - 🎯 **Expected output:**
    - the fields of `p9w3` are `given`, `when`, `when`, and `then`, in that order
    - the first `when` holds «the user fails once more», the second «the user waits 1 min»
    - no shape report

- [x] T1.6 🔵 [logic] «Unusual order is not reported»
  - 📥 **Input:** the base block with these items, in this order:
    - `**Then** login is blocked`
    - `**When** the user fails once more`
    - `**And** a timer is shown`
  - 🎯 **Expected output:**
    - the fields of `p9w3` are `then`, `when`, and `and`, in that order
    - they hold «login is blocked», «the user fails once more», and «a timer is shown»
    - no shape report

## 2. «Unusual blocks»

- [x] T2.1 🔵 [logic] «And or But first is not reported»
  - 📥 **Input:** the base block with these items:
    - `**And** 4 failed attempts`
    - `**When** the user fails once more`
    - `**Then** login is blocked`
  - 🎯 **Expected output:**
    - the first field of `p9w3` has `data-field="and"` and holds «4 failed attempts»
    - the fields are `and`, `when`, and `then`, in that order
    - no shape report

- [x] T2.2 🔵 [logic] «And or But first is not reported»
  - 📥 **Input:** the same block as T2.1, with its first item `**But** the counter is not reset`
  - 🎯 **Expected output:**
    - the first field of `p9w3` has `data-field="but"` and holds «the counter is not reset»
    - the fields are `but`, `when`, and `then`, in that order
    - no shape report

- [x] T2.3 🔵 [logic] «No steps is not reported»
  - 📥 **Input:** the base heading and hint, followed only by the paragraph `The lockout rule is still open.` No list item has a Given, When, Then, And, or But label.
  - 🎯 **Expected output:**
    - the page has an element with id `p9w3`, and its text holds «The lockout rule is still open.»
    - no shape report

- [x] T2.4 🔵 [logic] «Custom type with fields is not reported»
  - 📥 **Input:**
    - `beautifact/config.json` adds the type `check`, tag `section`, with `"fields": ["given", "when", "then", "and", "but"]`
    - `docs/login.md` holds `#### Check: Fifth failure`, then `<!-- bf:check c3v7 -->`
    - then `**Given** 4 failed attempts` and `**Then** login is blocked`, with no When
  - 🎯 **Expected output:**
    - block `c3v7` holds fields `given` then `then`, with «4 failed attempts» and «login is blocked»
    - no shape report for `c3v7`

- [x] T2.5 🔵 [logic] 🔒 «Missing When is not reported»
  - 📥 **Input:** the base block with `**Given** <img src=x onerror="globalThis.bfRan = 1">` and `**Then** login is blocked`. It has no When.
  - 🎯 **Expected output:** when the page is parsed as HTML:
    - the `given` field's text holds `<img src=x onerror="globalThis.bfRan = 1">`
    - block `p9w3` holds no `img` element
    - no element on the page has an attribute whose name starts with `on`
    - no shape report

## 3. «Other lint still reports»

- [x] T3.1 🔵 [logic] «Other lint still reports»
  - 📥 **Input:** the T1.3 block (Given and Then, no When). After it, a top-level `## Notes` heading with the paragraph «Open items» and no hint.
  - 🎯 **Expected output:**
    - the output has exactly one missing-hint line, and it names «Notes»
    - no output line holds `p9w3`, `missing-when`, or `missing-then`
    - the command exits with code 0

- [x] T3.2 🔵 [logic] «Fields block shape is not linted»
  - 📥 **Input:** `docs/login.md` holds three acceptance sections:
    - `#### Scenario: Fifth failure`, `<!-- bf:ac p9w3 -->`: Given and Then, no When
    - `#### Scenario: Lock expires`, `<!-- bf:ac r6v1 -->`: `**Given** the account is locked` and `**When** 15 min pass`, no Then
    - `#### Scenario: Retry`, `<!-- bf:ac k2d4 -->`: one Given, two When, one Then
  - 🎯 **Expected output:**
    - `bf build docs/login.md` exits with code 0 and writes `beautifact/docs/docs/login.html`
    - no output line holds `p9w3`, `r6v1`, `k2d4`, `missing-when`, or `missing-then`
    - `docs/login.md` is byte-identical to its state before the build

- [x] T3.3 🔵 [logic] «Near modifier is fixed in the page»
  - 📥 **Input:** `docs/login.md` holds the T1.3 block. Above it, `### Requirement: Login lockout`, then `<!-- bf:req.wde k7m2 -->`, then `WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min`. `req.mods` includes `wide`.
  - 🎯 **Expected output:**
    - element `k7m2` has the class `wide`
    - the output has exactly one `fixed:` line, and it names `wde` and `wide`
    - the source still holds `.wde`
    - no output line holds `p9w3`, `missing-when`, or `missing-then`

- [x] T3.4 🔵 [logic] «Dangling hint is reported»
  - 📥 **Input:** `docs/login.md` holds the T1.4 block (Given and When, no Then), a blank line, and `<!-- bf:sec z5c2 -->` as its last line
  - 🎯 **Expected output:**
    - exactly one output line calls `z5c2` dangling
    - `docs/login.md` is byte-identical to its state before the build
    - no output line holds `p9w3`, `missing-when`, or `missing-then`

## 4. «Feature export»

- [x] T4.1 🔵 [logic] «Acceptance blocks become a feature file»
  - 📥 **Input:** `bf export --feature docs/login.md`. The file has two acceptance sections:
    - `#### Fifth failure`, `<!-- bf:ac p9w3 -->`: `**Given** 4 failed attempts`, `**When** the user fails once more`, `**Then** login is blocked`
    - `#### Lock expires`, `<!-- bf:ac r6v1 -->`: `**Given** the account is locked`, `**When** 15 min pass`, `**Then** login is allowed`
  - 🎯 **Expected output:** `beautifact/features/docs-login.feature` holds these lines, after trimming spaces, in this order:
    - `Scenario: Fifth failure`, `Given 4 failed attempts`, `When the user fails once more`, `Then login is blocked`
    - `Scenario: Lock expires`, `Given the account is locked`, `When 15 min pass`, `Then login is allowed`

- [x] T4.2 🔵 [logic] «Feature file name comes from the path»
  - 📥 **Input:** `bf export --feature openspec/changes/001-demo/specs/auth/spec.md`. The file holds `#### Scenario: Fifth failure`, `<!-- bf:ac p9w3 -->`, and the T1.3 items (Given and Then, no When).
  - 🎯 **Expected output:**
    - `beautifact/features/openspec-changes-001-demo-specs-auth-spec.feature` exists
    - it is the only file in `beautifact/features/`
    - the command exits with code 0

- [x] T4.3 🔵 [logic] «Two sources with the same feature file name»
  - 📥 **Input:**
    - `docs/a-b.md` holds `#### Scenario: Fifth failure`, `<!-- bf:ac p9w3 -->`, and the T1.3 items (Given and Then, no When)
    - `docs/a/b.md` holds `#### Scenario: Lock expires`, `<!-- bf:ac r6v1 -->`, and `**Given** the account is locked` only
    - `bf export --feature docs/a-b.md` runs, then `bf export --feature docs/a/b.md`
  - 🎯 **Expected output:**
    - `beautifact/features/docs-a-b.feature` keeps the bytes of the first export, holds «Fifth failure», and not «Lock expires»
    - the second export prints exactly one line naming both `docs/a-b.md` and `docs/a/b.md`
    - both exports exit with code 0

- [x] T4.4 🔵 [logic] «Export writes the steps that are present»
  - 📥 **Input:** `bf export --feature docs/login.md` on the T1.3 block (Given and Then, no When)
  - 🎯 **Expected output:**
    - `beautifact/features/docs-login.feature` holds `Scenario: Fifth failure`, `Given 4 failed attempts`, and `Then login is blocked`, after trimming spaces, in that order
    - no line in it starts with `When`, after trimming spaces
    - the command exits with code 0

- [x] T4.5 🔵 [logic] «Export writes the steps that are present»
  - 📥 **Input:** `bf export --feature docs/login.md` on the T2.3 block (no step, only a paragraph)
  - 🎯 **Expected output:**
    - `beautifact/features/docs-login.feature` holds the line `Scenario: Fifth failure`
    - no line in it starts with `Given`, `When`, `Then`, `And`, or `But`, after trimming spaces
    - the command exits with code 0

- [x] T4.6 🔵 [logic] «Export writes an unusual order as written»
  - 📥 **Input:** `bf export --feature docs/login.md` on the T1.6 block (Then, When, And)
  - 🎯 **Expected output:** `beautifact/features/docs-login.feature` holds these lines, after trimming spaces, in this order, with no step line between them:
    - `Then login is blocked`
    - `When the user fails once more`
    - `And a timer is shown`

## Assumptions
- [hints] «Custom type with fields»: test type `check`, tag `section`, `"fields": ["given", "when", "then", "and", "but"]` — a type other than `ac` whose fields can be filled by Gherkin labels. Change it in the T2.4 test config. Other options: `"fields": ["owner"]` (no Gherkin label could fill a field, so the scenario could not show Given and Then).

## Summary
- [ ] 1. «Fields on the page» (6 tests)
- [ ] 2. «Unusual blocks» (5 tests)
- [ ] 3. «Other lint still reports» (4 tests)
- [ ] 4. «Feature export» (6 tests)
