# Test plan · Slice 6 - Theme events

AI-only. The user does not read this file.

Unless an entry says otherwise:
- The project has a theme with a `theme.html` that holds a `head`, and one or more `req` blocks with ids. The `req` template holds the button, and an inline `<script>` in the shell registers the handlers.
- The build exits 0 and prints no `E-` or `W-` line, except `E-missing-hint` for an unhinted heading.

How a test runs the emitted script, with no new dependency:
- No DOM library is allowed or installed, and no existing test runs a browser script. Add one helper in `tests/support/` that uses `node:vm` and `parseHtml` from `tests/support/html.ts`.
- It takes the written page's HTML and runs its inline scripts, except `application/json`, in document order in one `vm` context. `window`, `self`, and `globalThis` are the same object. Never copy or rewrite the event script: run the text from the page.
- While a script runs, `document.readyState` is `loading` and document queries see only the elements before that script. After the last script, the helper fires `DOMContentLoaded` on the document, then `load` on the window.
- Fake document and elements: `addEventListener` with `capture` as a boolean or an option, `getAttribute`, `hasAttribute`, `getAttributeNames`, `attributes`, `dataset`, `closest`, `matches`, `querySelectorAll` (for `*` and `[name]`), `parentElement`, `parentNode`, `nodeType`, `tagName`. Attribute names match in any letter case, as in HTML. An unsupported selector or call throws. The document has no `closest` and no `getAttribute`.
- Dispatch follows the browser: capture listeners on the document always run, and bubble listeners on the document run only for an event that bubbles. An error in a listener is recorded, and the test asserts there is none.
- It records every `addEventListener` call with its target and type, and every `console` call.
- Objects made in the `vm` context have other prototypes, so compare identities, strings, and counts, not whole objects.
- «The event script» is the script that defines `beautifact.on` when it runs alone.

## Handler calls

- T1.1 [logic] «Handler runs once per click»
  - Input: Button with `on:click="copyLink"`. The shell script calls `beautifact.on({ copyLink })`. Click the button once.
  - Expect: The button has `data-on-click="copyLink"` and no `on:click`. `copyLink` runs once, with that same event object and that button. No console call.

- T1.2 [logic] «Handler runs once per click»
  - Input: The button holds `<span><i></i></span>`. The template root has `on:click="openCard"`. Both handlers are registered. Click the `i`, then click a paragraph of the block outside the button.
  - Expect: The first click runs only `copyLink`, once, with the button. The second runs only `openCard`, once, with the root element.

- T1.3 [logic] «Handler runs once per click»
  - Input: Root with `on:click="openCard"`, holding an `input` with `on:change="saveValue"`. Click the `input`, then fire a bubbling `change` on it.
  - Expect: The click runs only `openCard`, with the root. The change runs only `saveValue`, with the `input`.

- T1.4 [logic] «Handler runs once per click»
  - Input: An `input` with `on:focus="showHelp"`. Fire `focus` on it, as an event that does not bubble.
  - Expect: `showHelp` runs once, with that event and the `input`.

- T1.5 [logic] «Handler runs once per click»
  - Input: Two elements, with `on:wa-show="opened"` and `on:bfOpen="opened"`. Fire the custom events `wa-show` and `bfOpen`, each on its own element.
  - Expect: The page source holds `data-on-wa-show="opened"` and `data-on-bfOpen="opened"`. `opened` runs once for each event, with the matching element.

- T1.6 [logic] «Handler runs once per click»
  - Input: Template with `on:click` and `on:scroll`. Click an element in the shell that has no `data-on-click` on it or above it. Then fire `scroll` with the document as its target.
  - Expect: No handler runs, no listener throws, and there is no console call.

- T1.7 [logic] «Handler runs once per click»
  - Input: Two shell scripts, the first with `beautifact.on({ copyLink })` and the second with `beautifact.on({ openMenu })`. Two buttons use one handler each. Click both.
  - Expect: Each handler runs once, with its own button. The second call did not remove `copyLink`.

## Attribute in templates

- T2.1 [logic] «Handler runs once per click»
  - Input: Template with `on:click="go"` in five places: as text in a `p`, inside a quoted `title` value, inside a `script` string, on a button in `{{#each items}}` (two items), and on a link as `{{#if $live}}on:click="go"{{/if}}`. One hint has `$live`, one does not.
  - Expect: The text, the `title` value, and the script string still read `on:click="go"`. Every loop button has `data-on-click="go"`. Only the `$live` block's link has it. No element has an `on:click` attribute.

- T2.2 [logic] «Handler runs once per click»
  - Input: Five variations, each with one bad attribute on line 2: `on:click="do it"`, `on:click=""`, `on:click` with no value, `on:1x="go"`, `on:="go"`. Each has one hint, and `req/default.html` is valid.
  - Expect: Build exits 0. Exactly one `E-` line per variation names its file and line 2. All five blocks render through `default.html`.

- T2.3 [security] «Unknown handler»
  - Input: Button with `on:click="{{$action = copyLink}}"`. Three hints: no `$action`, `$action:openMenu`, and `$action:"x\" onclick=\"evil()"` written with whatever quoting the hint grammar allows for a value holding a double quote. Only `copyLink` and `openMenu` are registered. Click each button.
  - Expect: The first two buttons run `copyLink` and `openMenu`. The third value stays inside `data-on-click`, adds no `onclick` attribute, runs no handler, and its click gives one `console.warn`.

- T2.4 [logic] «Unknown handler»
  - Input: Button with `on:click="missing"`, and theme file `assets/theme.js` holding invalid JavaScript, linked from the shell. No script registers `missing`.
  - Expect: Build exits 0 with no report line about `missing` or `theme.js`. The bytes of `theme.js` are unchanged.

- T2.5 [logic] «Handler runs once per click»
  - Input: Three variations, each with one hint: `<button on:click='copyLink'>`, `<button on:click=copyLink class="card">`, and `<button on:click=do_it>` on line 2. `default.html` is `<section>{{body}}</section>`. Click each button.
  - Expect: One `E-` line, naming the third file and line 2, and that block uses `default.html`. The other two have `data-on-click="copyLink"`, the second keeps `class="card"`, and each click runs `copyLink` once with its own button. No `on:click` attribute and no console call.

## Event script on the page

- T3.1 [logic] «Handler runs once per click»
  - Input: Config with `trustedSources: ["https://cdn.example"]` and `assets: ["https://cdn.example/lib.js", "assets/extra.css"]`. The shell head holds a stylesheet link and an inline script.
  - Expect: The page has exactly one event script. It is inline, with no `src`, `async`, `defer`, or `type="module"`. Head order: charset, policy, event script, `lib.js`, `extra.css`, shell link, shell script.

- T3.2 [logic] «Handler runs once per click»
  - Input: Four themed projects whose templates have no `on:` attribute: a normal shell, a shell with no `head`, a theme folder with no `theme.html`, and a config that names a theme with no folder.
  - Expect: In every case, the page under `beautifact/docs/` and its history page each hold exactly one event script, in `head`, before any other script. Existing report lines about the missing shell or theme are allowed.

## Shared handlers

- T4.1 [logic] «Many blocks share one handler»
  - Input: Ten `req` blocks use the template with `on:click="copyLink"`. The shell script defines and registers `copyLink` once. Click each of the ten buttons once.
  - Expect: The page source holds the text of the `copyLink` function once. It runs ten times, each time with the button that was clicked.

- T4.2 [logic] «Many blocks share one handler»
  - Input: The ten blocks of T4.1, where the template also has `on:change="saveValue"` on an `input`, and the shell script calls `beautifact.on` twice.
  - Expect: The document has exactly one `click` listener and one `change` listener. No element and no window has a `click` or `change` listener.

## Unknown handlers

- T5.1 [logic] «Unknown handler»
  - Input: One button with `on:click="missing"`, never registered, and one with `on:click="copyLink"`, registered. Click `missing` once, then `copyLink` once.
  - Expect: The first click gives exactly one `console.warn`, whose text names `missing`, and no listener throws. The second click runs `copyLink` once and adds no console call.

- T5.2 [logic] «Unknown handler»
  - Input: Buttons with `on:click="constructor"` and `on:click="toString"`. No script registers them. Click each once.
  - Expect: Each click gives exactly one `console.warn` that names its handler. Nothing else runs, and no listener throws.

- T5.3 [logic] «Unknown handler»
  - Input: Button with `on:click="copyLink"`, with no registration at load. Click it, then run a script that calls `beautifact.on({ copyLink })`, then click it again.
  - Expect: The first click gives one `console.warn` that names `copyLink`. The second click runs `copyLink` once and adds no warning.

## Built command

- T6.1 [e2e] «Handler runs once per click»
  - Input: `bf build docs/spec.md` through `buildBfCommand()`, with the T1.1 theme and two `req` blocks. Run the written page's scripts and click the second button.
  - Expect: Exit code 0, stderr empty, source bytes unchanged. The event script is the first script in `head`. `copyLink` runs once, with the click event and the second button.

- T6.2 [e2e] «Unknown handler»
  - Input: `bf build docs/spec.md` through `buildBfCommand()`, with `on:click="missing"` in the template. Run the written page's scripts and click the button.
  - Expect: Exit code 0, stderr empty, and no stdout line names `missing`. The click gives exactly one `console.warn` that names `missing`.

## Assumptions

- [themes] «Event script place»: right after the charset and the Content-Security-Policy, before the config's assets — «Theme events» says first in the head, the policy must govern every script, and an asset can then call `beautifact.on`. Change it in `shellHead` in `src/render.ts`. Other options: after the assets, as «Page shell» lists the items (a classic asset script could not call `beautifact.on`).
- [themes] «Event script form»: one inline classic script — it works in a page opened from disk, and the policy already allows inline script. Change it in the page writer in `src/`. Other options: a shared `.js` file under `beautifact/` (adds a generated file and a relative path per page).
- [themes] «Pages with the event script»: every page of a project that uses the theme engine, history pages and the built-in shell included. Pages of a project with no theme get it at the Slice 7 cutover — design D12 keeps Slices 1 to 6 additive, and locked tests allow only the index script there. Change it in the page writer in `src/`. Other options: all pages now (breaks those locked tests one slice early).
- [themes] «Listener phase»: capture, on the document — `focus` and other events that do not bubble reach the handler too. Change it in the event script in `src/`. Other options: bubble phase (`on:focus` would never run).
- [themes] «Letter case of event names»: the listener uses the event name as the template writes it, such as `bfOpen` — event names are case-sensitive, but a browser lowercases attribute names. Change it in the event script in `src/`. Other options: lowercase every name (`on:bfOpen` would never run).
- [themes] «Bad `on:` attribute»: an event or handler name that does not match the pattern, or a missing value, is a template error — it matches how other bad template syntax is reported. Change it in the template parser in `src/template.ts`. Other options: write the attribute as it is (hides the mistake).
- [themes] «Placeholder in a handler name»: allowed, written escaped, and a value that is not a registered name gives the console warning — design.md Security excludes `on:<event>` from the ban on placeholders. Change it in the template parser in `src/template.ts`. Other options: a template error (contradicts that line).
- [themes] «`on:` in `theme.html`»: not rewritten, because the specs give the attribute to templates and call `theme.html` the page shell. Change it in the shell renderer in `src/render.ts`. Other options: rewrite it there too (useful for a page-wide button, but not in the requirement).
- [themes] «Unknown handler warning»: `console.warn` with `beautifact: no handler named "missing"`, once per event — it names the tool and the handler. Change it in the event script in `src/`. Other options: warn once per name (hides later clicks).
