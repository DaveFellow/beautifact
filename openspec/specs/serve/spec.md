# serve Specification

## Purpose
The serve command shows the pages through a local web server, so a browser also loads the module scripts that it refuses from disk.

## Requirements

### Requirement: Local server
The serve command SHALL serve the files of the tool directory over HTTP on `127.0.0.1` until it is stopped.
- The default port SHALL be `9562`. `--port <n>` SHALL set another port from 1 to 65535.
- On start it SHALL print one line with the URL it serves.
- It SHALL answer `GET` and `HEAD` requests. Any other method SHALL get status 405.
- A path that resolves outside the tool directory, or that passes through a symlink, SHALL get status 404. A folder path SHALL get status 404.
- It SHALL serve a file only when the `Host` header names `127.0.0.1` or `localhost` with the port it serves. A request with any other `Host` header, or with none, SHALL get status 404.
- It SHALL send each file with a content type that matches its extension, including `text/javascript` for `.js` and `.mjs`.
- It SHALL NOT write any file, build any page, or open a browser.
- When the port is taken, or `--port` is not a valid port, it SHALL print one line to the error stream and exit with code 1.

#### Scenario: A page is served
- **WHEN** `bf serve` runs and the browser requests `http://127.0.0.1:9562/docs/specs/auth/spec.html`
- **THEN** the response is that page with status 200 and an HTML content type

#### Scenario: Module script is served with its type
- **WHEN** the browser requests `/node_modules/lib/index.js` and that file exists
- **THEN** the response has status 200 and the content type `text/javascript`

#### Scenario: Path outside the tool directory
- **WHEN** the browser requests `/../package.json`, or a path through a symlink in the tool directory
- **THEN** the response has status 404 and no file outside the tool directory is read

#### Scenario: Foreign host is refused
- **WHEN** a client requests `/docs/a.html` with the header `Host: evil.example:9562`
- **THEN** the response has status 404 and does not hold the page, and the same request with `Host: localhost:9562` gets status 200

#### Scenario: Other methods are refused
- **WHEN** a client sends `POST /docs/a.html`
- **THEN** the response has status 405 and nothing is written

#### Scenario: Port is taken
- **WHEN** port `9562` is in use and `bf serve` runs
- **THEN** one line on the error stream names the port, and the command exits with code 1

#### Scenario: Other port
- **WHEN** `bf serve --port 8080` runs
- **THEN** the printed URL uses port `8080` and the server answers there

### Requirement: Clean addresses
<!-- bf:req $op:added -->

The config SHALL accept `route`, which gives each page under `beautifact/docs/` a clean address in `bf serve`: the route, then the page's path without `docs/` and `.html`.
- `route` SHALL be `/`, or `/` and one name that matches `^[a-z0-9][a-z0-9-]*$`. Any other value SHALL be reported with its config line, and SHALL count as no route.
- With a `route`, a request for `/docs/<path>.html` SHALL be redirected to the clean address of that page.
- With no `route`, the addresses SHALL stay as they are.
- A clean address that is taken, by a file in the tool directory or by another page, SHALL get `-2`, then `-3`, and so on. No page SHALL be left without an address.
- Styles, scripts, and links of a page SHALL work the same at its clean address.
- No file on disk SHALL move or change.

#### Scenario: Route at the root
<!-- bf:ac -->

- **WHEN** `route` is `/`, and the browser opens `http://127.0.0.1:9562/backlog/BACKLOG`
- **THEN** the response is the page of `backlog/BACKLOG.md` with status 200, and its styles load

#### Scenario: Route with a name
<!-- bf:ac -->

- **WHEN** `route` is `/specs`, and the browser opens `/specs/backlog/BACKLOG`
- **THEN** the response is the page of `backlog/BACKLOG.md`

#### Scenario: Old address leads to the clean one
<!-- bf:ac -->

- **WHEN** `route` is `/`, and the browser opens `/docs/backlog/BACKLOG.html`
- **THEN** it is redirected to `/backlog/BACKLOG`

#### Scenario: Taken address is renamed
<!-- bf:ac -->

- **WHEN** `route` is `/`, and the page of `config.json.md` would get the address of the file `beautifact/config.json`
- **THEN** that page is served at `/config.json-2`, and `/docs/config.json.html` leads there

#### Scenario: Unusable route
<!-- bf:ac -->

- **WHEN** `route` is `specs`, `/a/b`, or `7`, and `bf serve` starts
- **THEN** one line names that config line, and the pages are served at `/docs/<path>.html`

### Requirement: Pages closed to scripts
<!-- bf:req $op:added -->

The serve command SHALL send a page, the history, a feature file, or a file at the top of the tool directory only when a person opens it.
- When the `Sec-Fetch-Dest` header says that the request comes from anything but opening a page, such a file SHALL get status 404.
- A request without that header SHALL be answered as before, so tools that are not browsers keep working.
- Styles, scripts, images, fonts, and themes SHALL be sent as before.
- Each page and each of those files SHALL be sent with a header that cuts the link between it and the window that opened it, in browsers that support it.
- When a browser opens one of those files, the response SHALL tell it to keep no copy, so a script cannot read it from the cache.

#### Scenario: Script cannot read another page
<!-- bf:ac -->

- **WHEN** a script in a served page fetches `/docs/secret.html`, `/history/secret.md/v0001.md`, or `/config.json`
- **THEN** the response has status 404 and holds none of that file

#### Scenario: Frame cannot show another page
<!-- bf:ac -->

- **WHEN** a served page puts `/docs/secret.html` in an `iframe`
- **THEN** the response has status 404

#### Scenario: Opening a page still works
<!-- bf:ac -->

- **WHEN** a person opens `/docs/a.html` or follows a link to it
- **THEN** the page is sent with status 200, and its styles and scripts load

#### Scenario: Clean address follows the same rule
<!-- bf:ac -->

- **WHEN** `route` is `/`, and a script fetches `/secret`
- **THEN** the response has status 404

### Requirement: Safe file reads
<!-- bf:req $op:added -->

The serve command SHALL check each file again after it opens it, and SHALL send it only when it is a regular file whose real path is inside the tool directory.
- The path SHALL be checked for a symlink before it is opened, as before.
- Opening the file SHALL NOT wait on a pipe, and SHALL NOT follow a symlink where the system can refuse one.
- Every response SHALL carry `Cross-Origin-Resource-Policy: same-origin` and `X-Content-Type-Options: nosniff`.

#### Scenario: File swapped after the check
<!-- bf:ac -->

- **WHEN** a file is replaced by a symlink to a file outside the project after the first check and before the read
- **THEN** the response has status 404 and holds nothing of the outside file

#### Scenario: Other websites cannot probe files
<!-- bf:ac -->

- **WHEN** the serve command answers any request, with status 200, 404, or 405
- **THEN** the response carries both headers
