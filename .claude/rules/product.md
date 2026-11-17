---
paths:
  - "src/**"
  - "tests/**"
  - "openspec/**"
---

# Product rules

## «Formatter»

- beautyfact formats SDD artifacts. It is not an SDD framework and it does not replace one.
- The command and the hint prefix are `bf`.
- A hint is an HTML comment on its own line. The source stays valid Markdown.
- One hint names the type, an optional variant, modifiers, a new random id, optional events, and optional citations.
- The parser does not infer a missing type or a missing id.
- A `bf` command leaves every source file byte-identical, except `bf identify`, which adds ids to hints only.

## «Ids»

- The id in the hint is the block id. It is optional: the agent writes one only on a block it cites, and `bf identify` fills in the rest.
- The first block with an id keeps it. A later duplicate is replaced in the page only, and that replacement is reused on the next build.
- An id is retired only when it appears in no watched file, and is never issued again.

## «Practice»

- The default checks are `must-task`, `task-done-when`, and `removed-reason`.
- A practice warning still writes the page and still exits success.
- There is no strict mode. Every warning and issue exits success; only a refused path or a bad `--from` exits 1.
