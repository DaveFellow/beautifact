---
paths:
  - "src/ui/**"
  - "beautifact/**/*.html"
---

# UI

This phase writes one self-contained HTML file per source. Shared CSS and JS are a later phase.

- When the shared files exist, each page links to them with a relative URL and still opens from disk.
- A page loads the `assets` from `beautifact/config.json`, which may be network URLs. Any third-party design system or web component library may be used.
- There is no design server and no screenshot command.
- The parser writes `data-on` and `data-call` on a block, and `data-part` and `data-fn` on a child. The function body is added to the shared script. The Markdown hint only names the event.
- A library may supply those functions. It does not replace the element the parser wrote.
- Later accessibility floor: keyboard operation, ARIA on collapsibles, and WCAG 2.2 AA contrast.
