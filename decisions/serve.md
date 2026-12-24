# Decisions · serve

Choices the AI made without asking. To change one, name its id.

- D1 «Server limits»: `bf serve` answers `GET` and `HEAD` only (405 otherwise), returns 404 for a path outside `beautifact/`, through a symlink, or for a folder, and lists no folders — the security baseline for a local file server. Change it in `src/serve.ts`. (change 004)
  - Other options: a folder listing (shows every file in `beautifact/`, including history).
- D2 «Start line»: `serving http://127.0.0.1:9562/ (press Ctrl+C to stop)` — it matches the `bf watch` line, and the URL stays clickable. Change it in `src/serve.ts`. (change 004, slice 8)
- D3 «Port error lines»: `E-port: port 9562 is already in use`, `E-port: port 9562 cannot be used` for any other listen error, and `E-port: "abc" is not a port from 1 to 65535` — each names what to change. Change them in `src/serve.ts`. (change 004, slice 8)
- D4 «Port format»: decimal digits only, and `--port` with no value is an invalid port — `1e3` or `80abc` is most likely a typo. Change it in `src/serve.ts`. (change 004, slice 8)
  - Other options: read it with `Number()` (accepts `1e3` and `0x50`).
- D5 «Extra arguments»: `bf serve docs` prints the usage line and exits with code 1 — other commands treat an extra word as a usage mistake. Change it in `src/cli.ts`. (change 004, slice 8)
  - Other options: ignore it (looks as if only that folder is served).
- D6 «Content types»: a small table in the code, and `application/octet-stream` for an unknown extension — it needs no dependency. Change it in the table in `src/serve.ts`. (change 004, slice 8)
- D7 «Browser cache»: `cache-control: no-cache` on every file — a reload shows the page that was just rebuilt. A closed file requested with `Sec-Fetch-Dest` gets `no-store`, so a script cannot read it from the cache (change 008, slice 6). Change it in `src/serve.ts`. (change 004, slice 8)
  - Other options: no header (the browser decides).
- D8 «Malformed path»: status 404, as for any other path that names no file — task 8.2 allows only 404 or 405 here. Change it in `src/serve.ts`. (change 004, slice 8)
  - Other options: status 400 (more exact, but a third refusal status).
- D9 «Allow header»: a 405 response has `allow: GET, HEAD` — the HTTP standard requires it. Change it in `src/serve.ts`. (change 004, slice 8)
- D10 «Symlinked tool directory»: the server starts, and every path gets 404 — `bf status` also reads nothing through a symlinked `beautifact/`. Change it in `src/serve.ts`. (change 004, slice 8)
  - Other options: refuse to start (a new exit-1 case that the specs do not name).
- D11 «Other method with a foreign host»: status 405, because the method is checked before the host — the answer reveals nothing, and `CONNECT` always names a foreign host. Change it in `src/serve.ts`. (change 004, slice 8)
  - Other options: status 404 (then `CONNECT` could not get its 405).
- D12 «Host on port 80»: with `--port 80`, `127.0.0.1` and `localhost` are accepted with or without `:80` — browsers leave out the default port. On any other port, a `Host` without a port gets 404. Change it in `src/serve.ts`. (change 004, slice 8)
  - Other options: always require the port (no browser could open a page on port 80).
- D13 «Host letter case»: `LOCALHOST` counts as `localhost` — host names ignore case. Change it in `src/serve.ts`. (change 004, slice 8)
  - Other options: exact match only (refuses a valid request).
- D14 «Charset»: text types are sent with `charset=utf-8` — the pages are UTF-8. Change it in the table in `src/serve.ts`. (change 004, slice 8)
  - Other options: no charset (the browser guesses).
- D15 «Unknown method word»: `FOO /` gets 405, and any other request that Node cannot parse has its connection closed — the spec gives every other method 405. Change it in the `clientError` handler in `src/serve.ts`. (change 004, slice 8)
  - Other options: keep Node's 400 (breaks «Any other method»).
- D16 «Two Host headers»: status 404, even when the first one is local — the request also names another host. Change it in `isLocalHost` in `src/serve.ts`. (change 004, slice 8)
- D17 «Colon in a path on Windows»: status 404 — a colon names a drive or a file stream there. Change it in `servedFile` in `src/serve.ts`. (change 004, slice 8)
- D18 «File path with a trailing slash»: `/docs/a.html/` gets 404 — a trailing slash names a folder. Change it in `servedFile` in `src/serve.ts`. (change 004, slice 8)
