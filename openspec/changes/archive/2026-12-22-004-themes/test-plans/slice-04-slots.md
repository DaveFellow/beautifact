# Test plan · Slice 4 - Slots

AI-only. The user does not read this file.

Unless an entry says otherwise: the project has a theme, the parent block is a `req` hint with id `k5my` as the first line under a heading, and the build exits 0.

## Slot hint

- T1.1 [logic] «Slot-only hint»
  - Input: Inside `k5my`, `<!-- bf:#priority -->` above `Priority: must`; the template writes `{{slot.priority}}` in a `span` and `{{body}}` in a `div`.
  - Expect: The paragraph is only in the `span`, with no `data-type` element around it. No report line at all, so no missing or unknown type.

- T1.2 [logic] «Slot-only hint»
  - Input: Inside `k5my`, a deeper heading `Notes` has `<!-- bf:#notes -->` as its first line, then a paragraph and `<!-- bf:note -->` above another paragraph.
  - Expect: The heading, the paragraph, and the note (through its own template) are all in slot `notes`, not in `{{body}}`. No missing hint is reported for `Notes`.

- T1.3 [logic] «Slot-only hint»
  - Input: `k5my` holds a deeper heading typed `<!-- bf:note n1a2 -->`, whose section holds `<!-- bf:#priority -->` above a paragraph. Both templates write `{{slot.priority}}`.
  - Expect: The paragraph is in the slot of `n1a2`, the nearest block. The slot `priority` of `k5my` itself is empty.

- T1.4 [logic] «Slot-only hint»
  - Input: Inside `k5my`, three typed hints on paragraphs: `<!-- bf:note #Bad n1a2 -->`, `<!-- bf:note #1x n2b3 -->`, and `<!-- bf:note # n3c4 -->`.
  - Expect: One `W-` line each names `#Bad`, `#1x`, and `#`. All three notes keep their type and id, and render in `{{body}}`.

- T1.5 [logic] «Slot-only hint»
  - Input: Inside `k5my`, `<!-- bf:#__proto__ -->` above the paragraph `Kept text`.
  - Expect: One `W-` line names `#__proto__`. `Kept text` renders once, in `{{body}}`, and no `E-` line is printed.

- T1.6 [logic] «Slot-only hint»
  - Input: `bf identify` on a source where `k5my` holds `<!-- bf:#priority -->` and `<!-- bf:note #priority -->`, each above a paragraph.
  - Expect: The slot-only hint line is byte-identical. The note hint keeps `#priority` and gains one id. Every other line is unchanged.

- T1.7 [logic] «Typed block in a slot»
  - Input: Inside `k5my`, `<!-- bf:note $tone:red #priority n1a2 -->` above a paragraph; the `note` template is an `aside` with `class="{{$tone}}"`.
  - Expect: `<aside>` with `id="n1a2"`, `data-type="note"`, `class="red"`, and no `data-route` is inside the slot `priority` of `k5my`, and not in `{{body}}`.

- T1.8 [logic] «Slot with no block around it»
  - Input: No headings: paragraph `Before`, `<!-- bf:#priority -->` above `Priority: must`, then paragraph `After`.
  - Expect: Exactly one `W-` line names `priority`, and no missing type is reported. The page shows `Before`, `Priority: must`, `After` once each, in that order.

- T1.9 [logic] «Slot with no block around it»
  - Input: Top-level `<!-- bf:note #priority n1a2 -->` above a paragraph, with no hinted block around it.
  - Expect: Exactly one `W-` line names `priority`. The note renders in place through its own template, with `id="n1a2"` and `data-route="n1a2"`.

- T1.10 [logic] «Slot with no block around it»
  - Input: Build 1: a `theme.html` with `<title>{{page.title}}</title>` and `{{page.content}}`, and a source of `# Notes` / `<!-- bf:#notes #Bad $:x -->` / `Loose text.` with no hinted block. Build 2: inside block `k5my`, `<!-- bf:#priority $:y -->` above a paragraph.
  - Expect: Build 1 prints exactly three `W-` lines: one names `#Bad`, one names `$:x`, and one says `notes` has no block around it. The heading and `Loose text.` render once each, and `<title>` is `Notes`. Build 2 prints one `W-` line naming `$:y`, and the paragraph is in slot `priority`.

- T1.11 [logic] «Slot-only hint»
  - Input: Two `req` blocks whose template writes `{{slot.priority}}` and `{{body}}`. Block `k5my`: `Intro.`, then `<!-- bf:#priority -->` directly above `#### Sub`, then `Sub text.`. Block `m2n3`: `Intro.`, then `<!-- bf:#priority -->` directly above `<!-- bf:note n1a2 -->`, then `A note.`.
  - Expect: In `k5my`, slot `priority` is empty, `Sub` is in `{{body}}`, and one `E-` line reports that `Sub` has no hint. In `m2n3`, one `<aside id="n1a2" data-type="note">` holds `A note.`, and `A note.` appears once. Do not assert whether the note is in the slot or in the body, because Slice 5 may settle that.

## Template slots

- T2.1 [logic] «Content moves to the slot»
  - Input: A `req/card` block has a plain paragraph and `<!-- bf:#priority -->` above `Priority: must`; the template has `<span slot="footer">{{slot.priority}}</span>` and `{{body}}`.
  - Expect: `<p>Priority: must</p>` is inside the `span` with `slot="footer"` and appears once in the page. `{{body}}` holds only the plain paragraph. No warnings.

- T2.2 [logic] «Content moves to the slot»
  - Input: A template has `{{#if slot.priority}}`, `{{:else}}`, `{{#if !slot.priority}}`, `{{#if body}}`, and `{{slot.priority}}`. Block 1's only content goes to `#priority`; block 2 sends nothing there.
  - Expect: Block 1 writes the true branch only, and its `{{#if body}}` is false. Block 2 writes the else and negated branches, and an empty slot. No warnings.

- T2.3 [logic] «Content moves to the slot»
  - Input: `<!-- bf:#extra -->` above the list `- slotted`, then an unhinted list `- kept`; the template writes `{{slot.extra}}` and loops over `items`.
  - Expect: `slotted` is in the slot only. The loop runs once, for `kept`.

- T2.4 [security] «Content moves to the slot»
  - Input: Slot content ``run `bf` & "x" onclick="evil()" <script>alert(1)</script>``; the template writes `{{slot.priority}}` between tags and in `data-text="…"`.
  - Expect: Between tags, `bf` is a `code` element and the script is escaped text. Decoded `data-text` is the plain text with no `code` tags. No live `script` or `onclick` attribute.

- T2.5 [security] «Content moves to the slot»
  - Input: Two blocks use `<a href="{{slot.link}}">`; one sends the paragraph `javascript:alert(1)` to `#link`, the other sends `https://ok.example/spec`.
  - Expect: The first link has `href=""`. The second has `href="https://ok.example/spec"`.

- T2.6 [security] «Content moves to the slot»
  - Input: A template has `{{#if slot.constructor}}yes{{:else}}no{{/if}}` and `{{slot.constructor}}`. Block 1 sends nothing; block 2 sends `Built` to `#constructor`.
  - Expect: Block 1 writes `no` and an empty slot, with no `function` or `native code` text. Block 2 writes `yes` and `Built` in the slot. No warnings.

- T2.7 [logic] «Content moves to the slot»
  - Input: Valid `req/default.html`, plus variations with a fault on line 2: `{{slot.Bad}}` between tags, `{{slot.}}` between tags, and `<i class={{slot.priority}}>`. One block uses each.
  - Expect: Exactly one `E-` line per file names it and line 2. All three blocks render through `req/default.html`.

- T2.8 [logic] «Two parts keep their order»
  - Input: `<!-- bf:#priority -->` above `First`, an unhinted paragraph `Middle`, a `<!-- bf:note #priority -->` above `Second`, and `<!-- bf:#priority -->` above `Third`.
  - Expect: The slot holds `First`, the note with `Second`, and `Third`, in that order. `{{body}}` holds only `Middle`.

- T2.9 [logic] «Template without that slot»
  - Input: Paragraph `Before`, then `<!-- bf:#notes -->` above `One`, `<!-- bf:#notes -->` above `Two`, then `After`; the template has `{{body}}` and no `{{slot.notes}}`.
  - Expect: `{{body}}` holds `Before`, `One`, `Two`, `After` in that order. Exactly one `W-` line names `notes`.

- T2.10 [logic] «Template without that slot»
  - Input: A block sends a paragraph to `#constructor`; its template has `{{body}}` and no slot placeholder.
  - Expect: The paragraph stays in `{{body}}`, and exactly one `W-` line names `constructor`.

- T2.11 [logic] «Template without that slot»
  - Input: A block sends a paragraph to `#notes`; its template has `{{#if slot.notes}}<hr>{{/if}}` and `{{body}}`, but never writes `{{slot.notes}}`.
  - Expect: The paragraph stays in `{{body}}`, and exactly one `W-` line names `notes`. Do not assert the `hr`.

- T2.12 [logic] «Template without that slot»
  - Input: `req/default.html` holds `{{slot.notes}}` and an unclosed `{{#if title}}`; a `req` block sends a paragraph to `#notes`.
  - Expect: The block is the plain `div` fallback and holds the paragraph once. One `E-` line names `req/default.html`. Do not assert whether a slot warning is printed.

- T2.13 [e2e] «Content moves to the slot»
  - Input: `bf build docs/spec.md` through `buildBfCommand()`: a `req/card` block sends `Priority: must` to `#priority`, a typed note to `#priority`, and a paragraph to `#notes`, which the template lacks.
  - Expect: Exit code 0, stderr empty, source bytes unchanged. The `span` with `slot="footer"` holds the paragraph then the note, `{{body}}` holds the `#notes` paragraph, and stdout has one `W-` line naming `notes`.

- T2.14 [logic] «Template without that slot»
  - Input: `req/default.html` is `<bf-req><div class="body">{{body}}</div></bf-req>` and `note/default.html` is `<aside>{{body}}</aside>`. Neither writes a slot. Under `### Card` / `<!-- bf:req k5my -->`: `<!-- bf:note #aaa -->` above a paragraph; a list item `- <!-- bf:#bbb -->` with an indented paragraph below it; then `#### Part` / `<!-- bf:#ccc -->` with a paragraph, then `<!-- bf:#ddd -->` above another paragraph. Next, a `##` heading with no hint, then a standalone `<!-- bf:note n1a2 -->` above the list item `- <!-- bf:#eee -->` with an indented paragraph.
  - Expect: Exactly one `W-` line for each of `aaa`, `bbb`, `ccc`, `ddd`, and `eee`. Every paragraph renders once, inside its own block.

- T2.15 [logic] «Content moves to the slot»
  - Input: A template with `{{slot.extra}}`, `{{#each items}}<span class="item">{{item.body}}</span>{{/each}}`, and `{{#if body}}<div class="has-body">{{body}}</div>{{/if}}`. Block 1: a list with `- <!-- bf:#extra -->` plus an indented `Gone.`, then `- kept`. Block 2: a list whose only item is `- <!-- bf:#extra -->` plus an indented `All gone.`. Block 3: the list `- a`, a bare `-`, `- b`.
  - Expect: Block 1 has `Gone.` in the slot, one `li` in the body, and one `.item` with `kept`. Block 2 has `All gone.` in the slot, no `.has-body`, no `ul`, and no `.item`. Block 3 keeps three `li` elements, the middle one empty.

- T2.16 [security] «Content moves to the slot»
  - Input: `req` and `diagram` templates that both write `<div class="art">{{slot.art}}</div>{{body}}`. Each block has `<!-- bf:#art -->` above `<svg onclick="go()"></svg>`.
  - Expect: The `req` slot has no `svg` element and holds the SVG source as escaped text in `<pre class="html">`. The `diagram` slot holds one live `svg` element.

## Template guard gaps (from mutation audit)

- T3.1 [security] «Variable between tags is escaped»
  - Input: Hint variables `$a:x $b:script`. Valid `ok.html`: `<bf-ok><!doctype html><p>{{$a}}<{{$b}}></p><p>1 < 2</p><div><STYLE>a < b c<=d e<0 f<9</STYLE></div>{{body}}</bf-ok>`. Three broken files, each with the style on line 2 of its root: `<style>a<{{$b}}</style>`, `<style>a<:b</style>`, and `<style>a<.b</style>`. One broken `text.html`: an empty line 1, then `< plain` on line 2.
  - Expect: `ok.html` renders `<!doctype html>` once and unchanged inside `<bf-ok>`, `<p>x&lt;script></p>`, `<p>1 &lt; 2</p>`, and the raw style text `a < b c<=d e<0 f<9`. It creates no `script` element from `$b`. Each broken style file gives one `E-` line at line 2, `text.html` gives one at line 2, and all four blocks use `default.html`.

- T3.2 [security] «Unquoted placeholder is an error»
  - Input: One variation per tag, each on line 2 inside a root element: `<i class=a{{$x}}>t</i>`, `<i class=a"b>t</i>`, `<i class=a'b>t</i>`, `<i title==a>t</i>`, `<i title={a}>t</i>`, `<i title=/>t</i>`. Two more files end inside a value on line 1, with no final newline: `<bf-x title="a` and `<bf-x title=a`.
  - Expect: Exactly one `E-` line per file, at line 2 for the first six and line 1 for the last two. Every block uses `default.html`, and the build finishes.

- T3.3 [logic] «Variable and default»
  - Input: `<bf-req><i class=plain data-e=/x data-c = "d" data-f="{{$tone = neutral}}"data-g="g" title=b>t</i>{{body}}</bf-req>`, with no `$tone` in the hint.
  - Expect: No `E-` line. The `i` element has `class="plain"`, `data-e="/x"`, `data-c="d"`, `data-f="neutral"`, `data-g="g"`, `title="b"`, and the text `t`.

- T3.4 [logic] «Literal braces»
  - Input: `<bf-req title="\{{ count }} left">{{body}}</bf-req>`
  - Expect: No `E-` line, and the root has `title="{{ count }} left"`.

- T3.5 [logic] «Title and body»
  - Input: `<bf-req><bf-icon name="x"/><b>after</b><br/>{{body}}</bf-req>`
  - Expect: No `E-` line. The page holds `<bf-icon name="x"/><b>after</b><br/>` (self-closing element with no children, `b` as a direct sibling of `bf-icon`, `<br>` as a sibling, and no stray `>` text).

- T3.6 [security] «Unquoted placeholder is an error»
  - Input: One variation per tag, each on line 2 inside a root element: `<i a{{#if $x}}b{{/if}}>t</i>`, `<i{{#if $x}} a{{/if}}>t</i>`, `<i {{#if $x}}a{{/if}}b>t</i>`, `<i {{#if $x}}a {{:else}}b{{/if}}c>t</i>`, `<i {{#if $x}}a{{:else}}b {{/if}}c>t</i>`.
  - Expect: Exactly one `E-` line per file at line 2, and every block uses `default.html`.

- T3.7 [logic] «Boolean attribute»
  - Input: `<bf-req><i {{#if $x}}{{:else}}off{{/if}}>1</i><i {{#if $x}}a{{ :else }}b{{ /if }}>2</i><i {{#if $x}}a {{:else}}b {{/if}}c>3</i><i {{#if $x}}a {{/if}}c>4</i>{{body}}</bf-req>`, rendered by one hint with `$x` and one without.
  - Expect: No `E-` line. With `$x`, the four `i` elements have these attributes: none; `a`; `a` and `c`; `a` and `c`. Without `$x`: `off`; `b`; `b` and `c`; `c`.

- T3.8 [security] «Broken variation falls back»
  - Input: One variation each. On line 2 inside a root element: `<i {{#if $x}}title="a{{:else}}"{{/if}}>t</i>`, `<i title="{{#if $x}}a" {{/if}}>t</i>`, and `<i {{/if}}>t</i>`. `multiline.html`: `<bf-m>`, `<i`, `title={{$x}}>t</i>`, `</bf-m>`, one per line. `open.html`: `<bf-o>`, then `<i a`, then a final newline and nothing else.
  - Expect: Exactly one `E-` line per file: line 2 for the first three, line 3 for `multiline.html`, and line 2 for `open.html`. Every block uses `default.html`.

## Assumptions

- [hints] «Bad slot token»: a token that starts with `#` and does not match `^#[a-z][a-z0-9-]*$` prints one `W-` line naming the token, and the rest of the hint is still read — matches the bad variable token rule. Change it in the hint reader in `src/hint.ts`. Other options: drop the whole hint (loses the type and id over one typo).
- [hints] «Hint with only a bad slot token»: it types nothing, prints only the bad token warning, and its content renders where it stands — the token warning already names the mistake. Change it in the hint reader in `src/hint.ts`. Other options: also report an unknown type (two lines for one mistake).
- [hints] «Slot-only hints in `bf identify`»: `bf identify` adds no id to a slot-only hint — its content is not a typed block, so there is no block to cite. Change it in the identify command in `src/`. Other options: add an id to every hint (writes ids that no rendered block carries).
- [themes] «Slot diagnostic prefix»: `W-` for a slot the template lacks, once per block and slot, and for a slot hint with no block around it — matches `decisions/themes.md` D6. Change it in the block renderer in `src/`. Other options: one line per part sent (repeats the same mistake).
- [themes] «Slot name in a template»: `<name>` in `{{slot.<name>}}` must match `^[a-z][a-z0-9-]*$`, or it is a template error — matches the `#name` rule and `decisions/themes.md` D28. Change it in the template parser in `src/template.ts`. Other options: write nothing (hides a slot no hint can fill).
- [themes] «Condition without a slot placeholder»: `{{#if slot.name}}` alone does not count as having `{{slot.name}}`, so the content stays in `{{body}}` with the warning — the content would be lost otherwise. Change it in the block renderer in `src/`. Other options: count the condition as a use (drops the content from the page).
- [themes] «Lists sent to a slot»: a list that moves to a slot is not used for `items` — it has left the block's own content, as it leaves `{{body}}`. Change it in the item extractor in `src/`. Other options: keep it as `items` (writes the list twice).
