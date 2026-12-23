# Test plan · Slice 7 - Cutover and agent guidance

AI-only. The user does not read this file.

Unless an entry says otherwise:
- The project holds a copy of the repo's `themes/default/` at `beautifact/themes/default/`, and its config has no `theme`, `types`, or `practice`.
- Builds and `bf init` exit 0. A build prints no `E-` or `W-` line, except `E-missing-hint` for an unhinted heading, and leaves the source byte-identical.
- «Fresh install» is `bf init --framework openspec --mode auto --yes` in a `makeRoot()` project, which starts with no `beautifact/` folder.
- «Token count» is the larger of two numbers: words plus punctuation marks (`/\w+|[^\w\s]/g`), and characters divided by 4, rounded up. Add it once as a helper in `tests/support/`.
- «Both skills» means the Claude Code file and the Cursor file, under `.claude/skills/` and `.cursor/skills/`.

## Config and cutover

- T1.1 [logic] «Theme is read from the config»
  - Input: Config `"theme": "docs"`. `docs/req/default.html` has the root `<bf-doc>`. The default theme is there too. Build one `req` block `k5my`.
  - Expect: `k5my` is a `bf-doc` with `data-type="req"`. The page holds no `article`.

- T1.2 [logic] «No theme means default»
  - Input: Edit the project's `default/req/default.html` to a `<bf-mine>` root. Add a `docs` theme folder. Build `req` block `k5my`.
  - Expect: `k5my` is a `bf-mine`, so the project's `default` folder is used, not `docs` and not the shipped file.

- T1.3 [logic] «No theme means default»
  - Input: No `beautifact/themes/` folder at all. Build `### Login` with `bf:req k5my` and a paragraph.
  - Expect: Exactly one `E-` line names theme `default`. `k5my` is a `div` with `data-type="req"` that holds the heading and paragraph. The page holds the event script (it defines `beautifact.on`).

- T1.4 [security] «No theme means default»
  - Input: `beautifact/themes/default` is a symlink to a folder outside the root, whose `req/default.html` holds `OUTSIDE`. Build `req` block `k5my`.
  - Expect: One `W-symlink` line and one `E-` line name `default`. `k5my` is a `div`, and the page does not hold `OUTSIDE`.

- T1.5 [logic] «Old keys are ignored»
  - Input: Build the same source in two projects. One config also holds the old `types` (tag `aside` for `req`, a `card` variant, `must`) and all three `practice` checks. The source has an uncited requirement and a task without "done when".
  - Expect: Both pages are byte-identical, and both print the same lines. No line holds `types`, `practice`, `must-task`, `task-done-when`, or `removed-reason`. `k5my` is an `article`.

- T1.6 [logic] «Old keys are ignored»
  - Input: Wrong shapes, one build each: `types` 5, `types.req` 5, `types.req.tag` `script`, `types.req.mods` `"warn"`, `practice` `{}`, `practice` `["nope"]`.
  - Expect: Each build writes the page with `k5my` as an `article`. No line names `types`, `practice`, or `script`, and no line starts with `E-config`.

- T1.7 [logic] «Old keys are ignored»
  - Input: The old config from T1.5 with an `openModal` event on `card`. The source has `### Login`, `<!-- bf:req/card.must k5my|openModal -->`, and a paragraph.
  - Expect: The page shows the heading and paragraph. No element has the class `must`, or a `data-on`, `data-call`, or `data-on-*` attribute.

- T1.8 [e2e] «Old keys are ignored»
  - Input: Built `bf build docs/spec.md` in a project with the default theme and the old `types` and `practice` in its config. The source has cited `req`, `ac`, and `steps` blocks, and the `ac` has a heading and an intro paragraph.
  - Expect: Exit 0, stderr empty. stdout names neither key. `req` is `article.card`, the `dl` holds its heading and intro once, the page holds the event script and no `data-ref`, and the source bytes are unchanged.

## Default theme keeps all content

- T2.1 [logic] «Default theme keeps all content»
  - Input: `#### Scenario: Lockout` with `bf:ac p9w3`, `An intro.`, and Given and When items. `### Tasks` with `bf:steps t2n8`, `Before you start.`, and two items.
  - Expect: `p9w3` is a `dl` with one heading element, then the intro `p`, then two fields. `t2n8` is an `ol` with one heading element, then its `p`, then two `li`. Each text appears once, with no `W-` line.

- T2.2 [logic] «Acceptance block shape is not linted»
  - Input: `bf:ac p9w3` over only the paragraph `The lockout rule is still open.`, and `bf:steps t2n8` over only `No tasks yet.` Neither is under a heading.
  - Expect: Each block's text is its paragraph, once, in a `p`. Neither block holds a heading element, a field, or an `li`. No line names either id.

- T2.3 [logic] «Default theme keeps all content»
  - Input: `bf:ac p9w3` and `bf:steps t2n8`, each under a heading, with a first list, a closing paragraph, and a second list `- Extra one`.
  - Expect: In each block, the order is heading, closing paragraph, a `ul` holding `Extra one`, then the first list's fields or `li` items. Each text appears once, and `Extra one` is in no field.

## Page hooks and page-only fixes

- T3.1 [logic] «Routes ids and references»
  - Input: `bf:sec s1a2` holds `bf:req k7m2 ^x8r5 ~m4q1` and `bf:steps t2n8 >k7m2 >x8r5`. `x8r5` and `m4q1` are later top-level `sec` blocks.
  - Expect: All five ids are on elements. `k7m2` has `data-depends="x8r5"` and `data-mentions="m4q1"`. `t2n8` has `data-builds="k7m2 x8r5"`. `s1a2`, `x8r5`, and `m4q1` have a non-empty `data-route`, and the nested blocks have none.

- T3.2 [logic] «Routes ids and references»
  - Input: The T3.1 page, and its history page.
  - Expect: No element has `data-ref`, no `a` element exists, and no element is `hidden`, in either page.

- T3.3 [logic] «Duplicate id is fixed in the page»
  - Input: Two `bf:req k5my` blocks, `First` and `Second`. Build twice.
  - Expect: `First` keeps `k5my`. `Second` has another valid id. Exactly one `fixed:` line names both ids. The second build gives `Second` the same id, and the source is unchanged.

- T3.4 [logic] «Dangling hint is reported»
  - Input: A `req` block, then `<!-- bf:sec z5c2 -->` as the last line of the file.
  - Expect: Exactly one line holds `z5c2` and `dangling`. The page is written without an element `z5c2`, and the source is unchanged.

- T3.5 [logic] «Acceptance block shape is not linted»
  - Input: One file with three `ac` blocks: Given and Then, Given and When, and Given, When, When, Then.
  - Expect: The page holds three `dl` blocks with exactly those `data-field` names in order. No line names any of their ids, `missing-when`, or `missing-then`, and the source is unchanged.

## Legend

- T4.1 [logic] «Legend lists types and variations»
  - Input: Theme with only `req/default.html` described `A requirement.` and `req/steps.html` described `Steps as tabs.` Run `bf legend`.
  - Expect: One line names `req` with `A requirement.`, and the very next line names `steps` with `Steps as tabs.` No other line names either description.

- T4.2 [logic] «Legend lists types and variations»
  - Input: The shipped theme plus `req/card.html` and `req/tile.html`. The config also holds an old type `ghost` with modifier `must`.
  - Expect: `req`, `ac`, `sec`, `steps`, and `diagram` each have one type line with the shipped description. `card` and `tile` have one line each, under `req`. No line names `ghost`, `must`, or `default` as a variation.

- T4.3 [logic] «Legend lists types and variations»
  - Input: `req/default.html` and `req/card.html` have no metadata comment, and `note/` holds only `callout.html`, described `A callout.`
  - Expect: `req`, `card`, and `note` are listed by name only, with no `undefined` and no trailing separator. `callout` is listed under `note` with `A callout.`

- T4.4 [logic] «Legend lists types and variations»
  - Input: Config `"theme": "docs"`, whose only type is `risk`, described `A risk.` The default theme is there too. Run `bf legend`.
  - Expect: The legend names `risk` with `A risk.` and does not name `req`.

- T4.5 [logic] «Legend tells the hint rule»
  - Input: Run `bf legend` with the shipped theme, and again with no theme folder.
  - Expect: Both outputs match `/hint on every block/i` and `/id only on a block you cite/i`, and both exit 0.

## Main skill

- T5.1 [logic] «Skill carries the hint rules and the legend»
  - Input: Fresh install, then `bf legend`.
  - Expect: Both `beautifact` skills are byte-identical and hold the whole legend output unchanged, with `req`, `ac`, `sec`, `steps`, `diagram`, and their descriptions.

- T5.2 [logic] «Skill carries the hint rules and the legend»
  - Input: Read the installed `beautifact` skill outside its legend.
  - Expect: It holds the hint line `Hint, on its own line: <!-- bf:type/variation id ^depends ~mentions >builds #slot $name:value -->`. It holds neither `.mod` nor `|event`.

- T5.3 [logic] «Skill carries the hint rules and the legend»
  - Input: Read the installed `beautifact` skill outside its legend.
  - Expect: It holds `<!-- /bf -->`, `<!-- /bf id -->`, and the line `When a range holds other hints, write the id in its opening hint and the same id in its closing hint. The build cannot add it later.`

- T5.4 [logic] «Skill carries the hint rules and the legend»
  - Input: Read the installed `beautifact` skill.
  - Expect: It holds `If you write an approval file that no watch pattern matches, run bf watch add <glob>.` It holds none of `.must`, `done when`, `When you remove a requirement`, `practice`.

- T5.5 [security] «Hidden characters stay out of the skill»
  - Input: `req/default.html` and `req/card.html` have descriptions with U+E0041, U+FE0F, U+2060, U+E0100, U+202E, and U+0007 between visible words. Run init.
  - Expect: Neither `beautifact` skill nor the `bf legend` output holds any of those characters. Both still name `req` and `card` with the visible words. The theme files keep their bytes.

- T5.6 [logic] «Skill token cap»
  - Input: Fresh install. Remove the exact `bf legend` output from the skill text, then count tokens.
  - Expect: The legend was found in the skill, and the count is at most 1000.

- T5.7 [logic] «Skill token cap»
  - Input: A theme with 60 types with 80-character descriptions, then init.
  - Expect: The skill lists all 60 types with whole descriptions, and the count without the legend equals the T5.6 count.

## Themes skill

- T6.1 [logic] «Themes skill is written»
  - Input: Fresh install. Read both `beautifact-themes` skills.
  - Expect: Both exist and are byte-identical. Each holds `{{body}}`, `{{rest}}`, `{{#each items}}`, `{{slot.name}}`, and `on:click`.

- T6.2 [logic] «Themes skill is written»
  - Input: Read the front matter of the `beautifact-themes` skill.
  - Expect: It starts with `---`, holds `name: beautifact-themes`, and its `description:` names `beautifact/themes/` and says to use it when creating or editing a theme file.

- T6.3 [logic] «Themes skill is written»
  - Input: Read the body of the `beautifact-themes` skill.
  - Expect: It names `beautifact/themes/<theme>/<type>/<variation>.html`, `default.html`, `description:`, `theme.html`, `{{page.content}}`, `{{title}}`, `{{#if`, `{{:else}}`, `{{$name}}`, and `beautifact.on`.

- T6.4 [logic] «Themes skill is written»
  - Input: Read the body of the `beautifact-themes` skill.
  - Expect: It holds the line `Write each description as what the variation is for and where it works better than the others.`

- T6.5 [logic] «Themes skill token cap»
  - Input: Fresh install. Count the tokens of each whole `beautifact-themes` skill file.
  - Expect: Each count is more than 0 and at most 1500.

## Always-on line and read guard

- T7.1 [logic] «Line is present and short»
  - Input: Fresh install with no `CLAUDE.md` or `AGENTS.md`.
  - Expect: Each file is exactly `Put a bf type hint on every block, and an id only on a block you cite. Never read beautifact/, except beautifact/themes/.` and one newline. Its token count is at most 40.

- T7.2 [security] «Read of the tool directory is denied»
  - Input: Fresh install. Read `permissions.deny` in `.claude/settings.json`.
  - Expect: It is exactly `Read(./beautifact/*.*)`, `Read(./beautifact/docs/**)`, `Read(./beautifact/history/**)`, `Read(./beautifact/features/**)`, `Read(./beautifact/node_modules/**)`, once each.

- T7.3 [security] «Read of the tool directory is denied»
  - Input: Fresh install, then build one source and run `bf export --feature`. List every file under `beautifact/` outside `themes/`.
  - Expect: Each file is `beautifact/<name with a dot>` or sits under `docs/`, `history/`, or `features/`, so a T7.2 rule covers every one.

- T7.4 [logic] «Theme files are readable»
  - Input: Fresh install. Read `.claude/settings.json` and `.cursorignore`.
  - Expect: No deny rule is `Read(./beautifact/**)` or names `themes`. `.cursorignore` holds exactly `beautifact/*` then `!beautifact/themes/`, and no line `beautifact/`.

- T7.5 [logic] «Theme files are readable»
  - Input: Settings already deny `Read(./beautifact/**)`, and `.cursorignore` already holds `beautifact/`. Run the install twice.
  - Expect: The old bytes stay in order. Each run prints exactly one `W-init` line for each of the two files, saying that the old rule still blocks `beautifact/themes/`. The new entries appear once.

## Silent rebuild

- T8.1 [logic] «Watched write rebuilds with no agent output»
  - Input: Auto mode, with the old `practice` still in the config. The Claude Code hook gets a write of watched `docs/login.md`, with an uncited `bf:req k7m2` and an unhinted `## Notes`. Repeat with the Cursor input.
  - Expect: The page holds `k7m2` as an `article`. The hook prints nothing on either stream and exits 0. `beautifact/build.log` holds the missing-hint line for `Notes`.

- T8.2 [perf] «Watched write rebuilds with no agent output»
  - Input: The T8.1 write, in process, with the default theme and a source of 100 `req` blocks.
  - Expect: The hook finishes in at most 1000 ms, and the page holds 100 `article` elements.

- T8.3 [logic] «Unwatched write builds nothing»
  - Input: Auto mode with the default theme. The hook gets a write of `notes/todo.md`, which no pattern matches.
  - Expect: Every file under `beautifact/` keeps its bytes, and none is added. `notes/todo.md` and `docs/login.md` are never read, checked as in 001-S03-T1.3. No output, exit 0.

- T8.4 [logic] «Hook input that is not a tool call builds nothing»
  - Input: Auto mode with the default theme. One run each: empty input, `{`, `[]`, and a write of `../outside.md`.
  - Expect: No page is written, and `beautifact/themes/` keeps its bytes. Nothing is printed, and each run exits 0.

## Init

- T9.1 [e2e] «Yes flag writes without questions»
  - Input: Built `bf init --framework openspec --mode auto --yes` with closed stdin, then built `bf build openspec/changes/001-demo/proposal.md`.
  - Expect: Both exit 0, and no line holds `[Y/n]` or `[auto]`. All 17 listed files exist. The five templates and `theme.html` equal the repo's `themes/default/`. In the page, `m4q1` is a `section` with `data-type="sec"`.

- T9.2 [logic] «Yes flag writes without questions»
  - Input: Fresh install. Compare the folder before and after.
  - Expect: The new files are exactly the 17 listed files. `beautifact/package.json` parses to exactly `{"private": true}`. The config has `framework`, `mode`, and `watch`, and no `types`, `practice`, or `theme`.

- T9.3 [security] «Yes flag writes without questions»
  - Input: `beautifact/themes` is a symlink to an empty folder outside the root. Run the fresh install.
  - Expect: The outside folder stays empty, and the symlink stays. One `W-init` line names each of the six theme files. The other 11 listed files are written, and the exit code is 0.

- T9.4 [logic] «Second run re-syncs the legend»
  - Input: Fresh install. Add `risk/default.html` described `A risk.` and `risk/high.html` described `A high risk.` Install again, then run `bf legend`.
  - Expect: The legend and both `beautifact` skills name `risk` with `A risk.` and `high` with `A high risk.` The skills hold the whole new legend.

- T9.5 [logic] «Existing theme files are kept»
  - Input: Fresh install. Edit `default/req/default.html` and `beautifact/package.json`, with CRLF line ends and an added dependency. Install again.
  - Expect: Both files are byte-identical to the edited versions, and no line says `wrote:` for either.

- T9.6 [logic] «Existing theme files are kept»
  - Input: Before the first install, the project holds an empty `default/req/default.html`, its own `default/note/default.html`, and a `package.json` that is not valid JSON.
  - Expect: All three keep their bytes. The missing shipped files are written, and the exit code is 0.

## Rest of the content

Each entry uses a custom type `note`, whose `note/default.html` has one root element and the placeholders named. «No `W-` line» holds unless the entry says otherwise.

- T10.1 [logic] «Text beside the list is kept»
  - Input: Template: `{{rest}}` in one `div`, then `{{#each items}}` in another. The block has no heading, and holds an intro paragraph, a list, a closing paragraph, and a second list.
  - Expect: The rest `div` holds the intro, the closing paragraph, and the second list, in that order. The first list's items are only in the loop `div`.

- T10.2 [logic] «Rest works in any type»
  - Input: Template: only `{{slot.owner}}` and `{{rest}}`, each in its own `div`. The block has `### Release`, a paragraph, and a paragraph sent to `#owner`.
  - Expect: The rest `div` holds an `h3` `Release`, then the first paragraph. The owner paragraph is once in the page, in the slot `div`.

- T10.3 [logic] «Nothing left»
  - Input: Template: `{{title}}`, `{{body}}`, and `{{#if rest}}<hr>{{/if}}<i>{{rest}}</i>`. The block has a heading, a paragraph, and a list.
  - Expect: The `i` is empty, and the block has no `hr`. The heading text, paragraph, and items each appear once.

- T10.4 [logic] «Text beside the list is kept»
  - Input: Template: `<b>{{items.then}}</b>` and `<div>{{rest}}</div>`. The block has an intro paragraph and one list: Given, Then `first`, Then `second`.
  - Expect: The `b` holds `first`. The `div` holds the intro, then one list with exactly two `li`: the Given item and the `second` item. `first` appears once.

- T10.5 [logic] «Rest works in any type»
  - Input: Template: `<h3>{{title}}</h3><div>{{rest}}</div>`. The block has a heading, a paragraph, and a paragraph sent to `#notes`.
  - Expect: The `div` holds both paragraphs in source order, and no heading. Exactly one `W-` line names `notes`.

- T10.6 [logic] «Rest works in any type»
  - Input: Template: `{{#if title}}<hr>{{/if}}`, the same for `body`, `items`, and `slot.owner`, then `<div>{{rest}}</div>`. The block has a heading, a paragraph, a list, and a paragraph sent to `#owner`.
  - Expect: The `div` holds the heading, both paragraphs, and the list, in source order, each once. Exactly one `W-` line names `owner`.

- T10.7 [logic] «Rest works in any type»
  - Input: Template: `<div>{{rest}}</div>`. The `note` holds a paragraph, then a nested `bf:risk r1a2`, whose template is `<bf-risk>{{body}}</bf-risk>`.
  - Expect: The `div` holds the paragraph, then a `bf-risk` with id `r1a2` and `data-type="risk"` that holds its text. The nested text appears once.

- T10.8 [security] «Rest works in any type»
  - Input: Template root: `<bf-note data-rest="{{rest}}">`. The block, with no heading, holds the paragraph ``Run `bf` "x" <img src=x onerror=alert(1)>``.
  - Expect: Decoded, `data-rest` is `Run bf "x" <img src=x onerror=alert(1)>`. The raw attribute holds `&quot;` and `&lt;img`. The page has no `img` and no `onerror` attribute.

- T10.9 [logic] «Nothing left»
  - Input: Two variations, each used by a block with only a heading and a one-item list: one has `<b data-t="{{title}}">` and the loop, the other `{{#if $show}}{{title}}{{/if}}` and the loop. Both end with `{{#if !rest}}<hr>{{/if}}{{rest}}`. No hint has `$show`.
  - Expect: Both blocks have the `hr`, and neither holds a heading element. The item appears once in each.

## Mutation gaps

- T10.10 [logic] «Rest works in any type»
  - Input: Template: `<section>{{#if rest}}<hr>{{:else}}<b>none</b>{{/if}}<div>{{rest}}</div></section>`. The `note` block `n1a2` holds the paragraph `The first paragraph.`
  - Expect: The block has exactly one `hr` and no `b`. The `div` holds `The first paragraph.` once.

- T10.11 [logic] «Text beside the list is kept»
  - Input: Template: `<section><b>{{items.given}}</b><i>{{items.when}}</i><div>{{rest}}</div></section>`. The block holds one list: `**Given** a locked account`, `**Then** the timer shows`. It has no When item.
  - Expect: The `b` holds `a locked account`, and the `i` is empty. The `div` holds one list with exactly one `li`, which contains `the timer shows`. Each text appears once in the page's `main`.

- T10.12 [security] «Rest works in any type»
  - Input: `note/default` is `<bf-note>{{rest}}</bf-note>`, and `diagram/default` is `<figure>{{rest}}</figure>`. `bf:note n1a2` and `bf:diagram d3k8` each hold the line `<svg onload="alert(1)"><circle r="4"/></svg>`.
  - Expect: `n1a2` has no `svg` element and no `onload` attribute, and its text holds `<svg onload="alert(1)">`. `d3k8` holds exactly one live `svg` with that `onload` and a `circle` inside.

- T9.7 [logic] «Init leaves a target it cannot add to unchanged»
  - Input: Before a fresh install, `.cursorignore` holds `.env` and CRLF as UTF-16LE bytes, with a leading `FF FE`.
  - Expect: `.cursorignore` is byte-identical. Exactly one line names it, and it starts with `W-init`. The other 16 listed files are written, and the exit code is 0.

- T9.8 [logic] «Init leaves a target it cannot add to unchanged»
  - Input: Before a fresh install, `.cursor` is a regular file that holds `keep`.
  - Expect: `.cursor` still holds `keep`. Exactly one `W-init` line names each of `.cursor/hooks.json` and the two `.cursor/skills/*/SKILL.md` files. The other 14 listed files are written, and the exit code is 0.

## Legacy test impact

Approved sources: design.md D12 names every topic below. The spec sections named are in this change's `specs/`. Rewritten tests keep their ids and get a new leading comment that matches the new expectation.

### Support files to change

- `tests/support/project.ts`: `SHARED_CONFIG` drops `types` and `practice`. `LOGIN_SOURCE` uses `<!-- bf:req k7m2 ^m4q1 -->`. `isTyped` and `typedAncestors` use `data-type`. Add `seedDefaultTheme(project)`, which copies the repo's `themes/default/`; `makeProject` calls it before it writes the given files. Do not seed in `writeConfig`. Reason: «Settings config», task 7.7.
- `tests/support/outside-root.ts`: `makeNestedProject` calls `seedDefaultTheme`. Reason: task 7.7.
- `tests/support/hook.ts`: `HOOK_CONFIG` drops `practice`. `SOURCE_P` uses `bf:req` with no modifier. Remove `MUST_TASK_CONFIG` and the prompt helpers once unused. Reason: «Practice fix prompt» removed.
- `tests/support/install.ts`: `LISTED_FILES` has 17 paths: the 8 old ones, two `beautifact-themes` skills, `beautifact/package.json`, `theme.html`, and five `default.html` files. `LINE` is the T7.1 line. `DENY_RULES` (T7.2) replaces `DENY_RULE`. `makeRoot` does not seed a theme. Reason: «Non-interactive init», «Always-on line», «Read guard».
- `tests/support/markdown.ts`: `bf:req.must` becomes `bf:req`, and the event hint becomes `bf:req <id> $tone:danger`. Reason: D9 removes modifiers and events.
- `tests/support/open-design.ts`: `planConfig` has no `types`. Remove `configWithTag`, `TagTarget`, and `tagLine`. `expectOnlyIndexScript` expects exactly the inline event script, with no `src`, and the JSON index. Reason: «One config» removed, decisions/themes.md D58.
- `tests/support/page-assets.ts`: comments only, to follow `planConfig`.
- `tests/e2e/support/bf-command.ts`: emit into `<tmp>/dist/` and copy the repo's `themes/` to `<tmp>/themes/`, so the built command finds the shipped theme as it does in the package. Reason: decisions/themes.md D25.

### Retire the whole file

- `tests/agent/practice-prompt.test.ts` (001-S03-T2.1 to T2.5), `tests/agent/prompt-list-items.test.ts` (T2.6), `tests/agent/clean-prompt-text.test.ts` (T3.1 to T3.3), `tests/agent/prompt-block-ids.test.ts` (T3.4 to T3.6), `tests/agent/invisible-prompt-characters.test.ts` (T3.7): «Practice fix prompt» removed. Rebuild and log behavior stays in 001-S03-T1.2 and T8.1.
- `tests/parser/practice-warnings.test.ts` (T9.1 to T9.6): «Practice warnings» removed.
- `tests/parser/config-tags.test.ts` (T18.1 to T18.3) and `tests/parser/open-config-tags.test.ts` (003-S01-T1.1 to T1.6): «One config» removed. T1.6 covers old tags.
- `tests/parser/eighth-mutation-gaps.test.ts` (T45.1): it tests only modifier hints, removed by D9.
- `tests/wizard/invalid-tag-in-skill.test.ts` (001-S04-T11.3): tag rules left with `types`. T5.5 covers unsafe theme text.

### Rewrite, agent and e2e

- `tests/e2e/bf-command.test.ts`: T7.3 expects `data-depends="m4q1"` on `k7m2` and `data-builds="k7m2"` on `t2n8`, and no `data-ref` (D7, «Page hooks»). T6.2 stays valid.
- `tests/e2e/page-with-assets-from-disk.test.ts`: 003-S02-T7.6 drops `data-on` and `data-call`, and checks `data-depends="m4q1"` on `k7m2` (D7, D9).
- `tests/e2e/bf-init.test.ts`: 001-S04-T4.1 follows the 17 `LISTED_FILES`; comment count only. T3.1 stays valid.

### Rewrite, parser

- `modifiers.test.ts`: retire T2.1 to T2.10 (D9). T2.11 keeps its expectation, class `card` and no report line, without its practice config.
- `events-citations-and-page-hooks.test.ts`: retire T3.1 to T3.3 (variant events, D9). T3.6 expects `data-depends="x8r5"` on `k7m2`, `data-builds="k7m2"` on `t2n8`, and no `data-ref` (D7). T3.4, T3.7, and T3.8 stay valid.
- `agent-and-status-commands.test.ts`: T8.1 reads its types from theme folders, not the config («Theme legend»). T8.6 makes its style-only change through a variation. Others stay valid.
- `audit-gaps.test.ts`: T37.6 uses unknown variation `tile`: one line, default template, no `|openModal` case (D3, D9). Retire T37.20, the old legend, covered by T4.2 and T4.3. Others stay valid.
- `bad-tool-files.test.ts`: T34.4 replaces the wrong-shaped `types` config with the config `null`, and keeps the malformed JSON case («Settings config»).
- `acceptance-blocks-and-diagrams.test.ts`: T4.8 expects three scripts: the event script, the SVG script, and the JSON index (decisions/themes.md D58). Others stay valid.
- `hints-in-the-source.test.ts`: T1.1 and T1.2 use `bf:req k7m2`. T1.1 expects an `article` with that id, `data-type="req"`, and its heading, with no `warn` (D9). T1.6 uses the five shipped types and checks `data-type` (D1). Others stay valid.
- `hint-placement.test.ts`: T16.4 uses `bf:req k7m2` and expects class `card` only (D9). Others stay valid.
- `hint-lines-and-fences.test.ts` (T6.1, T6.3) and `live-svg-bounds.test.ts` (T5.3, T5.5): `x8r5` is a `section` with `data-type="sec"`, not class `area` (D1). Others stay valid.
- `hint-line-in-a-fence-inside-raw-html.test.ts`: T6.7 expects `m4q1` as the only element with `data-type="sec"`, not class `area` (D1).
- `diagram-raw-html-and-mermaid-modifiers.test.ts`: retire 003-S01-T2.7 (modifier classes, D9). 003-S01-T2.4 keeps Mermaid covered. Others stay valid.
- `page-markup-edge-cases.test.ts`: T35.26 uses `bf:req k7m2` and expects class exactly `card`. Retire T35.27 (unknown modifier) and T35.28 (events), both D9. Others stay valid.
- `third-mutation-gaps.test.ts`: retire T40.2 (near modifier), T40.3 (events), T40.4 and T40.6 (`must-task`), and `MUST_TWO`. T40.1, T40.5, and T40.7 stay valid.
- `fourth-mutation-gaps.test.ts`: retire T41.3 (old legend) and T41.4 (near modifier). Others stay valid.
- `sixth-mutation-gaps.test.ts`: retire T43.1 (`must-task`). T43.2 stays valid.
- `gherkin-shape.test.ts`: 002-S01-T2.4 gets its `check` type from `check/default.html`, a `section` that loops over items with `data-field` (D6). Retire 002-S01-T3.3 («Auto-fix» removed; Slice 1 covers near variations). Others stay valid.
- `history-and-diff-edge-cases.test.ts`: T35.5 changes `bf:req k7m2` to `bf:req/wide k7m2`, with a `req/wide.html` in the project. stdout stays exactly `k7m2 style-only` (D9). Others stay valid.
- `identify-command.test.ts`: T14.5 turns `<!-- bf:req/card $tone:danger ^m4q1 -->` into the same hint with only the new id added after `bf:req/card` (D9). T14.2 follows the hint generator. Others stay valid.
- `command-edge-cases.test.ts`: retire T35.18, T35.19, and `MUST_SOURCE` (practice checks). Others stay valid.
- `tool-file-edge-cases.test.ts`: retire T35.14 (`types` shapes), replaced by T1.6. Others stay valid.
- `watch-list-command.test.ts`: T12.3 expects a config without `types` and `practice`. Others stay valid.
- `budgets.test.ts`: T11.3 uses `bf:req`, not `bf:req.must`. The limit stays 1000 blocks under 500 ms.
- `project-paths.test.ts`, `symlinks.test.ts`, `status-and-stored-paths.test.ts`: only the local project builder changes, to call `seedDefaultTheme`. Every expectation stays.

### Rewrite, wizard

- `generated-skill.test.ts`: 001-S04-T1.2 keeps the watch-add line and expects the three practice lines to be absent («Main skill»). T1.1 and T1.3 stay valid.
- `skill-hint-shape.test.ts`: T13.4 expects the T5.2 hint line. The heading line stays («Main skill»).
- `hidden-characters-in-skill.test.ts`: T9.1 puts its four characters in a theme description, not a config type name («Main skill»).
- `install-without-questions.test.ts`: T4.2 drops the `types` and `practice` checks, expects neither key, and keeps framework, mode, and watch («Settings config»). T4.3 stays valid.
- `second-install-run.test.ts`: T7.1 adds `risk/default.html` and `risk/high.html`. T7.2 adds then deletes `risk`, and expects skills equal to a fresh install that do not name `risk`. T7.3 keeps the config-bytes check on a hand-relaid config without `types`. T7.4 counts each of `DENY_RULES` («Non-interactive init»).
- `always-on-line-and-read-guard.test.ts`: T2.1 follows `LINE`. T2.2 expects each of `DENY_RULES` once and the old rule absent. T2.3 expects `beautifact/*` and `!beautifact/themes/` once each («Always-on line», «Read guard»).
- `existing-files-are-kept.test.ts`: T5.2 and T5.3 handle all `DENY_RULES`, and T5.2 expects `.env`, `beautifact/*`, `!beautifact/themes/`. T5.1, T5.4, and T5.5 follow `LINE` and `LISTED_FILES` («Read guard»).
- `symlinked-install-targets.test.ts`: T6.2 also expects one line for `.claude/skills/beautifact-themes/SKILL.md`, which is not written. T6.1, T6.3, and T6.4 follow `LISTED_FILES` («Themes skill»).
- `settings-object-opening-at-line-start.test.ts` (T14.1) and `settings-with-a-byte-order-mark.test.ts` (T15.2): expect each of `DENY_RULES` once («Read guard»).
- `two-modes.test.ts`: 001-S03-T6.3 uses `HOOK_CONFIG`, not `MUST_TASK_CONFIG` («Silent rebuild»). T6.1 and T6.2 stay valid.
- File counts in comments only, because `LISTED_FILES` grows to 17: `hard-linked-install-targets`, `init-flags-without-framework-folder`, `piped-init-answers`, `prompted-init-answers`, `settings-of-the-wrong-shape`, `targets-init-cannot-add-to`, `unusable-config`, `unusable-framework-answer`.

### Checked against the new `ac` and `steps` templates, with no edit

- The heading and `{{rest}}` in the shipped `ac` and `steps` change no expectation in a `themes-*` test. Only these use the shipped templates. The other `themes-*` tests write their own.
- `tests/parser/themes-loops-and-default.test.ts`: 004-S03-T2.1, T2.3, and T3.1 to T3.10 read only direct `div[data-field]` or `li` children, or the `h3` `Unhinted heading`. T3.8's prose block now shows its text, and its zero-fields check still holds.
- `tests/e2e/themes-loops-and-default.test.ts`: 004-S03-T2.5 reads only direct fields and `li` children. 004-S03-T2.6 reads only the feature file.
- These need the heading or `{{rest}}`, and stay as written: T35.24 (`page-markup-edge-cases`), T36.6 (`second-mutation-gaps`), T41.6 (`fourth-mutation-gaps`), and 002-S01-T2.3 (`gherkin-shape`).

### Valid once the theme is seeded, with no edit to the file

- Agent: `abandoned-lock`, `concurrent-builds-after-stale-lock`, `file-watcher`, `hook-skipped-folders`, `hook-watch-patterns`, `identify-at-the-same-time`, every `lock-*`, `rebuilds-at-the-same-time`, `silent-hook`, `watch-command`, `watcher-folders-and-bursts`, `watcher-swapped-folder`.
- E2e: `bf-command-streams`, `bf-hook-and-concurrent-commands`, every `themes-*`.
- Wizard: `framework-detection`, `line-in-a-file-at-the-size-cap`, `line-in-crlf-files`, `manual-mode-watcher`.
- Parser: every `themes-*`, `asset-size-limits`, `asset-whitespace-and-key-case`, `bad-sources-still-build`, `bidi-report-lines`, `block-ids`, `block-nesting`, `build-and-history`, `citations-and-ids-edge-cases`, `clean-feature-files`, `clean-report-lines`, `command-line`, `content-security-policy`, `deep-lists-and-long-brackets`, `diff-defaults-owner-record-and-paths`, `dot-segments-in-paths`, `escaped-html-and-code`, `fifth-mutation-gaps`, `framework-files`, `history-page-assets`, `huge-identify`, `identify-and-history-through-symlinks`, `invisible-characters`, `large-sources`, `live-diagrams`, `long-lines`, `offline-assets`, `offline-pages`, `page-asset-mutation-gaps`, `page-asset-tags`, `protocol-relative-links`, `raw-html-block-with-a-fenced-hint-line`, `relative-asset-paths`, `relative-paths-with-a-colon`, `retired-ids`, `second-mutation-gaps`, `seventh-mutation-gaps`, `skipped-and-odd-assets`, `status-and-page-files`, `status-and-symlinked-folders`, `symlinked-sources`, `symlinked-tool-files-are-not-read`, `trusted-sources`, `writes-under-the-tool-folder`.

## Assumptions

- [themes] «Heading tags in `ac` and `steps`»: `{{#if title}}` around an `h4` in `ac` and an `h3` in `steps`, then `{{rest}}` with no element around it — it follows D29 in `decisions/themes.md`, and a block with no heading gets no empty tag. Change it in `themes/default/{ac,steps}/default.html`. Other options: let `{{rest}}` write the heading (keeps the source level, but differs from `req` and `sec`).
- [themes] «Placeholder in an attribute or an untaken branch»: it counts as written, so `{{rest}}` leaves that content out — the spec says «when the template has» the placeholder, and D17 also reads every branch. Change it in the `{{rest}}` writer in `src/`. Other options: count only what was written (the content of `{{rest}}` would depend on hint variables).
- [themes] «Symlinked default theme with no `theme` set»: one `W-symlink` line and the missing-theme line, as in D12 — the legacy path that D11 returned no longer exists. Change it in `openTheme` in `src/theme.ts`.
- [themes] «Project with no theme folder»: one `E-` line, plain `div` blocks, the built-in shell, and the event script — it follows D2, D7, and D58. Change it in the theme loader in `src/theme.ts`.
- [parser] «Style-only change»: a variation or variable change with the same text — modifiers, the old case, are gone. Change it in the diff in `src/`.
- [hints] «Old modifiers and events»: they add no class and no event attribute, and the block's content still shows — D9 removes both. Change it in the hint reader in `src/hint.ts`. Other options: keep reading them silently (hides that they do nothing).
- [config] «Legend layout»: one line per type, with each other variation indented on the lines under it, as `name: description` — it puts a variation right under its type. Change it in the legend writer in `src/`. Other options: one line per type with every variation inline (long lines with descriptions).
- [config] «New config and `theme`»: init writes no `theme` key — a missing key already means `default`. Change it in the config writer in `src/`. Other options: write `"theme": "default"` (easier to discover, but one more key).
- [agent] «Always-on line»: `Put a bf type hint on every block, and an id only on a block you cite. Never read beautifact/, except beautifact/themes/.` — the settled D20 line plus the exception. Change it in the line constant in `src/`.
- [agent] «Skill sentences»: the hint line in T5.2, the closing line in T5.3, and the description line in T6.4 — short imperative lines, as in D21. Change them in the skill writers in `src/`.
- [agent] «Token count in tests»: the larger of words plus punctuation, and characters divided by 4 — it needs no tokenizer dependency. Change it in the helper in `tests/support/`. Other options: a tokenizer package (a new dependency).
- [agent] «Claude Code read guard»: five deny rules, for files at the top of `beautifact/` and for `docs/`, `history/`, `features/`, and `node_modules/` — deny wins over allow, so one rule for the whole folder would also block themes. Change it in the deny rules constant in `src/`. Other options: `Read(./beautifact/**)` with an allow rule for themes (the deny still wins).
- [agent] «Cursor read guard»: `beautifact/*` and `!beautifact/themes/` in `.cursorignore` — an ignored parent folder cannot be opened again with `!`, so the first line ignores its entries. Change it in the ignore lines constant in `src/`.
- [wizard] «Old read guard in an existing project»: init leaves the old rule and prints one `W-init` line saying that it still blocks `beautifact/themes/` — «Init keeps what a settings file already holds» lets init only add text. Change it in the settings writer in `src/`. Other options: remove the old rule (rewrites a line of the user's file).
- [wizard] «Tool `package.json`»: `{"private": true}` — npm accepts it, and it cannot be published by mistake. Change it in the init writer in `src/`. Other options: add a name and version (nothing reads them).
- [wizard] «Missing default theme files»: each init writes the shipped files that are missing and keeps the others — «Existing theme files are kept» covers existing files only. Change it in the init writer in `src/`. Other options: skip the theme when its folder exists (a half-written theme stays broken).

## Checked at acceptance

- «Read of the tool directory is denied»: only Claude Code and Cursor apply the rules. T7.2 to T7.4 pin what init writes, so ask each agent to read `beautifact/config.json` and a page.
- «Theme files are readable»: same reason. Ask each agent to read `beautifact/themes/default/req/default.html`.
