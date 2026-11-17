---
name: bflegacy
description: Procedure for the bflegacy subagent. It generates spec, plan/design, task list, and test list artifacts in a segmented, light format with diagrams (Mermaid or ASCII), and the `<name>_beautyfact.md` mirror of a Markdown artifact (OpenSpec, Spec Kit, or plain docs). Any other agent delegates that process to the bflegacy subagent and does not execute this skill.
---

# Beautyfact

**Who executes this.** Only the bflegacy subagent. If your instructions name you that subagent, follow the rest of this file and do not delegate. Any other agent stops here: delegate once, in the foreground, to the bflegacy subagent (`subagent_type: bflegacy`), pass the request and the file paths, and wait. Do not read the examples. Do not write the file.

**Diagram style: Mermaid.** Diagram rules: `references/diagrams-mermaid.md`. Examples: `references/examples-mermaid/`.

**Hard rule: mechanical work stays in the tool.** Counting characters, aligning columns, checking a line's width, checking that a link's file and line exist, wrapping « » in bold, and rewriting a short arrow to `──▶` are mechanical. `beautyfact_check.py` does them. Run that script. Do not read its source. Do not reimplement it in a shell script, a private checker, or by printing indexes. Do not measure again something the script already reported. The same rule covers every mechanical task: if a script or hook already does it, run that and do not redo it by hand. After it runs, change only the lines it names.

The four artifacts (spec, plan/design, task list, test list) share one style and are linked by IDs. A `_beautyfact` version of an existing artifact uses the same style. The core rules below are source-agnostic; format-specific mappings live in `references/source-formats.md` (OpenSpec, Spec Kit).

**Clarity of the information is king.** When a rule here (size, line count, one diagram per section) conflicts with making the information clear and complete, clarity wins.

**Style examples (mandatory step).** The quality of a `_beautyfact` file comes from copying real examples. Before writing anything:
1. List the sections of the source and the pattern each one has (use the table below).
2. Read the diagram rules file and EVERY example file the table gives for those patterns, plus `opener.md` and `entries.md` always, in one batch, from the example folder the diagram style names (each is about 1 KB; reading fewer than the table says is the main cause of poor output).
3. If the source is an OpenSpec or Spec Kit artifact, also read `references/source-formats.md`: it says which diagram to draw for each source section (a small diagram per decision, trees for capabilities and impact). Skipping it makes the file much less graphic.
4. Start your reply or file with nothing else until they are read. Keep the section ──▶ pattern list from step 1 as your plan; it does not go in the report.

Copy their shape: a short summary, a diagram for every structured section, entries that keep every detail, and source links. Deviate only when a diagram would not make the information clearer.

| Section looks like | Read |
|---|---|
| Title, legend, what to review first | `opener.md` |
| Entries with an ID (decisions, threats, requirements, scenarios) | `entries.md` |
| Acceptance criteria, scenarios (WHEN / THEN, Given / When / Then) | `criteria.md` |
| Goals vs non-goals, in vs out | `columns.md` |
| Layers, who calls whom | `layers.md` |
| Overview counts, decision map, threat table | `bars.md` |
| States changing step by step | `steps.md` |
| Two actors over time | `sequence.md` |
| Yes / no decisions | `flowchart.md` |
| Inputs merged into a chain | `pipeline.md` |
| Folders or install steps | `tree.md` |
| Risk ──▶ mitigation | `rows.md` |
| Open questions, closing list | `closing.md` |
| UI or product spec: modals, toasts, screens | `ui-mockup.md` and `ui-table.md` |

## Principles

1. **Light on the mind.** One idea per block. Paragraphs of 1–2 sentences. If something is clearer drawn, draw it.
2. **Segmented.** Numbered sections (`## N. Title`) and emoji subsections (`### 🔄 Title`). No walls of text.
3. **Graphic before prose.** Every section with structure (flow, relation, hierarchy, sequence, states) gets a diagram; prose only complements what the diagram does not say.
4. **Complement, do not repeat.** After the diagram, add 2–5 bullets with what is missing (rules, limits, risks, indexes, decisions). Do not explain in text what the drawing already shows.
5. **Size.** Aim for ~200 lines per generated artifact. If it goes over, cut tables to bullets, merge sections, and drop low-value detail. If the user asks for «normal» or «short», lower the detail without dropping the format. This limit never applies to a `_beautyfact` version, which must keep everything (see its rules).
6. **Language.** The user's language (default English, per the project rules). IDs and code paths stay as they are. When converting an existing artifact, use the artifact's own language.
7. **Delivery.** A Markdown file. A `_beautyfact` version goes next to its original; anything else goes where the user asks. Diagrams in code blocks.

## Notation (always apply)

Apply these in every artifact and every `_beautyfact` version, even when the source or the project has none of them. They belong to this format, not to the project.

- **Icons in headings:** every section and subsection heading starts with an emoji (`## 3. 🧭 Decisions`, `### 🔄 Flow`).
- **Legend:** right under the title, one line naming the icons the document uses, for example `**Legend:** 🔗 source line · 💬 exact UI text · 📌 rule · ⚠️ edge case`. List only icons that appear; add the project's own (🖼️ design reference…).
- **Inline markers.** Put them inside the bullet text, in front of the thing they mark, not only at the start of a bullet:
  - 💬 before every literal text the product shows (toast, label, modal copy, error): `💬 «**Sin conexión con la LLM**»`. Never leave such a string unmarked.
  - 🔗 on any point or subsection that has its own source lines.
  - 📌 rule · ⚠️ edge case · 🖼️ design reference · 🔒 security · 🎯 expected result.
  - Decision entries: 📌 **Decision** · ❌ **Rejected** · 💡 **Why** · 🛡️ **Addressed by**; kind marks 🧭 decision · ❓ question · ✏️ change.
- **«Quoted names»:** names of entities, UI labels, statuses, scenarios and named values go between « and », with the text in bold and the marks plain: `«**Login screen**»`. Not inside diagrams (code blocks).
- **Titles of acceptance criteria and scenarios** start with 🎯: `- 🎯 **Add a unit** 🔗 [L62]`.
- **Backticks:** code, paths, commands, identifiers and literal values.
- **Arrows:** one arrow style everywhere: the long `──▶` in prose, in `text` diagrams and on every WHEN/THEN line after the first. Mermaid diagrams use Mermaid's own arrows. Vertical and backward arrows are `▼ ▲ ◀`. Never the short `→ ← ↑ ↓`.
- **Emoji on every bullet.** Every top-level bullet starts with an emoji for its type: 📌 rule · ⚠️ edge case · 🖱️ user action · 🎯 result · 💬 UI text · 🔒 security · 🧭 decision · ❓ question. An entry with an ID carries its type emoji right before or right after the ID, always before the title and the 🔗 link: `- RF-04 📌 (M) 🔗 …`, `- D1 🧭 «**Writer**» 🔗 …`, `- ❓ Q1 🔗 …`. 🔗 marks a link, never the type. A bullet that is mostly a quote may carry its 💬 inline instead. Sub-bullets get one only when they quote UI text (💬) or add a link (🔗). A bullet with no fitting type gets 📌.
- **Checkboxes:** `- [ ]` and a closing checkbox summary only when the source has approval state. Never invent them.

## Diagram rules

The diagram style line at the top names the rules file and the example folder. Follow that rules file for every diagram: which kind of diagram fits each content, and the syntax to keep to. Each pattern in the table at the top has an example file in that folder.

## WHEN/THEN format

One syntax for acceptance criteria and for the origin of tests:

```text
CA-03 · Create offline                                 (RF-02, RF-11)
WHEN      the user creates 3 tasks offline and then regains the network
──▶ THEN  all 3 sync in ≤ 5 s
──▶ NOT   they are duplicated or lost
```

Mapping to the test list:

```text
 WHEN  ──▶  Case column
 THEN  ──▶  Should column
 NOT   ──▶  Should not column
```

Rules:

- One WHEN per criterion. Two distinct events are two criteria.
- Measurable THEN: with a figure if the spec gives one.
- `NOT` only if there is a relevant unwanted effect (duplicates, data loss, permission leak, inconsistent state).
- `GIVEN` before the WHEN only if a precondition is necessary.
- Each criterion carries its ID (`CA-xx`) and the RF/RNF it covers in parentheses.
- Each criterion produces at least one `TC-xx` row in the test list, without rewriting it.

## The `_beautyfact` version of an existing artifact

The user or a hook asks for it; this subagent writes it. It is a visual redesign of the same content, not a new artifact, and works for any source format.

```text
 specs/foo.md  ──▶  specs/foo_beautyfact.md
 (original, untouched)   (same content, beautyfact format)
```

- Write the file next to the original, with the suffix `_beautyfact` before `.md`. Do not touch the original.
- Keep every ID, requirement, decision, and criterion; add no new content and invent nothing that is missing.
- Apply the principles and the diagram rules (numbered sections, diagram + 2–5 bullets). The ~200-line limit yields to the completeness rule below.
- If the original is very short or has no structure to draw, keep only the segmented format and do not force diagrams.
- An `_beautyfact` version never generates another version.

### Writing rules for the `_beautyfact` version

```text
 original ──▶ each section ──▶ 🔗 Source + summary + diagram + entries
```

- **Nothing is ever missing.** Every section, ID, bullet, reason, and value of the original appears, including checklists of what to review, scope exclusions, deferral reasons, "modified" notes, and open questions, whatever the source calls them. Completeness beats the ~200-line limit: add diagrams, do not cut content.
- **Keep the source's own structure.** Preserve its section names, heading levels, ID scheme, and ordering: number the source's top-level sections in order (`## N. ` + the source's own title) and keep a source `###` as `###`. Never impose another format's headers or invent IDs it does not use.
- **Very graphic and light to read.** One diagram per structured section; the content of entries is kept in their labeled lines (📌 ❌ 💡 …).
- **Arrows in acceptance cases.** In every WHEN/THEN (or Given/When/Then) case, whatever the source format, the first line (GIVEN/WHEN) has no arrow and each following line (THEN, NOT, AND, Then, And…) starts with `──▶`, verbatim after it: `- WHEN …` then `- ──▶ THEN …`.
- **Quality checklist.** Before finishing, confirm:
  - Every number in the text ("sixteen criteria in four areas") matches the diagram rows. Groupings the source does not have are labeled `(grouping)`, never presented as the source's own.
  - Every `###` and `####` heading carries `🔗 [Lx–Ly]` when the source has matching lines.
  - Every section with structure has a diagram. Mockups copy the real layout: nested boxes, bars, button positions. Results or outcomes listed in the source get their own diagram.
  - Source headings, numbering, wording and cross-references ("see section 19") are kept; nothing is renamed or paraphrased, and apart from the one-line header under the title (see `opener.md`) no sentence says what the file is.
  - Bullets repeat nothing the diagram already holds in full. When a diagram holds an item's whole text (a tree with two-line entries), the bullets add only what it lacks; when it holds only labels, the bullets carry the full text.
  - A diagram that belongs to one entry goes before the entry line, never between the entry line and its sub-bullets (that breaks the list).
- **Source link per section.** Under each heading, `🔗 Source: [file.md L13–L18](file.md#L13)`. Paths are relative to the `_beautyfact` file. The href is always the range's *start* line only (`#L13`, never `#L13-L18`, which VS Code and Cursor do not jump to); the full range stays in the visible text.
- **Link per point, beside the title.** Each acceptance criterion (WHEN/THEN or Given/When/Then) and each entry with an ID (`D1`, `T-03`, `FR-001`, `Q1`…) keeps its title as is and carries `🔗 [L62](file.md#L62)` or `🔗 [L81–L84](file.md#L81)` next to it (same rule: the href is the start line, the range is only in the text).
  - Examples: `- 🎯 **Add a unit** 🔗 [L62](source.md#L62)` · `- [ ] D1 🧭 «**Writer**» ownership 🔗 [L81–L84](source.md#L81)` (the checkbox only because that source has one).
  - An item without a title: `- ❓ Q1 🔗 [L148](source.md#L148): text`.
- **Summary before the diagram.** If a section has only a diagram (no bullets or entries that explain it), put a 1–3 line paragraph BEFORE the diagram saying what it shows.
- **Language of the original.** An English original stays in English.
- **Run the relink script first, every time.** Before writing a mirror, new or existing, run `beautyfact_relink.py <file_beautyfact.md>` (next to `beautyfact_check.py`; do not read its source). It records the source version the mirror will follow, shifts every source link of an existing mirror to the new line numbers, and prints a verdict:
  - `no snapshot` or `rewrite`: write the whole mirror as above.
  - `unchanged`: nothing to do; report the path.
  - `edit`: read the mirror (it already has the new link numbers; you already have the source), plus the examples for the patterns of the listed sections. Edit only the listed «**sections to update**» and place any change no link covers in the section it belongs to. Every writing rule above still applies to each edited section. Then update what depends on the whole file: the legend's icons, and any count, overview, or coverage diagram that the change makes wrong. If the edits would touch most sections, write the whole mirror instead.
- **Verified by a script.** Run `beautyfact_check.py` on the file you wrote (see the hard rule at the top). It fixes bold « » and the `──▶` arrows by itself and names every other problem it finds. `ok` means done.


## Load on demand

- **Writing a spec, plan/design, task list, or test list from scratch:** read `references/generate.md` (templates, traceability, workflow, adjustments).
- **Converting an artifact and its format is OpenSpec or Spec Kit:** read `references/source-formats.md` (which diagram fits each source section).
- **Always, before writing a `_beautyfact` file:** the diagram rules file and the matching example files from the folder the diagram style names (table at the top of this file).
