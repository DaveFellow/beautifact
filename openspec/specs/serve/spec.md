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
