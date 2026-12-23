# Comparisons, scope, and numbers

The `webawesome` variations for comparisons, scope, and numbers, with invented content.

## Comparisons
<!-- bf:sec -->

### Exit code
<!-- bf:compare/change -->

- **Before:** a missing browser exits with code 0.
- **After:** a missing browser exits with code 1.
- **Why:** a script can then see that it failed.

### Usage line
<!-- bf:compare/stacked -->

<!-- bf:#before -->
```text
bf export --feature <file>
```

<!-- bf:#after -->
```text
bf export --feature <file> | --pdf <file>
```

### Help text
<!-- bf:compare/tabs -->

<!-- bf:#before -->
Writes the scenarios of a file.

<!-- bf:#after -->
Writes the scenarios of a file, or a PDF of its page.

### Report lines
<!-- bf:compare/dodont -->

<!-- bf:#do -->
`design.pdf written`

<!-- bf:#dont -->
`Success!!! Your amazing PDF is ready`

### Ways to make a PDF
<!-- bf:compare/matrix -->

| Way | Same look | No new dependency | Works offline |
|---|---|---|---|
| Installed browser | yes | yes | partial |
| PDF library | no | no | yes |
| Online service | yes | yes | no |

## Scope
<!-- bf:sec -->

### Phases
<!-- bf:scope/phases -->

<!-- bf:#now -->
- One page

<!-- bf:#later -->
- A whole change

<!-- bf:#never -->
- Sending email

### What changes
<!-- bf:scope/changes -->

<!-- bf:#added -->
- `--pdf` flag

<!-- bf:#modified -->
- Usage line

<!-- bf:#removed -->
- Nothing

### Agent boundaries
<!-- bf:scope/rules -->

<!-- bf:#always -->
- Run the tests.

<!-- bf:#ask -->
- Add a dependency.

<!-- bf:#never -->
- Edit a locked test.

## Numbers
<!-- bf:sec -->

### Coverage
<!-- bf:metric/rings -->

- **92%** of lines
- **81%** of mutants killed

### Time by step
<!-- bf:metric/bars -->

- **0.2 s** to read the page
- **1.4 s** to print it
- **0.1 s** to write the file

### Run results
<!-- bf:metric/strip -->

- **70** passed
- **1** skipped
- **0** failed

### Judgment
<!-- bf:metric/ratings -->

- **4** confidence
- **2** effort
