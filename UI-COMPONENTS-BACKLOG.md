# UI components backlog

For the later UI phase. This is brainstorming and research, approved as such on 2026-11-16. Nothing here is built or decided. It owns the component list only. Decided behavior stays in [`specs.md`](specs.md). Deferred UI behavior is in [`UI-BACKLOG.md`](UI-BACKLOG.md).

## What to check

- Each row is one use and one proposed component. Approve, change, or drop rows by ID (`REQ-2`, `AC-3`). Several rows for one use are intended options.
- Group D and the rows that name a new type (`story`, `metric`) are proposals. Those types are not in the spec.
- Rows marked ⚙️ need parser support first (`NEW-6`, `MD-9` to `MD-14`). `SK-2` must be tested against the parser before design.
- Libraries are examples, not decisions. A new dependency needs your approval and must work offline.
- Example links answered HTTP 200 on 2026-11-16. Their content was not opened. Shoelace links may redirect to Web Awesome.

## Block types

The spec fixes no closed list. Types live in `beautifact/config.json` ([RF-13](specs.md#L106)).

| Group | Items | Source |
|---|---|---|
| **A. Default types** | `sec`, `req`, `ac`, `steps`, `diagram` | [config.ts:15-31](src/config.ts#L15-L31) |
| **B. Cross-cutting parts of any block** | untyped block, modifiers, variant events and child parts, citations, diff state, plain Markdown content | [RF-03](specs.md#L92), [RF-04](specs.md#L93), [RF-07](specs.md#L96), [RF-10](specs.md#L101), [RF-20](specs.md#L116) |
| **C. Shell pieces** (not blocks, but they need components) | menu, routes, version picker, matrix, progress, stale note, incidents, connection warning | [UI-BACKLOG.md](UI-BACKLOG.md) |
| **D. Candidate types** (proposal) | `decision`, `note`, `scope`, `meta`, `question`, `table`, `code` | patterns in `design.md`, `tasks.md`, `specs.md` |
| **E. Diagrams and graphics** | diagram kinds, the shared diagram frame, graphics built from page data | [RF-09](specs.md#L98), [RF-44](UI-BACKLOG.md#rf-44) |
| **F. Framework formats** | OpenSpec and Spec Kit artifact parts | [RF-11](specs.md#L102), [RF-12](specs.md#L103) |
| **G. More options per default type** | extra components for `sec`, `req`, `ac`, `steps`, `diagram` | same as group A |
| **H. Other artifacts and plain Markdown** | review entries, spec patterns, Markdown elements | [`writing.md`](.claude/rules/writing.md), [`markdown.ts`](src/markdown.ts) |
| **I. Navigation, review, and states** | finding, review workflow, states, keyboard and ARIA patterns | [routes](UI-BACKLOG.md#routes), [RNF-09](UI-BACKLOG.md#rnf-09) |

## What a component receives

The parser writes these on the page today ([render.ts:94-109](src/render.ts#L94-L109)):

- `data-type`, `data-variant`, and the modifier classes.
- `data-route` on a top-level block, and `id` on a block that has one.
- `data-on` and `data-call` on the block. `data-part` and `data-fn` on a child.
- `data-depends`, `data-mentions`, `data-builds`, plus hidden `<a data-ref data-rel>` links.
- `data-field` on each `ac` row.
- The embedded JSON index (`#bf-index`).

## A. Default types

### «sec» (section)

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| SEC-1 | Top-level section, which is a route ([section route](UI-BACKLOG.md#urt-1-section-route)) | **Page / route view** | Shows one section alone, with title, breadcrumb, and its child blocks. | [Carbon Breadcrumb](https://carbondesignsystem.com/components/breadcrumb/usage/) · [Shoelace Breadcrumb](https://shoelace.style/components/breadcrumb) |
| SEC-2 | Nested subsection, collapsible ([RF-36](UI-BACKLOG.md#rf-36)) | **Accordion / disclosure** | Heading is the toggle and the body folds. Needs ARIA, expands on print (RF-42), and opens on browser find (RF-43). | [GOV.UK Accordion](https://design-system.service.gov.uk/components/accordion/) · [Shoelace Details](https://shoelace.style/components/details) · [Carbon Accordion](https://carbondesignsystem.com/components/accordion/usage/) |
| SEC-3 | Sibling subsections that are alternatives (per framework, per platform) | **Tabs** | One panel visible at a time. | [Shoelace Tab Group](https://shoelace.style/components/tab-group) · [Carbon Tabs](https://carbondesignsystem.com/components/tabs/usage/) |
| SEC-4 | Section the AI lays out in columns ([section layout](UI-BACKLOG.md#urt-2-section-layout)) | **Grid / split layout** | Slots for main and aside, driven by `.wide`. | [Shoelace Split Panel](https://shoelace.style/components/split-panel) |
| SEC-5 | Short «What to check» or summary section | **Inset / summary panel** | Visually set apart from the body and never collapsed. | [GOV.UK Inset text](https://design-system.service.gov.uk/components/inset-text/) · [Atlassian Section message](https://atlassian.design/components/section-message) |

### «req» (requirement)

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| REQ-1 | Plain `req` | **Card** | Slots: title, ID chip, priority badge, body, nested `ac`, relations footer. | [Shoelace Card](https://shoelace.style/components/card) · [Polaris Card](https://polaris.shopify.com/components/layout-and-structure/card) · [Material 3 Cards](https://m3.material.io/components/cards/overview) |
| REQ-2 | `req/card` with `openModal` and child `button.open` ([RF-04](specs.md#L93)) | **Clickable card + dialog or drawer** | The card shows a summary. The button opens the full requirement with its scenarios and tasks. | [Carbon Tile (clickable)](https://carbondesignsystem.com/components/tile/usage/) · [Shoelace Dialog](https://shoelace.style/components/dialog) · [Shoelace Drawer](https://shoelace.style/components/drawer) |
| REQ-3 | Priority `.must` / `.should` / `.could` / `.wont` ([RF-03](specs.md#L92)) | **Priority badge** | One fixed-vocabulary label per card. `wont` reads as muted or struck through. | [Atlassian Lozenge](https://atlassian.design/components/lozenge) · [GOV.UK Tag](https://design-system.service.gov.uk/components/tag/) · [Carbon Tag](https://carbondesignsystem.com/components/tag/usage/) |
| REQ-4 | `.warn` look | **Warning card state** | Accent border and icon, with the reason in the body. | [GOV.UK Warning text](https://design-system.service.gov.uk/components/warning-text/) · [Primer Banner](https://primer.style/product/components/banner/) |
| REQ-5 | `.wide` look | **Full-width card** | Spans the grid, for requirements with a diagram or table. | [Carbon Tile](https://carbondesignsystem.com/components/tile/usage/) |
| REQ-6 | Many requirements in one section | **Compact list row** | Dense row (ID, title, priority, task count) that expands to the card. | [Carbon Contained list](https://carbondesignsystem.com/components/contained-list/usage/) · [Primer ActionList](https://primer.style/product/components/action-list/) |
| REQ-7 | Removed requirement with a reason (`removed-reason`, [RF-24](specs.md#L120)) | **Tombstone card** | Struck-through title, «removed» state label, and the reason shown. | [Primer StateLabel](https://primer.style/product/components/state-label/) |
| REQ-8 | `.must` with no task (practice gap) | **Inline gap flag** | Small warning on the card that links to the matrix. | [Atlassian Inline message](https://atlassian.design/components/inline-message) |

### «ac» (acceptance criterion, Gherkin fields)

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| AC-1 | Given / When / Then / And / But rows ([RF-06](specs.md#L95)) | **Labelled definition list** | Keyword column (colour per `data-field`) and step text column. | [GOV.UK Summary list](https://design-system.service.gov.uk/components/summary-list/) · [Carbon Structured list](https://carbondesignsystem.com/components/structured-list/usage/) · [Ant Descriptions](https://ant.design/components/descriptions) |
| AC-2 | Scenario read as a flow | **Vertical step timeline** | Given, When, Then as connected nodes, with And/But indented under their parent. | [Primer Timeline](https://primer.style/product/components/timeline/) · [Ant Timeline](https://ant.design/components/timeline) |
| AC-3 | Manual acceptance, value kept ([kept value](UI-BACKLOG.md#ubl-1-kept-value)) | **Checkable scenario** | Checkbox or pass/fail toggle per scenario, with state persisted. | [GOV.UK Checkboxes](https://design-system.service.gov.uk/components/checkboxes/) · [Primer SegmentedControl](https://primer.style/product/components/segmented-control/) |
| AC-4 | Several scenarios under one requirement | **Scenario accordion** | Title row with a status dot, steps folded. | [Ant Collapse](https://ant.design/components/collapse) |
| AC-5 | One-line criterion (`GIVEN … · WHEN … · THEN …`, as in [§10](specs.md#L288)) | **Inline chip sentence** | Keywords as small chips inside one line. | [Material 3 Chips](https://m3.material.io/components/chips/overview) |
| AC-6 | Export to `.feature` ([RF-26](specs.md#L122)) | **Code view + copy** | Shows the Gherkin text with a copy button. | [Carbon Code snippet](https://carbondesignsystem.com/components/code-snippet/usage/) · [Shoelace Copy button](https://shoelace.style/components/copy-button) |
| AC-7 | `ac` missing When or Then ([RF-17](specs.md#L113)) | **Incomplete state** | The missing row is shown as an empty, flagged slot. | [GOV.UK Error summary](https://design-system.service.gov.uk/components/error-summary/) |

### «steps» (tasks and ordered steps)

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| STP-1 | Numbered procedure | **Numbered step list** | Large numerals, one step per row. | [Ant Steps (vertical)](https://ant.design/components/steps) · [MUI Stepper](https://mui.com/material-ui/react-stepper/) |
| STP-2 | Task checklist (`- [x] 1.1 …`), value kept | **Task list with checkboxes** | Row holds checkbox, number, text, and status. | [GOV.UK Task list](https://design-system.service.gov.uk/components/task-list/) · [Shoelace Checkbox](https://shoelace.style/components/checkbox) |
| STP-3 | Live progress ([RF-40](UI-BACKLOG.md#rf-40)) | **Progress bar or ring** | Done / total in the block header and in the menu. | [Shoelace Progress bar](https://shoelace.style/components/progress-bar) · [Shoelace Progress ring](https://shoelace.style/components/progress-ring) · [Primer ProgressBar](https://primer.style/product/components/progress-bar/) |
| STP-4 | Slices or phases that depend on each other | **Progress tracker** | Horizontal stages with a done / current / pending state. | [Atlassian Progress tracker](https://atlassian.design/components/progress-tracker) · [Carbon Progress indicator](https://carbondesignsystem.com/components/progress-indicator/usage/) |
| STP-5 | Task with «done when» (`task-done-when`) | **Row with a secondary line** | «Done when» in its own slot under the task, flagged when missing. | [Carbon Structured list](https://carbondesignsystem.com/components/structured-list/usage/) |
| STP-6 | Task that builds a requirement (`>id`, [RF-07](specs.md#L96)) | **«Builds» chip on the row** | Chip with the target ID that opens the reference popover. | [Shoelace Tag](https://shoelace.style/components/tag) · [Atlassian Tag](https://atlassian.design/components/tag) |

### «diagram»

The parser emits the source as escaped text, and a component renders it ([RF-09](specs.md#L98), [RF-44](UI-BACKLOG.md#rf-44)). The component must sanitize SVG itself.

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| DIA-1 | Mermaid source | **Diagram figure** | Renders in the browser or at build time, with a caption slot and fallback to the source. | [Mermaid](https://mermaid.js.org/) |
| DIA-2 | SVG source | **Sanitized vector figure** | Strips scripts and handlers and scales to the column. | [Carbon Tile](https://carbondesignsystem.com/components/tile/usage/) as the frame |
| DIA-3 | ASCII flow (the `text` fences in `specs.md`) | **Monospace figure** | Scrolls horizontally and never wraps. | [Carbon Code snippet (multi-line)](https://carbondesignsystem.com/components/code-snippet/usage/) |
| DIA-4 | Large diagram | **Zoom dialog** | Click to open full screen with pan and zoom. | [Shoelace Dialog](https://shoelace.style/components/dialog) |
| DIA-5 | Source and render toggle | **Tabs: Diagram / Source** | The second tab shows the escaped source with copy. | [Shoelace Tab Group](https://shoelace.style/components/tab-group) |
| DIA-6 | Diagram changed between versions | **Before / after slider** | Compares two renders. | [Shoelace Image comparer](https://shoelace.style/components/image-comparer) |

## B. Cross-cutting parts

| ID | Part | Use | Component | Description | Examples |
|---|---|---|---|---|---|
| X-1 | **Untyped block** ([RF-10](specs.md#L101), [RF-18](specs.md#L114)) | Content with no hint, reported | **Plain prose + «untyped» marker** | Default typography with a discreet marker that links to the incident. | [Atlassian Inline message](https://atlassian.design/components/inline-message) |
| X-2 | **Invalid-tag fallback** ([RF-13](specs.md#L106)) | Type renders as plain `div` | **Generic block frame** | Neutral container so a new type never looks broken. | [Carbon Tile](https://carbondesignsystem.com/components/tile/usage/) |
| X-3 | **Citations** ([RF-07](specs.md#L96), [RF-38](UI-BACKLOG.md#rf-38)) | `^` depends, `~` mentions, `>` builds | **Relation chips + hover card** | One chip style per relation. Hover or tap previews the target, and «Open» routes to it. | [Radix Hover Card](https://www.radix-ui.com/primitives/docs/components/hover-card) · [Carbon Toggletip](https://carbondesignsystem.com/components/toggletip/usage/) · [Carbon Popover](https://carbondesignsystem.com/components/popover/usage/) |
| X-4 | **Citations** | Incoming citations («cited by») | **Backlinks footer** | Built from the JSON index. | [Primer ActionList](https://primer.style/product/components/action-list/) |
| X-5 | **Citations** | Broken or retired target ([line 183](specs.md#L183)) | **Dead-reference chip** | Struck-through chip reading «removed in vN». | [Primer StateLabel](https://primer.style/product/components/state-label/) |
| X-6 | **ID** ([RF-22](specs.md#L118)) | Block has an `id` | **ID chip with copy link** | Copies the deep link on click. | [Shoelace Copy button](https://shoelace.style/components/copy-button) |
| X-7 | **Diff state** ([RF-20](specs.md#L116), [block diff](UI-BACKLOG.md#ubl-2-block-diff)) | added / changed / removed / style-only | **Change marker** | Gutter bar or label on the block. | [Primer Label](https://primer.style/product/components/label/) · [Carbon status indicators](https://carbondesignsystem.com/patterns/status-indicator-pattern/) |
| X-8 | **Diff state** | Open the diff of one block | **Diff dialog** | Side-by-side or inline text diff. | [diff2html](https://diff2html.xyz/) · [Shoelace Split Panel](https://shoelace.style/components/split-panel) |
| X-9 | **Events and child parts** ([RF-46](UI-BACKLOG.md#rf-46)) | `data-part` + `data-fn` child | **Action button slot** | The parser writes the element. The component styles and wires it. | [Shoelace Button](https://shoelace.style/components/button) |
| X-10 | **Plain Markdown inside a block** | Paragraph, list, code fence, raw HTML shown as text | **Prose styles + code block** | Typography set, with copy on code. | [Carbon Code snippet](https://carbondesignsystem.com/components/code-snippet/usage/) |

- The parser has no table node today. [`markdown.ts`](src/markdown.ts) knows heading, paragraph, list, code, and html.
- A Markdown table reaches the page as paragraph text. See `NEW-6`.

## C. Shell pieces

| ID | Piece | Component | Description | Examples |
|---|---|---|---|---|
| SH-1 | Side menu of files and sections ([side menu](UI-BACKLOG.md#ush-1-side-menu)) | **Collapsible nav tree** | Files at top level, sections as a foldable submenu, collapsing on small screens. | [Primer NavList](https://primer.style/product/components/nav-list/) · [Carbon UI shell left panel](https://carbondesignsystem.com/components/UI-shell-left-panel/usage/) · [Shoelace Tree](https://shoelace.style/components/tree) |
| SH-2 | In-section outline | **Anchor list** | Highlights the current block. | [Ant Anchor](https://ant.design/components/anchor) |
| SH-3 | Traceability matrix ([RF-39](UI-BACKLOG.md#rf-39)) | **Data table with gap cells** | Requirement, task, and test columns, with empty cells flagged. | [Carbon Data table](https://carbondesignsystem.com/components/data-table/usage/) · [Atlassian Dynamic table](https://atlassian.design/components/dynamic-table) |
| SH-4 | Version picker + diff view ([RF-41](UI-BACKLOG.md#rf-41)) | **Select or menu** | Lists `v0001…` and switches to diff mode. | [Shoelace Select](https://shoelace.style/components/select) · [Primer ActionMenu](https://primer.style/product/components/action-menu/) |
| SH-5 | Stale page ([RF-45](UI-BACKLOG.md#rf-45)) | **Page banner** | «Outdated» note at the top that stays until rebuild. | [GOV.UK Notification banner](https://design-system.service.gov.uk/components/notification-banner/) · [Polaris Banner](https://polaris.shopify.com/components/feedback-indicators/banner) |
| SH-6 | Incidents report ([incidents report](UI-BACKLOG.md#uin-1-incidents-report)) | **Incident list + toast + menu badge** | List page of `fixed:` and `E-` lines, with a persistent badge on the menu link. | [GOV.UK Error summary](https://design-system.service.gov.uk/components/error-summary/) · [Shoelace Alert (toast)](https://shoelace.style/components/alert) · [Ant Badge](https://ant.design/components/badge) · [Primer CounterLabel](https://primer.style/product/components/counter-label/) |
| SH-7 | Connection warning ([connection warning](UI-BACKLOG.md#usc-2-connection-warning)) | **Blocking consent modal** | Lists every URL before render and fails closed on dismiss. | [Carbon Modal](https://carbondesignsystem.com/components/modal/usage/) |
| SH-8 | Empty or missing route | **Empty state** | Shown for a deep link to a removed block. | [Primer Blankslate](https://primer.style/product/components/blankslate/) |

## D. Candidate types (proposal)

These patterns repeat in the project's artifacts but have no type. Today they would be `sec` or untyped. Each would be a config entry, not parser code, except `NEW-6`.

| ID | Candidate | Seen in | Component | Description | Examples |
|---|---|---|---|---|---|
| NEW-1 | `decision` (Decision / Rejected / Why) | [design.md:31-33](openspec/changes/001-beautifact-v1/design.md#L31-L33) | **Decision card with three slots** | Chosen option prominent, rejected muted, why as a footer. | [Atlassian Section message](https://atlassian.design/components/section-message) · [GOV.UK Summary list](https://design-system.service.gov.uk/components/summary-list/) |
| NEW-2 | `note` with `/risk`, `/info`, `/pin` variants (⚠️ and 📌 lines) | [external request audit](UI-BACKLOG.md#usc-1-external-request-audit) | **Callout** | Icon, tone, and body. | [Primer Banner](https://primer.style/product/components/banner/) · [Shoelace Alert](https://shoelace.style/components/alert) · [Carbon Notification](https://carbondesignsystem.com/components/notification/usage/) |
| NEW-3 | `scope` (IN / OUT, Goals / Non-Goals) | [specs.md:26](specs.md#L27) | **Two-column do / don't panel** | Paired lists with opposite tones. | [Shoelace Split Panel](https://shoelace.style/components/split-panel) · [Carbon Structured list](https://carbondesignsystem.com/components/structured-list/usage/) |
| NEW-4 | `meta` (Status / Delivers / Depends on) | [tasks.md:12-14](openspec/changes/001-beautifact-v1/tasks.md#L12-L14) | **Key-value header strip** | Status as a state label, the rest as pairs. | [Ant Descriptions](https://ant.design/components/descriptions) · [GOV.UK Phase banner](https://design-system.service.gov.uk/components/phase-banner/) |
| NEW-5 | `question` (Open Questions, 🟨 calls) | `design.md` «Open Questions» | **Question card with answer slot** | Open or answered state. | [GOV.UK Details](https://design-system.service.gov.uk/components/details/) · [Primer StateLabel](https://primer.style/product/components/state-label/) |
| NEW-6 | `table` (cost tables, rule tables) | [specs.md:151](specs.md#L151) | **Data table** | Sortable only when large, and scrolls on small screens. Needs a table node in the parser first. | [GOV.UK Table](https://design-system.service.gov.uk/components/table/) · [Ant Table](https://ant.design/components/table) |
| NEW-7 | `code` with `/contract`, `/cli` variants | [specs.md §7](specs.md#L185) | **Code block with title and copy** | Language label and a wrap toggle. | [Carbon Code snippet](https://carbondesignsystem.com/components/code-snippet/usage/) |

## E. Diagrams and graphics

- [RF-09](specs.md#L98) allows Mermaid or SVG source only. Other diagram languages are out of scope.
- The parser makes no network call, so a chart or graph library must ship inside the shared script.

### «diagram» by kind

| ID | SDD content | Diagram kind | Component notes | Examples |
|---|---|---|---|---|
| DK-1 | Main flow, wizard flow, lint flow ([§3](specs.md#L44), [§9](specs.md#L267)) | **Flowchart** | Replaces the ASCII flows. Decision nodes keep their yes / no labels. | [Mermaid Flowchart](https://mermaid.js.org/syntax/flowchart.html) |
| DK-2 | Hook, parser, and subagent exchange over time | **Sequence diagram** | One lane per actor (AI, hook, parser, user). | [Mermaid Sequence](https://mermaid.js.org/syntax/sequenceDiagram.html) |
| DK-3 | ID lifecycle ([§6](specs.md#L174)) | **State diagram** | States «active» and «removed», with the build as the transition. | [Mermaid State](https://mermaid.js.org/syntax/stateDiagram.html) |
| DK-4 | Data model ([§6](specs.md#L161)), Spec Kit «Key Entities» | **Entity or class diagram** | Entities as boxes with fields and relation lines. | [Mermaid ER](https://mermaid.js.org/syntax/entityRelationshipDiagram.html) · [Mermaid Class](https://mermaid.js.org/syntax/classDiagram.html) |
| DK-5 | Layers and modules | **Architecture diagram** | Grouped boxes for `src/`, `beautifact/`, and agent tools. | [Mermaid C4](https://mermaid.js.org/syntax/c4.html) · [Mermaid Architecture](https://mermaid.js.org/syntax/architecture.html) · [Mermaid Block](https://mermaid.js.org/syntax/block.html) |
| DK-6 | Slices, phases, migration plan | **Gantt or timeline** | Bars per slice with dependencies. | [Mermaid Gantt](https://mermaid.js.org/syntax/gantt.html) · [Mermaid Timeline](https://mermaid.js.org/syntax/timeline.html) |
| DK-7 | Spec Kit user story as a journey | **User journey** | Steps with a satisfaction score per actor. | [Mermaid User Journey](https://mermaid.js.org/syntax/userJourney.html) |
| DK-8 | Requirement to task to test | **Requirement diagram or Sankey** | Shows what satisfies and verifies each requirement. | [Mermaid Requirement](https://mermaid.js.org/syntax/requirementDiagram.html) · [Mermaid Sankey](https://mermaid.js.org/syntax/sankey.html) |
| DK-9 | Scope and capability map | **Mindmap or treemap** | Capabilities as branches, sized by requirement count. | [Mermaid Mindmap](https://mermaid.js.org/syntax/mindmap.html) · [Mermaid Treemap](https://mermaid.js.org/syntax/treemap.html) |
| DK-10 | Priority against effort | **Quadrant chart** | One dot per requirement. | [Mermaid Quadrant](https://mermaid.js.org/syntax/quadrantChart.html) |
| DK-11 | Tasks by status | **Kanban** | Static board written by the AI. | [Mermaid Kanban](https://mermaid.js.org/syntax/kanban.html) |
| DK-12 | Branch or rollout plan | **Git graph** | Branches and merges of a migration. | [Mermaid GitGraph](https://mermaid.js.org/syntax/gitgraph.html) |
| DK-13 | Numbers written in a diagram block | **XY or pie chart** | Small bar, line, or share chart. | [Mermaid XY Chart](https://mermaid.js.org/syntax/xyChart.html) · [Mermaid Pie](https://mermaid.js.org/syntax/pie.html) |

### Diagram frame (parts every diagram shares)

| ID | Part | Component | Description | Examples |
|---|---|---|---|---|
| DF-1 | Colours | **Diagram theme** | Maps the diagram's colours to the page tokens, light and dark. | [Mermaid Theming](https://mermaid.js.org/config/theming.html) |
| DF-2 | Screen readers | **Accessible title and description** | Read from the source, with the text source as fallback. | [Mermaid Accessibility](https://mermaid.js.org/config/accessibility.html) |
| DF-3 | Large diagrams | **Pan and zoom** | Drag, wheel, and reset. | [svg-pan-zoom](https://github.com/bumbu/svg-pan-zoom) |
| DF-4 | SVG source | **Sanitizer** | Removes scripts and handlers before the SVG is shown. | [DOMPurify](https://github.com/cure53/DOMPurify) |
| DF-5 | Node that names a block ID | **Node opens a block** | The node opens the hover card of `X-3`. Needs a spec rule first. | [Radix Hover Card](https://www.radix-ui.com/primitives/docs/components/hover-card) |
| DF-6 | Colour meaning | **Legend** | Lists what each colour or shape means. | [Carbon Legends](https://carbondesignsystem.com/data-visualization/legends/) |
| DF-7 | Source that does not render | **Failure state** | Shows the source and one error line. | [Carbon Code snippet](https://carbondesignsystem.com/components/code-snippet/usage/) · [Atlassian Inline message](https://atlassian.design/components/inline-message) |
| DF-8 | Slow render | **Placeholder** | Holds the figure's space until it draws. | [Shoelace Skeleton](https://shoelace.style/components/skeleton) |
| DF-9 | Generated graphs (`GR-1`) | **Layout engine** | Places nodes and edges automatically. | [dagre](https://github.com/dagrejs/dagre) · [elkjs](https://github.com/kieler/elkjs) |

### Graphics built from page data

The AI does not write these. A component builds them from the data attributes and the JSON index.

| ID | Data | Component | Description | Examples |
|---|---|---|---|---|
| GR-1 | Citations (`data-depends`, `data-mentions`, `data-builds`) | **Dependency graph** | Blocks as nodes, relations as edges, click to open. | [Cytoscape.js](https://js.cytoscape.org/) · [React Flow](https://reactflow.dev/) · [D3](https://d3js.org/) |
| GR-2 | `.must` requirements that have a task | **Coverage ring or meter** | Share covered, with the gap count. | [Ant Progress](https://ant.design/components/progress) · [APG Meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter/) |
| GR-3 | Tasks done per slice | **Stacked progress bar** | One bar per slice. | [Polaris ProgressBar](https://polaris.shopify.com/components/feedback-indicators/progress-bar) · [Atlassian Progress bar](https://atlassian.design/components/progress-bar) |
| GR-4 | Cost table ([§5](specs.md#L151)) | **Bar chart** | Compares plain Markdown with hinted Markdown. | [Carbon simple charts](https://carbondesignsystem.com/data-visualization/simple-charts/) · [Chart.js](https://www.chartjs.org/docs/latest/) · [Vega-Lite](https://vega.github.io/vega-lite/) |
| GR-5 | Goal and limit numbers (🎯 lines, `500 ms`, Spec Kit `SC-001`) | **Stat tile with target** | Big number, unit, and the target beside it. | [Ant Statistic](https://ant.design/components/statistic) · [Tremor](https://www.tremor.so/) |
| GR-6 | Versions in `history/` | **Version timeline** | One dot per version with its change counts. | [Ant Timeline](https://ant.design/components/timeline) · [MUI Timeline](https://mui.com/material-ui/react-timeline/) |
| GR-7 | Diff counts (added, changed, removed) | **Counters** | Three small counts on the page header and the menu. | [Primer CounterLabel](https://primer.style/product/components/counter-label/) · [Atlassian Badge](https://atlassian.design/components/badge) |
| GR-8 | File trees written as ASCII | **Tree view** | Folders fold, files show their comment. | [Carbon Tree view](https://carbondesignsystem.com/components/tree-view/usage/) · [Primer TreeView](https://primer.style/product/components/tree-view/) · [MUI Tree View](https://mui.com/x/react-tree-view/) |
| GR-9 | Priority mix (must, should, could, wont) | **Segmented bar** | One bar split by priority. | [Carbon chart types](https://carbondesignsystem.com/data-visualization/chart-types/) |
| GR-10 | Bullet emoji (🎯 📌 ⚠️ 🧱) | **Icon set** | Each emoji maps to one icon and tone. | [Octicons](https://primer.style/octicons/) · [Carbon pictograms](https://carbondesignsystem.com/elements/pictograms/library/) · [Shoelace Icon](https://shoelace.style/components/icon) |
| GR-11 | Relations between two visible blocks | **Connector lines** | Draws a line from a task to its requirement on hover. | [LeaderLine](https://anseki.github.io/leader-line/) |
| GR-12 | Traceability matrix ([RF-39](UI-BACKLOG.md#rf-39)) | **Heat map** | Cell colour by coverage, gaps empty. | [Carbon Charts](https://charts.carbondesignsystem.com/) · [Ant Table](https://ant.design/components/table) |

## F. Framework formats

Framework files follow the same hint rule as any Markdown ([RF-11](specs.md#L102)). Each row gives the type that fits and its component.

### OpenSpec

Format reference: [OpenSpec](https://github.com/Fission-AI/OpenSpec) and this project's `openspec/changes/001-beautifact-v1/`.

| ID | Artifact part | Type | Component | Description | Examples |
|---|---|---|---|---|---|
| OS-1 | proposal «Why» | `sec` | **Lead paragraph** | Larger intro text under the page title. | [Primer PageHeader](https://primer.style/product/components/page-header/) · [Atlassian Page header](https://atlassian.design/components/page-header) |
| OS-2 | proposal «What Changes», with **BREAKING** marks | `sec` | **Change list with a breaking badge** | One row per change. The badge is loud. | [Carbon List](https://carbondesignsystem.com/components/list/usage/) · [GOV.UK Tag](https://design-system.service.gov.uk/components/tag/) |
| OS-3 | proposal «Capabilities», New and Modified | `sec` | **Capability cards** | One card per capability, linked to its spec delta. | [Ant Card](https://ant.design/components/card) · [Polaris Callout card](https://polaris.shopify.com/components/layout-and-structure/callout-card) |
| OS-4 | proposal «Impact» | `sec` | **Tagged impact list** | A tag per area: code, API, dependencies. | [Primer Token](https://primer.style/product/components/token/) · [Ant Tag](https://ant.design/components/tag) |
| OS-5 | design «Goals / Non-Goals» | `scope` (`NEW-3`) | **Two-column panel** | Goals left, non-goals right. | [Carbon Structured list](https://carbondesignsystem.com/components/structured-list/usage/) |
| OS-6 | design «Decisions» | `decision` (`NEW-1`) | **Decision card** | See `NEW-1`. | [Atlassian Section message](https://atlassian.design/components/section-message) |
| OS-7 | design «Risks / Trade-offs», `[risk] → mitigation` ([design.md:88](openspec/changes/001-beautifact-v1/design.md#L88)) | `note/risk` (`NEW-2`) | **Risk and mitigation pair** | Two slots joined by an arrow. | [GOV.UK Summary list](https://design-system.service.gov.uk/components/summary-list/) · [Ant Alert](https://ant.design/components/alert) |
| OS-8 | design «Migration Plan» | `steps` | **Timeline** | Ordered stages with the rollback as the last row. | [Primer Timeline](https://primer.style/product/components/timeline/) · [GOV.UK Step by step](https://design-system.service.gov.uk/patterns/step-by-step-navigation/) |
| OS-9 | design «Open Questions», often «(none yet)» | `question` (`NEW-5`) | **Question cards or empty state** | The empty case has its own look. | [Ant Empty](https://ant.design/components/empty) |
| OS-10 | tasks `## 1. Group` with `- [ ] 1.1` | `steps` | **Grouped checklist with group progress** | One progress bar per group. | [GOV.UK Task list](https://design-system.service.gov.uk/components/task-list/) · [Polaris ProgressBar](https://polaris.shopify.com/components/feedback-indicators/progress-bar) |
| OS-11 | delta `## ADDED / MODIFIED / REMOVED / RENAMED Requirements` | `sec` | **Delta group with an operation badge** | One colour per operation, and a filter by operation. | [Primer StateLabel](https://primer.style/product/components/state-label/) · [Carbon Content switcher](https://carbondesignsystem.com/components/content-switcher/usage/) |
| OS-12 | `### Requirement:` with SHALL or MUST | `req` | **Card with normative keyword highlight** | SHALL and MUST stand out in the sentence. | [MDN mark](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/mark) · [Primer Label](https://primer.style/product/components/label/) |
| OS-13 | `#### Scenario:` with **WHEN** and **THEN** | `ac` | **Definition list (`AC-1`)** | There is no Given row, so the layout must not leave a hole. | [GOV.UK Summary list](https://design-system.service.gov.uk/components/summary-list/) |
| OS-14 | MODIFIED requirement | `req` | **Before and after view** | Compares with the copy in `openspec/specs/`. | [Shoelace Split Panel](https://shoelace.style/components/split-panel) · [diff2html](https://diff2html.xyz/) |
| OS-15 | REMOVED requirement with Reason and Migration | `req` | **Tombstone card (`REQ-7`)** | Two labelled slots: reason and migration. | [Primer StateLabel](https://primer.style/product/components/state-label/) |
| OS-16 | RENAMED requirement, FROM and TO | `req` | **Rename row** | Old name, arrow, new name. | [Carbon Structured list](https://carbondesignsystem.com/components/structured-list/usage/) |
| OS-17 | main spec «Purpose» | `sec` | **Inset panel (`SEC-5`)** | One short paragraph set apart. | [GOV.UK Inset text](https://design-system.service.gov.uk/components/inset-text/) |

### Spec Kit

Headings come from the [spec](https://github.com/github/spec-kit/blob/main/templates/spec-template.md), [plan](https://github.com/github/spec-kit/blob/main/templates/plan-template.md), and [tasks](https://github.com/github/spec-kit/blob/main/templates/tasks-template.md) templates, read on 2026-11-16.

| ID | Artifact part | Type | Component | Description | Examples |
|---|---|---|---|---|---|
| SK-1 | `### User Story 1 - Title (Priority: P1)` | `req`, or a new `story` | **Story card** | Slots: priority badge, narrative, «Why this priority», «Independent Test». | [Shoelace Card](https://shoelace.style/components/card) · [Atlassian Lozenge](https://atlassian.design/components/lozenge) |
| SK-2 | «Acceptance Scenarios», one numbered line with **Given**, **When**, **Then** | `ac` | **Inline chip sentence (`AC-5`)** | All three labels sit in one list item. [RF-06](specs.md#L95) reads a label at the start of an item, so test this first. | [Material 3 Chips](https://m3.material.io/components/chips/overview) |
| SK-3 | «Edge Cases», written as questions | `question` (`NEW-5`) | **Question accordion** | Question as the toggle, answer inside. | [GOV.UK Details](https://design-system.service.gov.uk/components/details/) · [Ant Collapse](https://ant.design/components/collapse) |
| SK-4 | `- **FR-001**: System MUST …` | `req` | **Requirement row with a framework ID chip** | `FR-001` shows beside the bf ID. | [Carbon Contained list](https://carbondesignsystem.com/components/contained-list/usage/) · [Primer Token](https://primer.style/product/components/token/) |
| SK-5 | `[NEEDS CLARIFICATION: …]` inside any line | inline | **Inline highlight and a menu count** | The page shows how many remain. | [Primer InlineMessage](https://primer.style/product/components/inline-message/) · [Ant Badge](https://ant.design/components/badge) |
| SK-6 | «Key Entities» | `sec` | **Entity cards, or the diagram of `DK-4`** | Name, meaning, and relations. | [Ant Card](https://ant.design/components/card) |
| SK-7 | «Success Criteria», `SC-001` | new `metric` | **Metric tile (`GR-5`)** | The measurable number stands out. | [Ant Statistic](https://ant.design/components/statistic) |
| SK-8 | «Assumptions» | `note` (`NEW-2`) | **Callout list** | Quiet tone, one line each. | [GOV.UK Inset text](https://design-system.service.gov.uk/components/inset-text/) |
| SK-9 | plan «Technical Context», `**Language/Version**: …` | `meta` (`NEW-4`) | **Key-value grid** | Eight pairs in two columns. | [Ant Descriptions](https://ant.design/components/descriptions) · [GOV.UK Summary list](https://design-system.service.gov.uk/components/summary-list/) |
| SK-10 | plan «Constitution Check» gates | `steps` | **Gate checklist** | Pass or fail per gate, and the overall result. | [Carbon status indicators](https://carbondesignsystem.com/patterns/status-indicator-pattern/) · [GOV.UK Tag](https://design-system.service.gov.uk/components/tag/) |
| SK-11 | plan «Project Structure» tree | `diagram` or `code` | **Tree view (`GR-8`)** | Built from the ASCII tree. | [Carbon Tree view](https://carbondesignsystem.com/components/tree-view/usage/) |
| SK-12 | plan «Complexity Tracking» table | `table` (`NEW-6`) ⚙️ | **Data table or decision cards** | Violation, why needed, alternative rejected. | [GOV.UK Table](https://design-system.service.gov.uk/components/table/) |
| SK-13 | tasks `## Phase N` | `sec` | **Phase tracker** | Phases in order with progress and the blocking phase marked. | [Atlassian Progress tracker](https://atlassian.design/components/progress-tracker) · [GOV.UK Step by step](https://design-system.service.gov.uk/patterns/step-by-step-navigation/) |
| SK-14 | `- [ ] T012 [P] [US1] … path` | `steps` | **Task row with chips** | ID chip, «parallel» badge, story tag, and the path as code. | [Primer Token](https://primer.style/product/components/token/) · [Atlassian Tag](https://atlassian.design/components/tag) |
| SK-15 | `**Checkpoint**:` line | `note` (`NEW-2`) | **Milestone divider** | A labelled line between task groups. | [Ant Divider](https://ant.design/components/divider) |
| SK-16 | «🎯 MVP» mark on a phase | modifier | **Badge** | One per document at most. | [Polaris Badge](https://polaris.shopify.com/components/feedback-indicators/badge) |
| SK-17 | «Dependencies & Execution Order» | `diagram` or `steps` | **Dependency graph or Gantt** | See `DK-6` and `GR-1`. | [Mermaid Gantt](https://mermaid.js.org/syntax/gantt.html) · [Frappe Gantt](https://frappe.io/gantt) |
| SK-18 | Files outside the default watch list (`research.md`, `data-model.md`, `quickstart.md`, `contracts/`, checklists) | several | **Reuse** | Decision card, entity diagram, step list, code block, checklist. | none new |

## G. More options per default type

Extra components for the uses in group A. Overlap with earlier rows is intended.

### «sec»

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| SEC-6 | Long section with many blocks | **Sticky header with outline** | The title stays in view and lists the blocks. | [Ant Affix](https://ant.design/components/affix) · [Ant Anchor](https://ant.design/components/anchor) |
| SEC-7 | Section overview | **Tile grid** | Each child block is a tile with its title and status. | [Carbon Tile](https://carbondesignsystem.com/components/tile/usage/) · [Ant Card](https://ant.design/components/card) |
| SEC-8 | Reading sections in order | **Previous and next pager** | Links to the neighbour sections. | [GOV.UK Pagination](https://design-system.service.gov.uk/components/pagination/) · [Primer Pagination](https://primer.style/product/components/pagination/) |
| SEC-9 | Subsection opened beside the page | **Side sheet** | The page stays visible behind it. | [Material 3 Side sheets](https://m3.material.io/components/side-sheets/overview) · [shadcn Sheet](https://ui.shadcn.com/docs/components/sheet) · [Ant Drawer](https://ant.design/components/drawer) |
| SEC-10 | Section status at a glance | **Page header with counters** | Tasks done, changed blocks, open questions. | [Primer PageHeader](https://primer.style/product/components/page-header/) · [Atlassian Page header](https://atlassian.design/components/page-header) |
| SEC-11 | Ordered sections as a guided read | **Step-by-step navigation** | Numbered sections, one open at a time. | [GOV.UK Step by step](https://design-system.service.gov.uk/patterns/step-by-step-navigation/) |
| SEC-12 | Spec beside its tasks | **Resizable panes** | Two sections side by side with a drag handle. | [shadcn Resizable](https://ui.shadcn.com/docs/components/resizable) · [APG Window splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/) |

### «req»

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| REQ-9 | Requirement opened while the list stays visible | **List with a detail side sheet** | Click a row and the detail slides in. | [Material 3 Side sheets](https://m3.material.io/components/side-sheets/overview) · [Shoelace Drawer](https://shoelace.style/components/drawer) |
| REQ-10 | Requirements as sortable rows | **Index table** | Columns: ID, title, priority, tasks, scenarios. | [Polaris Index table](https://polaris.shopify.com/components/tables/index-table) · [Carbon Data table](https://carbondesignsystem.com/components/data-table/usage/) |
| REQ-11 | Requirements grouped by priority | **Board** | Columns «must», «should», «could», «wont». | [Mermaid Kanban](https://mermaid.js.org/syntax/kanban.html) · [Atlassian Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop/about) |
| REQ-12 | Requirement with several faces | **Tabbed card** | Tabs: text, scenarios, tasks, history. | [Atlassian Tabs](https://atlassian.design/components/tabs) · [Polaris Tabs](https://polaris.shopify.com/components/navigation/tabs) |
| REQ-13 | Requirement folded to its title | **Collapsible card** | Title row with a toggle. | [Polaris Collapsible](https://polaris.shopify.com/components/utilities/collapsible) · [Radix Collapsible](https://www.radix-ui.com/primitives/docs/components/collapsible) |
| REQ-14 | Chain of `^` dependencies | **Dependency trail** | A short chain of ID chips in the card. | [Ant Breadcrumb](https://ant.design/components/breadcrumb) · [Cytoscape.js](https://js.cytoscape.org/) |
| REQ-15 | Rollup of tasks done and scenarios accepted | **Card footer meters** | Two small meters. | [APG Meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter/) · [Atlassian Progress bar](https://atlassian.design/components/progress-bar) |
| REQ-16 | `.must.warn` that needs attention | **Callout card** | Stronger frame than the plain warning state. | [Polaris Callout card](https://polaris.shopify.com/components/layout-and-structure/callout-card) · [Atlassian Banner](https://atlassian.design/components/banner) |
| REQ-17 | Filter requirements by priority | **Filter chips** | Toggle one or more priorities. | [Material 3 Chips](https://m3.material.io/components/chips/overview) · [Radix Toggle Group](https://www.radix-ui.com/primitives/docs/components/toggle-group) · [Polaris Filters](https://polaris.shopify.com/components/selection-and-input/filters) |

### «ac»

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| AC-8 | Scenario as three columns | **Three-column scenario card** | Given, When, Then side by side. | [Carbon Structured list](https://carbondesignsystem.com/components/structured-list/usage/) · [Ant Flex](https://ant.design/components/flex) |
| AC-9 | Many scenarios of one shape | **Scenario table** | One row per scenario. | [GOV.UK Table](https://design-system.service.gov.uk/components/table/) · [Polaris Data table](https://polaris.shopify.com/components/tables/data-table) |
| AC-10 | One scenario at a time during acceptance | **Scenario carousel** | Next and previous, with a position count. | [Shoelace Carousel](https://shoelace.style/components/carousel) · [APG Carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/) |
| AC-11 | End of an acceptance run | **Result panel** | Passed, failed, and skipped counts. | [Ant Result](https://ant.design/components/result) · [GOV.UK Panel](https://design-system.service.gov.uk/components/panel/) |
| AC-12 | Pass, fail, or skip per scenario | **Radio group** | Three choices, value kept. | [GOV.UK Radios](https://design-system.service.gov.uk/components/radios/) · [Shoelace Radio group](https://shoelace.style/components/radio-group) · [Material 3 Segmented buttons](https://m3.material.io/components/segmented-buttons/overview) |
| AC-13 | Review of all answers | **Check-answers summary** | Each scenario with its answer and a change link. | [GOV.UK Check answers](https://design-system.service.gov.uk/patterns/check-answers/) |
| AC-14 | Note on a failed scenario | **Text area under the scenario** | Appears only on «fail». | [Shoelace Textarea](https://shoelace.style/components/textarea) |
| AC-15 | Scenario as a picture | **Generated mini flow** | Three nodes built from the fields. | [Mermaid Flowchart](https://mermaid.js.org/syntax/flowchart.html) |

### «steps»

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| STP-7 | Tasks by status | **Board** | Columns «to do», «doing», «done». | [Mermaid Kanban](https://mermaid.js.org/syntax/kanban.html) · [Atlassian Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop/about) |
| STP-8 | Tasks on a time axis | **Gantt** | Bars per task, grouped by slice. | [Mermaid Gantt](https://mermaid.js.org/syntax/gantt.html) · [Frappe Gantt](https://frappe.io/gantt) |
| STP-9 | Tasks as rows | **Index table** | Columns: number, text, builds, done when, status. | [Polaris Index table](https://polaris.shopify.com/components/tables/index-table) · [Ant Table](https://ant.design/components/table) |
| STP-10 | Nested tasks (`1` over `1.1`) | **Tree checklist** | Checking a parent reflects its children. | [Ant Tree](https://ant.design/components/tree) · [MUI Tree View](https://mui.com/x/react-tree-view/) |
| STP-11 | Procedure with a current step | **Stepper with an active step** | Done, current, and pending look different. | [Carbon Progress indicator](https://carbondesignsystem.com/components/progress-indicator/usage/) · [Material 3 Progress indicators](https://m3.material.io/components/progress-indicators/overview) |
| STP-12 | Tasks as a history | **Timeline with status dots** | Vertical line, one dot per task. | [MUI Timeline](https://mui.com/material-ui/react-timeline/) · [Primer Timeline](https://primer.style/product/components/timeline/) |
| STP-13 | Task group folded | **Collapsible group with a counter** | Header shows `3 / 5`. | [Polaris Collapsible](https://polaris.shopify.com/components/utilities/collapsible) · [Primer CounterLabel](https://primer.style/product/components/counter-label/) |
| STP-14 | Show done or pending only | **Content switcher** | Two or three choices above the list. | [Carbon Content switcher](https://carbondesignsystem.com/components/content-switcher/usage/) · [Ant Segmented](https://ant.design/components/segmented) |
| STP-15 | Status beyond a checkbox («blocked», «in progress») | **Status tag** | One tag at the end of the row. | [GOV.UK Tag](https://design-system.service.gov.uk/components/tag/) · [Polaris Badge](https://polaris.shopify.com/components/feedback-indicators/badge) |

### «diagram»

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| DIA-7 | Diagram beside its prose | **Split figure** | Text left, figure right, with a drag handle. | [shadcn Resizable](https://ui.shadcn.com/docs/components/resizable) · [Shoelace Split Panel](https://shoelace.style/components/split-panel) |
| DIA-8 | Several diagrams in one section | **Gallery** | Thumbnails that open large. | [Shoelace Carousel](https://shoelace.style/components/carousel) · [Ant Image](https://ant.design/components/image) |
| DIA-9 | Copy the source, save the picture | **Figure toolbar** | Small buttons over the figure. | [APG Toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/) · [Shoelace Button group](https://shoelace.style/components/button-group) |
| DIA-10 | Flow shown one step at a time | **Animated reveal** | Steps appear in order. Off under reduced motion. | [Shoelace Animation](https://shoelace.style/components/animation) · [MDN prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) |
| DIA-11 | Diagram opened from a citation | **Side sheet** | The reader keeps their place. | [Material 3 Side sheets](https://m3.material.io/components/side-sheets/overview) |

## H. Other artifacts and plain Markdown

### Review entries and spec patterns

The entry shapes come from [`writing.md`](.claude/rules/writing.md). The rest repeat in `specs.md` and `tasks.md`.

| ID | Pattern | Component | Description | Examples |
|---|---|---|---|---|
| ART-1 | «What to check» bullets | **Pinned review panel** | Stays at the top of the page. | [GOV.UK Notification banner](https://design-system.service.gov.uk/components/notification-banner/) · [Polaris Callout card](https://polaris.shopify.com/components/layout-and-structure/callout-card) |
| ART-2 | Decision entry `- [ ] D3 🧭` | **Approvable decision card** | `NEW-1` plus a checkbox whose value is kept. | [Carbon Checkbox](https://carbondesignsystem.com/components/checkbox/usage/) |
| ART-3 | Change entry `C2 ✏️` with Before, After, Why | **Before and after card** | Two panes, with the reason below. | [Shoelace Split Panel](https://shoelace.style/components/split-panel) · [diff2html](https://diff2html.xyz/) |
| ART-4 | Question entry `Q1 ❓` with 🅰️, 🅱️, and ⭐ Recommended | **Option cards** | One selectable card per option. The recommended one has a badge. | [Carbon Tile (selectable)](https://carbondesignsystem.com/components/tile/usage/) · [GOV.UK Radios](https://design-system.service.gov.uk/components/radios/) · [GOV.UK Question pages](https://design-system.service.gov.uk/patterns/question-pages/) |
| ART-5 | Test entry with 📥 Input and 🎯 Expected output | **Test case card** | Scenario title and two code slots. | [Carbon Code snippet](https://carbondesignsystem.com/components/code-snippet/usage/) · [Ant Descriptions](https://ant.design/components/descriptions) |
| ART-6 | Acceptance step `A4` with 👉 Do and 👀 You should see | **Do and see row** | Checkbox, action, and expected result. | [GOV.UK Task list](https://design-system.service.gov.uk/components/task-list/) · [Polaris Choice list](https://polaris.shopify.com/components/selection-and-input/choice-list) |
| ART-7 | Closing checkbox summary per group | **Approval summary bar** | Groups approved out of the total. | [GOV.UK Check answers](https://design-system.service.gov.uk/patterns/check-answers/) · [Atlassian Progress bar](https://atlassian.design/components/progress-bar) |
| ART-8 | Tag legend (🔵 `[logic]`, 🟠 `[ui]`) | **Legend with filter chips** | The legend also filters the entries. | [Carbon Legends](https://carbondesignsystem.com/data-visualization/legends/) · [Material 3 Chips](https://m3.material.io/components/chips/overview) |
| ART-9 | Spec IDs `RF-02`, `RNF-07`, `CA-03` with `[M]` or `[S]` | **Framework ID chip and priority letter** | The spec's own ID, shown beside the bf ID. | [Primer Token](https://primer.style/product/components/token/) · [Atlassian Lozenge](https://atlassian.design/components/lozenge) |
| ART-10 | Edge-case bullets that start with an emoji ([§9](specs.md#L280)) | **Icon list** | The emoji becomes the row's icon (`GR-10`). | [Polaris List](https://polaris.shopify.com/components/lists/list) · [Carbon List](https://carbondesignsystem.com/components/list/usage/) |
| ART-11 | CLI contract lines ([§7](specs.md#L236)) | **Command reference rows** | Command, meaning, and a copy button. | [Carbon Code snippet (single line)](https://carbondesignsystem.com/components/code-snippet/usage/) · [Atlassian Code](https://atlassian.design/components/code) |
| ART-12 | Config JSON example ([§7](specs.md#L212)) | **JSON tree viewer** | Keys fold and values keep their type colour. | [json-viewer](https://github.com/alenaksu/json-viewer) · [Shoelace Tree](https://shoelace.style/components/tree) |
| ART-13 | Glossed term, «idempotent (safe to repeat)» | **Definition tooltip** | The gloss shows on hover or focus. | [Carbon Tooltip](https://carbondesignsystem.com/components/tooltip/usage/) · [Primer Tooltip](https://primer.style/product/components/tooltip/) |
| ART-14 | Slice status «accepted» or «in progress» ([tasks.md:12](openspec/changes/001-beautifact-v1/tasks.md#L12)) | **Status label** | One fixed word list. | [Primer StateLabel](https://primer.style/product/components/state-label/) · [Polaris Badge](https://polaris.shopify.com/components/feedback-indicators/badge) |

### Plain Markdown elements

- As read in [`markdown.ts`](src/markdown.ts), the block nodes are heading, paragraph, list, code, and html.
- Inline, the parser writes code, bold, and links. Anything else reaches the page as text.
- ⚙️ rows need parser support, or a component that reads the raw text.

| ID | Element | Component | Description | Examples |
|---|---|---|---|---|
| MD-1 | Heading | **Heading with a copy-link control** | The link appears on hover and focus. | [Shoelace Copy button](https://shoelace.style/components/copy-button) |
| MD-2 | Paragraph | **Prose typography** | Line length, spacing, and font scale. | [Tufte CSS](https://edwardtufte.github.io/tufte-css/) |
| MD-3 | List, nested up to 32 levels | **List styles** | Indent stops growing after a few levels. | [Carbon List](https://carbondesignsystem.com/components/list/usage/) · [Polaris List](https://polaris.shopify.com/components/lists/list) · [Material 3 Lists](https://m3.material.io/components/lists/overview) |
| MD-4 | Code fence with a language | **Highlighted code block** | Colours per language, with copy. | [Shiki](https://shiki.style/) · [Prism](https://prismjs.com/) · [highlight.js](https://highlightjs.org/) |
| MD-5 | Inline code | **Inline code token** | Path, command, or value in a line. | [Atlassian Code](https://atlassian.design/components/code) |
| MD-6 | Bold label at the start of a line (`**Status:**`) | **Label and value styling** | The label aligns in a column. | [Ant Descriptions](https://ant.design/components/descriptions) |
| MD-7 | Link | **Link styles** | External links carry a mark. | [Carbon Link](https://carbondesignsystem.com/components/link/usage/) · [APG Link](https://www.w3.org/WAI/ARIA/apg/patterns/link/) |
| MD-8 | Raw HTML, shown as text | **Escaped source box** | Looks like code, never runs. | [Carbon Code snippet](https://carbondesignsystem.com/components/code-snippet/usage/) |
| MD-9 | ⚙️ Table | **Data table** | See `NEW-6`. | [GOV.UK Table](https://design-system.service.gov.uk/components/table/) |
| MD-10 | ⚙️ Task checkbox `- [ ]` | **Checkbox** | The mark is plain text in the list item today. | [Atlassian Checkbox](https://atlassian.design/components/checkbox) · [Primer Checkbox](https://primer.style/product/components/checkbox/) · [Ant Checkbox](https://ant.design/components/checkbox) |
| MD-11 | ⚙️ Blockquote | **Quote** | A bar at the side and quieter text. | [GOV.UK Inset text](https://design-system.service.gov.uk/components/inset-text/) |
| MD-12 | ⚙️ Image | **Figure with zoom** | Caption slot, click to enlarge. | [Ant Image](https://ant.design/components/image) · [GOV.UK Images](https://design-system.service.gov.uk/styles/images/) |
| MD-13 | ⚙️ Horizontal rule | **Divider** | A plain line, with an optional label. | [Ant Divider](https://ant.design/components/divider) |
| MD-14 | ⚙️ Keyboard keys and formulas | **Key cap and formula** | Rare in specs, cheap to style. | [MDN kbd](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/kbd) · [KaTeX](https://katex.org/) |
| MD-15 | Aside beside a paragraph | **Margin note** | Sits in the margin on wide screens. | [Tufte CSS](https://edwardtufte.github.io/tufte-css/) |

## I. Navigation, review, and states

### Navigation and finding

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| NAV-1 | Search across pages, from the JSON index | **Search field with results** | Results name the file and the block. | [Carbon Search](https://carbondesignsystem.com/components/search/usage/) · [Material 3 Search](https://m3.material.io/components/search/overview) · [Carbon search pattern](https://carbondesignsystem.com/patterns/search-pattern/) |
| NAV-2 | Jump to a block by ID or title | **Command palette** | Opens with a key and filters as you type. | [cmdk](https://cmdk.paco.me/) · [shadcn Command](https://ui.shadcn.com/docs/components/command) · [APG Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) |
| NAV-3 | Menu on a medium screen | **Navigation rail** | Icons only, labels on hover. | [Material 3 Navigation rail](https://m3.material.io/components/navigation-rail/overview) |
| NAV-4 | Menu on a small screen | **Drawer menu** | Slides over the page. | [Material 3 Navigation drawer](https://m3.material.io/components/navigation-drawer/overview) · [shadcn Sidebar](https://ui.shadcn.com/docs/components/sidebar) |
| NAV-5 | Switch between a change's files | **Tabs** | Proposal, design, tasks, specs. | [Primer UnderlineNav](https://primer.style/product/components/underline-nav/) · [Ant Tabs](https://ant.design/components/tabs) |
| NAV-6 | Where the reader is | **Breadcrumb** | File, section, block. | [GOV.UK Breadcrumbs](https://design-system.service.gov.uk/components/breadcrumbs/) · [Primer Breadcrumbs](https://primer.style/product/components/breadcrumbs/) · [Atlassian Breadcrumbs](https://atlassian.design/components/breadcrumbs) |
| NAV-7 | Return after following a citation | **Back link** | Goes to the block the reader came from. | [GOV.UK Back link](https://design-system.service.gov.uk/components/back-link/) |
| NAV-8 | Back to top and quick actions | **Floating button** | Stays in a corner on long routes. | [Ant FloatButton](https://ant.design/components/float-button) · [MUI Speed dial](https://mui.com/material-ui/react-speed-dial/) |
| NAV-9 | Skip the menu with the keyboard | **Skip link** | First focusable element. | [GOV.UK Skip link](https://design-system.service.gov.uk/components/skip-link/) |
| NAV-10 | Changes, incidents, and progress per menu item | **Counter in the menu row** | A small number or dot. | [Primer CounterLabel](https://primer.style/product/components/counter-label/) · [Material 3 Badges](https://m3.material.io/components/badges/overview) |
| NAV-11 | Long menu | **Scroll area** | The menu scrolls apart from the page. | [Radix Scroll Area](https://www.radix-ui.com/primitives/docs/components/scroll-area) |
| NAV-12 | Block actions: copy ID, copy link, open diff | **Block menu** | A button on the block, or right click. | [Radix Context Menu](https://www.radix-ui.com/primitives/docs/components/context-menu) · [Shoelace Dropdown](https://shoelace.style/components/dropdown) |
| NAV-13 | Keyboard shortcuts | **Key hint** | Shows the key beside the action. | [Primer KeybindingHint](https://primer.style/product/components/keybinding-hint/) |

### Review workflow

`REV-5` and `REV-6` store a value. The source stays byte-identical, so that value lives outside the Markdown. The spec has not decided where.

| ID | Use | Component | Description | Examples |
|---|---|---|---|---|
| REV-1 | Show only changed blocks | **Toggle** | One switch in the page header. | [Carbon Toggle](https://carbondesignsystem.com/components/toggle/usage/) · [Primer ToggleSwitch](https://primer.style/product/components/toggle-switch/) · [Atlassian Toggle](https://atlassian.design/components/toggle) |
| REV-2 | Filter by type, priority, or status | **Filter bar** | Several filters with a clear-all. | [Polaris Filters](https://polaris.shopify.com/components/selection-and-input/filters) · [Material 3 Chips](https://m3.material.io/components/chips/overview) |
| REV-3 | Move through versions | **Range slider** | One stop per version in `history/`. | [Shoelace Range](https://shoelace.style/components/range) |
| REV-4 | Age of the page, «built 3 minutes ago» | **Relative time** | Updates while the page is open. | [Shoelace Relative time](https://shoelace.style/components/relative-time) · [Primer RelativeTime](https://primer.style/product/components/relative-time/) |
| REV-5 | Approve a block or a section | **Approve control** | Approve or ask for a change, value kept. | [Shoelace Button group](https://shoelace.style/components/button-group) · [Polaris Choice list](https://polaris.shopify.com/components/selection-and-input/choice-list) |
| REV-6 | Reviewer note on a block | **Comment thread** | Notes attached to the block ID. | [Atlassian Comment](https://atlassian.design/components/comment) |
| REV-7 | Copy feedback for the agent («change D7») | **Copy button with a confirmation** | Copies IDs and notes as text. | [Shoelace Copy button](https://shoelace.style/components/copy-button) · [Material 3 Snackbar](https://m3.material.io/components/snackbar/overview) · [Atlassian Flag](https://atlassian.design/components/flag) |
| REV-8 | Light or dark | **Theme switch** | Follows the system until changed. | [Shoelace Switch](https://shoelace.style/components/switch) · [APG Switch](https://www.w3.org/WAI/ARIA/apg/patterns/switch/) |
| REV-9 | First visit | **Tour** | Points at the menu, a citation, and the diff. | [Ant Tour](https://ant.design/components/tour) |
| REV-10 | Print or expand all ([RF-42](UI-BACKLOG.md#rf-42)) | **Page actions** | Two buttons in the page header. | [Carbon common actions](https://carbondesignsystem.com/patterns/common-actions/) |
| REV-11 | Moving between routes | **Route transition** | A short cross-fade. Off under reduced motion. | [MDN View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) |

### States every component needs

| ID | State | Component | Description | Examples |
|---|---|---|---|---|
| ST-1 | Loading (diagram, graph) | **Skeleton or spinner** | Keeps the layout still. | [Shoelace Skeleton](https://shoelace.style/components/skeleton) · [Shoelace Spinner](https://shoelace.style/components/spinner) · [Primer Skeleton loaders](https://primer.style/product/components/skeleton-loaders/) · [Carbon loading pattern](https://carbondesignsystem.com/patterns/loading-pattern/) |
| ST-2 | Empty (no tasks, «(none yet)») | **Empty state** | Says what is missing, never a blank box. | [Carbon empty states](https://carbondesignsystem.com/patterns/empty-states-pattern/) · [Atlassian Empty state](https://atlassian.design/components/empty-state) · [Polaris Empty state](https://polaris.shopify.com/components/layout-and-structure/empty-state) |
| ST-3 | Error (untyped, broken citation, render failure) | **Inline message** | Beside the block, with a link to the incident. | [Primer InlineMessage](https://primer.style/product/components/inline-message/) · [APG Alert](https://www.w3.org/WAI/ARIA/apg/patterns/alert/) |
| ST-4 | Hidden route that browser find can reach ([RF-43](UI-BACKLOG.md#rf-43), [RNF-10](UI-BACKLOG.md#rnf-10)) | **Hidden until found** | No layout cost while hidden. | [MDN hidden](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/hidden) · [MDN content-visibility](https://developer.mozilla.org/en-US/docs/Web/CSS/content-visibility) |
| ST-5 | Overflow (long title, wide code, 100 scenarios) | **Truncation and scroll rules** | One rule per slot. | [Carbon overflow content](https://carbondesignsystem.com/patterns/overflow-content/) |
| ST-6 | Light and dark | **Theme tokens** | Every colour comes from a token. | [Carbon Themes](https://carbondesignsystem.com/elements/themes/overview/) · [Shoelace Themes](https://shoelace.style/getting-started/themes) · [MDN prefers-color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme) |
| ST-7 | Narrow container (a card in a column) | **Container-based layout** | The card adapts to its own width. | [MDN Container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries) |
| ST-8 | Focus and pointer target ([RNF-09](UI-BACKLOG.md#rnf-09)) | **Focus ring and target size** | Visible focus, and targets of at least 24 px. | [WCAG Target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) · [WCAG Focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) |

### Keyboard and ARIA patterns

The reference pattern for each component family ([RNF-09](UI-BACKLOG.md#rnf-09)).

| ID | Component family | Used by | Pattern |
|---|---|---|---|
| A11Y-1 | Accordion and disclosure | `SEC-2`, `AC-4`, `REQ-13` | [APG Accordion](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/) · [APG Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) · [MDN details](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/details) |
| A11Y-2 | Tabs | `SEC-3`, `DIA-5`, `REQ-12` | [APG Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) |
| A11Y-3 | Dialog, drawer, consent modal | `REQ-2`, `DIA-4`, `SH-7` | [APG Dialog (modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [APG Alert dialog](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/) · [MDN dialog](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog) |
| A11Y-4 | Menu tree and file tree | `SH-1`, `GR-8`, `STP-10` | [APG Tree view](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/) |
| A11Y-5 | Hover card and tooltip | `X-3`, `ART-13` | [APG Tooltip](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/) · [WCAG Content on hover or focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) · [MDN Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API) |
| A11Y-6 | Checkbox and radio | `STP-2`, `AC-3`, `AC-12` | [APG Checkbox](https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/) · [APG Radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) |
| A11Y-7 | Table and matrix | `SH-3`, `REQ-10`, `STP-9` | [APG Table](https://www.w3.org/WAI/ARIA/apg/patterns/table/) · [APG Grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) |
| A11Y-8 | Menus and pickers | `SH-4`, `NAV-12` | [APG Menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/) · [APG Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) |
| A11Y-9 | Page regions | `SH-1`, `NAV-9` | [APG Landmarks](https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/) · [APG Breadcrumb](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/) |
| A11Y-10 | Web component surface | every component | [MDN slot](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/slot) · [MDN ::part](https://developer.mozilla.org/en-US/docs/Web/CSS/::part) · [Shoelace Customizing](https://shoelace.style/getting-started/customizing) |

## Summary

- [x] «sec»: `SEC-1` to `SEC-12`
- [x] «req»: `REQ-1` to `REQ-17`
- [x] «ac»: `AC-1` to `AC-15`
- [x] «steps»: `STP-1` to `STP-15`
- [x] «diagram»: `DIA-1` to `DIA-11`
- [x] Cross-cutting parts: `X-1` to `X-10`
- [x] Shell pieces: `SH-1` to `SH-8`
- [x] Candidate types: `NEW-1` to `NEW-7`
- [x] Diagram kinds: `DK-1` to `DK-13`
- [x] Diagram frame: `DF-1` to `DF-9`
- [x] Graphics from page data: `GR-1` to `GR-12`
- [x] OpenSpec: `OS-1` to `OS-17`
- [x] Spec Kit: `SK-1` to `SK-18`
- [x] Review entries and spec patterns: `ART-1` to `ART-14`
- [x] Plain Markdown: `MD-1` to `MD-15`
- [x] Navigation and finding: `NAV-1` to `NAV-13`
- [x] Review workflow: `REV-1` to `REV-11`
- [x] States: `ST-1` to `ST-8`
- [x] Keyboard and ARIA patterns: `A11Y-1` to `A11Y-10`
