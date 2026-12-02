# UI backlog

Not in this phase. Kept so this phase's hooks still fit the shell. The component list stays in `UI-COMPONENTS-BACKLOG.md`. Other deferred items are in `BACKLOG.md`.

## What to check

- Nothing in this file is in v1.
- Each section is one type: shell, routes, blocks, traceability, diagrams, security, incidents, accessibility, page, components.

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

## Accessibility

### RNF-09

Keyboard-operable, ARIA on collapsibles, WCAG 2.2 AA contrast.

## Page

### RF-45

A stale page (Manual mode) shows an "outdated" note.

### Page HTML

The tool does not check the HTML validity of a page. For example, a section typed with a list tag holds its own heading (`<ol><h3>Tasks</h3><li>…</li></ol>`). Designers and UI developers decide whether they care and handle it themselves.

## Components

### RF-46

Component skill. Whoever codes a component, a person or an AI, gets this as a skill and as documentation. A variant event has `name`, `on`, and `call`. A child function has no trigger. The parser writes `data-on` and `data-call` on the block, and `data-part` and `data-fn` on the child. The author adds the function body to the shared script. The Markdown hint only names the event.

`UI-COMPONENTS-BACKLOG.md` lists the proposed component for each use of a block.
