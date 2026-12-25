# Acceptance · 008 Hardening and settings · Slice 7 «Clean addresses»

## What to check

- W1 is the one manual walk. It shows the side menu with two spec files that share a folder name.
- With *«route»* `/`, a hand-written relative `.html` link opens whatever already has that path.
- A clean address follows the closed-page rule, so a script gets 404 there too (S1).
- You pre-approved this slice, so it is already marked accepted.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## W1 «Two spec files with the same folder name»

🧰 **Setup, once:** in an empty folder, run `bf init --yes`, set `theme` to `webawesome` in the config, and build `openspec/specs/auth/spec.md` and `openspec/changes/008-x/specs/auth/spec.md`.

- [ ] W1.1 «Both files are listed»
  - 👉 **Do:** open one of the built pages and look at «Other files» in the side menu.
  - 👀 **You should see:** `openspec / specs / auth / spec` and `008-x / specs / auth / spec`.
- [ ] W1.2 «Each name opens its own file»
  - 👉 **Do:** click the other file's name.
  - 👀 **You should see:** the page of that file.

## Built-tool sample

The project has four sources, and was set up with `bf init --yes`.
Each build also prints `E-missing-hint` lines about the sample headings, which are left out here.

### S1 «Route at the root»

👉 **Ran:** set `route` to `/`, started `bf serve`, and requested these addresses.

📄 **Responses:** the path, the request header, the status, the redirect target, and the page title.

```text
/backlog/BACKLOG {} 200  <title>Backlog</title>
/docs/backlog/BACKLOG.html?v=1 {} 302 /backlog/BACKLOG?v=1
/docs/config.json.html {} 302 /config.json-2
/config.json-2 {} 200  <title>About config</title>
/backlog/BACKLOG {"Sec-Fetch-Dest":"empty"} 404
/docs/backlog/BACKLOG.html {"Sec-Fetch-Dest":"empty"} 404
```

### S2 «Unusable route»

👉 **Ran:** set `route` to `/a/b` and started `bf serve`.

📄 **CLI output:**

```text
serving http://127.0.0.1:9653/ (press Ctrl+C to stop)
W-route beautifact/config.json:13 "/a/b" is not "/" or "/" and one name, so there is no route
```

📄 **Responses:**

```text
/docs/backlog/BACKLOG.html {} 200  <title>Backlog</title>
/backlog/BACKLOG {} 404
```

🔁 **Rerun it yourself:**

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { npx.cmd vitest run tests/e2e/serve-clean-addresses.test.ts }
```

## Proven by locked tests

- «Route at the root»: T1.1 to T1.6.
- «Route with a name»: T2.1 and T2.2.
- «Old address leads to the clean one»: T3.1 to T3.4.
- «Taken address is renamed»: T4.1 to T4.5.
- «Unusable route»: T5.1 to T5.3.
- «Clean address follows the same rule»: T6.1 and T6.2.
- «Two spec files with the same folder name»: T7.1 and T7.3.
- «Different names stay short»: T7.2.

All test IDs start with `008-S07-`.

```powershell
npx.cmd vitest run tests/parser/serve-clean-addresses.test.ts tests/parser/serve-route-setting.test.ts tests/parser/themes-side-menu.test.ts tests/e2e/serve-clean-addresses.test.ts tests/parser/serve-clean-addresses-mutation-gaps.test.ts
```

## Summary

- [x] A *«route»* gives each page a clean address, and old addresses lead to it.
- [x] An unusable *«route»* is reported with its config line.
- [x] Slice 6 rules apply at clean addresses.
- [x] Files with the same short name get distinct names in the side menu.
