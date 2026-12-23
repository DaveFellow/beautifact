**Status:** planned · **Depends on:** 003

# Proposal

## What to check

- The config `types` property is gone. A *«theme»* folder of HTML templates now renders every block.
- The hint changes: modifiers and events are removed, and variables, slots, and closing hints are added.
- Templates use a small `{{ }}` language with placeholders, conditions, and loops.
- Practice checks are removed (`SET-3` in `BACKLOG.md`).
- A new command, `bf serve`, serves the pages on your own computer.

## Why

- You want to use any web component library, or plain HTML, to render your documentation.
- Today a block always becomes one element plus fixed extras, with its content in source order. No setting can put a heading in a named slot, set an attribute, or make each list item its own component.
- `TP-1` in `BACKLOG.md` tried to extend `types`. This change replaces `types` instead, so `TP-1` is dropped.

## What Changes

- **Config:** `beautifact/config.json` keeps `mode`, `framework`, `watch`, `assets`, and `trustedSources`, and gets `theme`. `types` and `practice` are removed.
- **Themes:** `beautifact/themes/<theme>/` holds one folder per block type. Each `.html` file in it is one *«variation»* of that type.
  - `default.html` is the default variation and the fallback. Its top comment holds the type's description.
  - A block whose type has no `default.html` renders in a plain `<div>`.
  - `theme.html` is the page shell. Every page is built through it.
  - Each theme keeps its own files in its `assets/` folder.
  - The build reads theme files as text and never runs them.
- **Templates:** the `{{ }}` language writes hint variables, the title, the body, slots, conditions, and loops over list items. Each value is escaped for the place where it lands.
- **Hints:** `<!-- bf:type/variation id ^dep ~mention >builds #slot $name:value -->`.
  - `$name:value` passes a variable to the template.
  - `#name` sends the content to a named slot of the block around it.
  - `<!-- /bf id -->` closes an open hint, so the hint covers everything up to it.
- **Events:** a template writes `on:click="copyLink"`. A theme script registers `copyLink` once with `beautifact.on`, and one built-in script per page calls it.
- **Agent:** the skill's legend lists each type and variation with its description. A second skill, `beautifact-themes`, teaches the template language. The agent may now read `beautifact/themes/`.
- **npm:** `bf init` writes `beautifact/package.json`, so you can install libraries there and link them from `theme.html`.
- **Server:** `bf serve` serves `beautifact/` on `127.0.0.1`, port `9562` by default. Module scripts from `node_modules` need a server, because Chrome does not load them into a page opened from disk.

## Capabilities

### New Capabilities

- `themes`: theme folders, variations, the page shell, the template language, and events.
- `serve`: the local server command.

### Modified Capabilities

- `config`: the settings config and the legend.
- `hints`: the new hint grammar, variables, slots, closing hints, and list item labels.
- `parser`: page hooks, page-only fixes, practice removal, offline rule, and the command line.
- `agent`: the main skill, the themes skill, the read guard, and the silent rebuild.
- `wizard`: `bf init` also writes the default theme and `beautifact/package.json`.

## Impact

- Every page's markup now comes from the theme. The default theme keeps today's tags: `article`, `dl`, `section`, `ol`, and `figure`.
- Locked tests for modifiers, variant events, practice checks, the `types` config, the hidden citation links, and the legend will change with this approved behavior.
- `specs.md` changes to match.
- Rule files changed in planning:
  - `eslint.config.js` and `.claude/rules/architecture.md` now allow `node:http` in `src/serve.ts` only, with your approval.
  - `.claude/rules/product.md` drops modifiers, events, and practice.
- No new dependency.

## Out of Scope

- A wizard that ports a component library into a theme (`INS-10` in `BACKLOG.md`).
- A `route` property for cleaner page URLs (`SET-4` in `BACKLOG.md`).
- Raw HTML in the Markdown stays escaped text, and code stays escaped, as in change 003.
- The build never reads or bundles `node_modules`.

## Decisions

See [`design.md`](design.md).

## Summary

- [ ] «Why and capabilities»
- [ ] «What changes»
- [ ] «Out of scope»
