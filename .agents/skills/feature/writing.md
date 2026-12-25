# How to write a plan

These rules cover the pages in `plans/`, and what you say to the user during the interview.

A plan has two readers: a person who approves it on a web page, and an agent who builds from it. Both need all the data. The person also needs to find it fast.

**Rearrange, never drop.** When something is long, split it, group it, or give it a better component. Do not cut a fact, a limit, or a failure case to make a page shorter.

**The project's own rules come first.** When `AGENTS.md` or its rule files say how to write or chat, follow them too. If one disagrees with this file, the project's rule wins. Only the sections, headings, and labels that `senku` reads stay as they are.

## Voice

Write the way good technical documentation is written, such as the [React reference](https://react.dev/reference/react).

- **Keep it light and casual,** as if you talked to a teammate. Write "you".
- **Write whole sentences.** Give each one a subject and a verb. A short page has fewer points, not clipped sentences.
- **Start with what the thing is or does.** Then say why it matters to the reader.
- **Keep the technical terms.** Write `localStorage`, idempotent, or foreign key when that is what you mean. Explain an unusual one in a few words, the first time.
- **Use the real name of each thing,** and keep using the same name.
- **Use concrete values:** `200 items`, «Your cart is empty», and `POST /orders`, never "a limit" or "an error".
- **Give an instruction as a plain command:** "Call…", "Move…", "Check…".
- **Explain a problem by its symptom.** Say what the user sees, then the cause, then the fix.
- **Add an example** when a sentence alone leaves room for doubt.

Avoid:

- Introductions, summaries of what comes next, and praise.
- Fragments, arrows, and symbols in place of sentences.
- Labels you made up while working, such as a nickname for a bug or a step.
- Metaphors and dramatic words, such as "load-bearing", "smoking gun", or "the crux".
- Several ideas packed into one sentence with dashes, parentheses, or semicolons.
- Saying what something is not before you say what it is.

| Don't write | Write |
|---|---|
| Cart: `localStorage`-backed, zero-backend persistence. | The cart lives in `localStorage`, so it survives a reload and needs no backend. |
| Empty state → CTA disabled. | When the cart is empty, the button «Pay» is off. |
| Root cause: stale price cache. Fix: invalidate on write. | You see the old price after an edit, because the page keeps a copy. Clear the copy when a price changes. |

## Marks

- **«Quotes»** go around text on the screen, statuses, and named values: «Pay», «out of stock».
- ***«Quotes and italics»*** go around the project's own concepts in a sentence: *«Order»*, *«Customer»*. Headings and links use the plain name.
- **`Backticks`** go around code and exact values: paths, commands, identifiers, and URLs.

## Shape

- **Use bullets first.** One fact per bullet, about 20 words at most, with the key words in bold at the start.
- **Write a paragraph when bullets would lose the reasoning,** such as a trade-off or a cause and its effect. Keep it to two or three sentences, and split a longer one.
- **Put what the user must decide first.** Reference comes after it, and long reference is folded.
- **Group by what the user sees,** such as «Cart» and «Checkout», and not by code layer. Keep about 7 items in a group.
- **Use a table only to compare** items that have the same fields.
- **Use a code block only for exact text,** such as a command, a payload, or a folder tree.

## Pick the component

The reader sees a web page. `senku review` picks a plain component for everything you leave without a hint. When the content fits one of these, write its hint yourself, with the names in the `beautifact` skill. Never add content just to fill a component.

| The content | Show it as |
|---|---|
| A result the user will see | a scenario, with When and Then |
| Old against new | a comparison |
| A flow, states, or calls between parts | a diagram |
| Folders | a tree |
| Items with the same fields | a table |
| A choice you made | a decision, with what was rejected and why |
| A choice the user must make | a question, with a recommended answer |
| In scope and out of scope | two lists side by side |

## Say each thing once

- A fact lives in one place. Anywhere else, use its **name and a link**: `[Empty cart](#empty-cart)`, or `[Cart storage](../architecture.md#cart-storage)`.
- Add a brief paraphrase only when the reader would be lost without it.
- Repeat a fact only when leaving it out could cause a mistake, such as a security limit.
