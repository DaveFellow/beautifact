# Work, decisions, notes, and questions

The `webawesome` variations for work, decisions, notes, and questions, with invented content.

## Work
<!-- bf:sec -->

### Tasks by area
<!-- bf:steps/groups -->

- Command
  - [x] Read the flag.
  - [x] Start the browser.
- Theme
  - [ ] Add the cover page.

### Status today
<!-- bf:steps/board -->

<!-- bf:#todo -->
- Cover page

<!-- bf:#doing -->
- Whole change

<!-- bf:#done -->
- One page
- File names

### Set up
<!-- bf:steps/cards -->

1. **Install** Run `npm ci`.
2. **Build** Run `npm run build`.
3. **Check** Run `npm test`.

### Guided export
<!-- bf:steps/wizard -->

1. **Build the page.** Run `bf build design.md` and read its report lines.
2. **Export it.** Run `bf export --pdf design.md`.
3. **Read the PDF.** Check that the folded blocks are open.

### Approval
<!-- bf:steps/signoff -->

- [x] Requirements
- [x] Decisions
- [ ] Tasks

## Decisions
<!-- bf:sec -->

### Print engine
<!-- bf:decision/adr -->
- **Status:** accepted
- **Context:** the page already looks right in a browser.
- **Decision:** print with the installed browser.
- **Consequences:** the export needs a browser on the computer.

### A cover page
<!-- bf:decision/tradeoff -->

<!-- bf:#pros -->
- The reader sees the title and date first.

<!-- bf:#cons -->
- A short page gets a second sheet.

<!-- bf:#verdict -->
Add it for a whole change only.

### Where the file goes
<!-- bf:decision/options -->

- [x] **Export folder** One place to find every PDF.
- [ ] **Beside the page** Easy to find from the page.
- [ ] **Beside the source** It clutters the source folder.

### Small choices
<!-- bf:decision/table -->

- **Paper** `A4`
- **Margins** 2 cm
- **Timeout** 30 s

### History
<!-- bf:decision/log -->

- [ ] **2026-10-01** Use a PDF library.
- [x] **2026-11-12** Print with the browser.

### Closed decisions
<!-- bf:decision/fold -->

- D7 «One PDF per change»
  - **Decision:** join the pages in reading order.
- D8 «No email»
  - **Decision:** sending the file stays out.

## Notes
<!-- bf:sec -->

<!-- bf:note/success -->
All 70 tests pass with the new flag.

<!-- bf:note/assumption -->
The paper size is `A4` unless you say otherwise.

<!-- bf:note/blocker -->
Should the export replace an existing PDF without asking?

<!-- bf:note/security -->
The browser runs with scripts from the page. Export only pages you built.

<!-- bf:note/quote $from:"The project owner" -->
I want to send one file to someone who has nothing installed.

<!-- bf:note/example -->
A title such as `Read/write` gives the file `read-write.pdf`.

<!-- bf:note/aside -->
Older browsers may draw the margins a little wider.

## Questions
<!-- bf:sec -->

### Which paper size is the default?
<!-- bf:question/choice -->

- [x] **A** `A4`, which fits most of the readers.
- [ ] **B** `Letter`, for readers in North America.

### Common questions
<!-- bf:question/faq -->

- **Does the export change my Markdown?**
  - No. It reads the built page.
- **Does it need the network?**
  - Only to load the theme's components.

### Quick answers
<!-- bf:question/quick -->

- Keep the outline in the PDF?
- Add page numbers?
