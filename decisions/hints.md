# Decisions · hints

Choices the AI made without asking. To change one, name its id.

- D1 «Custom type with fields»: test type `check`, tag `section`, `"fields": ["given", "when", "then", "and", "but"]` — a type other than `ac` whose fields can be filled by Gherkin labels. Change it in the T2.4 test config. (change 002, slice 1)
  - Other options: `"fields": ["owner"]` (no Gherkin label could fill a field, so the scenario could not show Given and Then).
- D2 «Mermaid markup»: `<pre class="mermaid">` holds the escaped source text directly, with no `code` element inside — Mermaid reads the element's content as its source. Change it in the diagram renderer in `src/`. (change 003, slice 1)
  - Other options: `<pre class="mermaid"><code>…</code></pre>` (Mermaid would read the `code` tags as part of the diagram source).
- D3 «Raw HTML markup»: escaped raw HTML is written as `<pre class="html">` holding its source lines joined by LF, with no `code` element inside — it keeps the line breaks and reads apart from a code fence. Change it in the renderer in `src/`. (change 003, slice 1)
  - Other options: `<pre><code class="language-html">…</code></pre>` (looks the same as a code fence, so a reader cannot tell raw HTML from code); a `p` holding the text (loses the line breaks).
- D4 «Mermaid fence classes»: the pre has class mermaid and any modifier classes on the fence — a code fence already puts its modifier classes on the pre. Change it in renderMermaid in src/render.ts. (change 003, slice 1)
  - Other options: class mermaid only (a modifier on that fence would not show).
- D5 «Themed Gherkin export block selection»: when a project uses a theme (with no `config.types`), `bf export --feature` exports blocks of type `ac`, extracting `Given`, `When`, `Then`, `And`, and `But` bold-label items (any case) from the block's first top-level list in source order — preserves Gherkin export without needing the removed `config.types.ac.fields` setting. Change it in the feature exporter in `src/`. (change 004, slice 3)
  - Other options: export every type that has bold-label items (turns non-acceptance lists such as `steps` or `check` into Gherkin scenarios).
- D6 «Bad slot token»: a token that starts with `#` and does not match `^#[a-z][a-z0-9-]*$` prints one `W-` line naming the token, and the rest of the hint is still read — matches the bad variable token rule. Change it in the hint reader in `src/hint.ts`. (change 004, slice 4)
  - Other options: drop the whole hint (loses the type and id over one typo).
- D7 «Hint with only a bad slot token»: it types nothing, prints only the bad token warning, and its content renders where it stands — the token warning already names the mistake. Change it in the hint reader in `src/hint.ts`. (change 004, slice 4)
  - Other options: also report an unknown type (two lines for one mistake).
- D8 «Slot-only hints in `bf identify`»: `bf identify` adds no id to a slot-only hint — its content is not a typed block, so there is no block to cite. Change it in the identify command in `src/`. (change 004, slice 4)
  - Other options: add an id to every hint (writes ids that no rendered block carries).
- D9 «Bad slot warning sentence»: `#Bad is not a slot` — names the token the same way a bad `$` token is named. Change it in `warnBadSlots` in `src/document.ts`. (change 004, slice 4)
  - Other options: `bad slot #Bad` (does not match the `$` token line).
- D10 «Closing hint warning»: one `W-` line, `/bf zz99 closes no open hint`, or `/bf closes no open hint` for a bare close — matches the `W-` prefix of the bad token and slot warnings. Change it in the document reader in `src/document.ts`. (change 004, slice 5)
  - Other options: an `E-` line (the page is complete, so nothing failed).
- D11 «Hint left open inside a closed range»: it covers only what «Hint types the block» gives it, cut at the outer closing hint — the spec says so for any hint with no closing hint. Change it in the range matcher in `src/document.ts`. (change 004, slice 5)
  - Other options: stretch it to the outer closing hint (one forgotten close would swallow the paragraphs after it).
- D12 «Element right after an open hint»: when that element is a closed block, the open hint covers the whole closed block — a block cannot be split between a slot and the body. Change it in the range matcher in `src/document.ts`. (change 004, slice 5)
  - Other options: cover only the first paragraph of it (splits one block in two).
- D13 «Closing hint with extra text»: `<!-- /bf n1a2 extra -->` is reported with its full text and closes nothing — the grammar allows one id only. Change it in the hint reader in `src/hint.ts`. (change 004, slice 5)
  - Other options: use the first id and ignore the rest (hides a typo).
- D14 «Ranges and list items»: a closing hint matches only a hint in the same list item, or outside every list — a range cannot start inside an item and end outside it. Change it in the range matcher in `src/document.ts`. (change 004, slice 5)
  - Other options: move the item content out of the list (breaks the list).
- D15 «Empty range»: a hint closed on the next line renders an empty block — a block covers what is between its two hints. Change it in the range matcher in `src/document.ts`. (change 004, slice 5)
  - Other options: type the next element anyway (ignores the closing hint).
- D16 «Line that only looks like a closing hint»: it is read as any other HTML comment, so the page hides it when it starts a block and shows it inside a paragraph — this is how the parser already reads comments. Change it in `parseBlocks` in `src/markdown.ts`. (change 004, slice 5)
  - Other options: show it as escaped text (treats one kind of comment differently).
- D17 «Close by id with a duplicate id»: `<!-- /bf d1 -->` closes the innermost open hint with that id — a bare close picks the nearest one too. Change it in the range matcher in `src/document.ts`. (change 004, slice 5)
- D18 «Closed range that starts with a heading»: a hint above a heading types the range when it has a closing hint, and that heading becomes the block's title — a closed block covers everything between its two hints, and «Hint above a heading is ignored» applies only without a closing hint. Change it in the range matcher in `src/document.ts`. (change 004, slice 5)
- D19 «Hint with nothing before the outer close»: an open hint directly followed by the closing hint of an outer range is reported as `E-dangling-hint` and writes no block — nothing is left for it to type. Change it in the range matcher in `src/document.ts`. (change 004, slice 5)
