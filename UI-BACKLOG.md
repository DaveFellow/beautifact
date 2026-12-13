# UI backlog

Not in this phase. Kept so this phase's hooks still fit the shell. The component list stays in `UI-COMPONENTS-BACKLOG.md`. Other deferred items are in `BACKLOG.md`.

## What to check

- Nothing in this file is in v1.
- Each section is one type: shell, routes, blocks, traceability, diagrams, security, incidents, accessibility, page, components.
- Top priority first steps for UI work, after the current slice is approved, are in [Top priority](#top-priority).

## Top priority

First steps for when UI work starts, after the current slice is approved.

### Config file per block

Note: ONLY IF YOU WANT TO CANCEL THE SPECIFIC BEAUTYFACT FEATURES LIKE STACK INQUERY

Write one config file per block type. Each file lists the components in `UI-COMPONENTS-BACKLOG.md` that the type uses as elements.

Each of those files is importable from the main config file, `beautyfact/config.json`.

The agent checks block types only in the file for that type, so a hint does not require reading one large config file.

### Component library dependencies

Note: ONLY IF YOU WANT TO CANCEL THE SPECIFIC BEAUTYFACT FEATURES LIKE STACK INQUERY

Put the component libraries in a dependency list. Include only libraries that work in vanilla JS. Leave out React, Angular, and any other big framework.

Candidates taken from the example column in `UI-COMPONENTS-BACKLOG.md`. A library stays on the list only when it can be used from vanilla JS. These names are candidates, not chosen packages.

- Shoelace
- GOV.UK Frontend
- Carbon web components and Carbon styles
- Carbon Charts, the vanilla package
- Primer CSS
- Material Web
- Octicons
- Carbon pictograms
- Mermaid
- svg-pan-zoom
- DOMPurify
- dagre
- elkjs
- Cytoscape.js
- D3
- Chart.js
- Vega-Lite
- LeaderLine
- diff2html
- json-viewer
- Shiki
- Prism
- highlight.js
- Tufte CSS
- KaTeX
- Frappe Gantt
- Atlassian Pragmatic drag and drop

Left off because they need React or another big framework: Ant Design, Polaris, MUI, Radix UI, shadcn, React Flow, Tremor, cmdk, and the Atlassian Design System React components.

### Install UI dependencies

The setup script installs the listed dependencies in the beautyfact folder. [Nested package](#nested-package) already records `beautyfact/package.json`, the install under `beautyfact/`, and the `bf init` question that asks whether to install them.

### Per block element distinction

Discuss with the agent about an option for per block element distinction. Maybe add a hint per element. Not decided.

### Graphics and diagram rules

Check the rules about graphics, diagrams, and the like in https://github.com/DaveFellow/beautyfact, including `skills/beautyfact/SKILL.md`, `skills/beautyfact/references/diagrams-mermaid.md`, `skills/beautyfact/references/diagrams-ascii.md`, and the diagram examples under `skills/beautyfact/references/`.

This new beautyfact should also add these diagrams, graphics, and similar elements where they fit, following those rules. Use this version's resources, such as Mermaid and other resources that may be added later. Mermaid may be the only one used at first.

## Shell

### Side menu

A shell holds a side menu. On a small screen the menu collapses. Each file is a top-level item, and each item opens a foldable submenu of that document's sections.

### Framework

A framework creates the UI elements. The shell is part of that framework, not a separate page.

## Routes

### Section route

A section is a route and shows only that section, not the rest of the file.

### Section layout

The AI lays out each section with the components available to it, including graphics, diagrams, and columns.

### RF-43

Browser find reaches hidden routes (`hidden="until-found"`).

### RNF-10

Hidden routes cost no layout; long routes use `content-visibility: auto`.

### Later route criteria

Popover on a hidden block, deep link opens its route.

## Blocks

### Kept value

A checkbox, an `ac`, or a similar block keeps its changed value.

### Block diff

- A block changed in the latest update is marked.
- The user can open the diff of one block.

### RF-36

Subsections (nested blocks) are collapsible.

### RF-38

Hovering or tapping a reference shows the target block in a popover, even if its route is hidden; "Open" routes to it.

### Inquery

Each block, and each list item in a block, has an "Inquery" option. It opens a textarea with two buttons, "Stack question" and "Ask right now".

- "Stack question" adds the text to a prompt that is sent later, when the user chooses to send the stacked inqueries.
- "Ask right now" sends that textarea's message to the agent immediately.
- If the element already has a stacked question, opening "Inquery" shows that message with the two buttons.
- Clicking "Stack question" again does nothing while the field still holds text.
- Clearing the field removes that element's stacked question.

### Stacked inqueries

There is a section of stacked inqueries.

If an inquery was stacked and the artifacts were updated before the inqueries are sent from the UI:

- If the element was deleted, delete the inquery.
- If the element was updated, show a warning saying "the inquery might be outdated", and lower the opacity a little so the user can know what to check.

### MCP server

Add an MCP server so messages can be sent to the agent from the UI. If possible, the message should be sent to the currently open chat, so the conversation keeps a single thread in the orchestrator.

### Element approval

Each element in a block can be clicked to be checked as approved. An approved element shows a visual indication of that state. The approved state is stored persistently. Persistence is optional.

### Element options

When a block or an element is clicked, options such as Inquery and the other options appear in a floating element, a sidebar, or a tray. The options show per block and per element.

The floating element also has a diff view, or a "show diff" button. The diff is for that block or element only, not for the whole document.

The floating window can show from a button per block if no per element id is possible.

## Traceability

### RF-39

Traceability matrix (requirement ──▶ task ──▶ test) with gaps flagged.

### RF-40

Live task progress.

### RF-41

Version picker with diff view.

### RF-42

Print shows everything expanded.

## Diagrams

### RF-44

Diagram rendering (Mermaid or vector), at build time or in the browser.

### Diagram node reference

A node that names a block ID could open that block's popover (RF-38). No rule covers it yet (`DF-5`).

## Security

### External request audit

Component scripts may open modals, change the route, and make requests, so a sandboxed frame is not an option. An automated audit lists the requests to external URLs found in each component when a doc's HTML is opened the first time. Each detected URL is compared with a URL trust JSON. A URL not in it is added to the trust list. The user can later move a URL from the trust list to a block list. Risks:

- ⚠️ A static scan finds only URLs written in the code. A script that builds the URL at runtime, hides it, or loads another script from a URL shows only the loader.
- ⚠️ Adding an unseen URL to the trust list trusts it by default. Suggested: an unseen URL starts pending and blocked, and becomes trusted only when the user accepts it. The block list is the user's override.
- ⚠️ Requests that are not `fetch`: image or CSS `url()` addresses that carry data, `sendBeacon`, form submits, WebSockets, and `import()`.

### Connection warning

The first time a user opens a component that tries to connect to an external URL (`fetch` or any script), a modal shows each URL and lets the user accept the risk before the elements render. Until the user accepts, the component's requests are blocked. If the user rejects, they can accept manually in the config JSON. Blocking could work per request. Risks:

- ⚠️ Blocking at request time catches runtime-built URLs, so it is the main control and the audit is the helper.
- ⚠️ The browser can enforce it: the page can carry a Content-Security-Policy generated from the trust list (`connect-src`, `img-src`, `script-src`), so a blocked request fails without scanning.
- ⚠️ A sandboxed frame is not an option, because components must open modals and change the route; so blocking and the trust list are the only isolation.
- ⚠️ The prompt only protects the user if it shows every URL before anything renders and fails closed when the user dismisses it.

## Incidents

### Incidents report

Today build issues, warnings, and errors go only to the command's printed report and to `beautyfact/build.log`. `bf hook` is silent, so a build an agent triggers shows the person nothing. A UI page lists them so the person can consult them. A critical security error shows a toast or highlights the page's menu link. Risks:

- ⚠️ The page reads what the build recorded. If the build stops before it writes the log, the page shows nothing new.
- ⚠️ A toast alone is easy to miss or dismiss. The highlight stays until the person opens the page.

### Build finished

Notification and sound for when the beautyfact build process finishes.

## Accessibility

### RNF-09

Keyboard-operable, ARIA on collapsibles, WCAG 2.2 AA contrast.

## Page

### RF-45

A stale page (Manual mode) shows an "outdated" note.

### Hot reload

The UI has a hot reload system. A modified element or block is pointed out as updated with a visual cue, such as an outline and an "UPDATED" text somewhere on it.

If the document updates again and that element or block was not updated, the cue is removed. Only the elements or blocks updated in the latest change keep the cue.

The side menu also shows an "Updated!" text, and it works the same way: it stays only for the latest update, and it is removed when a later update does not change that item.

### Beautyfact server

MAYBE add a beautyfact server so hot reload works well. When this is taken up, ask the agent to provide suggestions.

### Page HTML

The tool does not check the HTML validity of a page. For example, a section typed with a list tag holds its own heading (`<ol><h3>Tasks</h3><li>…</li></ol>`). Designers and UI developers decide whether they care and handle it themselves.

## UI libraries

### Nested package

The later UI libraries live in `beautyfact/package.json`, with their own lockfile and `beautyfact/node_modules/`. They stay off the host project's `package.json` and out of the host `node_modules/`. This works for a Node or web project and for a project with no `package.json`, such as Python or .NET. beautyfact still needs Node to run.

`bf init` asks whether to install those dependencies. Yes runs the install from that `package.json`. No leaves them uninstalled and prints the command to run later, `npm install --prefix beautyfact`. `--yes` skips the question, leaves them uninstalled, and prints the same command.

The pages load the installed files from under `beautyfact/`. The host app does not import them.

## Components

### RF-46

Component skill. Whoever codes a component, a person or an AI, gets this as a skill and as documentation. A variant event has `name`, `on`, and `call`. A child function has no trigger. The parser writes `data-on` and `data-call` on the block, and `data-part` and `data-fn` on the child. The author adds the function body to the shared script. The Markdown hint only names the event.

`UI-COMPONENTS-BACKLOG.md` lists the proposed component for each use of a block.
