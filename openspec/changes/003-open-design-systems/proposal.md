**Status:** next · **Depends on:** nothing

# Proposal

## What to check

- Type tags and child tags accept any valid name, including `script`, `style`, `iframe`, `object`, and `embed`.
- A diagram block renders its SVG as live markup, and its Mermaid source inside `<pre class="mermaid">`.
- The new config field `assets` loads library files into every page.
- The new config field `trustedSources` limits where those files come from. Its default, `["*"]`, limits nothing.
- Raw HTML in the Markdown, code fences, and inline code stay escaped.

## Why

- You want to use any third-party design system, such as Material Web, Web Awesome, or the shadcn styles, with no limits from beautifact.
- Today four rules block that:
  - The config refuses five tag names.
  - A diagram block shows its SVG and Mermaid source as escaped text.
  - A page has no way to load a library file.
  - A page must open from disk with no network.
- Each web component library handles its own safety, so beautifact does not need to.

## What Changes

- **Tags:** the forbidden tag list is removed. A tag still has to match `^[a-z][a-z0-9-]*$`.
- **Diagrams:** a diagram block writes an SVG as live markup, with no checks. It writes a `mermaid` code fence as escaped source inside `<pre class="mermaid">`, so that Mermaid can render it.
- **Assets:** the new config field *«assets»* lists library files. The parser writes one `<link>` or `<script>` tag for each entry into the head of every page.
  - A string entry that ends in `.css` becomes a stylesheet link. Any other string becomes a module script.
  - An object entry with `src` becomes a `<script>`, and an object entry with `href` becomes a `<link>`. Every key becomes an attribute. A missing `type` defaults to `module`, and a missing `rel` defaults to `stylesheet`.
  - A relative path is written once, relative to `beautifact/`, and the parser adjusts it for each page.
- **Trusted sources:** the new config field *«trustedSources»* defaults to `["*"]`.
  - An asset whose origin is not listed is skipped with one warning line.
  - A restrictive list becomes each page's Content-Security-Policy, which limits only where files come from.
- **Odd entries:** the build warns about an attribute that the tag does not use, a string entry that is not `.css`, `.js`, or `.mjs`, and a relative path that leaves the project root. The tag is still written.
- **Bad entries:** an entry with the wrong shape is reported with its config line and ignored. The page is still written.
- **Network:** pages may load files from the network. The parser itself still makes no network call.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `config`: tags accept any valid name. New fields *«assets»* and *«trustedSources»*.
- `hints`: a diagram block renders live SVG and Mermaid source for Mermaid to read.
- `parser`: the offline rule covers the parser only. A page may load its assets from the network.

## Impact

- Page markup: the head of every page can hold asset tags and a Content-Security-Policy.
- Locked tests that expect a refused tag, an escaped diagram, or a page with no script will change with this approved behavior.
- `specs.md` RF-09, RF-13, RNF-04, and the matching acceptance criteria change to match.
- `.claude/rules/security.md` and `.claude/rules/ui.md` already say that script from a diagram block and network assets are allowed.
- No new dependency. No new command.

## Out of Scope

- Raw HTML in the Markdown stays escaped text. The hint system will be redesigned later.
- Code fences and inline code stay escaped.
- Link targets stay as they are, including the `//` rule.
- Config type properties, such as slots and attributes (`TP-1` in `BACKLOG.md`).
- An install helper that installs library files and fills *«trustedSources»* (`INS-9` in `BACKLOG.md`).

## Decisions

See [`design.md`](design.md).

## Summary

- [x] «Why and capabilities»
- [x] «What changes»
- [x] «Out of scope»
