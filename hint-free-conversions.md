# Hint-free conversions

## What to check

- Each row is a Markdown shape that becomes HTML with no *«hint»* on that shape.
- A *«Gherkin»* step is a list item. The item has no hint. The block's type lists that label in *«fields»*.
- A heading becomes `h1` through `h6`. The build reports a heading whose first line under it is ordinary text.

## Example

The type *«ac»* lists `given`, `when`, `then`, `and`, and `but`.

```markdown
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked
```

That block becomes a `dl`. Each item becomes a `div` with `data-field`, a `dt`, and a `dd`.

## Conversions

| Markdown | HTML | When |
|---|---|---|
| A run of lines that is not a heading, a list, a fence, a hint, or raw HTML | One `<p>` | Consecutive lines join into that paragraph. A blank line starts the next block. |
| A blank line | The line produces nothing | It only separates blocks. |
| An item marked `-`, `*`, or `+` | `<li>` inside `<ul>` | The marker needs a following space, unless the item is empty. The first paragraph of the item is written directly in the `<li>`. A later block in the same item keeps its own element. |
| An item marked `1.` or `1)` (up to 9 digits) | `<li>` inside `<ol>` | The `<ol>` is numbered from 1. Items that share the same marker stay one list. |
| A list inside a list | A nested `<ul>` or `<ol>` | Nesting stops at 32 levels. A marker past that stays as text in the item. |
| A list inside a type whose `tag` is `ol` or `ul` | `<li>` children of that tag | The default type *«steps»* is an `ol`. The Markdown list is not wrapped in a second list. A child that is not a list is wrapped in `<li>` too. The item itself has no hint. |
| A list item whose text starts with `**Given**`, `**When**`, `**Then**`, `**And**`, or `**But**` | `<div data-field="given"><dt>Given</dt><dd>…</dd></div>` (the same shape for the other four labels) | The item has no hint. The block's type must list that label in *«fields»*. The default type *«ac»* lists all five. Any mix of case matches. The term on the page is capitalized, and `data-field` is lowercase. |
| Any other list item in a type that has *«fields»* | `<div><dd>…</dd></div>` | This includes a *«Gherkin»* word you left out of *«fields»*. A non-list child of that block is wrapped in `<div>`. |
| A fence opened by three or more backticks, or by `~~~` | `<pre><code class="language-…">` | The info string becomes the class. An empty info string leaves the `<code>` without a class. The body is escaped text. |
| `` `code` `` | `<code>` | There is at least one character between the backticks. The inside is escaped text. |
| `**bold**` | `<strong>` | The pair stays on one line. Code and links inside it are converted. |
| `[label](target)` | `<a href="target">` | The target is an `http://` or `https://` URL, a `#` fragment, or a relative path of letters, digits, `_`, `.`, `/`, and `-`. A target that starts with `//` stays as the source text, and the build prints a warning. |
| `![label](target)` | The character `!`, then the link rule above | The page shows the `!` and then applies the link rule. |
| A raw HTML block | `<pre class="html">` with the source as text | A block that starts with `<svg` runs until `</svg>`. Any other raw block runs until a blank line. |
| An HTML comment that is not a *«bf»* hint | The comment produces nothing | The comment is left out of the page. |

Inline code, bold, and links are converted in a paragraph, a heading, a list item, and a *«Gherkin»* step.

A blockquote, a Markdown table, a setext heading, italics written with one asterisk, and a task checkbox stay as the characters you wrote.

## Summary

- [ ] Conversions
