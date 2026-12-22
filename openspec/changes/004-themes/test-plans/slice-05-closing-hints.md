# Test plan · Slice 5 - Closing hints

AI-only. The user does not read this file.

Unless an entry says otherwise:
- The project has a theme. The parent block is a `req` hint with id `k5my` as the first line under a `###` heading, and it is never closed.
- The `req` template writes `{{slot.priority}}` and `{{body}}` in two separate elements. The `note` template is an `aside` with `{{body}}`.
- The build exits 0, no closing hint shows on the page, and no `W-` line is printed.

The skill bullet of «Closing hint» has no scenario. `tasks.md` 7.3 delivers it in Slice 7, so it is not planned here.

## Closed ranges

- T1.1 [logic] «Bare close covers two paragraphs»
  - Input: Inside `k5my`: `<!-- bf:#priority -->`, paragraphs `One` and `Two`, `<!-- /bf -->`, paragraph `After`.
  - Expect: The slot holds `One` then `Two`. `{{body}}` holds only `After`.

- T1.2 [logic] «Bare close covers two paragraphs»
  - Input: No headings: `<!-- bf:note n1a2 -->`, a paragraph, a list, a code fence, `<!-- /bf n1a2 -->`, paragraph `After`.
  - Expect: One `aside` with `id="n1a2"` holds the paragraph, the list, and the fence in source order. `After` is outside it.

- T1.3 [logic] «Bare close covers two paragraphs»
  - Input: Same as T1.1, but with no blank line anywhere between the hints and the paragraph text, and one raw HTML line `<div>raw</div>` directly above `<!-- /bf -->`.
  - Expect: The closing hint still ends the range: the slot holds the text and the escaped raw HTML, `After` is in `{{body}}`, and `/bf` is not on the page.

- T1.4 [logic] «Bare close covers two paragraphs»
  - Input: `### Export` with `<!-- bf:req k5my -->`, paragraph `In`, `<!-- /bf k5my -->`, paragraph `Out`, all before the next heading.
  - Expect: Block `k5my` holds its heading title and `In`. `Out` renders once, after the block and outside it.

- T1.5 [logic] «Bare close covers two paragraphs»
  - Input: `### A` with `<!-- bf:req k5my -->`, paragraph `One`, `### B`, paragraph `Two`, `<!-- /bf k5my -->`, paragraph `After`.
  - Expect: Block `k5my` holds `One`, the heading `B`, and `Two`. `After` is outside it. Do not assert whether `B` is reported as missing a hint.

- T1.6 [logic] «Bare close covers two paragraphs»
  - Input: Inside `k5my`: `<!-- bf:note n1a2 -->` directly followed by `<!-- /bf n1a2 -->`, then paragraph `After`.
  - Expect: `aside` `n1a2` is written with no text. `After` is in the body of `k5my`, outside the `aside`.

- T1.7 [logic] «Bare close covers two paragraphs»
  - Input: Inside `k5my`, one list item holds indented lines: `<!-- bf:note n1a2 -->`, paragraphs `One` and `Two`, `<!-- /bf n1a2 -->`, and paragraph `Three`.
  - Expect: Inside that `li`, `aside` `n1a2` holds `One` and `Two`. `Three` is in the same `li`, outside the `aside`.

- T1.8 [logic] «Bare close covers two paragraphs»
  - Input: Inside `k5my`: `<!-- bf:#priority -->`, paragraph `One`, a code fence holding the line `<!-- /bf -->`, a paragraph `Text <!-- /bf --> inline`, `<!-- /bf -->`, paragraph `After`.
  - Expect: The slot holds `One`, the fence, and the inline paragraph, both showing `<!-- /bf -->` as escaped text. Only `After` is in `{{body}}`.

- T1.9 [logic] «Bare close covers two paragraphs»
  - Input: `bf identify` on a themed source with `<!-- bf:note -->`, two paragraphs, `<!-- /bf -->`, then `<!-- bf:note n1a2 -->`, a paragraph, `<!-- /bf n1a2 -->`.
  - Expect: Only the first opening hint changes, and it gains one id. Both closing hint lines and every other line are byte-identical.

## Nested ranges

- T2.1 [logic] «Close by id holds a nested block»
  - Input: Inside `k5my`: `<!-- bf:#priority p1 -->`, paragraph `One`, `<!-- bf:note -->`, paragraph `Two`, `<!-- /bf p1 -->`, paragraph `After`.
  - Expect: The slot holds `One`, then an `aside` with `data-type="note"` that holds only `Two`. `{{body}}` holds only `After`.

- T2.2 [logic] «Close by id holds a nested block»
  - Input: Same as T2.1, with a second paragraph `Three` between `Two` and `<!-- /bf p1 -->`.
  - Expect: The `aside` holds only `Two`, because the note has no closing hint. The slot holds `One`, the `aside`, and `Three`, in that order.

- T2.3 [logic] «Bare close after a nested hint»
  - Input: Inside `k5my`: `<!-- bf:#priority -->`, `<!-- bf:note -->`, paragraph `One`, `<!-- /bf -->`, paragraph `After`.
  - Expect: The slot holds one `aside`, which holds `One`. `After` is in `{{body}}`.

- T2.4 [logic] «Bare close after a nested hint»
  - Input: Inside `k5my`: `<!-- bf:#priority -->`, `<!-- bf:note -->`, paragraphs `One` and `Two`, `<!-- /bf -->`, paragraph `After`.
  - Expect: The `aside` holds `One` and `Two`, and the whole `aside` is in the slot. `After` is in `{{body}}`.

- T2.5 [logic] «Bare closes nest»
  - Input: Inside `k5my`: `<!-- bf:#priority -->`, `One`, `<!-- bf:note -->`, `Two`, `<!-- /bf -->`, `Three`, `<!-- /bf -->`, `After`.
  - Expect: The slot holds `One`, an `aside` holding only `Two`, then `Three`. `{{body}}` holds only `After`.

- T2.6 [logic] «Bare closes nest»
  - Input: No headings: 1,000 `<!-- bf:note -->` lines, paragraph `Deep`, 1,000 `<!-- /bf -->` lines, paragraph `After`.
  - Expect: The page is written. `Deep` appears once, inside 1,000 nested `aside` elements. `After` is inside none.

- T2.7 [logic] «Close by id ends the hints inside it»
  - Input: Inside `k5my`: `<!-- bf:#priority p1 -->`, `<!-- bf:note n1 -->`, paragraph `One`, `<!-- /bf p1 -->`, `<!-- /bf n1 -->`, paragraph `After`.
  - Expect: The slot holds `aside` `n1`, which holds only `One`. `After` is in `{{body}}`. Exactly one `W-` line, and it names `/bf n1`.

- T2.8 [logic] «Close by id ends the hints inside it»
  - Input: Inside `k5my`: `<!-- bf:#priority p1 -->`, `#### Sub` with `<!-- bf:note n1 -->` as its first line, `One`, `<!-- /bf p1 -->`, `After`.
  - Expect: The note section stops at `/bf p1`: the slot holds `aside` `n1` with `Sub` and `One`, and `After` is in the body of `k5my`, not in the note.

## Closes with nothing to close

- T3.1 [logic] «Close with an unknown id»
  - Input: Inside `k5my`: `<!-- bf:#priority p1 -->`, `One`, `<!-- /bf zz99 -->`, `Two`, `<!-- /bf p1 -->`, `After`.
  - Expect: Exactly one `W-` line, and it names `/bf zz99`. The slot still holds `One` and `Two`, and `{{body}}` holds `After`.

- T3.2 [logic] «Close with an unknown id»
  - Input: No opening hint anywhere: paragraph `One`, `<!-- /bf -->`, paragraph `Two`.
  - Expect: Exactly one `W-` line, and it names `/bf`. The page shows `One` and `Two` once each, in order.

- T3.3 [logic] «Close with an unknown id»
  - Input: Top-level `<!-- bf:note n1a2 -->`, `One`, `<!-- /bf n1a2 -->`, `Two`, `<!-- /bf n1a2 -->`, `Three`.
  - Expect: `aside` `n1a2` holds only `One`. Exactly one `W-` line, and it names `/bf n1a2`. `Two` and `Three` render outside the `aside`.

- T3.4 [logic] «Close with an unknown id»
  - Input: Top-level `<!-- bf:note n1a2 -->`, `One`, `<!-- /bf n1a2 extra -->`, `Two`, `<!-- /bf n1a2 -->`, `Three`.
  - Expect: Exactly one `W-` line, and it names `/bf n1a2 extra`. That line closes nothing: the `aside` holds `One` and `Two`, and not `Three`.

- T3.5 [logic] «Close with an unknown id»
  - Input: A list item holds `<!-- bf:note n1a2 -->` above paragraph `One`. After the list come `<!-- /bf n1a2 -->` and paragraph `After`.
  - Expect: `aside` `n1a2` stays inside the `li` and holds only `One`. Exactly one `W-` line, and it names `/bf n1a2`. `After` renders after the list.

- T3.6 [perf] «Close with an unknown id»
  - Input: A 100,000-character source: its first half repeats `<!-- bf:note -->` above a one-letter paragraph, and its second half repeats `<!-- /bf zz99 -->`.
  - Expect: The build finishes within 500 ms and writes the page (RNF-07).

## Built command

- T4.1 [e2e] «Bare closes nest»
  - Input: `bf build docs/spec.md` through `buildBfCommand()`, with the T2.5 source.
  - Expect: Exit code 0, stderr empty, source bytes unchanged. The slot holds `One`, the `aside` with `Two`, and `Three`. `{{body}}` holds `After`.

- T4.2 [e2e] «Close with an unknown id»
  - Input: `bf build docs/spec.md` through `buildBfCommand()`, with `<!-- /bf zz99 -->` between two paragraphs of `k5my`.
  - Expect: Exit code 0, stderr empty, source bytes unchanged. Stdout has one `W-` line naming `/bf zz99`, and the page holds both paragraphs.

## Assumptions

- [hints] «Closing hint warning»: one `W-` line, `/bf zz99 closes no open hint`, or `/bf closes no open hint` for a bare close — matches the `W-` prefix of the bad token and slot warnings. Change it in the document reader in `src/document.ts`. Other options: an `E-` line (the page is complete, so nothing failed).
- [hints] «Hint left open inside a closed range»: it covers only what «Hint types the block» gives it, cut at the outer closing hint — the spec says so for any hint with no closing hint. Change it in the range matcher in `src/`. Other options: stretch it to the outer closing hint (one forgotten close would swallow the paragraphs after it).
- [hints] «Element right after an open hint»: when that element is a closed block, the open hint covers the whole closed block — a block cannot be split between a slot and the body. Change it in the range matcher in `src/`. Other options: cover only the first paragraph of it (splits one block in two).
- [hints] «Closing hint with extra text»: `<!-- /bf n1a2 extra -->` is reported with its full text and closes nothing — the grammar allows one id only. Change it in the hint reader in `src/hint.ts`. Other options: use the first id and ignore the rest (hides a typo).
- [hints] «Ranges and list items»: a closing hint matches only a hint in the same list item, or outside every list — a range cannot start inside an item and end outside it. Change it in the range matcher in `src/`. Other options: move the item content out of the list (breaks the list).
- [hints] «Empty range»: a hint closed on the next line renders an empty block — a block covers what is between its two hints. Change it in the range matcher in `src/`. Other options: type the next element anyway (ignores the closing hint).
