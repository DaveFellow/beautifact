# Test plan · Slice 8 - Local server

AI-only. The user does not read this file.

Unless an entry says otherwise:
- `[logic]` and `[security]` entries run `main(['serve', '--port', <free port>])` in the test's own process. A free port is one the test just found by listening on port 0.
- Like `bf watch`, `main` resolves with 0 once the server listens, and the server keeps running. The test closes it: a helper in `tests/support/` wraps `net.Server.prototype.listen` (calling through), keeps each server, and closes it with its connections when the test ends. Do not use `vi.spyOn` for it, because `traceReads` and `trapNetwork` restore every spy.
- Only the e2e file of group 6 binds the real port `9562`, one test after another, because Vitest runs files in parallel.
- Requests go through `http.request` or a raw socket. `fetch` and `new URL` remove `..` before sending.
- Every request, raw ones included, sends `Host: 127.0.0.1:<served port>`. Without it, a 404 in groups 1, 2, and 5 would come from the `Host` check and prove nothing about the path.
- Content types are compared without their parameters, such as `charset`.
- «Tree» is `tree(project)` from `tests/support/outside-root.ts`, taken before the server starts and after the last request.
- Groups 7 and 8 start no server. They run `main` with the arguments that the entry names.

## Serving files

- T1.1 [logic] «A page is served»
  - Input: `beautifact/docs/specs/auth/spec.html` exists. `GET /docs/specs/auth/spec.html`, then the same path with `?v=1`.
  - Expect: Both give status 200, type `text/html`, and the exact bytes of the file. The tree is unchanged.

- T1.2 [logic] «A page is served»
  - Input: `GET /docs/my%20spec%20%C3%A9.html`, where the file is named `my spec é.html`.
  - Expect: Status 200 with the exact bytes of that file.

- T1.3 [logic] «A page is served»
  - Input: `HEAD` on the page from T1.1, then `HEAD /docs/none.html`.
  - Expect: 200, then 404. The first has the content type and `content-length` that `GET` gives. Both bodies are empty.

- T1.4 [logic] «A page is served»
  - Input: `GET` a page, overwrite its file on disk with other content, and `GET` it again on the same server.
  - Expect: The second body is the new content. Both responses have `cache-control: no-cache`.

- T1.5 [logic] «A page is served»
  - Input: `docs/new.md` is a watched source with no page. `GET /docs/docs/new.html`.
  - Expect: Status 404. The tree is unchanged, so no page, `ids.json`, or log was written.

- T1.6 [logic] «Module script is served with its type»
  - Input: `GET /node_modules/lib/index.js` and `GET /node_modules/lib/index.mjs`. Both files exist under `beautifact/`.
  - Expect: Both give status 200, type `text/javascript`, and the exact bytes of the file.

- T1.7 [logic] «Module script is served with its type»
  - Input: `GET` one file per extension: `.css`, `.json`, `.svg`, `.png` with non-UTF-8 bytes, `.woff2`, `.wasm`, and the unknown `.zzz`.
  - Expect: `text/css`, `application/json`, `image/svg+xml`, `image/png`, `font/woff2`, `application/wasm`, `application/octet-stream`. Each body is byte-identical to its file.

## Refused paths and hosts

- T2.1 [security] «Path outside the tool directory»
  - Input: Root `package.json` holds `OUTSIDE`. Raw targets: `/../package.json`, `/docs/../../package.json`, `/%2e%2e/package.json`, `/..%2fpackage.json`, `/..%5cpackage.json`, `/..\package.json`.
  - Expect: Each gives status 404 with no `OUTSIDE` in the body. `traceReads` records no path outside `beautifact/`.

- T2.2 [security] «Path outside the tool directory»
  - Input: A sibling folder `beautifact-old/a.html` holds `OUTSIDE`. Raw targets: `/../beautifact-old/a.html`, and `/` followed by the percent-encoded absolute path of that file.
  - Expect: Each gives status 404 with no `OUTSIDE` in the body, and that file is not read.

- T2.3 [security] «Path outside the tool directory»
  - Input: `beautifact/link.html` is a symlink to a file outside the root, and `beautifact/linked/` is a symlink to a folder outside it. `GET /link.html` and `GET /linked/a.html`.
  - Expect: Both give status 404 with no outside text in the body. `traceReads` records neither outside file.

- T2.4 [security] «Path outside the tool directory»
  - Input: `beautifact/inside.html` is a symlink to `beautifact/docs/a.html`. `GET /inside.html`, then `GET /docs/a.html`.
  - Expect: 404, then 200. A symlink is refused even when its target is inside the tool directory.

- T2.5 [security] «Path outside the tool directory»
  - Input: `beautifact/` itself is a symlink to a folder outside the root that holds `docs/a.html`. `GET /docs/a.html`.
  - Expect: Status 404 with no text of that file in the body, and the file is not read.

- T2.6 [security] «Path outside the tool directory»
  - Input: Folder paths `/`, `/docs`, and `/docs/`, where `beautifact/` and `docs/` each hold an `index.html` and `a.html`.
  - Expect: Each gives status 404. No body names `a.html` or holds the text of an `index.html`.

- T2.7 [security] «Path outside the tool directory»
  - Input: Malformed targets `/%zz` and `/docs/a.html%00.png`, then `GET /docs/a.html` on the same server.
  - Expect: 404, 404, then 200, so a bad path does not stop the server.

- T2.8 [security] «Foreign host is refused»
  - Input: `GET` and `HEAD /docs/a.html` with `Host: evil.example:<port>`, then `GET` with `Host: localhost:<port>` on the same server.
  - Expect: 404, 404, then 200 with the exact bytes of the file. The first body does not hold the page's text.

- T2.9 [security] «Foreign host is refused»
  - Input: `GET /docs/a.html` with `Host` set to `127.0.0.1:<port>`, `localhost:<port>`, and `LOCALHOST:<port>`.
  - Expect: Each gives status 200 with the exact bytes of the file.

- T2.10 [security] «Foreign host is refused»
  - Input: The right name with a wrong port: `127.0.0.1:<other port>`, `localhost:<other port>`, `127.0.0.1`, and `localhost`. The served port is not 80.
  - Expect: Each gives status 404 without the page's text.

- T2.11 [security] «Foreign host is refused»
  - Input: Raw `GET /docs/a.html` requests: HTTP/1.0 with no `Host`, HTTP/1.1 with no `Host`, and HTTP/1.1 with an empty `Host:`.
  - Expect: Each gives status 404 without the page's text. Node's own 400 for a missing `Host` is a failure.

- T2.12 [security] «Foreign host is refused»
  - Input: Lookalikes: `127.0.0.1.evil.example:<port>`, `localhost.evil.example:<port>`, `evil-localhost:<port>`, `evil.127.0.0.1:<port>`, `127.0.0.1:<port>.evil.example`, `localhost:<port>@evil.example`.
  - Expect: Each gives status 404 without the page's text.

- T2.13 [security] «Foreign host is refused»
  - Input: `--port 80`, where the `listen` wrapper binds a free port instead and `address()` reports 80. `Host`: `127.0.0.1`, `localhost`, `127.0.0.1:80`, then `evil.example` and `127.0.0.1:<bound port>`.
  - Expect: 200, 200, 200, then 404 and 404.

- T2.14 [security] «Foreign host is refused»
  - Input: One raw `GET /docs/a.html` with two header lines in this order: `Host: 127.0.0.1:<port>`, then `Host: evil.example:<port>`.
  - Expect: Status 404 without the page's text.

## Refused methods

- T3.1 [security] «Other methods are refused»
  - Input: `POST`, `PUT`, `PATCH`, `DELETE`, and `OPTIONS` on the existing `/docs/a.html`, with a body on the first three, then `POST /docs/none.html`.
  - Expect: Each gives status 405 with `allow: GET, HEAD`, the missing path included. The tree is unchanged.

- T3.2 [security] «Other methods are refused»
  - Input: `CONNECT example.com:443` through a raw socket, then `GET /docs/a.html` on a new connection.
  - Expect: The first response has status 405. The second has status 200.

- T3.3 [security] «Other methods are refused»
  - Input: `POST /docs/a.html` and `OPTIONS /docs/a.html`, both with `Host: evil.example:<port>`.
  - Expect: Both give status 405 with `allow: GET, HEAD` and without the page's text. The tree is unchanged.

- T3.4 [security] «Other methods are refused»
  - Input: Raw requests on separate connections, each with the right `Host`: `BREW /docs/a.html`, then `POST /docs/a.html` with the extra header `Expect: x-other`. Then `GET /docs/a.html`.
  - Expect: 405, 405, then 200. Both 405 responses have `allow: GET, HEAD` and do not hold the page's text. The tree is unchanged.

- T3.5 [security] «Other methods are refused»
  - Input: Add a second `connect` listener to the started server. In it, emit an `ECONNRESET` error on the socket inside a `try`, and keep any thrown error. Send `CONNECT example.com:443`, then `GET /docs/a.html` on a new connection.
  - Expect: The added listener ran once and nothing was thrown. The `GET` gives status 200. The `CONNECT` status is not checked, because the reset may close the socket first.

## Ports

- T4.1 [logic] «Other port»
  - Input: `bf serve --port <free port>`, then `GET /docs/a.html` on that port.
  - Expect: stdout is exactly one line, which holds `http://127.0.0.1:<port>/`. stderr is empty, the code is 0, and the request gives status 200.

- T4.2 [logic] «Other port»
  - Input: One run each: `--port` with `0`, `65536`, `-1`, `80.5`, `abc`, `1e3`, `0x50`, `80abc`, an empty string, and no value.
  - Expect: Each prints one `E-port` line on stderr and nothing on stdout, and returns 1. No server ever listens.

- T4.3 [logic] «Other port»
  - Input: `--port 1` and `--port 65535`, with the `listen` wrapper recording the requested port and failing with `EADDRINUSE`, so nothing binds.
  - Expect: `listen` is asked for port 1, then 65535. Each run prints the «in use» line that names its port, not the invalid-port line.

- T4.4 [logic] «Port is taken»
  - Input: Another server in the test holds a port on `127.0.0.1`. Run `bf serve --port <that port>`.
  - Expect: stderr is exactly one `E-port` line that names the port. stdout is empty, the code is 1, and the other server still answers.

- T4.5 [logic] «Port is taken»
  - Input: `bf serve` with no `--port`, with the `listen` wrapper failing with `EACCES`, as Windows does for a reserved port.
  - Expect: stderr is exactly one `E-port` line that names `9562`. stdout is empty and the code is 1.

## Offline and usage line

- T5.1 [security] «Server makes no outgoing call»
  - Input: Call `trapNetwork()` after the start line, because `listen` itself looks up `127.0.0.1`. A child process requests a page that holds `https://cdn.example/lib.js`, then sends the raw target `http://example.com/x`.
  - Expect: Statuses 200 and 404. The trap records no attempt. Before the start, wrap `net.Socket.prototype.connect` and `ChildProcess.prototype.spawn` with counting call-throughs (not `vi.spyOn`): from before the start to the last response, neither counts a call made by the server process, so it calls nothing at start and opens no browser.

- T5.2 [security] «Server makes no outgoing call»
  - Input: Start the server, answer one request, and read `address()` of every server that the `listen` wrapper kept.
  - Expect: Exactly one server, with address `127.0.0.1` and the requested port.

- T5.3 [logic] «Usage line names serve»
  - Input: `bf nope`, `bf` with no verb, and `bf serve docs`.
  - Expect: Each prints the same single usage line on stderr, which holds `serve [--port <n>]`, prints nothing on stdout, and returns 1. No server listens.

## Built command

- T6.1 [e2e] «A page is served»
  - Input: Built `bf build` writes `beautifact/docs/specs/auth/spec.html` from `specs/auth/spec.md`. Spawn built `bf serve`, wait for its line, and request that page on `http://127.0.0.1:9562`.
  - Expect: stdout is one line with `http://127.0.0.1:9562/`, and stderr is empty. The page gives 200, `text/html`, and the file's bytes. The process runs until the test kills it.

- T6.2 [e2e] «Port is taken»
  - Input: The test holds `127.0.0.1:9562`. Run built `bf serve`.
  - Expect: The process ends by itself with exit code 1. stderr is one line that names `9562`, and stdout is empty.

- T6.3 [e2e] «Page opens from disk»
  - Input: Built `bf build` of `LOGIN_SOURCE` with the assets `assets/start.js` and `https://cdn.example/lib.js`. No server runs. Read the page file from disk.
  - Expect: The body shows «Login lockout», `m4q1` has `data-route`, and `k7m2` has `data-depends="m4q1"`. The script source is `../../assets/start.js`, and no `href` or `src` starts with `/`.

## Offline build stays offline

- T7.1 [security] «Protocol-relative link stays text»
  - Input: `bf build` of a source whose link sits in a list item: `- See [x](//host/path).`
  - Expect: The page shows `See x.` and has no `href` or `src` that starts with `//`. Exactly one stdout line names `//host/path`. The code is 0.

- T7.2 [security] «A URL inside a diagram is not fetched»
  - Input: Under `trapNetwork()`, `bf build` of a diagram `d3k8` with `<image xlink:href="https://example.com/x.png"/>` and `<style>@import url("https://example.com/x.css");</style>`.
  - Expect: The trap records no attempt. The page holds block `d3k8`, the source bytes are unchanged, and the code is 0.

- T7.3 [security] «Assets are not fetched by the build»
  - Input: Assets list `https://cdn.example/lib.js`. Under `trapNetwork()`, run `bf build`, change the source text, and run it again.
  - Expect: The trap records no attempt in either build. After each one, the page holds exactly one `script` with that URL as its `src`.

## Command line

- T8.1 [logic] «Unknown verb prints the usage line»
  - Input: `bf nope`, `bf` with no verb, and `bf server`, which only starts like a real verb.
  - Expect: Each prints exactly one stderr line, which holds `serve [--port <n>]`, prints nothing on stdout, and returns 1. The tree is unchanged and no server listens.

- T8.2 [logic] «Diff takes its version only through the flag»
  - Input: `docs/login.md` is built twice with `15 min` changed to `30 min` between builds. Run `bf diff docs/login.md v0001`.
  - Expect: stderr is exactly the line that `bf nope` prints, and it holds `serve [--port <n>]`. stdout is empty, and the code is 1.

- T8.3 [logic] «Usage line names the from flag»
  - Input: `bf serve docs`.
  - Expect: The one stderr line holds `diff <file> [--from <version>]` and `serve [--port <n>]`. It still names `build`, `identify`, `watch add`, `status`, `legend`, `index`, `export`, `--all`, and `--feature`.

- T8.4 [logic] «Warnings go to the standard output»
  - Input: `bf build` of a source with two kinds of warning: the link `[x](//host/path)`, and a hint at the end of the file with nothing after it.
  - Expect: stdout has one line that names `//host/path` and one that says `dangling`. stderr is empty, and the code is 0.

## Expected to pass in red

The behavior of these entries already exists. Only these IDs may pass in red. Every other entry must fail, including T8.1, T8.2, and T8.3, because the usage line does not name `serve` yet.

- T6.3: complements 003-S02-T7.6 in `tests/e2e/page-with-assets-from-disk.test.ts` and T7.3 in `tests/e2e/bf-command.test.ts`. It adds that no URL on the page needs a server.
- T7.1: complements 003-S02-T7.5 in `tests/parser/offline-assets.test.ts`. It adds a link in a list item.
- T7.2: complements 003-S02-T7.3 and 003-S02-T7.4 in `tests/parser/offline-assets.test.ts`. It adds `xlink:href` and a CSS import.
- T7.3: complements 003-S02-T7.1 and 003-S02-T7.2 in `tests/parser/offline-assets.test.ts`. It adds a rebuild.
- T8.4: complements T37.15 in `tests/parser/command-line.test.ts` and T42.3 in `tests/e2e/bf-command-streams.test.ts`. It adds a second kind of warning.
- T2.14, T3.4, and T3.5: added after the mutation audit, when `src/serve.ts` already existed. They close mutants 127; 204, 208, 209, 210, 212, 215, and 216; and 194.

## Assumptions

- [serve] «Start line»: `serving http://127.0.0.1:9562/ (press Ctrl+C to stop)` — it matches the `bf watch` line, and the URL stays clickable. Change it in `src/serve.ts`.
- [serve] «Port error lines»: `E-port: port 9562 is already in use`, `E-port: port 9562 cannot be used` for any other listen error, and `E-port: "abc" is not a port from 1 to 65535` — each names what to change. Change them in `src/serve.ts`.
- [serve] «Port format»: decimal digits only, and `--port` with no value is an invalid port — `1e3` or `80abc` is most likely a typo. Change it in `src/serve.ts`. Other options: read it with `Number()` (accepts `1e3` and `0x50`).
- [serve] «Extra arguments»: `bf serve docs` prints the usage line and exits with code 1 — other commands treat an extra word as a usage mistake. Change it in `src/cli.ts`. Other options: ignore it (looks as if only that folder is served).
- [serve] «Content types»: a small table in the code, and `application/octet-stream` for an unknown extension — it needs no dependency. Change it in the table in `src/serve.ts`.
- [serve] «Browser cache»: `cache-control: no-cache` on every file — a reload shows the page that was just rebuilt. Change it in `src/serve.ts`. Other options: no header (the browser decides).
- [serve] «Malformed path»: status 404, as for any other path that names no file — task 8.2 allows only 404 or 405 here. Change it in `src/serve.ts`. Other options: status 400 (more exact, but a third refusal status).
- [serve] «Allow header»: a 405 response has `allow: GET, HEAD` — the HTTP standard requires it. Change it in `src/serve.ts`.
- [serve] «Symlinked tool directory»: the server starts, and every path gets 404 — `bf status` also reads nothing through a symlinked `beautifact/`. Change it in `src/serve.ts`. Other options: refuse to start (a new exit-1 case that the specs do not name).
- [serve] «Other method with a foreign host»: status 405, because the method is checked before the host — the answer reveals nothing, and `CONNECT` always names a foreign host. Change it in `src/serve.ts`. Other options: status 404 (then `CONNECT` could not get its 405).
- [serve] «Host on port 80»: with `--port 80`, `127.0.0.1` and `localhost` are accepted with or without `:80` — browsers leave out the default port. On any other port, a `Host` without a port gets 404. Change it in `src/serve.ts`. Other options: always require the port (no browser could open a page on port 80).
- [serve] «Host letter case»: `LOCALHOST` counts as `localhost` — host names ignore case. Change it in `src/serve.ts`. Other options: exact match only (refuses a valid request).
