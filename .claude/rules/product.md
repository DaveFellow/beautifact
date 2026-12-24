---
paths:
  - "src/**"
  - "tests/**"
  - "openspec/**"
---

# Product rules

## «Formatter»

- beautifact formats SDD artifacts. It is not an SDD framework and it does not replace one.
- The command and the hint prefix are `bf`.
- A hint is an HTML comment on its own line. The source stays valid Markdown.
- One hint names the type, an optional variation, an optional id, optional citations, an optional slot, and optional variables.
- A theme in `beautifact/themes/` renders every block. The build reads theme files as text and never runs them.
- The parser does not infer a missing type or a missing id.
- A `bf` command leaves every source file byte-identical, except `bf identify`, which adds ids to hints only, and `bf patch`, which replaces the one block you name.

## «Ids»

- The id in the hint is the block id. It is optional: the agent writes one only on a block it cites, and `bf identify` fills in the rest.
- The first block with an id keeps it. A later duplicate is replaced in the page only, and that replacement is reused on the next build.
- An id is retired only when it appears in no watched file, and is never issued again.

## «Exit codes»

- There is no strict mode. Every warning and issue exits success; only a refused path, a bad `--from`, a usage mistake, piped `bf init` answers past a limit, a `bf serve` port that cannot be used, or a `bf show` or `bf patch` that cannot print or change its block exits 1.
