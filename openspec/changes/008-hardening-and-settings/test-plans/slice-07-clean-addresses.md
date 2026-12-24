# Test plan · Slice 7 - Clean addresses

AI-only. The user does not read this file.

Fixture rules:

- Test IDs are `008-S07-T<g>.<n>`. Use `startServe`, `startBfServe`, and `send` from `tests/support/serve.ts`. Only `tests/e2e/serve-command.test.ts` may bind port 9562, so pass `--port` everywhere else.
- Except in T1.1, write the pages straight into `beautifact/docs/`. «Page `a`» means the file `beautifact/docs/a.html`, with its own text.
- «Leads to X» means status 302 with exactly `X` in `Location`, and then 200 with that page's bytes at `X`.
- Group 6 needs `send` to take extra request headers. Reuse what slice 6 added to `tests/support/serve.ts`.
- Group 7 runs the real theme scripts in `node:vm`, with a small fake DOM and no new dependency:
  - Build with the shipped `webawesome` theme, and take `bf-index`, `bf-source`, and `data-root` from the written page.
  - Run `_assets/js/helpers.js`, then `_assets/js/navigation.js`, call `buildNavigation()`, and read the text and `href` of each link under «Other files» in `#bf-nav`.
- These pass before green, because they pin what must keep working: T3.4, T5.3, T7.2. Every other entry must fail in red.
- Existing tests that this slice breaks: none.
  - 008-S01-T1.1 (`tests/e2e/shipped-themes-pages.test.ts`) and 008-S01-T1.2 (`tests/parser/template-browser-reading.test.ts`) hash the page only. The page links `navigation.js` and does not hold its text.
  - Their hashes stay valid while the menu fix stays in `themes/webawesome/_assets/js/navigation.js`. `theme.html` and the templates must not change.

## Route at the root

- T1.1 [e2e] «Route at the root»
  - Input: `node dist/bin.js build backlog/BACKLOG.md`, then `node dist/bin.js serve --port <free>` with `route` `/` and a shell that links a stylesheet and a script of the theme; GET `/backlog/BACKLOG`
  - Expect: 200, `text/html`, the bytes on disk; each `href` and `src` of those tags, resolved against the clean address, gives 200; serving changes no file

- T1.2 [logic] «Route at the root»
  - Input: `route` `/`, then `/specs`; page `backlog/BACKLOG` links `other.html`, `../usage.html`, `../../docs/usage.html`, and `../../config.json`, all of which exist
  - Expect: each link, resolved against the clean address and followed through redirects, gives 200 and the same bytes as from `/docs/backlog/BACKLOG.html` with no route

- T1.3 [logic] «Route at the root»
  - Input: `route` `/`; pages `my spec é` and `100% #1`
  - Expect: `/docs/my%20spec%20%C3%A9.html` leads to `/my%20spec%20%C3%A9`, and `/docs/100%25%20%231.html` leads to `/100%25%20%231`

- T1.4 [logic] «Route at the root»
  - Input: `route` `/`; HEAD and GET of `/a`, then HEAD of `/docs/a.html`
  - Expect: HEAD `/a` gives 200, an empty body, and the `content-type`, `content-length`, and `cache-control: no-cache` of GET; HEAD of the old address gives 302 to `/a`

- T1.5 [logic] «Route at the root»
  - Input: `route` `/`; page `new` is written after the server starts, then changed, then deleted
  - Expect: `/new` gives the first text, then the changed text, then 404

- T1.6 [logic] «Route at the root»
  - Input: `route` `/` with page `backlog/BACKLOG`; GET that page, then `/`, `/backlog`, `/backlog/BACKLOG/`, and `/none`
  - Expect: 200 for the page, and 404 for each other path

## Route with a name

- T2.1 [logic] «Route with a name»
  - Input: `route` `/specs`; GET `/specs/backlog/BACKLOG`, `/docs/backlog/BACKLOG.html`, `/backlog/BACKLOG`, and `/specs`
  - Expect: 200 with the page's bytes; the old address leads to the first one; then 404 and 404

- T2.2 [logic] «Route with a name»
  - Input: page `a` with `route` `/a-1`, `/9x`, and `/docs`, one server each
  - Expect: the page is at `/a-1/a`, `/9x/a`, and `/docs/a`; `/docs/a.html` leads there each time; no line names the config

## Old address leads to the clean one

- T3.1 [logic] «Old address leads to the clean one»
  - Input: `route` `/`; GET `/docs/backlog/BACKLOG.html`, then the same with `?v=1`
  - Expect: 302 with `Location` `/backlog/BACKLOG`, then `/backlog/BACKLOG?v=1`; neither body holds the page

- T3.2 [logic] [security] «Old address leads to the clean one»
  - Input: `route` `/`; page `evil.example/a`; GET `/docs/evil.example/a.html`, `/docs//evil.example/a.html`, `/docs/%2Fevil.example/a.html`, and `/docs/%5Cevil.example/a.html`
  - Expect: the first leads to `/evil.example/a`; each other one gives 404, or 302 with exactly that `Location`, so no `Location` starts with `//` or `/\`

- T3.3 [logic] [security] «Old address leads to the clean one»
  - Input: `route` `/`; GET `/a` as a control; then `/a` and `/docs/a.html` with `Host: evil.example:<port>`, `/docs/none.html`, and `/link` and `/docs/link.html`, where `docs/link.html` is a symlink to an outside file
  - Expect: 200 for the control; 404 for each other request, with no `Location` and no text of either file

- T3.4 [logic] «Old address leads to the clean one»
  - Input: a config with no `route`; GET `/docs/a.html` and `/a`
  - Expect: 200 with the page's bytes and no `Location`, then 404

## Taken address is renamed

- T4.1 [logic] «Taken address is renamed»
  - Input: `route` `/`; page `config.json`, beside the real `beautifact/config.json`
  - Expect: `/docs/config.json.html` leads to `/config.json-2`, and `/config.json` still gives the config file

- T4.2 [logic] «Taken address is renamed»
  - Input: `route` `/`; pages `config.json` and `config.json-2`, and a file `beautifact/config.json-3`
  - Expect: page `config.json-2` is at `/config.json-2`, page `config.json` is at `/config.json-4`, and `/config.json-3` gives the file

- T4.3 [logic] «Taken address is renamed»
  - Input: `route` `/docs`; pages `x` and `x.html` (the files `docs/x.html` and `docs/x.html.html`)
  - Expect: `/docs/x.html` leads to `/docs/x`, and `/docs/x.html.html` leads to `/docs/x.html-2`

- T4.4 [logic] «Taken address is renamed»
  - Input: `route` `/`; page `Config.json`, beside `beautifact/config.json`
  - Expect: `/docs/Config.json.html`, followed through its redirect, gives 200 with that page's bytes, also where the file system ignores letter case

- T4.5 [logic] «Taken address is renamed»
  - Input: `route` `/`; pages `x`, `x.html`, and `z.html` (the files `docs/x.html`, `docs/x.html.html`, and `docs/z.html.html`), and no page `z`; GET `/docs/x.html.html`, `/x.html`, `/docs/z.html.html`, and `/x-2024`
  - Expect: `/docs/x.html.html` leads to `/x.html-2`; `/x.html`, the target of a relative link to page `x`, leads to `/x` with the bytes of page `x`; `/docs/z.html.html` leads to `/z.html`, not renamed; `/x-2024` gives 404 with no `Location`

## Unusable route

- T5.1 [e2e] «Unusable route»
  - Input: `node dist/bin.js serve --port <free>` with `route` on line 4 of the config, as `"specs"`, `"/a/b"`, and `7`
  - Expect: the start line, and exactly one other stdout line, which names `beautifact/config.json` and line 4; stderr is empty; `/docs/a.html` gives 200, and `/a` and `/specs/a` give 404; after those requests, stdout still holds two lines

- T5.2 [logic] [security] «Unusable route»
  - Input: `route` as `""`, `"/A"`, `"/a/"`, `"//a"`, `"/-a"`, `"/a_b"`, `"/.."`, `"/a\n"`, `"/a\nserving http://evil.example/"`, `null`, and `["/"]`
  - Expect: each prints exactly one line that names the config line, and that line holds no line break; `/docs/a.html` gives 200

- T5.3 [logic] «Unusable route»
  - Input: no `beautifact/config.json`; then a config with no `route`; then a config that is not JSON
  - Expect: the server starts each time and `/docs/a.html` gives 200; the first two print only the start line

## Rules of slice 6 at a clean address

- T6.1 [logic] [security] «Clean address follows the same rule»
  - Input: pages `secret`, `backlog/secret`, and `themes/secret` with `route` `/`, then page `secret` with `route` `/specs` (one server each); GET each page's clean address (`/secret`, `/backlog/secret`, `/themes/secret`, `/specs/secret`) and its `/docs/<name>.html` with `Sec-Fetch-Dest` as `empty`, `iframe`, and `script`; then `document`; then no such header
  - Expect: 404 with no `Location` and no page text for the first three; for the last two, the clean address gives 200 and the old address leads to it

- T6.2 [logic] [security] «Clean address follows the same rule»
  - Input: `route` `/`; the 200 of `/secret`, the 302 of `/docs/secret.html`, and the 404 of `/none`
  - Expect: all three carry `Cross-Origin-Resource-Policy: same-origin` and `X-Content-Type-Options: nosniff`; the 200 carries `Cross-Origin-Opener-Policy: noopener-allow-popups`

## Distinct file names in the side menu

- T7.1 [ui] «Two spec files with the same folder name»
  - Input: a third page, whose index names `openspec/specs/auth/spec.md` and `openspec/changes/008-x/specs/auth/spec.md`
  - Expect: the menu shows `openspec / specs / auth / spec` and `008-x / specs / auth / spec`, and each `href` leads to its own file's page

- T7.2 [ui] «Different names stay short»
  - Input: a third page, whose index names `backlog/BACKLOG.md` and `docs/usage.md`
  - Expect: the menu shows exactly `backlog / BACKLOG` and `docs / usage`

- T7.3 [ui] «Two spec files with the same folder name»
  - Input: the index names `auth/spec.md`, `x/auth/spec.md`, `one/specs/auth/spec.md`, `two/specs/auth/spec.md`, and `docs/usage.md`
  - Expect: five links with five different names, each the end of its own path; the first is `auth / spec`, the second is `x / auth / spec`, and the last stays `docs / usage`

## Assumptions

- [serve] «Redirect status»: 302, and the query is kept — a browser saves a 301, and `route` can change later. Change it in the redirect in `src/serve.ts`. Other options: 301 or 308 (an old redirect would stay in the browser).
- [serve] «When the route is read»: once, when `bf serve` starts; the pages are looked up on each request — a new page works at once, and the spec reports a bad route at the start. Change it in `src/serve.ts`. Other options: read the config on each request (repeats the warning).
- [serve] «Unusable route line»: one `W-route` line on the standard output, from `bf serve` only — D19 of config gives `W-` to lines that stop nothing, and other commands do not use `route`. Change it in the route reader in `src/`. Other options: report it in `bf build` too (noise on each build).
- [serve] «Who keeps a shared address»: a page whose own address is free keeps it, and a renamed page takes the next free number — fewer addresses change. Change it in the address list in `src/serve.ts`. Other options: alphabetical order only (renames a page that had no conflict).
- [serve] «Relative link to a page»: `<clean folder>/<name>.html` redirects to that page's clean address when no file has that path — the page bytes stay the same, so its relative links must still work. Change it in the redirect in `src/serve.ts`.
- [serve] «Root address»: `/` and `/<route>` stay 404 — the spec gives them no page. Change it in `src/serve.ts`. Other options: a list of pages (a new feature).
