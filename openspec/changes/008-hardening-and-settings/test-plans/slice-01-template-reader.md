# Test plan · Slice 1 - Template reader

AI-only. The user does not read this file.

Fixture rules:

- Pinned bytes (T1.1 to T1.3) come from running the code as it is before this change. Store them as literals or SHA-256 hashes in the test, never computed by the test from `src/`. Build twice first, to confirm the bytes are stable.
- T1.1 and T1.2 convert every copied source and theme file to LF before the build, because a Windows checkout has CRLF.
- `parse5` is not installed during red. No test or support file may import it, and a support file that copies it must do nothing when it is missing.
- `buildBfCommand()` emits into a temporary folder outside the repository, where `parse5` cannot be found after green. Make it copy `parse5` and `entities` from this repository's `node_modules` into `<packageDir>/node_modules`, when they exist.
- No test uses the network. T2.2 and the existing 007-S02-T2.5 need a local registry on `127.0.0.1` that serves only `parse5` and `entities`, packed from this repository's `node_modules`. It answers 404 while they are missing.
  - Run the registry in its own process, because `spawnSync` blocks the event loop of the test.
  - In 007-S02-T2.5 (`tests/e2e/check-install.test.ts`), change only the registry address. Its expectations stay.
  - Every other install test keeps the closed registry.
- T2.2 replaces 007-S01-T1.4, and T2.3 is 007-S01-T1.5 renamed. Both stay in `tests/e2e/built-package-install.test.ts`.
- These pass before green, because they pin today's behavior: T1.1, T1.2, T1.3, T1.4, T2.3. Every other entry must fail in red.

## Templates read as a browser reads them

- T1.1 [e2e] «Shipped themes are unchanged»
  - Input: `node dist/bin.js build --all` on the five `demo/waitlist/*.md` files, once with `default` and once with `webawesome` set up as in `scripts/build-demo.mjs`
  - Expect: exit 0; each of the 10 pages under `beautifact/docs/` has its pinned bytes

- T1.2 [logic] «Shipped themes are unchanged»
  - Input: the seven `themes/webawesome/_examples/*.md` files built with `webawesome`, which use many more variations than the demo
  - Expect: each of the 7 pages has its pinned bytes

- T1.3 [logic] «Shipped themes are unchanged»
  - Input: accepted custom templates, one per case: root `<tr><td>`, `<DIV CLASS='a'/>`, `<div>` inside `<p>`, `<a>` inside `<a>`, `<path/>` in `<svg>`, closing tag `</ a>`, text `1 < 2`
  - Expect: each block has its pinned bytes; no element is added, moved, or dropped, tag case and quotes are kept, and no template error is printed

- T1.4 [logic] [security] «Unusual spelling is still checked»
  - Input: `<a/HREF = "{{$url}}">` with `$url:"javascript:alert(1)"`, then the same template with `$url:"https://x.example/a"`
  - Expect: the first link has an empty `href`; the second has `href` equal to `https://x.example/a`

- T1.5 [logic] [security] «Unusual spelling is still checked»
  - Input: `<b title="</X><a href='{{$url}}'>x</a>"></b>` inside an `<X>` element, for `X` = `textarea`, `title`, and `style`; `$url:"javascript:alert(1)"`. A browser ends `X` at the first `</X>`
  - Expect: for each `X`, the page does not hold `javascript:alert(1)`, and still holds the block's own text

- T1.6 [logic] [security] «Unusual spelling is still checked»
  - Input: `<textarea><b title="</textarea><img src='x' onerror='{{$code}}'>"></b></textarea>` in the root, with `$code:"alert(1)"`
  - Expect: one template error names the file and line, as for any placeholder in an `on…` attribute; the page does not hold `alert(1)`

- T1.7 [logic] [security] «Unusual spelling is still checked»
  - Input: `<div><script><!--<script></script>{{$code}}</div>` with `$code:"alert(1)"`. A browser is still inside the script at the placeholder
  - Expect: one template error names the file, as for any unclosed script; the page does not hold `alert(1)`

## Ready-built package

- T2.1 [logic] «Package contents»
  - Input: the package that `scripts/build-package.mjs` writes from a repository copy
  - Expect: its `package.json` has `dependencies` equal to `{ "parse5": "8.1.1" }`; the package has no `node_modules` folder and no `bundleDependencies` key

- T2.2 [e2e] «Nothing to build or download»
  - Input: the built package released to a bare repository; an empty project installs `git+file://<bare>#dist` with scripts allowed and the local registry
  - Expect: exit 0; the lockfile lists exactly `beautifact`, `parse5` at `8.1.1`, and `entities`, none with `hasInstallScript`; `bf init`, then `bf legend`, exit 0 and list `req`

- T2.3 [e2e] «Source install still works»
  - Input: a source copy without `dist/`, with `node_modules` linked to this repository's, runs `npm pack --ignore-scripts=false`
  - Expect: exit 0; the tarball holds `package/dist/bin.js`

## Assumptions

- [themes] «Template that hides a placeholder from the checks»: the value is dropped or the template is refused, so its page changes — the position checks must follow the browser's reading, and that wins over identical bytes here. Change it in `src/template.ts`. Other options: keep the old bytes (a script link would stay live).
- [install] «Registry in the install tests»: a local one that serves only `parse5` and `entities` — the tests stay offline, and any other package fails the install. Change it in `tests/support/npm-env.ts`. Other options: the public registry (slow, and it fails without a network).

## Checked at acceptance

- «Source install still works»: T2.3 covers the build during packing. A real install from the repository link downloads the development tools, so it needs the network.
