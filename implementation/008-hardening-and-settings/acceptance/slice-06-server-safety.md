# Acceptance · 008 slice 6 «Server safety»

You pre-approved this slice, so this file is a record. It does not wait for your answer.

## What to check

- A script or a frame gets 404 for a page, but you still open it normally (W1).
- A browser gets `no-store` for a protected file, so it keeps no copy (S1).
- The named pipe test `T2.4` and the real `chmod` test `T3.5` never ran, because Windows skips them.
- A folder that the system does not let you list can still stop a build or hide its sources.
- The spec gained two promises after the code was written: no cached copy, and blocked history cleanup.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js serve }
```

## W1 «Open a page and ask for it from a script»

🧰 **Setup, once:** open a project that already has a built page, and run `bf serve` in it.

- [ ] W1.1 «Open the page»
  - 👉 **Do:** open the page address in your browser.
  - 👀 **You should see:** the page with its styles, as before.
- [ ] W1.2 «Read it from a script»
  - 👉 **Do:** in the browser console of that page, run `fetch('/config.json').then(r => console.log(r.status))`.
  - 👀 **You should see:** `404`.

## Built-tool sample

The project holds `docs/secret.md` with the text `SECRET-PAGE`.

### S1 «A protected page, four ways»

👉 **Ran:** `node dist/bin.js serve --port 9671`, then `GET /docs/docs/secret.html`

📄 **CLI output:**

```text
serving http://127.0.0.1:9671/ (press Ctrl+C to stop)

not sent  -> 200, no-cache,  opener header, page text present
empty     -> 404, 0 bytes
iframe    -> 404, 0 bytes
document  -> 200, no-store,  opener header, page text present
```

📄 **Generated HTML snippet:**

```html
<p>SECRET-PAGE</p>
```

### S2 «A protected file that is not a page»

👉 **Ran:** the same requests for `/config.json`

📄 **Result:**

```text
not sent  -> 200, no-cache, cross-origin-opener-policy: noopener-allow-popups
empty     -> 404, 0 bytes
iframe    -> 404, 0 bytes
document  -> 200, no-store, cross-origin-opener-policy: noopener-allow-popups
```

🔁 **Rerun it yourself:**

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { npx.cmd vitest run tests/e2e/serve-safety.test.ts }
```

## Proven by locked tests

- «Script cannot read another page»: T1.1, T1.2, T1.7
- «Frame cannot show another page»: T1.3
- «Opening a page still works»: T1.4, T1.5, T1.6, T1.8, T1.9, T1.10, T2.5
- «File swapped after the check»: T2.1, T2.2, T2.3, T2.4 (skipped on Windows), T2.8
- «Other websites cannot probe files»: T2.6, T2.7
- «Link check is denied»: T3.1, T3.2, T3.3, T3.4, T3.5 (skipped on Windows), T3.7, T3.8, T3.9
- «Missing path is not blocked»: T3.6

```powershell
npx.cmd vitest run tests/e2e/serve-safety.test.ts tests/parser/serve-closed-pages.test.ts tests/parser/serve-safe-reads.test.ts tests/parser/failed-link-check.test.ts tests/parser/server-safety-gaps.test.ts
```

## Results

- `npm run verify` passes.
- Mutation testing killed 96 mutants. The audit judged the survivors harmless: equivalent, unreachable, defensive, or wording.
- The code review and the security audit pass after their fixes.

## Summary

- [x] Pages closed to scripts
- [x] Safe file reads
- [x] Failed link check
