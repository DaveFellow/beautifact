# Backlog

Not in v1. Moved from `specs.md`. UI items are in `UI-BACKLOG.md`. Decided behavior stays in `specs.md`. The component list stays in `UI-COMPONENTS-BACKLOG.md`.

## What to check

- Not decided: whether an SDD framework is worth using, a `history` cap in `beautifact/config.json`, and the format of the history redesign (fewer files). A one-file-per-block layout is sketched under the first.
- RF-51 drops the rule that an `ac` block needs one When and at least one Then.
- A type can add field labels beside Given, When, Then, And, and But, and can leave any of those five out.
- The kit terminal prints the fix arrow as `→`, or `->` when `→` cannot be shown. A69–A72 keep the caret form.
- A named check in `beautifact/config.json` can be turned off. Unnamed checks stay as they are in v1.
- **Top priority:** full web components support is planned in change `004-themes`.

## Top priority

### TP-1 Full web components config support

**Dropped:** replaced by change `004-themes`, where theme templates render every block.

`beautifact/config.json` must support any third-party web component library (for example Web Awesome), with no library built into the tool. Redesign the config, the hint grammar, or the renderer if needed. This is the next change after `001-beautifact-v1` is archived.

**First step for the agent:** before proposing anything, report to the user:

- TP-1.1 **What works today** toward this goal, with file and line references.
- TP-1.2 **What is missing** to make it possible, and what each gap blocks.
- TP-1.3 **What must be redesigned** rather than extended, and why.

Then plan the change with the user.

**Known so far (2026-12-12), to verify, not to trust:**

- TP-1.4 A type's `tag` can be any custom element, such as `wa-card` (`src/config.ts`, `TAG`).
- TP-1.5 Modifiers become classes only. There is no `slot` attribute and no other attribute (`src/render.ts`, `renderBlock`).
- TP-1.6 Content lands in source order. Nothing places a heading, paragraph, or list item in a named slot.
- TP-1.7 Likely needs:
  - TP-1.7.1 slots, with config defaults plus a hint for exceptions (`>` is taken by «builds» citations)
  - TP-1.7.2 fixed attributes from modifiers, such as `variant="danger"`
  - TP-1.7.3 attributes filled from the block's own text, such as `label` on a checkbox
  - TP-1.7.4 item tags, so each list item becomes one component, with pairs such as `wa-tab` plus `wa-tab-panel`
  - TP-1.7.5 splitting a list when one item in the middle goes to another slot
  - TP-1.7.6 ~~the library's files bundled locally, never loaded from a network~~ Dropped by change 003: pages may load assets from the network, through `assets` and `trustedSources`.
- TP-1.8 Cost check: config defaults should cover about 90% of blocks, so slot hints stay rare. The legend has a token cap.

## Parser

### RF-51

Drop the `ac` cardinality check. Gherkin does not require one When or a Then. An `ac` block still fills a field from a bold Given, When, Then, And, or But label and renders those fields as a `<dl>` with `data-field`, in source order. A block with no When, no Then, or more than one When is not reported. Today RF-06 and RF-17 require one When and at least one Then. `bf export` writes the steps that are present.

### PAR-1 Extra requirement fields

A type's `fields` list can name labels besides `given`, `when`, `then`, `and`, and `but`. Each extra label fills a field the same way a Gherkin label does, renders as a `<dt>` with `data-field`, and is written by `bf export`. A Gherkin label left out of that list is not a field: it is not rendered as a `<dt>`, not exported, and not required. Today `src/document.ts` matches only those five words, and a type that has `fields` is still reported when it has no When or no Then.

### PAR-2 Spec Kit scenarios

Its template writes **Given**, **When**, and **Then** in one numbered line. RF-06 reads a label at the start of a list item, so the fields may not fill. Not tested yet (`SK-2`).

### PAR-3 Markdown with no node

Tables, images, blockquotes, and horizontal rules reach the page as text. A task checkbox reaches it as plain `[ ]` text. A component for them needs a parser node, or must read the raw text (`NEW-6`, `MD-9` to `MD-14`).

### PAR-4 Scenario name after change 002

After change `002-drop-ac-cardinality` is archived, rename the scenario «Missing When or Then is reported» to «Missing When or Then is not reported» in `openspec/specs/hints/spec.md`. Its THEN already says the shape is not reported. Change 002 could not rename it, because a MODIFIED requirement must keep every scenario name. See `design.md` K1 of change 002.

### PAR-5 Report hints in the old form

Change `004-themes` removed modifiers and `|event`. A hint that still holds one, such as `<!-- bf:req.must q5rt -->`, types nothing, so the block loses its type and id on the page. Its text stays.

- PAR-5.1 Under a heading, the report says that the heading has no `bf` hint, which is misleading. Above a paragraph, nothing is reported.
- PAR-5.2 Print one line that names the old hint and the part to remove, or read the type and id and ignore the rest.
- PAR-5.3 An unindented second line in a list item has no test (`src/markdown.ts`). Found by the slice 7 mutation audit.

## Review

### RVW-1 Review state

An approval, a pass or fail answer, and a reviewer note cannot be written to the source. Where they are stored is not decided (`REV-5`, `REV-6`).

## Product

### PRD-1 Rename to beautifact

Change the name of this project to beautifact.

### PRD-2 Is an SDD framework worth using

Open question, to reason later. Whether OpenSpec, Spec Kit, or any other spec-driven framework earns its keep, against keeping the behavior in `specs.md` and the tests. No v1 change. No decision yet. One candidate shape is the next item. If this answer is no, that shape drops.

### PRD-3 One file per block

A spec area is a folder of block files plus one index, not one `specs.md`. Not in v1. beautifact stays the parser ([product.md](.claude/rules/product.md)): no second command set, and no new hint syntax.

The file is one block a person reviews or an agent edits: a requirement, a scenario, a task, or a decision. Hints inside that file stay in it. A file for every hinted element is the wrong cut. A Given line would be a file, and the joiner would have to invent heading levels.

```text
specs/login/index.md    # ids in reading order, nothing else
specs/login/k7m2.md     # hint id is k7m2, same as the file name
specs/login/m4q1.md     # scenario, cites ^k7m2
```

`index.md` is the order. Random ids cannot be sorted by name, and a numeric prefix would rename files on every insert. A listed id with no file is reported. A block file the index omits is reported and left out of the page.

The hint stays where it is today: the first line under the heading. Joining files with a blank line between them needs no new hint rule.

Build joins the listed files into one page, `beautifact/docs/specs/login.html`, and one history version for the area. The block files stay the bytes the agent edits. Per-block history is git. Tool history stays the joined page. A write to `k7m2.md` rebuilds that area page. Building one block file still writes that file's own page, so one block can be previewed.

The file name is the id. The hint repeats it. A mismatch is reported and not rewritten. A new block is a new file, which `bf identify` may name. That replaces «Patch by ID» for this layout: the agent writes `k7m2.md` and does not rewrite the area. «Patch by ID» stays for a single-file spec.

Citations stay `^`, `~`, and `>`. Lint already resolves an id across watched files, so a scenario file can cite a requirement file with no new mark.

One page per file needs no parser change and makes the area unreadable, so the join is the part worth building. The hook change is the other part: today a write rebuilds that file alone.

## Build

### BLD-1 Build HTML pages in parallel

Build several pages at the same time when `bf build` gets more than one file. Today `src/build.ts` builds them one by one. A single file gains little.

- BLD-1.1 **Measure first:** time a build of many files, to see whether it is slow enough to matter.
- BLD-1.2 **Try first:** each file's build scans the watched files again. One shared scan may save more time than threads (several workers inside one program).
- BLD-1.3 **Can run in parallel:** reading the Markdown and creating the HTML.
- BLD-1.4 **Must stay in order:** choosing ids and saving `beautifact/ids.json`. Otherwise two files could get the same id.
- BLD-1.5 **Must not change:** the pages, ids, history, and order of messages in `beautifact/build.log`.

Not decided: whether to use threads, and how many files to build at once.

## History

### HIS-1 Redesign history to store fewer files

History must be redesigned so it stops storing so many files. Today each build adds a `vNNNN.md` and a `vNNNN.html` per source ([RF-19](specs.md#L115)).

**Proposal: one JSON file of changes**

- HIS-1.1 It holds an array of arrays. Each build adds one array of change objects.
- HIS-1.2 A change is `{ line: number, action: 'A' | 'M' | 'D', content: string }`. `A` is added, `M` is modified, `D` is deleted.
- HIS-1.3 `line` counts in the previous build's version.
- HIS-1.4 To rebuild a version, apply the arrays from index 0 up to that version.

**Alternative:** keep one numbered file per build, as today.

**Cache:** built files may also be cached in a gitignored folder. The beautifact project config turns this on or off.

Not decided, noted when this was added:

- HIS-1.5 Whether an `A` line goes before or after its `line` number.
- HIS-1.6 The [history version cap](#set-1-history-version-cap) would drop index 0, which every later version needs.

## Settings

### SET-1 History version cap

`bf build` appends `beautifact/history/<source>/vNNNN.md` and the matching `.html` with no cap ([RF-19](specs.md#L115)). The `v0001` numbering does not stop at `v9999`. Add a `history` number in `beautifact/config.json`: how many versions to keep per source. The next build drops the oldest above that number. The number is not chosen yet.

### SET-2 Safety checks can be turned off

`beautifact/config.json` names each safety check to turn off. A check that is not named stays on, so one switch does not turn the rest off.

- SET-2.1 A link or image target that starts with `//`, such as `[x](//host/path)` in A53, is written as an `href` or `src`. Today [RNF-04](specs.md#L145) leaves that Markdown as text and prints one warning that names `//host/path`.
- SET-2.2 A `javascript:` or `data:` link is written as an `href`. Today the label stays text and the page has no `href` for it.
- SET-2.3 A `diagram` block's SVG is written as live markup. Today [RF-09](specs.md#L98) writes it as escaped text, so a `<script>` element and an `onclick` attribute from the Markdown never run.

### SET-3 Remove the practice property

**Done in change `004-themes`, slice 7.**

Remove `practice` from `beautifact/config.json` and the behavior it turns on. A config that still has the key stays usable. The build ignores that key.

- SET-3.1 Drop the default list `must-task`, `task-done-when`, and `removed-reason` in `src/config.ts`.
- SET-3.2 Stop the three warnings in `src/practice.ts`. Today the page is still written, and the miss is copied to `beautifact/build.log`.
  - SET-3.2.1 `must-task`: a `req` with class `must` that no `steps` block cites.
  - SET-3.2.2 `task-done-when`: a `steps` block whose text has no "done when".
  - SET-3.2.3 `removed-reason`: a `req` under a heading that starts with `REMOVED`, whose text has no word "reason".
- SET-3.3 Stop the practice prompt. Today `bf hook` prints it, and the parent passes it to a subagent (`src/hook.ts`, `src/prompt.ts`).
- SET-3.4 Drop these three sentences from both `SKILL.md` files (`src/install-files.ts`). Cite every `.must` requirement from a task. Write "done when" on every task. Give a reason when a requirement is removed.
- SET-3.5 Keep the skill line for `bf watch add <glob>` when an approval file matches no watch pattern. That line is a separate rule in the same list.
- SET-3.6 This replaces [INS-7](#ins-7-practice-sentences-in-the-skill). Row REQ-8 in [UI-COMPONENTS-BACKLOG.md](UI-COMPONENTS-BACKLOG.md) is the card flag for the `must-task` gap, so that row goes with this removal.

### SET-4 Route property

A `route` property in `beautifact/config.json` makes the browser's address bar point to a page in a cleaner way. Today a page opens through its file path under `beautifact/`.

- SET-4.1 Not decided: the URL shape, and whether it needs a small local server or only a different file layout.

## Install

### INS-1 Theme descriptions in the skill file

`bf init` copies type names, variation names, and their descriptions from the theme into both `beautifact` `SKILL.md` files. Names must match `^[a-z][a-z0-9-]*$` since change `004-themes`. Hidden characters and line breaks are removed from a description, but its text and length are not limited, so a theme you did not write can give your agent instructions. Decide whether to cap the length. Also remove U+1BCA0–U+1BCA3 and U+FFF0–U+FFF8, and make the `beautifact-themes` skill say that a handler must check its `data-*` values. Found by the security audits of 001 slice 4 and 004 slice 7.

### INS-2 Hook command

- INS-2.1 Check whether `npx --no-install bf` runs a global `bf` when the project has none. If it does, point the hook at the project's own copy.

### INS-3 Safer writes

- INS-3.1 Write init targets so that a file swapped after the check cannot redirect the write.
  - INS-3.1.1 Since change `004-themes`, a missing target is created only if it still does not exist. On Windows that may still follow a dangling symlink, and a parent folder swapped for a link is followed on any system. Narrow the comment in `src/install-files.ts` too.
  - INS-3.1.2 Since change `006-skill-modules`, `bf init` also deletes the skills of a dropped agent. A parent folder swapped for a link after the check could redirect the delete to a `beautifact*/SKILL.md` outside the project.
- INS-3.2 Parse an edited settings file again before writing it.

### INS-4 Piped answers

- INS-4.1 Limit the size and the wait of the answers `bf init` reads from a pipe.

### INS-5 Junction test

- INS-5.1 Add a test where `.claude` is a Windows junction to a folder outside the project, and `bf init` leaves it unwritten.

### INS-6 Unreadable lock

- INS-6.1 A `beautifact/.lock` that cannot be read makes every `bf` command wait forever. Treat it like a lock that is not a regular file: run without a lock and print one warning.

### INS-7 Practice sentences in the skill

- INS-7.1 The generated skill lists all three practice sentence shapes even when `config.practice` turns a check off. Build the sentences from `config.practice`.
- INS-7.2 [SET-3](#set-3-remove-the-practice-property) removes `practice` and these sentences, so this item is dropped.

### INS-8 Standard blocks and keywords

The setup should indicate to the agent to use standard beautifact-friendly blocks and keywords.

### INS-9 Install helper for design systems

During install, the agent helps you add a design system.

- INS-9.1 It installs the library's files into the `beautifact/` folder when you want them local.
- INS-9.2 It adds the library's files to `assets` in `beautifact/config.json`.
- INS-9.3 It adds every origin the library loads from on its own, such as an icon or font library, to `trustedSources`.

### INS-10 Install a theme

A command and an agent wizard that install a theme. Installing a theme means taking a component library and porting it to beautifact as a theme in `beautifact/themes/<theme-name>/`: one folder per block type, one template file per variation.

- INS-10.1 The wizard asks for the theme name. With no name given, it uses the library's own name. When that folder already exists, it adds an incremental number, such as `webawesome-2`.
- INS-10.2 It writes a `default.html` and the variations for each block type, with descriptions that tell the agent where each one works best.
- INS-10.3 It may build on [INS-9](#ins-9-install-helper-for-design-systems) to add the library's files to `assets` and its origins to `trustedSources`.

### INS-11 Skills from before the agent choice

- INS-11.1 A project installed before change `006-skill-modules` has no saved `agents`. There, `bf init --agents codex` leaves the old skills under `.claude/skills/` and `.cursor/skills/` in place and says nothing about them.

### INS-12 Read block limits

- INS-12.1 `bf guard` compares paths as text. A symlink, junction, short name, or `\\?\` path can reach `beautifact/` and be allowed. The block only saves tokens.
- INS-12.2 The OpenCode `allow` rule for `beautifact/themes/*` goes last. It also overrides your own broader `deny` or `ask` rule for that folder.

## Assets

### AST-1 Trusted sources filter reads every URL attribute

- AST-1.1 The build-time `trustedSources` filter reads only the `src` or `href` of an asset entry. Change 003 `design.md` Security records this limit.
- AST-1.2 Other URL attributes, such as `imagesrcset` on a `<link>`, are written without a check. The Content-Security-Policy still blocks an untrusted origin in the browser.
- AST-1.3 Check every URL attribute of the entry against the list, and skip the entry with one warning line when one is untrusted.

### AST-2 Policy limits where page data goes

- AST-2.1 A restrictive `trustedSources` policy holds only `default-src`. It limits where files load from, not where page data can be sent. Change 003 `design.md` Security records this limit.
- AST-2.2 A live SVG or a configured asset can post a form to any origin, or add a `<base>` that points at any origin.
- AST-2.3 Add `base-uri 'self'; form-action 'self'` to the policy. Neither breaks live SVG, Mermaid, or a module script.
- AST-2.4 Change 003, slice 2, locked six tests that pin a policy with exactly one directive: T6.1, T6.2, T6.4, T6.5, T6.6, and T8.7. The change that adds the directives must update them.
- AST-2.5 No Content-Security-Policy directive limits navigation, so script in a page can still move it to any origin.

## Themes

### THM-1 CSS context validation in theme templates

- THM-1.1 HTML escaping inside `<style>` elements and `style` attributes leaves CSS syntax (`;`, `{`, `}`, `url(...)`) intact.
- THM-1.2 Untrusted hint values interpolated directly into CSS can inject CSS rules or external URLs when `trustedSources` is `["*"]`.
- THM-1.3 Consider adding strict CSS-token validation or escaping for style contexts, while guiding themes toward `data-*` attributes and static CSS selectors.

### THM-2 Cap rendered page output size

- THM-2.1 Caching limits rendering work so each block renders at most once per page, but it does not cap output size.
- THM-2.2 A custom theme that repeats nested content (such as both `{{body}}` and `{{item}}`, or `{{body}}` inside `{{#each items}}`) multiplies page HTML across deeply nested lists (up to 32 levels) and unbounded closed ranges, and can exhaust memory before the per-file error handler catches it.
- THM-2.3 (Higher priority with closed ranges.) Add a per-page rendered-character cap that stops rendering and reports one `E-` line when exceeded.

### THM-3 Default `ac` and `steps` templates omit non-list content

**Done in change `004-themes`, slice 7:** both templates write the heading and `{{rest}}`.

- THM-3.1 `themes/default/ac/default.html` and `themes/default/steps/default.html` loop over the first top-level list only.
- THM-3.2 Headings (such as `#### Scenario:` or `### Tasks`), paragraphs, a second list, and hinted blocks outside that first list are omitted from the rendered page with no report line.
- THM-3.3 Decide whether to render `{{title}}` and extra content in those default templates (updating any pinned default-theme tests in the same change).

### THM-4 Reject a literal `:` after a URL-start placeholder

- THM-4.1 The URL attribute guard checks each placeholder on its own before the first literal text, so a literal `:` immediately after a URL-start placeholder slips past it.
- THM-4.2 With `<a href="{{slot.scheme}}://{{slot.host}}">`, values like `javascript` and `%0aalert(1)` pass individually and render `href="javascript://%0aalert(1)"`, which runs on click. Variables and items share this gap.
- THM-4.3 In a URL attribute, report a template error when a literal `:` follows a placeholder with no literal `/`, `?`, or `#` between them, and document it beside `decisions/themes.md` D14.

### THM-5 Add `fast-check` template security fuzzing

- THM-5.1 Manual audit rounds catch one malformed HTML tag quirk at a time in the template scanner (`src/template.ts`).
- THM-5.2 Add a `fast-check` property test that generates randomized tag, condition, quote, whitespace, and placeholder templates and asserts that untrusted values never create extra attributes, disallowed URL schemes, `on*`/`srcdoc` attributes, or extra elements.
- THM-5.3 Optionally pair the fuzzer with a dev-only HTML5 parser oracle (such as `parse5` in `devDependencies`) to check browser parsing parity in one run.

### THM-6 Reconsider a spec-compliant HTML5 parser for templates

- THM-6.1 `src/template.ts` uses a zero-dependency allow-list tag scanner to match `.claude/rules/architecture.md`, which keeps runtime dependencies at zero.
- THM-6.2 Reconsider replacing that scanner with a spec-compliant runtime HTML5 parser (such as `parse5`) in a later change if runtime dependencies are opened up.

### THM-7 Cap or flatten deeply nested closing-hint rendering

- THM-7.1 Each nesting level joins its children's full HTML into a new string (`src/render.ts`, `src/template.ts`), so CPU time grows with depth × page size when a level has more than one part (as the default `req` and `sec` templates do).
- THM-7.2 Retained memory stays linear after the Slice 5 cache eviction fix, but a hostile source near the 5 MB cap with over 100,000 closed ranges can slow `bf build` locally because closed ranges nest to any depth without a depth cap.
- THM-7.3 Collect output parts into one shared array, or add a named closing-hint nesting depth cap (above the 1,000 levels tested) that reports one line when exceeded.

### THM-8 Put the build's head items before an early shell script

- THM-8.1 In a `theme.html` with a `<script>` before its `<head>`, or before `<body>` when it has no `<head>`, that script runs before the event script and the Content-Security-Policy.
- THM-8.2 Such a script fails if it calls `beautifact.on` straight away. Adding a `<head>` around it fixes the theme.
- THM-8.3 Move the insert point (`shellInsert` in `src/render.ts`) before the first element that a browser places in the head.

### THM-9 Limit handler names that come from hints

- THM-9.1 With `on:click="{{$action}}"`, the Markdown can choose any handler registered on the page, including one meant for another block.
- THM-9.2 Only templates that put a placeholder in a handler name are affected, and the Markdown cannot add code.
- THM-9.3 Consider an allowed-handlers list per template, and advise fixed handler names in the themes skill.

## Local server

### SRV-1 Script in a served page can read the other files

- SRV-1.1 Under `bf serve`, every file shares one address, such as `http://127.0.0.1:9562`. Script in one page can read the other pages, the history, and the config.
- SRV-1.2 A page gets a policy only when `trustedSources` lists specific origins. That policy always allows the page's own address, so it does not stop these reads.
- SRV-1.3 The policy blocks a `fetch` to an origin outside the list. A form (AST-2.3) or a move to another page (AST-2.5) can still carry the data out.
- SRV-1.4 Change 004 accepts this limit. Its advice is to set `trustedSources`, and to serve only pages whose diagrams, theme, and libraries you trust.
- SRV-1.5 A `sandbox` policy would isolate each page, but it breaks module scripts, which are the reason for `bf serve`.

### SRV-2 Other users of the computer can reach the server

- SRV-2.1 `bf serve` listens on `127.0.0.1`, which every user and program on the same computer can reach while it runs.
- SRV-2.2 They can read `beautifact/` that way, even when its file permissions deny them. Change 004 accepts this limit.

### SRV-3 Harden the server

The security audit of change 004 found no exploit in these points:

- SRV-3.1 A file swapped for a symlink between the check and the read is served. Open the file once, and compare its real path with `beautifact/`.
- SRV-3.2 `linkedPart` in `src/files.ts` reads every `lstat` error as "no symlink", and does not see a Windows folder mounted by volume id.
- SRV-3.3 Each `GET` reads the whole file into memory, with no size cap and no connection limit.
- SRV-3.4 A website can embed a served file, and so learn whether a path exists. It cannot read a page's text. Send `Cross-Origin-Resource-Policy: same-origin` and `X-Content-Type-Options: nosniff`.
- SRV-3.5 An error after the headers were sent would stop the server. No request reaches that today, but streaming would.

## Editing

### EDT-1 Patch by ID

The AI edits one block by its ID instead of rewriting the Markdown file. Estimate: −58% tokens per one-block edit. After v1.

## TDD engine

### ENG-1 Coverage for rewritten legacy tests

- ENG-1.1 A change can rewrite a locked test from an archived change, such as T4.6 from change 001 in change 003. Its entry stays in the archived plan.
- ENG-1.2 The coverage check reads only the current slice's plan, so it never checks the scenario name of that entry.
- ENG-1.3 Let the coverage check read rewritten legacy entries, and map a legacy id to a renamed scenario. Change 003 `design.md` D11 lists the first case.

## Rules

### RUL-1 Third approved script path in `security.md`

- RUL-1.1 `.claude/rules/security.md` approves two ways for script to reach a page: a diagram SVG and config assets.
- RUL-1.2 Change 003 approves a third: a config type or child tag of `script` or `style`. Its body is the block's rendered Markdown, which runs as script or CSS.
- RUL-1.3 Add that path to the «Untrusted content» line of `security.md` as approved (change 003, D1). Until then, change 003 `design.md` Security records it.
- RUL-1.4 A spec-fix step may edit only planning text, so it could not make this edit.

## Acceptance kit

### KIT-1 Fix arrow in the terminal

`acceptance/slice-02-kit/make-kit.mjs` prints each command's stdout with `cat -v`. That spells `→` as `M-bM-^FM-^R`, so A31 shows `fixed: k7m2 k7m2M-bM-^FM-^Rm1y0` where the line is `fixed: k7m2 k7m2→m1y0`. Print `→` as itself. When the terminal cannot show `→`, print `->`, so A31 reads `fixed: k7m2 k7m2->m1y0`. A69–A72 still check escape bytes, a newline in a file name, and U+202E, and those steps pipe the log through `cat -v` on their own.
