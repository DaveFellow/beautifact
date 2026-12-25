# Writing rules for files

These rules apply to every file you write for the user, such as acceptance checklists, reports, and guides. They let the user read and check a file quickly.

A file marked as AI-only in its header follows only rules 2 and 4.

A file the user reads and approves also follows these rules:

- **Write it in the chat style** of [`chat-style.md`](chat-style.md): whole sentences, "you", and the real name of each thing.
- **Use lists before paragraphs.** Put each fact in its own bullet, and write a paragraph only when the ideas cannot be split.
- **Mark project terms with quotes and italics,** as in *«Order»*.

## With beautifact

When the project has the `beautifact` skill, it is not optional. For every file the user reads, such as checklists, decisions, reports, and changes to the plan:

- Read the skill before you write, and pick the component that fits each part.
- Keep the entry shapes below, and put the hints around them. Never remove a hint that is already there.
- Build the page with `npx --no-install bf build <file>`, fix its warnings, and give the user the page as well as the file.

Write no hints in AI-only files, such as `slices.md`, `gaps.md`, and test plans. Nobody reads them as a page, and `checks.py` needs their exact form.

## The rules

1. **Open with «What to check».** Use at most 5 bullets that name what needs the user's eyes. Everything else is reference.
2. **Write entries, not prose.** Each item has an **ID** and labeled lines, so the user can answer "approve D1 to D6, change D7".
   - **Decision:** `- [ ] D3 🧭 «Order» storage`, then 📌 **Decision:**, ❌ **Rejected:**, 💡 **Why:**
   - **Change to approved content:** `- [ ] C2 ✏️ «Checkout»`, then 📄 **Before:**, ✏️ **After:**, 💡 **Why:**
   - **Question:** `- [ ] Q1 ❓ <question>`, then 🅰️ and 🅱️ options and ⭐ **Recommended:**
   - **Acceptance walk:** `## W1 «Place and cancel an order»` with one 🧰 **Setup, once:**, then checks such as `- [ ] W1.2 «Cancel order»` with 👉 **Do:** and 👀 **You should see:**
3. **Keep lines short.** Write one fact per line, about 20 words at most. Explain a technical term the first time it appears: "idempotent (safe to repeat with the same result)".
4. **Use concrete project values.** Write «Order 1042», `200 items`, and «Cancel order», never "an order", "the limit", or "the button".
5. **Say each thing once.** Link to the file that owns a fact instead of repeating it.
6. **Group by what the user sees,** such as «Cart» or «Checkout», and not by code layer. Keep about 7 entries per group at most.
7. **Put one legend at the top when tags appear:** 🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 `[security]`.
8. **Choose the format by its job.** Use a table only to compare several items with the same fields. Use a code block only for exact text the user must check.
9. **Close with a checkbox summary per group,** so the approval state is visible at a glance.
10. **Give every backlog item an ID,** such as `RF-51`, so it can be named in chat.
    - Keep an ID the item already has, and never reuse a retired one.
    - Put the ID in the heading, or at the start of the list item or table row.
    - A nested point uses its item's ID plus a number, such as `RF-51.1`.

## Notation

- **«Quotes»** mark project entities, UI labels, statuses, scenario names, and named values the user should recognize.
- **Italics on top of the quotes** mark project terms in a file the user approves. The quotes in entry IDs stay as they are.
- **Backticks** mark code and exact values: paths, commands, identifiers, and URLs.
- The plan's own headings and wording keep their exact form, because `checks.py` compares `slices.md` with them.
- After you write a file for the user, link it in your reply.
