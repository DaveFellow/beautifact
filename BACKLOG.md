# Backlog

Not in v1. Moved from `specs.md`. UI items are in `UI-BACKLOG.md`. Decided behavior stays in `specs.md`. The component list stays in `UI-COMPONENTS-BACKLOG.md`.

## What to check

- Not decided: whether an SDD framework is worth using, a `history` cap in `beautyfact/config.json`, and the format of the history redesign (fewer files). A one-file-per-block layout is sketched under the first.
- RF-51 drops the rule that an `ac` block needs one When and at least one Then.
- A type can add field labels beside Given, When, Then, And, and But, and can leave any of those five out.
- The kit terminal prints the fix arrow as `→`, or `->` when `→` cannot be shown. A69–A72 keep the caret form.
- A named check in `beautyfact/config.json` can be turned off. Unnamed checks stay as they are in v1.
- **Top priority:** full web components config support, even if it means redesigning the config, the hint grammar, or the renderer.

## Top priority

### Full web components config support

`beautyfact/config.json` must support any third-party web component library (for example Web Awesome), with no library built into the tool. Redesign the config, the hint grammar, or the renderer if needed. This is the next change after `001-beautyfact-v1` is archived.

**First step for the agent:** before proposing anything, report to the user:

- **What works today** toward this goal, with file and line references.
- **What is missing** to make it possible, and what each gap blocks.
- **What must be redesigned** rather than extended, and why.

Then plan the change with the user.

**Known so far (2026-12-12), to verify, not to trust:**

- A type's `tag` can be any custom element, such as `wa-card` (`src/config.ts`, `TAG`).
- Modifiers become classes only. There is no `slot` attribute and no other attribute (`src/render.ts`, `renderBlock`).
- Content lands in source order. Nothing places a heading, paragraph, or list item in a named slot.
- Likely needs:
  - slots, with config defaults plus a hint for exceptions (`>` is taken by «builds» citations)
  - fixed attributes from modifiers, such as `variant="danger"`
  - attributes filled from the block's own text, such as `label` on a checkbox
  - item tags, so each list item becomes one component, with pairs such as `wa-tab` plus `wa-tab-panel`
  - splitting a list when one item in the middle goes to another slot
  - the library's files bundled locally, never loaded from a network (a new dependency: ask first)
- Cost check: config defaults should cover about 90% of blocks, so slot hints stay rare. The legend has a token cap.

## Parser

### RF-51

Drop the `ac` cardinality check. Gherkin does not require one When or a Then. An `ac` block still fills a field from a bold Given, When, Then, And, or But label and renders those fields as a `<dl>` with `data-field`, in source order. A block with no When, no Then, or more than one When is not reported. Today RF-06 and RF-17 require one When and at least one Then. `bf export` writes the steps that are present.

### Extra requirement fields

A type's `fields` list can name labels besides `given`, `when`, `then`, `and`, and `but`. Each extra label fills a field the same way a Gherkin label does, renders as a `<dt>` with `data-field`, and is written by `bf export`. A Gherkin label left out of that list is not a field: it is not rendered as a `<dt>`, not exported, and not required. Today `src/document.ts` matches only those five words, and a type that has `fields` is still reported when it has no When or no Then.

### Spec Kit scenarios

Its template writes **Given**, **When**, and **Then** in one numbered line. RF-06 reads a label at the start of a list item, so the fields may not fill. Not tested yet (`SK-2`).

### Markdown with no node

Tables, images, blockquotes, and horizontal rules reach the page as text. A task checkbox reaches it as plain `[ ]` text. A component for them needs a parser node, or must read the raw text (`NEW-6`, `MD-9` to `MD-14`).

## Review

### Review state

An approval, a pass or fail answer, and a reviewer note cannot be written to the source. Where they are stored is not decided (`REV-5`, `REV-6`).

## Product

### Rename to beautifact

Change the name of this project to beautifact.

### Is an SDD framework worth using

Open question, to reason later. Whether OpenSpec, Spec Kit, or any other spec-driven framework earns its keep, against keeping the behavior in `specs.md` and the tests. No v1 change. No decision yet. One candidate shape is the next item. If this answer is no, that shape drops.

### One file per block

A spec area is a folder of block files plus one index, not one `specs.md`. Not in v1. beautyfact stays the parser ([product.md](.claude/rules/product.md)): no second command set, and no new hint syntax.

The file is one block a person reviews or an agent edits: a requirement, a scenario, a task, or a decision. Hints inside that file stay in it. A file for every hinted element is the wrong cut. A Given line would be a file, and the joiner would have to invent heading levels.

```text
specs/login/index.md    # ids in reading order, nothing else
specs/login/k7m2.md     # hint id is k7m2, same as the file name
specs/login/m4q1.md     # scenario, cites ^k7m2
```

`index.md` is the order. Random ids cannot be sorted by name, and a numeric prefix would rename files on every insert. A listed id with no file is reported. A block file the index omits is reported and left out of the page.

The hint stays where it is today: the first line under the heading. Joining files with a blank line between them needs no new hint rule.

Build joins the listed files into one page, `beautyfact/docs/specs/login.html`, and one history version for the area. The block files stay the bytes the agent edits. Per-block history is git. Tool history stays the joined page. A write to `k7m2.md` rebuilds that area page. Building one block file still writes that file's own page, so one block can be previewed.

The file name is the id. The hint repeats it. A mismatch is reported and not rewritten. A new block is a new file, which `bf identify` may name. That replaces «Patch by ID» for this layout: the agent writes `k7m2.md` and does not rewrite the area. «Patch by ID» stays for a single-file spec.

Citations stay `^`, `~`, and `>`. Lint already resolves an id across watched files, so a scenario file can cite a requirement file with no new mark.

One page per file needs no parser change and makes the area unreadable, so the join is the part worth building. The hook change is the other part: today a write rebuilds that file alone.

## Build

### Build HTML pages in parallel

Build several pages at the same time when `bf build` gets more than one file. Today `src/build.ts` builds them one by one. A single file gains little.

- **Measure first:** time a build of many files, to see whether it is slow enough to matter.
- **Try first:** each file's build scans the watched files again. One shared scan may save more time than threads (several workers inside one program).
- **Can run in parallel:** reading the Markdown and creating the HTML.
- **Must stay in order:** choosing ids and saving `beautyfact/ids.json`. Otherwise two files could get the same id.
- **Must not change:** the pages, ids, history, and order of messages in `beautyfact/build.log`.

Not decided: whether to use threads, and how many files to build at once.

## History

### Redesign history to store fewer files

History must be redesigned so it stops storing so many files. Today each build adds a `vNNNN.md` and a `vNNNN.html` per source ([RF-19](specs.md#L115)).

**Proposal: one JSON file of changes**

- It holds an array of arrays. Each build adds one array of change objects.
- A change is `{ line: number, action: 'A' | 'M' | 'D', content: string }`. `A` is added, `M` is modified, `D` is deleted.
- `line` counts in the previous build's version.
- To rebuild a version, apply the arrays from index 0 up to that version.

**Alternative:** keep one numbered file per build, as today.

**Cache:** built files may also be cached in a gitignored folder. The beautyfact project config turns this on or off.

Not decided, noted when this was added:

- Whether an `A` line goes before or after its `line` number.
- The [history version cap](#history-version-cap) would drop index 0, which every later version needs.

## Settings

### History version cap

`bf build` appends `beautyfact/history/<source>/vNNNN.md` and the matching `.html` with no cap ([RF-19](specs.md#L115)). The `v0001` numbering does not stop at `v9999`. Add a `history` number in `beautyfact/config.json`: how many versions to keep per source. The next build drops the oldest above that number. The number is not chosen yet.

### Safety checks can be turned off

`beautyfact/config.json` names each safety check to turn off. A check that is not named stays on, so one switch does not turn the rest off.

- A link or image target that starts with `//`, such as `[x](//host/path)` in A53, is written as an `href` or `src`. Today [RNF-04](specs.md#L145) leaves that Markdown as text and prints one warning that names `//host/path`.
- A `javascript:` or `data:` link is written as an `href`. Today the label stays text and the page has no `href` for it.
- A `diagram` block's SVG is written as live markup. Today [RF-09](specs.md#L98) writes it as escaped text, so a `<script>` element and an `onclick` attribute from the Markdown never run.

## Install

### Name shape in the skill file

`bf init` copies type, mod, variant, and field names from `beautyfact/config.json` into both `SKILL.md` files. Hidden characters are removed, but ordinary text is not limited to a name's shape. Leave out a name that does not match the hint grammar. Found by the slice 4 security audit; it gives no more power than editing `CLAUDE.md`.

### Hook command

- Check whether `npx --no-install bf` runs a global `bf` when the project has none. If it does, point the hook at the project's own copy.

### Safer writes

- Write init targets so that a file swapped after the check cannot redirect the write.
- Parse an edited settings file again before writing it.

### Piped answers

- Limit the size and the wait of the answers `bf init` reads from a pipe.

### Junction test

- Add a test where `.claude` is a Windows junction to a folder outside the project, and `bf init` leaves it unwritten.

### Unreadable lock

- A `beautyfact/.lock` that cannot be read makes every `bf` command wait forever. Treat it like a lock that is not a regular file: run without a lock and print one warning.

### Practice sentences in the skill

- The generated skill lists all three practice sentence shapes even when `config.practice` turns a check off. Build the sentences from `config.practice`.

### Standard blocks and keywords

The setup should indicate to the agent to use standard beautyfact-friendly blocks and keywords.

## Editing

### Patch by ID

The AI edits one block by its ID instead of rewriting the Markdown file. Estimate: −58% tokens per one-block edit. After v1.

## Acceptance kit

### Fix arrow in the terminal

`acceptance/slice-02-kit/make-kit.mjs` prints each command's stdout with `cat -v`. That spells `→` as `M-bM-^FM-^R`, so A31 shows `fixed: k7m2 k7m2M-bM-^FM-^Rm1y0` where the line is `fixed: k7m2 k7m2→m1y0`. Print `→` as itself. When the terminal cannot show `→`, print `->`, so A31 reads `fixed: k7m2 k7m2->m1y0`. A69–A72 still check escape bytes, a newline in a file name, and U+202E, and those steps pipe the log through `cat -v` on their own.
