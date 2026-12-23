---
name: feature
description: >-
  Interviews the user about a small feature or group of features, writes brief
  planning artifacts from the approved answers, and hands the approved change
  to /tdd. Use when the user names a feature or group of features to plan or
  build, asks to shape a feature by discussion, or invokes /feature. The user
  approves everything in conversation and never reads a planning file.
---

# Feature interview

This skill plans a small feature, or a small group of features, for brownfield incremental work by talking with you.

- You ask the questions, and the user approves each step in chat.
- You write the planning artifacts from the approved answers.
- The user never reads a planning file. Everything the artifacts say is settled in chat first.
- `/tdd` then implements what the user approved.

## What the user sees

- Follow `.claude/rules/chat-style.md` in every reply.
- Show one step at a time, and keep each turn short.
- Ask only about points that are still unclear, that need a confirmation, or that conflict with an earlier answer.
- Do not ask the user to open, read, or approve a file, at any step.
- Do not paste an artifact, and do not repeat earlier answers at length.

## Settled means settled

Before you ask anything, collect what is already decided. Look in these places:

- this conversation
- `interview.md` in an unfinished interview change, when you resume one
- the current specs under `openspec/specs/`
- `specs.md` and the `design.md` of earlier changes, when they still apply
- `decisions/`, the project rules, and the `BACKLOG.md` items the user already decided

Do not ask a settled point again. Ask again only in two cases:

- **The earlier answer is reused in a new situation** and may not fit. Name the earlier decision in one line, and ask whether it still holds here.
- **The new answer conflicts** with an earlier answer, an approved behavior, or a project rule. Name both sides in one or two lines, and ask which one stands.

## What to ask

Ask when the answer changes any of these:

- what the product does, or what the user sees
- the scope
- saved data or a file format
- a public command or API
- a dependency
- security
- acceptance

If a point about product behavior is unclear, ask. Do not guess it.

You may assume an internal detail that nobody sees, or an easy-to-undo visible detail (Tier 2 in `.claude/rules/workflow.md`).

- Record each assumption in `interview.md`, and in `decisions/` as the workflow rules say.
- Mention an assumption in the step summary only when it affects a later choice.

Follow these limits when you ask:

- Ask at most three related questions in one turn. One question is better.
- Offer a recommended answer when you have one, so that the user can say yes or change it.
- Leave room for the user's own idea. The step is a conversation, not a questionnaire.

## Keep what the user did not change

An answer stands until the user changes it explicitly. Keep the stack, the rules, the commands, the file format, and every behavior the user did not name.

- Do not ask whether the stack, the rules, or anything else stays the same. Those answers are already known.
- Do not ask the user to confirm again a backlog item they named, or a point this conversation already settled.
- When the user gives a general rule, apply it to every case. Do not ask about each case separately.
- When the user says the instructions were already given, use those instructions and continue.

## Steps

Stay on the current step until the user approves it. The slices step is the exception: you decide it yourself.

When the user corrects a step, update that step. Then ask again only about what the correction left open.

1. **Intent.** Find out what the user wants, for whom, and why now. If they named a group of features, agree on the members and on whether they ship as one change.
2. **Scope.** Agree on what is in, what is out, and what must stay as it is.
3. **Spec.** Walk through the behavior. Start with the happy path, then cover the failures and edge cases that change the result. Give each behavior a concrete input and a result the user can observe.
4. **Design.** Cover only the choices this feature adds: data, commands, files, dependencies, and security. Keep the stack and rules already chosen. If the feature adds none of these choices, record that and continue. Do not ask the user to approve an unchanged design.
5. **Slices.** Decide the build order without asking the user.
   - A small feature needs one slice.
   - A group gets one slice per feature, unless the build needs a different split.
   - Record the split in `interview.md` and `tasks.md`.
6. **Another feature?** Always ask whether to add another feature to this batch, even when the user named a group.
   - If the answer is yes, run steps 1 to 5 for the new feature, then ask again.
   - If the answer is no, go to the handoff.
7. **Handoff.** Finish and check the artifacts, settle in chat anything they hold that the chat did not, and send the change to `/tdd`.

Create the change folder only after the scope is approved. Until then, keep the settled points in the conversation.

A batch is one change, so one `/tdd` run implements all of it. A feature added at step 6 goes into the same change folder:

- Extend the existing artifacts.
- Give the new feature its own slice, after the existing slices.

## Writing

After the user approves a step, write or update the artifact for that step. Keep it brief, because these features are small.

Name the change with the next free `NNN-slug` under `openspec/changes/`. Count the archived numbers too, and never reuse a number. Create the folder `openspec/changes/<NNN-slug>/` directly.

Then write `interview.md` in that folder, and keep it up to date. This file is your memory of the interview. The user does not review it.

```markdown
# Interview

AI-facing. The user does not review this file.

- **Step:** intent | scope | spec | design | slices | another | handoff
- **Feature:** the one being interviewed
- **Approved:** intent, scope

## Settled

- «Point»: the approved answer

## Open

- the next unclear point

## Assumptions

- «Point»: value — why
```

Write the artifacts that `/tdd` needs, using approved answers only:

- **`proposal.md`** gives the reason, what changes, the capabilities, the impact, and what is out of scope.
  - Its status line is `**Status:** next | planned | deferred · **Depends on:** <change numbers or nothing>`.
- **`specs/<capability>/spec.md`** holds the delta specs.
  - Keep `### Requirement:` and `#### Scenario:` in that exact form.
  - Give each scenario a **WHEN** and a **THEN**.
  - Describe observable behavior only. Do not name frameworks, folders, classes, or methods.
- **`design.md`** lists the decisions this feature adds.
  - Give each decision the rejected alternative and the reason.
  - Inherit the stack, layers, dependencies, and security from `AGENTS.md` and `.claude/rules/`.
  - Add a Security section when the feature touches files, input, or trust boundaries.
- **`tasks.md`** is the slice map.
  - Each slice is `## N. Slice N · <name>`, followed by `- **Status:** pending`, `- **Delivers:**`, `- **Depends on:**`, and checkbox tasks.
  - `- **Delivers:**` names each requirement as `` `capability` › «Requirement» ``.
  - Every requirement belongs to exactly one slice.
  - If the change intentionally removes or replaces existing tested behavior, include `- **Retires in red:**` or `- **Rewrites in red:**` lines so `/tdd` handles legacy tests up front in Round 0.

Reuse an existing capability path when the feature changes that capability. Add a new capability only when none fits.

Write `proposal.md`, the delta specs, and `design.md` by the rules in `.claude/rules/writing.md` for files the user reads and approves:

- Write them in the chat style of `.claude/rules/chat-style.md`.
- Use lists before paragraphs.
- Mark project terms with quotes and italics, as in *«Order»*.

If the user changes an approved step, update `interview.md` and the artifacts that step owns. Then continue from the earliest step the change affects.

## Resume

If an interview change already has an `interview.md` and the planning is unfinished, continue from its current step. Do not ask settled questions again.

If a `/tdd` run is already in progress, finish or pause this interview. Do not start a second implementation.

## Handoff

Run these steps when the user has no other feature to add:

1. Write any artifact that is still missing.
2. Verify every requirement in `tasks.md` `**Delivers:**` matches a real `### Requirement:` with at least one `#### Scenario:` in `specs/<capability>/spec.md`.
3. Fix planning gaps yourself. Ask the user only when a fix needs a product decision.
4. Compare the artifacts with the chat. List in chat every point they hold that the user did not see: an assumption the user could notice, a requirement detail, a default, a rule file change. Give each one a concrete example and a clickable link to the line in the artifact that holds it (absolute path with `:line`), and ask for approval in one turn.
   - If the user asks for a change, update the artifacts, `interview.md`, and `decisions/`, and ask again only about what is still open.
   - Do not create mirrors and do not ask the user to open a file.
5. Do not implement anything, and do not start `/tdd` in this chat.
6. After the user approves, end with the new-chat handoff (open a new chat on **Claude Opus 5.6**):

🟩 ***NEXT · new chat***

```text
/tdd
```

`/tdd` without a number starts the open change with the lowest number, which is the change you just planned.

## Reply shape

During the interview, end each turn with the current question or the step approval:

🟨 ***YOUR CALL***

Then write the exact question, and nothing after it.

When a step is ready for approval, restate only that step's decisions in a few short lines. Then ask whether the step is right.

Whenever you ask for approval after artifacts exist, also list each point the artifacts hold that the chat did not settle, with a link to its line in the artifact.

Keep replies short. Add one concrete example when a name or a behavior would otherwise stay unclear.
