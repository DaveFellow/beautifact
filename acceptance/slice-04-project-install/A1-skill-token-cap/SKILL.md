---
name: beautyfact
description: "Use when you write or edit an SDD artifact in Markdown: a spec, design, plan, or task list."
---

Write a type hint on every block, and an id only on a block you cite.
Hint, on its own line: <!-- bf:type/variant.mod id|event ^depends ~mentions >builds -->
A heading takes a hint only as the first line right under it; that hint types the section with its heading.
Types:
- req <article>; mods wide warn must should could wont; variants card
- ac <dl>; fields given when then and but
- sec <section>
- steps <ol>
- diagram <figure>

Practice:
Cite every .must requirement from a task: put >id in the task's hint.
Write "done when" on every task.
When you remove a requirement, give the reason.
If you write an approval file that no watch pattern matches, run bf watch add <glob>.
