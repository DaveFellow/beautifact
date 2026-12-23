# Diagrams

The `webawesome` variations for diagrams, with invented content.

## Drawings from lists
<!-- bf:sec -->

### Export flow
<!-- bf:diagram/flow -->

- **Markdown** the source
- **Page** built HTML
- **PDF** the export

### Layers
<!-- bf:diagram/layers -->

- **Command** reads the flags
- **Parser** builds the page
- **Files** hold the result

### Calls
<!-- bf:diagram/sequence -->

- **User -> Command** asks for a PDF
- **Command -> Browser** prints the page
- **Browser -> Command** returns the bytes

### Large drawing
<!-- bf:diagram/fold -->

<svg viewBox="0 0 320 80" role="img" aria-label="Two boxes">
<g fill="none" stroke="currentColor"><rect x="10" y="20" width="110" height="40" rx="6"/><rect x="200" y="20" width="110" height="40" rx="6"/><path d="M120 40h75"/></g>
</svg>

## Mermaid diagrams
<!-- bf:sec -->

### Export with a decision
<!-- bf:sec -->

<!-- bf:diagram -->
```mermaid
flowchart TD
  start(["bf export"]) --> page{"page built?"}
  page -->|"no"| report["print one line"]
  page -->|"yes"| browser{"browser found?"}
  browser -->|"no"| fail["exit with code 1"]
  browser -->|"yes"| pdf["write the PDF"]
```

### Who calls whom
<!-- bf:sec -->

<!-- bf:diagram -->
```mermaid
sequenceDiagram
  participant u as User
  participant c as bf export
  participant b as Browser
  u->>c: design.md
  c->>b: print the page
  b-->>c: bytes
  c-->>u: design.pdf written
```

### Life of one export
<!-- bf:diagram/fold -->

```mermaid
stateDiagram-v2
  [*] --> waiting
  waiting --> printing: export starts
  printing --> done: file written
  printing --> failed: browser stops
  done --> [*]
  failed --> [*]
```

### A fence with no hint
<!-- bf:sec -->

```mermaid
flowchart LR
  md["Markdown"] --> html["Page"] --> pdf["PDF"]
```

### A fence with a mistake
<!-- bf:sec -->

<!-- bf:diagram -->
```mermaid
flowchart LR
  a[unclosed --> b
```
