# Acceptance · Slice 8 - Local server

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## What to check

- Do `W1` first: it shows a module script that runs through `bf serve`, which is the reason for this command.
- Check `S2` 🔒: the server refuses a foreign `Host` header, a path outside `beautifact/`, and a `POST`.
- Know this limit 🔒: a script in one served page can read everything in `beautifact/`. Set `trustedSources` to the origins you use, and serve only pages you trust. See `SRV-1` in [`BACKLOG.md`](../BACKLOG.md).
- Know this limit 🔒: other users and programs on your computer can reach the server while it runs. See `SRV-2` in [`BACKLOG.md`](../BACKLOG.md).
- Know this detail: `http://127.0.0.1:9562/` alone gives status 404, because the server lists no folders. Add the path of a page.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## W1 «Open a page through the local server» 🟣

- 🧰 **Setup, once:** run this in PowerShell from the repository folder. It builds one page with a small module script in your temp folder, then starts the server.

```powershell
npm.cmd run build
$bf = "$PWD\dist\bin.js"
$demo = "$env:TEMP\bf-slice8"
New-Item -ItemType Directory -Force "$demo\docs", "$demo\beautifact\node_modules\demo" | Out-Null
Push-Location $demo
node $bf init --framework openspec --mode manual --yes
Set-Content -Encoding ascii beautifact\config.json '{ "mode": "manual", "assets": ["node_modules/demo/index.js"] }'
Set-Content -Encoding ascii beautifact\node_modules\demo\index.js 'document.body.insertAdjacentHTML("afterbegin", "<p>Module script ran</p>");'
Set-Content -Encoding ascii docs\spec.md '# Login lockout', '', '<!-- bf:req q5rt -->', 'The account locks after 5 failed attempts.'
node $bf build docs/spec.md
Pop-Location
Start-Process powershell -WorkingDirectory $demo -ArgumentList '-NoExit', '-Command', "node '$bf' serve"
```

- [ ] W1.1 «A page is served»
  - 👉 **Do:** open `http://127.0.0.1:9562/docs/docs/spec.html` in Chrome.
  - 👀 **You should see:** «Module script ran» at the top, then «Login lockout» and its requirement.
- [ ] W1.2 «Page opens from disk»
  - 👉 **Do:** open `%TEMP%\bf-slice8\beautifact\docs\docs\spec.html` in Chrome.
  - 👀 **You should see:** the same page without «Module script ran», because Chrome does not load the module from disk.
- [ ] W1.3 «The server stops»
  - 👉 **Do:** press `Ctrl+C` in the new PowerShell window, then reload the page from W1.1.
  - 👀 **You should see:** the browser says that it cannot reach the site.

## Built-tool sample

Each sample ran the built `dist/bin.js` in one temporary project, with the page and the module script from `W1`.

### S1 «A page is served» and «Module script is served with its type» 🟣

- 👉 **Ran:** `node dist/bin.js serve`, then `GET /docs/docs/spec.html` and `GET /node_modules/demo/index.js`.
- 📄 **CLI output:**

```text
serving http://127.0.0.1:9562/ (press Ctrl+C to stop)
```

- 📄 **Response headers:** both gave status 200. The page came as `text/html; charset=utf-8`, and the script as `text/javascript; charset=utf-8`.
- 📄 **Generated HTML snippet (the served page):**

```html
<script type="module" src="../../node_modules/demo/index.js"></script>
```

- 🔁 **Rerun it yourself:** with the server from `W1` running, run `curl.exe -i http://127.0.0.1:9562/docs/docs/spec.html`.

### S2 «Refused requests» 🔒

- 👉 **Ran:** three requests to the same server.
- 📄 **Responses:** none of them has a body.

```text
GET  /docs/docs/spec.html  Host: evil.example:9562  ->  404 Not Found
GET  /../package.json                               ->  404 Not Found
POST /docs/docs/spec.html                           ->  405 Method Not Allowed, allow: GET, HEAD
```

- 🔁 **Rerun it yourself:** run `curl.exe -i -H "Host: evil.example:9562" http://127.0.0.1:9562/docs/docs/spec.html`.

### S3 «Port is taken» and an invalid port

- 👉 **Ran:** `node dist/bin.js serve` while the first server ran, then `node dist/bin.js serve --port abc`.
- 📄 **CLI output (error stream, exit `1` each time):**

```text
E-port: port 9562 is already in use
E-port: "abc" is not a port from 1 to 65535
```

- 🔁 **Rerun it yourself:** run `node $bf serve` again while the server from `W1` runs.

## Proven by locked tests

All IDs start with `004-S08-`.

- «A page is served» 🟣 — `T1.1` to `T1.5`, `T6.1` · «Module script is served with its type» — `T1.6`, `T1.7`
- «Path outside the tool directory» 🔒 — `T2.1` to `T2.7` · «Foreign host is refused» 🔒 — `T2.8` to `T2.14`
- «Other methods are refused» 🔒 — `T3.1` to `T3.5`
- «Other port» — `T4.1` to `T4.3` · «Port is taken» 🟣 — `T4.4`, `T4.5`, `T6.2`
- «Server makes no outgoing call» 🔒 — `T5.1`, `T5.2` · «Page opens from disk» 🟣 — `T6.3`
- «Protocol-relative link stays text» 🔒 — `T7.1` · «A URL inside a diagram is not fetched» 🔒 — `T7.2` · «Assets are not fetched by the build» 🔒 — `T7.3`
- «Usage line names serve» — `T5.3` · «Unknown verb prints the usage line» — `T8.1` · «Diff takes its version only through the flag» — `T8.2`
- «Usage line names the from flag» — `T8.3` · «Warnings go to the standard output» — `T8.4`

```powershell
npx.cmd vitest run -t "004-S08-"
```

## Summary

- [ ] «Manual walk W1»
- [ ] «Built-tool samples S1–S3»
- [ ] «Proven by locked tests (44 tests)»
