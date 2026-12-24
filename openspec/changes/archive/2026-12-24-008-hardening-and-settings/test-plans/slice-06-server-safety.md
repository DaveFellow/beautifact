# Test plan · Slice 6 - Server safety

AI-only. The user does not read this file.

Fixture rules:

- Test IDs are `008-S06-T<g>.<n>`. Start the server with `startServe` and send raw requests with `send` from `tests/support/serve.ts`. Add an optional `headers` field to its `Request`; requests that leave it out stay byte-identical.
- «Dest `x`» means the request header `Sec-Fetch-Dest: x`. Each protected file holds its own marker text, such as `SECRET-PAGE`. «Refused» means status 404 and a body without that marker.
- These may pass before green, because they pin what must keep working: T1.4, T1.8, T2.5, T3.5, T3.6. Every other entry must fail in red.
- Swap helper for T2.1 to T2.4, in `tests/support/`:
  - Wrap every `node:fs` and `node:fs/promises` function that reads or opens a file (the list in `tests/support/read-trace.ts`), then call `syncBuiltinESMExports()`.
  - Just before the first such call for the requested path, do the swap, then call through. For T2.3, undo the swap as soon as the open has finished, for sync, callback, and promise calls.
  - Assert that the swap ran. Never assert which function ran or in what order.
- Denied check helper for T3.1 to T3.5, in `tests/support/`:
  - Wrap `lstat`, `realpath`, `realpath.native`, and `readlink` in their sync, callback, and promise forms. Throw an error with the given `code` for the denied path and everything under it. Leave reads, writes, and listings alone.
  - Restore the functions before the test's own assertions on files.
- No existing test conflicts with this slice. `send` sets no `Sec-Fetch-Dest`, so the 004-S08 tests stay as they are.

## Pages closed to scripts

- T1.1 [e2e] [security] «Script cannot read another page»
  - Input: `node dist/bin.js build` on two sources, then `serve --port <free>`; request `/docs/docs/secret.html`, its `/history/…/v0001.md`, and `/config.json` with dest `empty`
  - Expect: each is refused; the same page with dest `document` gives 200

- T1.2 [logic] [security] «Script cannot read another page»
  - Input: `GET` and `HEAD` with dest `empty` for `/docs/secret.html`, `/history/secret.md/v0001.md`, `/history/secret.md/v0001.html`, `/features/secret.feature`, `/config.json`, `/ids.json`, `/build.log`
  - Expect: each is refused

- T1.3 [logic] [security] «Frame cannot show another page»
  - Input: `/docs/secret.html` with dest `iframe`, `frame`, `embed`, `object`, `fencedframe`, `script`, `style`, `image`, `worker`, `made-up`, and an empty value
  - Expect: each is refused

- T1.4 [logic] «Opening a page still works»
  - Input: no `Sec-Fetch-Dest` header, for each path of T1.2 with `GET`
  - Expect: status 200 with the exact bytes of each file

- T1.5 [logic] «Opening a page still works»
  - Input: dest `document` for `/docs/a.html`, `/history/a.md/v0001.html`, `/history/a.md/v0001.md`, `/features/a.feature`, and `/config.json`
  - Expect: status 200 with the exact bytes; both `.html` replies have `cross-origin-opener-policy: noopener-allow-popups`

- T1.6 [e2e] «Opening a page still works»
  - Input: built `serve`, with a page built by the `default` theme and the assets `assets/start.js` and `app.css`; open it with dest `document`, then request its local styles and scripts with dest `style` and `script`
  - Expect: the page gives 200 with the opener header; each style and script gives 200, and both assets are among them

- T1.7 [logic] [security] «Script cannot read another page»
  - Input: dest `empty`, raw targets: `/DOCS/secret.html`, `/docs/secret.HTML`, `/Config.JSON`, `/HISTORY/secret.md/v0001.md`, `/docs//secret.html`, `/./docs/secret.html`, `/assets/../docs/secret.html`, `/assets/%2e%2e/config.json`, `/%64ocs/secret.html`, `/docs/secret.html?x=.css`, `/docs/secret.html.`, `/config.json.`
  - Expect: each is refused, on every system

- T1.8 [logic] «Opening a page still works»
  - Input: `/themes/default/a.css` (`style`), `/node_modules/lib/index.js` (`script`), `/assets/a.png` (`image`), `/assets/a.woff2` (`font`), `/app.css` (`style`), `/docs/x.js` (`script`), and `/themes/default/a.css`, `/assets/data.json` (`empty`)
  - Expect: status 200 with the exact bytes of each file

## Safe file reads

- T2.1 [logic] [security] «File swapped after the check»
  - Input: `beautifact/docs/a.html` is replaced by a symlink to a file outside the project just before it is opened
  - Expect: status 404 with no text of the outside file; a second, normal page then gives 200

- T2.2 [logic] [security] «File swapped after the check»
  - Input: the folder `beautifact/docs` is replaced by a symlink just before the open: once to a folder outside the project, once to `<root>/beautifact-old`; each holds its own `a.html`
  - Expect: status 404 with no text of the other file, both times

- T2.3 [logic] [security] «File swapped after the check»
  - Input: as T2.2 with the outside folder, but the real `beautifact/docs` is put back as soon as the open has finished
  - Expect: the body never holds text of the outside file, and the status is 404

- T2.4 [e2e] [security] «File swapped after the check»
  - Input: built `serve` in a child process with the swap helper preloaded; `beautifact/docs/a.html` becomes a named pipe with no writer just before the open. Skipped on Windows, which has no `mkfifo`
  - Expect: status 404 within 5 s, and another page then gives 200

- T2.5 [logic] «Opening a page still works»
  - Input: the server starts from a folder that is itself a symlink to the project root; request `/docs/a.html`
  - Expect: status 200 with the exact bytes, because only links below the project root are refused

- T2.6 [logic] [security] «Other websites cannot probe files»
  - Input: 200 for `GET` and `HEAD` of a page, a `.js`, and an unknown extension; 404 for a missing file, a folder, `/%zz`, a foreign `Host`, no `Host`, a symlink, and dest `iframe`
  - Expect: each reply has `cross-origin-resource-policy: same-origin` and `x-content-type-options: nosniff`

- T2.7 [logic] [security] «Other websites cannot probe files»
  - Input: `POST /docs/a.html`, `CONNECT example.com:443`, the unknown method `BREW`, and `POST` with `Expect: x-other`
  - Expect: each gives 405 with both headers of T2.6 and `allow: GET, HEAD`

## Failed link check

- T3.1 [logic] [security] «Link check is denied»
  - Input: the check of `docs/locked` fails with `EACCES`; `bf build --all` with the sources `docs/locked/a.md` and `docs/b.md`
  - Expect: exit 0; exactly one `W-` line names `docs/locked`; `a.md` gets no page and no history; the page of `b.md` is written

- T3.2 [logic] [security] «Link check is denied»
  - Input: both sources are built and then edited; the check of the page folder `beautifact/docs/docs/locked` fails with `EPERM`; both are built again
  - Expect: exit 0; the old page of `a.md` keeps its bytes; exactly one `W-` line names `docs/locked`; the page of `b.md` shows its edit

- T3.3 [logic] [security] «Link check is denied»
  - Input: the check fails with `EIO`, one build each: for `beautifact/ids.json`, and for the theme template `beautifact/themes/default/req/default.html`
  - Expect: exit 0; exactly one `W-` line names that file; its bytes are unchanged; its content is not used; the page is written

- T3.4 [logic] [security] «Link check is denied»
  - Input: `bf serve`; the check of `beautifact/docs/locked` fails with `EACCES`; request `/docs/locked/a.html` and `/docs/b.html`
  - Expect: the first is refused, and the second gives 200

- T3.5 [logic] «Link check is denied»
  - Input: a real denial: `chmod 000` on `beautifact/docs/docs/locked` after a first build, then both sources are edited and built. Skipped on Windows and as root; restore the mode before cleanup
  - Expect: as T3.2

- T3.6 [logic] «Missing path is not blocked»
  - Input: a first `bf build docs/new/a.md` in a project with no `beautifact/docs/`, `beautifact/history/`, or `beautifact/ids.json`
  - Expect: exit 0; the page is written; no `W-` line is printed

## Mutation gap tests (new files only)

- T1.9 [logic] «Opening a page still works»
  - Input: `GET` with dest `document`, then with no `Sec-Fetch-Dest` header, for `/docs/a.html`, `/history/a.md/v0001.html`, `/history/a.md/v0001.md`, `/features/a.feature`, and `/config.json`
  - Expect: every reply gives 200 with `cross-origin-opener-policy: noopener-allow-popups`; `cache-control` is `no-store` with dest `document`, and `no-cache` without the header

- T1.10 [logic] «Opening a page still works»
  - Input: `GET /themes/default/req/default.html` with dest `empty`, in a project that holds that file
  - Expect: status 200 with the exact bytes of the file

- T2.8 [logic] [security] «File swapped after the check»
  - Input: `HEAD /docs/a.html`; with `swapBeforeRead`, `beautifact/docs/a.html` is deleted and replaced by a folder of the same name just before the open; then `GET /docs/b.html`. Runs on every system
  - Expect: the swap ran; the first reply gives 404; the second gives 200

- T3.7 [logic] [security] «Link check is denied»
  - Input: `beautifact/themes/default/theme.html` is a valid shell that holds `SHELL-MARK`, and its check fails with `EIO`; `bf build docs/a.md` in two projects: (a) the theme has no other issue; (b) another template of the theme is a symlink
  - Expect: both exit 0; in both, exactly one `W-` line names `beautifact/themes/default/theme.html`; its bytes are unchanged; the page is written with the source text and without `SHELL-MARK`

- T3.8 [logic] [security] «Link check is denied»
  - Input: history limit 2, with `v0001` and `v0002` saved for `docs/login.md`; the source is edited; the check of `beautifact/history/docs/login.md/v0001.md` alone fails with `EACCES`; `bf build docs/login.md`
  - Expect: exit 0; `v0001.md` and `v0001.html` stay with their bytes; the pairs `v0002` and `v0003` exist; exactly one `W-` line names `v0001.md`; the page shows the edit

- T3.9 [logic] [security] «Link check is denied»
  - Input: a source is built; the check of that source fails with `EACCES`; `bf status`
  - Expect: exit 0; one `W-` line names the source; no line reports it as `orphan:`

## Assumptions

- [serve] «Style, script, image, or font at the top of the tool directory»: sent as before, by its extension — an asset such as `app.css` may sit there, and the spec keeps styles and scripts working. Change it in the closed file check in `src/serve.ts`. Other options: close it too (breaks a page's own assets).
- [serve] «Closed files by folder»: every file under `history/` and `features/`, and only `.html` under `docs/` — an asset may also sit in `docs/`. Change it in the closed file check in `src/serve.ts`. Other options: close all of `docs/` (breaks those assets).
- [serve] «Empty or unknown `Sec-Fetch-Dest`»: counts as not opening a page — only `document` means that. Change it in the closed file check in `src/serve.ts`.
- [parser] «Warning for a failed link check»: one `W-` line that names the path part whose check failed, or the file under it — it follows the `W-symlink` line. Change it where `src/files.ts` checks links.

## Checked at acceptance
- «Clean address follows the same rule»: carried over to slice 7, which adds `route` (plan T6.1 and T6.2 there).
