# Facts, requirements, and scenarios

The `webawesome` variations for facts, requirements, and scenarios, with invented content.

<!-- bf:meta/bar -->
- **Status:** review
- **Change:** 005
- **Owner:** Docs team

## Facts and openings
<!-- bf:sec -->

### State of the change
<!-- bf:meta/banner -->
- **Status:** blocked
- **Reason:** the paper size is not decided.

### Export module
<!-- bf:meta/card -->
- **File:** `src/export.ts`
- **Used by:** `bf export`
- **Network:** none

### In short
<!-- bf:sec/summary -->

- `bf export` writes a PDF.
- No other command changes.

### Top goals
<!-- bf:sec/features -->

- **One file** that anyone can open.
- **Same look** as the page.
- **No new renderer** to maintain.

### Notes per module
<!-- bf:sec/accordion -->

- **Parser** reads the Markdown and the hints. It does not change for this export.
- **Theme** can add a cover page with a title and a date.
- **Command** reads the new flag and starts the browser.

### Words used here
<!-- bf:sec/glossary -->

- **Page** the HTML file that `bf build` writes.
- **Change** a folder under `openspec/changes/`.

### Reading order
<!-- bf:sec/links -->

- [A proposal built from the base variations](proposal.md)
- [The diagram variations](diagrams.md)

### Code and its reason
<!-- bf:sec/split -->

<!-- bf:#left -->
The timeout stops a browser that hangs. Thirty seconds is enough for a large change.

<!-- bf:#right -->
```ts
const TIMEOUT_MS = 30_000;
```

### Screens
<!-- bf:sec/carousel -->

- **Before the export** The terminal shows the command.
- **During the export** One line names the file.
- **After the export** The PDF opens.

## Requirements
<!-- bf:sec -->

### Offline export
<!-- bf:req/compact $priority:must -->

The export SHALL make no network call.

### Export from the terminal
<!-- bf:req/story $priority:should $op:added -->

- **As a:** reviewer without the project
- **I want:** one PDF of a change
- **So that:** I can read it on any computer

### Export speed
<!-- bf:req/nfr $priority:should -->

- **Target:** under 2 s for one page
- **Measured by:** a timed run on 10 pages

### Safe file names
<!-- bf:req/security $priority:must -->

The command SHALL reject a title that would write outside `beautifact/export/`.

### Small rules
<!-- bf:req/list $priority:could -->

- **R1** The command prints the path of the file it wrote.
- **R2** A second export replaces the first.
- **R3** Folded blocks print open.

### PDF export
<!-- bf:req/renamed -->

**From:** Print export

**To:** PDF export

## Scenarios
<!-- bf:sec -->

### Short export
<!-- bf:ac/columns -->
- **Given** a built page
- **When** it is exported
- **Then** a PDF appears
- **And** the page is unchanged

### Title with a colon
<!-- bf:ac/test -->
- **Input:** the title `Read: write`
- **Expected output:** the file `read-write.pdf`

### Open the export
<!-- bf:ac/walk -->
- **Do:** run `bf export --pdf design.md`
- **You should see:** one line that names `design.pdf`

### File names by title
<!-- bf:ac/examples $caption:"Titles and file names" -->
- **Given** a page with the title in the table
- **When** it is exported
- **Then** the file has the name in the table

| Title | File name |
|---|---|
| `Read/write` | `read-write.pdf` |
| `A  B` | `a-b.pdf` |

### No browser
<!-- bf:ac/error -->
- **When** no browser is installed
- **Then** one line says so, and the command exits with code 1

### Empty file
<!-- bf:ac/compact -->
- **When** the page is empty
- **Then** nothing is written
