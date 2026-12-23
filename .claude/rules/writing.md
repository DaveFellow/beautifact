---
paths:
  - "openspec/**"
  - "acceptance/**"
  - "*.md"
---

# Writing rules

These rules apply to every generated artifact (proposals, designs, test plans, review files, acceptance checklists, guides, agent reports), so the user can read and check them quickly. AI-only files (marked as such in their header) follow only rules 2 and 4.

A file the user reads and approves also follows these rules:

- **Write it in the chat style.** Every sentence follows [`chat-style.md`](chat-style.md): whole sentences, "you", and the real name of each thing.
- **Use lists before paragraphs.** Put each fact in its own bullet. Write a paragraph only when the ideas cannot be split.
- **Mark project terms with quotes and italics.** Write *«Order»*, not «Order» or *Order*. See Notation below.

1. **Open with «What to check»:** at most 5 bullets naming what needs the user's eyes. Everything else is reference.
2. **Entries, not prose.**
   - Each item is one entry with an **ID** and labeled lines, so the user can answer "approve D1–D6, change D7".
   - Entry shapes:
     - **Decision:** `- [ ] D3 🧭 «Order» storage`, then 📌 **Decision:**, ❌ **Rejected:**, 💡 **Why:**
     - **Change to approved content:** `- [ ] C2 ✏️ «Checkout»`, then 📄 **Before:**, ✏️ **After:**, 💡 **Why:**
     - **Question:** `- [ ] Q1 ❓ <question>`, then 🅰️ / 🅱️ options and ⭐ **Recommended:**
     - **Test** (`test-plan` files): the scenario first, then 📥 **Input:** and 🎯 **Expected output:**. Exact shape in `.claude/agents/test-planner.md`.
     - **Acceptance walk:** `## W1 «Place and cancel an order»` with one 🧰 **Setup, once:**, then checks `- [ ] W1.2 «Cancel order»` with 👉 **Do:** and 👀 **You should see:**. Exact shape in `.agents/skills/tdd/SKILL.md`.
3. **Short lines:** one fact per line, about 20 words at most. The first time a technical term appears, gloss it in plain words: "idempotent (safe to repeat with the same result)".
4. **Concrete project values beat abstractions:** «Order 1042», `200 items`, «Cancel order», never "an order", "the limit", "the button".
5. **Reduce redundancy, unless it's completely necessary.** Prefer linking to the file that owns a fact over restating it.
6. **Group by what the user sees** («Cart», «Checkout», «Order history»), not by code layer. At most about 7 entries per group.
7. **One legend at the top when tags appear:** 🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security.
8. **Format:**
   - Use a table only to compare several items with the same fields; otherwise use entries.
   - Use a code block only for exact text the user must verify.
9. **Close each file with a checkbox summary per group,** so its approval state is visible at a glance.
10. **Backlog files:** this applies to every backlog file (`BACKLOG.md`, `UI-BACKLOG.md`, `UI-COMPONENTS-BACKLOG.md`, files under `backlog/`, and any later backlog file).
    - Each element has an ID, so it can be named in chat (`RF-51`, `TP-1`).
    - Keep an ID the element already has. A new ID is a short prefix plus a number, unique across backlog files.
    - Put the ID in the heading, or at the start of a list item or table row.
    - A nested point of an item uses that item's ID plus a number (`TP-1.1`).
    - Do not reuse a retired ID.

11. **Write for the built page** (files that `bf` turns into HTML):
    - Before you write, list the types and variations: `node dist/bin.js legend`.
    - Pick a variation for each part by its description, not the default out of habit.
    - Keep the entry shapes of rule 2, and add the hint around them.
    - Draw a `mermaid` diagram when a picture says it faster than text.
    - Never pad or invent content to fill a variation.

## Notation

- **«Spanish quotes»:** project entities and concepts («Order», «Customer»), UI labels, statuses, requirement and scenario names when referenced, and named values the user should recognize («EUR», «out of stock»).
- **Italics on top of the quotes:** in a file the user reads and approves, project-specific terms take both marks: *«Order»*, *«Cancel order»*. The quotes inside OpenSpec headers and entry IDs stay as they are.
- **Backticks:** code and exact technical values: paths, commands, identifiers (`includeInGeneralTranscription`), URLs, literal values, IPC channels.
- OpenSpec's structural headers (`### Requirement:`, `#### Scenario:`) keep their exact syntax.
- After creating or rewriting a Markdown artifact, list it in the reply as a clickable link. A `PostToolUse` hook opens new ones in VS Code.
