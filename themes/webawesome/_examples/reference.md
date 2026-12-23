# Code, files, review, and reference

The `webawesome` variations for code, files, review, and reference, with invented content.

## Code
<!-- bf:sec -->

<!-- bf:code/terminal $title:"You run, in PowerShell" -->
```powershell
node dist/bin.js export --pdf design.md
```

<!-- bf:code/output -->
```text
design.pdf written
```

<!-- bf:code/diff $title:src/cli.ts -->
```diff
-const USAGE = 'bf export --feature <file>';
+const USAGE = 'bf export --feature <file> | --pdf <file>';
+const TIMEOUT_MS = 30_000;
```

<!-- bf:code/fold $title:beautifact/config.json -->
```json
{ "theme": "webawesome" }
```

## Files and structure
<!-- bf:sec -->

### Touched files
<!-- bf:tree/changes -->

- `src/`
  - **new** `export.ts`
  - **changed** `cli.ts`
  - **removed** `print.ts`

### Capabilities
<!-- bf:tree/outline -->

- export
  - Export the page
  - File name
- themes
  - Cover page

### Whole repo
<!-- bf:tree/fold -->

- `src/`
  - `cli.ts`
- `tests/`
  - `export.test.ts`

## Review
<!-- bf:sec -->

### Finding: The browser is never closed
<!-- bf:finding $severity:blocking $status:open $file:src/export.ts:42 -->

The process stays alive when printing fails.

### A message has a typo
<!-- bf:finding/fold $severity:nit $status:fixed $file:src/cli.ts:10 -->

It said `writen`.

### Smaller findings
<!-- bf:finding/list -->

- **major** A title of only symbols gives an empty file name.
- **minor** The report line lacks the folder.
- **nit** One unused import.

## Risks
<!-- bf:sec -->

### Main risks
<!-- bf:risk -->

- No browser is installed.
  - Print one line that says how to install one.
- The browser hangs.
  - Stop it after 30 s.

### Risks and answers
<!-- bf:risk/table -->

- **Large change** Print one page at a time.
- **Missing font** Fall back to the system font.

### Ranked risks
<!-- bf:risk/levels -->

- **high** A page runs a script while printing.
- **medium** The PDF is larger than 1 MB.
- **low** Margins differ between browsers.

## Reference
<!-- bf:sec -->

### Config fields
<!-- bf:ref -->

- **theme** `string`: the theme that draws the pages.
- **pdf.paper** `A4` or `Letter`: the paper size.

### bf export
<!-- bf:ref/command $usage:"bf export --pdf <file>" -->

- **--pdf** writes a PDF of the page.
- **--feature** writes the scenarios to a `.feature` file.

### Read one page
<!-- bf:ref/endpoint $method:get $path:/docs/{file}.html -->

- **file** path of the source without `.md`.
- **200** the built page.
- **404** no page exists.
