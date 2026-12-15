# Tasks

## 1. Slice 1 · Open tags and live diagrams

- **Status:** accepted
- **Delivers:** `config` › «One config»; `hints` › «Live diagram», «Live SVG bounds»
- **Depends on:** nothing

- [x] 1.1 Accept any tag that matches the tag pattern, including script, style, iframe, object, and embed. Keep the report for a tag that does not match.
- [x] 1.2 Write an SVG in a diagram block as live markup, with no checks.
- [x] 1.3 Write a `mermaid` fence in a diagram block as escaped source inside `<pre class="mermaid">`.
- [x] 1.4 Keep raw HTML outside a diagram block, code fences, and inline code escaped.
- [x] 1.5 Update `specs.md` RF-09 and RF-13, and their acceptance criteria, to match.
- [x] 1.6 Start a live SVG only at a real `<svg` element, end it at the first `</svg>` line, and keep an SVG with no `</svg>` before the next hint line as escaped raw HTML.
- [x] 1.7 Update `specs.md` RF-09 to say where the live SVG starts and ends, as in `design.md` D2.
- [x] 1.8 End ordinary raw HTML at a blank line or at a hint line, whichever comes first, so `readHtml` stops before a hint line.
- [x] 1.9 Update `specs.md` RF-09 as in `design.md` D2: ordinary raw HTML ends at a blank line or a hint line; every line of the live SVG is live, code fence lines included; a hint line inside a fence still keeps the `<svg` line escaped.
- [x] 1.10 Update `specs.md` RF-09 with one sentence, as in `design.md` D2: "A hint line inside a code fence within ordinary raw HTML stays text (RF-08) and does not end the block."

## 2. Slice 2 · Page assets and trusted sources

- **Status:** in progress
- **Delivers:** `config` › «Page assets», «Trusted sources»; `parser` › «Offline build»
- **Depends on:** nothing

- [x] 2.1 Read `assets` and write one head tag per entry, in list order, for string and object entries with their defaults.
- [x] 2.2 Adjust each relative asset path for the page's folder, starting from the tool directory.
- [x] 2.3 Report and skip entries with the wrong shape. Write odd entries with one warning line each.
- [x] 2.4 Read `trustedSources`, skip untrusted web assets with one warning line, and write the Content-Security-Policy for a restrictive list.
- [x] 2.5 Keep the build offline: never read or fetch an asset.
- [x] 2.6 Update `specs.md` RNF-04 and its acceptance criteria to match.
- [x] 2.7 Give a path with a control character or whitespace the wrong shape. Give an object entry with two keys that differ only in case the wrong shape. Both are reported and skipped, as in `design.md` Security.
- [x] 2.8 Update `specs.md` RNF-04 with one sentence: the `trustedSources` filter only catches mistakes, and the Content-Security-Policy enforces origins.
- [x] 2.9 Write a relative asset path into each page as a relative reference: prefix `./` when its first segment holds `:`, as in `design.md` Security.
- [ ] 2.10 Save each history page, `beautifact/history/<source path>/vNNNN.html`, with relative asset paths computed for its own folder, as in `design.md` D5. Update `specs.md` RNF-04 with one sentence: a page saved in the history gets the path from its own folder.
