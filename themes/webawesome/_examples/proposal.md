# Export a spec as PDF

An invented change that uses every type and variation of the `webawesome` theme.

<!-- bf:meta -->
- **Status:** in progress
- **Delivers:** `export` › «Export the page», «File name»
- **Depends on:** change 004

## What to check
<!-- bf:note/check -->

- The PDF comes from the built page, so it needs no second renderer.
- `bf export` gains one flag. No other command changes.

## Why
<!-- bf:sec/lead -->

Reviewers without the project on their computer cannot open a page. A PDF is one file that they can read anywhere.

## Capabilities
<!-- bf:sec/cards -->

- **export:** writes a PDF of one page or of a whole change.
- **themes:** a theme can add a cover page.
- **config:** `pdf.paper` sets the paper size.

## Scope
<!-- bf:scope -->

<!-- bf:#in -->
- One PDF per page
- One PDF per change, with an outline

<!-- bf:#out -->
- Word files
- Sending the file by email

## Progress
<!-- bf:steps/phases -->

- [x] **Page to PDF** One page, default paper
- [x] **File names** Safe on every system
- [ ] **Whole change** One file with an outline
- [ ] **Cover page** Written by the theme

## Requirements
<!-- bf:sec -->

### Requirement: Export the page
<!-- bf:req ex01 $priority:must $op:added -->

The command SHALL write a PDF of the built page beside it.

#### Scenario: One page
<!-- bf:ac -->
- **Given** a built page for `design.md`
- **When** the user runs `bf export --pdf design.md`
- **Then** `design.pdf` is written beside the page
- **And** the page is unchanged

#### Scenario: Page is missing
<!-- bf:ac -->
- **When** the user exports a file that has no page
- **Then** one line names the file, and nothing is written

### Requirement: File name
<!-- bf:req/fold ex02 ^ex01 $priority:should $op:modified -->

The file name SHALL come from the title of the page.

#### Scenario: Title with a slash
<!-- bf:ac/fold -->
- **Given** the title `Read/write`
- **When** the page is exported
- **Then** the file is `read-write.pdf`

#### Scenario: Two pages with one title
<!-- bf:ac/fold -->
- **When** both pages are exported
- **Then** the second file name ends in `-2`

### Requirement: Print dialog
<!-- bf:req/removed -->

**Reason:** the browser already has one.

**Migration:** press Ctrl+P.

### Scenario: Export a whole change
<!-- bf:ac/flow ~ex01 -->
- **Given** a change with three pages
- **And** one page that is out of date
- **When** the user exports the change
- **Then** the old page is built again
- **And** the three pages are joined in reading order
- **But** the history pages are left out

## Decisions
<!-- bf:decision -->

- [x] D1 «Print with the installed browser»
  - **Decision:** start the browser that is already installed, without a window.
  - **Rejected:** a PDF library, which draws the page in its own way.
  - **Why:** the PDF then looks like the page.
- [ ] D2 «Paper size from the config»
  - **Decision:** `pdf.paper`, with `A4` as its default.
  - **Why:** it changes per project and not per run.

### One PDF for a change
<!-- bf:decision/card -->
- **Decision:** join the pages in the order of the change: proposal, design, tasks, specs.
- **Rejected:** alphabetical order, which puts the design before the proposal.
- **Why:** a reader meets the reason before the details.

## How it runs
<!-- bf:sec -->

<!-- bf:diagram -->
```mermaid
flowchart LR
  md["design.md"] -->|"bf build"| page["Built page"]
  page -->|"bf export --pdf"| pdf["design.pdf"]
```
