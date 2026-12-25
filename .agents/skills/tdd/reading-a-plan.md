# Read a plan and map its slices

`/tdd` builds a plan from any framework, or a plain written one. It never converts the plan. It writes one small file, the **build map**, that says which part of the plan each slice delivers.

This project plans with: senku. Its plans are in: `plans/[0-9]*`.

## 1. Read the whole plan

- Read every file of this plan, and the framework's own instructions when its form is not clear to you.
- Find four things: the behavior it promises, the technical decisions, the build order, and what is out of scope.
- A **scenario** is the smallest result the plan promises and someone can observe. The plan may call it a scenario, an acceptance criterion, or a requirement.
- If the plan exists only in chat, save the text the user approved, unchanged, as `plan.md` in the change folder.
- If there is no plan at all, stop with 🟥 ***STOP***. Tell the user to plan first, with any framework they like or in a plain file.

## 2. Ask about what cannot be built

Ask only when a scenario has no observable result, two parts of the plan contradict each other, or a hard-to-undo choice is missing. These are Tier 3 in `.workflow/rules/workflow.md`. Ask everything in one message.

Write the answers into the plan, in its own form. Never add behavior the user did not approve.

## 3. Name the change

The change folder is `implementation/<NNN-slug>/`. Keep the plan's own number when it has one that is free there. Otherwise, take the next free number. Never use a number twice.

## 4. Write `slices.md`

`checks.py` reads this exact form:

```markdown
# Build map · <NNN-slug>

AI-only. The user does not review this file.

- **Plan:** `<folder or file>`, `<another one>`

## 1. Slice 1 · <name>

- **Status:** pending
- **Depends on:** nothing
- **Delivers:**
  - «<scenario, word for word from the plan>»: `<path of the plan file that has it>`

## Not built here

- «<scenario, word for word>»: <why>
```

- **Copy each scenario's name or first sentence word for word,** as one line. When the plan numbers its requirements, such as `FR-001`, use that id.
- **Follow the plan's own slices, stories, or phases.** If it has none, group the scenarios so that each slice delivers something the user can observe. Keep a small plan in one slice.
- **Every scenario belongs to exactly one slice.** Leave out `## Not built here` when it is empty. Only the user can move a scenario there.
- **A setup slice** has `- **Delivers:** nothing`, and a `- **Does:**` line with its work.
- **When the plan removes or replaces behavior that tests cover,** add a `- **Retires in red:**` or `- **Rewrites in red:**` line that names those tests.

Tell the user the slices in one short list, then continue without waiting.
