# Ship the PDF export

The tasks, the steps, and the review of the proposal example.

## Tasks
<!-- bf:steps ex03 >ex01 >ex02 -->

- [x] 1.1 Find the installed browser.
- [x] 1.2 Write the PDF beside the page.
- [ ] 1.3 Join the pages of a change, and add an outline that links to each page.

## How to export
<!-- bf:steps/numbered -->

1. **Build the pages.** Run `bf build --all`.
2. **Export the change.** Run `bf export --pdf --change 005`.
3. **Open the file.** It is in `beautifact/export/`.

## Rollout
<!-- bf:steps/timeline -->

- **Week 1** One page, behind a flag.
- **Week 2** Whole changes.
- **Week 3** The flag is removed.

## Run it on your system
<!-- bf:sec/tabs -->

- **Windows**

  ```powershell
  npx.cmd bf export --pdf design.md
  ```

- **macOS and Linux**

  ```bash
  npx bf export --pdf design.md
  ```

## Risks
<!-- bf:sec -->

<!-- bf:note -->
The export reads the page and never the Markdown.

<!-- bf:note/tip -->
Fold nothing by hand first. Folded blocks open by themselves when the page is printed.

<!-- bf:note/warning -->
**No browser is installed:** the command prints one line and exits with code 1.

<!-- bf:note/danger -->
**Breaking:** `bf export` without a flag stops writing a `.feature` file.

## Open questions
<!-- bf:question -->

- [x] Should links stay active in the PDF?
  - Yes. A link to another page opens that page's PDF when it exists.
- [ ] Should the PDF show the version number?

## Targets
<!-- bf:metric -->

- **2 s** to export one page
- **1 MB** at most for ten pages
- **0** network calls

## Changed wording
<!-- bf:compare -->

<!-- bf:#before -->
The command writes the scenarios of a file to a `.feature` file.

<!-- bf:#after -->
The command writes the scenarios of a file to a `.feature` file, or its page to a PDF with `--pdf`.

## Flow
<!-- bf:diagram -->

<svg viewBox="0 0 640 120" role="img" aria-label="Page, then browser, then PDF">
<g fill="none" stroke="currentColor" stroke-width="1.5">
<rect x="10" y="35" width="150" height="50" rx="8"/><rect x="245" y="35" width="150" height="50" rx="8"/><rect x="480" y="35" width="150" height="50" rx="8"/>
<path d="M160 60h75m-8-6 8 6-8 6M395 60h75m-8-6 8 6-8 6"/>
</g>
<g fill="currentColor" font-size="16" text-anchor="middle"><text x="85" y="66">Built page</text><text x="320" y="66">Browser</text><text x="555" y="66">PDF</text></g>
</svg>

## Before and after
<!-- bf:compare/slider -->

<!-- bf:diagram #before -->
<svg viewBox="0 0 640 120" role="img" aria-label="Two steps">
<g fill="none" stroke="currentColor" stroke-width="1.5"><rect x="60" y="35" width="200" height="50" rx="8"/><rect x="380" y="35" width="200" height="50" rx="8"/></g>
<g fill="currentColor" font-size="16" text-anchor="middle"><text x="160" y="66">Page</text><text x="480" y="66">Print dialog</text></g>
</svg>

<!-- bf:diagram #after -->
<svg viewBox="0 0 640 120" role="img" aria-label="One step">
<g fill="none" stroke="currentColor" stroke-width="1.5"><rect x="60" y="35" width="520" height="50" rx="8"/></g>
<g fill="currentColor" font-size="16" text-anchor="middle"><text x="320" y="66">bf export writes the PDF</text></g>
</svg>

## Files
<!-- bf:tree -->

- `src/`
  - `export.ts` starts the browser
  - `cli.ts` reads the new flag
- `beautifact/`
  - `export/` holds the PDF files

## Reference
<!-- bf:sec/fold -->

<!-- bf:code $title:beautifact/config.json -->
```json
{ "theme": "webawesome", "pdf": { "paper": "A4" } }
```

| Flag | Value | Default |
|---|---|---|
| `--pdf` | none | off |
| `--change` | a number, such as `005` | none |
| `--paper` | `A4` \| `Letter` | `A4` |

> [!NOTE]
> A table and a quote need no hint. Plain fences get highlighting too.
