# Test plan · Slice 3 - Page output

AI-only. The user does not read this file.

Fixture rules:

- Test IDs are `008-S03-T<g>.<n>`. Use `tests/parser/themes-fixture.ts`, `themes-shell-support.ts`, and `themes-events-support.ts`.
- «Refused» means: exactly one `E-` line names the source and holds `50,000,000 bytes`; no page and no new history file is written; the command succeeds.
- «Limit line» means any report line that holds `50,000,000 bytes`.
- These may pass before green, because they pin what must keep working: T1.3, T1.5, T1.6, T2.2, T3.5, T3.6, T3.8. Every other entry must fail in red.
- T1.1 runs only through the built command, because without the limit it can exhaust the memory of the test process.
- Never print a large page in a failure: compare booleans, lengths, or counts.
- On deep pages, count with a regular expression or a loop, because a recursive HTML reader can overflow the stack.
- Put T1.5 and group 2 in their own test file, and add that file to `exclude` in `vitest.stryker.config.mjs`, with the other timing tests. Set a test timeout of 60 s or more in groups 1 and 2.
- «Browser head» means the `head` of the page as `parse5` reads it, not as `tests/support/html.ts` does.
- The build head items, in order: charset, policy, event script, config assets.

Rewrites in red:

- 004-S02-T3.4 in `tests/parser/themes-page-shell-mutation-gaps.test.ts`: its shell has a `<style>` and a `<script>` before `<head>`, and it expects the build head items after both.
  - Let `expectBuildHead` take the list of elements. T3.5 passes `elementChildren(head)`, so nothing changes there. T3.4 passes `descendants(doc)`.
  - In T3.4, remove `single(doc, 'head')` and `attr(head, 'data-shell')`. The raw check of `data-shell="a>b">` stays.
  - Replace the `sliceBetween` check of `<script>` with `toContain('<script>const decoy = "<head>";</script>')`, because the event script now comes first.
  - Expect the config script before the shell's `<style>`, before the decoy script, and before the stylesheet link. Update the leading comment to match.
  - Every other assertion stays, so the fake `<head>` texts are still proven untouched.

## Page size limit

- T1.1 [e2e] [security] «Theme that multiplies content»
  - Input: build `docs/spec.md` and `docs/other.md`; then nest 30 closed ranges in the spec, with `{{body}}{{body}}` in the template; edit the other source; run `node dist/bin.js build` on both
  - Expect: exit 0 within the 30 s of `runBf`; one `E-` line, the limit line for `docs/spec.md`; its page keeps its bytes; its history holds only `v0001`; the other page has the edit

- T1.2 [logic] [security] «Theme that multiplies content»
  - Input: 22 nested levels, one project each: `{{slot.more}}{{slot.more}}` with each range in the slot of its parent, and `{{#each items}}{{item.body}}{{item.body}}{{/each}}` with hinted nested lists
  - Expect: each is refused

- T1.3 [logic] «Theme that multiplies content»
  - Input: a body of `é` lines, written 10 times by the template, about 49.9 MB; a comment in `theme.html` pads the larger of the docs page and the history page to exactly 50,000,000 bytes
  - Expect: the page and `v0001` are written, the larger one has exactly 50,000,000 bytes, and there is no limit line

- T1.4 [logic] «Theme that multiplies content»
  - Input: the T1.3 project in a fresh folder, with one more byte in the comment
  - Expect: refused, so the limit counts bytes and not characters, and the shell counts too

- T1.5 [logic] «Large normal page is written»
  - Input: a 4,000,000-byte source of requirement blocks, as `bigSource` writes them in `tests/parser/budgets.test.ts`, with the shipped `themes/default`
  - Expect: the page holds the first and the last block; no limit line

- T1.6 [logic] «Large normal page is written»
  - Input: 200 nested closed ranges around 1 MB of text; and a template with `{{#if $all}}{{body}}` written 60 times`{{/if}}{{body}}`, 1 MB of text, and no `$all`
  - Expect: both pages are written with no limit line, so text is counted once per place it is written, not per level or in a skipped branch

- T1.7 [logic] «Theme that multiplies content»
  - Input: a refused source with an earlier page; then fix only the template, and build again
  - Expect: the page is written with the new source content, there is no limit line, and the history holds `v0001` and `v0002`

## Deep nesting builds in time

- T2.1 [logic] «Deeply nested ranges»
  - Input: 20,000 nested closed ranges with bare closes, each with the paragraph `P<n>` before the next range, and the shipped `themes/default`
  - Expect: the build ends within 3 s; the page holds `P1` to `P20000`, once each and in order; opening and closing tags of the block element are 20,000 each

- T2.2 [logic] «Deeply nested ranges»
  - Input: 100,000 nested closed ranges, each with a short paragraph, in a source under 5 MB
  - Expect: the page is written with all 100,000 paragraphs, and no `E-` line names the source; no time is checked

- T2.3 [logic] «Deeply nested ranges»
  - Input: 20,000 nested ranges closed by id, each with one paragraph after its inner range, and a template with text before and after `{{body}}`
  - Expect: the build ends within 3 s; the paragraphs are on the page from the innermost to the outermost, once each

- T2.4 [logic] «Deeply nested ranges»
  - Input: 20,000 nested closed ranges, each in the slot of its parent, with the template `<div>{{slot.more}}<hr>{{body}}</div>` and one paragraph per range
  - Expect: the build ends within 3 s, and the page holds all 20,000 paragraphs, once each

## Page shell

- T3.1 [e2e] [security] «Script before the head»
  - Input: `node dist/bin.js build` with a restrictive list, one asset, and the shell `<!doctype html><html><script>` + `register('copyLink')` + `</script><head>…</head><body>…`; then a click on the `BUTTON_REQ` button in `runPage`
  - Expect: exit 0; the browser head holds the build head items in order, all before that script; no page error; `copyLink` runs once

- T3.2 [logic] [security] «Script before the head»
  - Input: the same script before `<body>` in a shell with no `<head>`; and before `<html>`, right after the doctype
  - Expect: the same order in the browser head; `copyLink` runs once per click; the page starts with the doctype; `parse5` reads mode `no-quirks`

- T3.3 [logic] «Build head items come first»
  - Input: before `<head>`, one shell each: `<style>`, `<link rel="stylesheet">`, `<LINK REL='StyleSheet'>`, `<SCRIPT src="early.js">`; each again in a shell with no `<head>`, before `<body>`
  - Expect: all build head items come before that element, in the browser head; the element and the shell's `<title>` are on the page once

- T3.4 [logic] [security] «Script before the head»
  - Input: `<!doctype html><html><wa-bar></wa-bar><script>…</script><head>…</head><body>…`, where the first element already opens the body in a browser; and the same with no `<head>`
  - Expect: the policy and the other build head items are in the browser head, before `wa-bar` and the script

- T3.5 [logic] «Build head items come first»
  - Input: `<!-- <script></script> --><html data-note="<script>"><head data-shell="1"><title>…`, with no real script before the head
  - Expect: the build head items are right after `<head data-shell="1">`, and everything before it is unchanged

- T3.6 [logic] «Shell wraps every page»
  - Input: the T3.1 shell with `<body><wa-page>{{page.content}}</wa-page></body>`
  - Expect: the browser body holds `wa-page`, which holds one `main` with the block; the policy, the charset, and the event script are on the page once each

- T3.7 [logic] «Paths per page»
  - Input: a shell with `<script src="{{root}}/early.js">` before `<head>` and the `{{theme.path}}/assets/theme.css` link inside it, for `a.md` and `specs/auth/spec.md`, with the asset `assets/start.js`
  - Expect: on both pages, all three addresses resolve to the same files under `beautifact/`, and the asset comes before `early.js`

- T3.8 [logic] «Missing shell»
  - Input: a shell with a script before `<head>` and no `{{page.content}}`, with a restrictive list
  - Expect: one `E-` line names the theme; the page uses the built-in shell, without that script, and its head holds the policy and the event script

## Assumptions

- [parser] «Page size line»: an `E-` line that names the source and says the page would be larger than `50,000,000 bytes`, so it is not written — it gives the reason and the number. Change it in the page writer in `src/`.
- [parser] «What the page size counts»: the UTF-8 bytes of the whole page, with the shell, the scripts, and the JSON index; exactly 50,000,000 is allowed — the spec says «at most» and «bytes». Change it in the page size constant in `src/`. Other options: count the blocks only (a shell could still pass the limit).
- [parser] «History page over the limit»: when the docs page or its history page is over the limit, neither is written — the two differ by a few bytes of relative paths, and a version always has both files. Change it in the page writer in `src/`. Other options: check the docs page only (a history page could pass the limit).
- [themes] «Shell with an element before its head»: the build head items go before the first element that ends the head in a browser, or before the first script or stylesheet — a policy outside the head has no effect. Change it in `shellInsert` in `src/render.ts`. This extends D21 and D22 of `decisions/themes.md`.
