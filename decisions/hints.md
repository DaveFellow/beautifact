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
