# Design

The stack, the layers, and the rules stay as `AGENTS.md` and `.claude/rules/` define them. This change adds one runtime dependency, `parse5`.

## Decisions

### D1 «Template reader»
<!-- bf:decision/card -->

- 📌 **Decision:** `parse5` `8.1.1`, pinned, reads the tags of a template with its source positions. beautifact still reads the `{{ }}` parts and writes the page.
- ❌ **Rejected:** keeping the hand-written tag scanner, because each audit found another HTML spelling it misread.
- 💡 **Why:** the checks then see the same tags as the browser.

### D2 «parse5 in the package»
<!-- bf:decision/card -->

- 📌 **Decision:** `parse5` is a normal dependency, so npm installs it and `entities` from the registry.
- ❌ **Rejected:** bundling both into `dist/`, because it needs a build tool and hides their versions from `npm audit`.
- 💡 **Why:** two small packages add little to the install, and no build step comes back.

### D3 «Value safety test»
<!-- bf:decision/card -->

- 📌 **Decision:** a `fast-check` test builds random templates with hostile values and reads the page with `parse5`.
- ❌ **Rejected:** only hand-picked cases, because they repeat what we already thought of.
- 💡 **Why:** it looks for the bugs that audits found one at a time.

### D4 «Values inside CSS»
<!-- bf:decision/card -->

- 📌 **Decision:** a value may hold letters, digits, spaces, and `# . % - _`. Any other value is written as empty.
- ❌ **Rejected:** escaping CSS, because the right escape depends on the property.
- 💡 **Why:** a short list of allowed characters is easy to check and to explain.

### D5 «Page output»
<!-- bf:decision/card -->

- 📌 **Decision:** the parts of a page go into one array, joined once, with a running size.
- ❌ **Rejected:** a limit on the nesting depth, because the user wants none.
- 💡 **Why:** it fixes the slow deep nesting and gives the size limit in one place. Today, 20,000 nested ranges take about 7 s.

### D6 «History limit»
<!-- bf:decision/card -->

- 📌 **Decision:** the files above the limit are deleted after the new version is saved, inside the project lock. The next number comes from the highest version, not from the count.
- ❌ **Rejected:** deleting before the save, because a failed save would lose a version.
- 💡 **Why:** a crash can only leave one version too many.

### D7 «Clean addresses»
<!-- bf:decision/card -->

- 📌 **Decision:** `bf serve` works out the addresses from the files under `beautifact/docs/`. A `route` has at most one name.
- ❌ **Rejected:** moving the pages on disk, because links from disk would break. Deeper routes, because the relative paths in a page would no longer reach its styles.
- 💡 **Why:** the pages stay the same bytes on disk and in the server.

### D8 «Closed pages»
<!-- bf:decision/card -->

- 📌 **Decision:** the server reads `Sec-Fetch-Dest`, which a script cannot set, and sends `Cross-Origin-Opener-Policy: noopener-allow-popups` with each page and each closed file. A closed file that a browser opens also gets `Cache-Control: no-store`.
- ❌ **Rejected:** a `sandbox` policy, because it breaks module scripts.
- 💡 **Why:** it stops the easy ways to read another page, and changes nothing for a person.

### D9 «File reads in the server»
<!-- bf:decision/card -->

- 📌 **Decision:** check for a link, open without waiting on a pipe, check the open file, then read it.
- ❌ **Rejected:** opening first, because opening a network link on Windows can send login data.
- 💡 **Why:** the first check stops the ordinary case, and the second one stops a swap.

### D10 «Writes in init»
<!-- bf:decision/card -->

- 📌 **Decision:** the same order: check, open, check the real path, then write.
- ❌ **Rejected:** writing to a temporary file and renaming it, because the rename still follows a swapped parent folder.
- 💡 **Why:** no content reaches a file outside the project.

### D11 «Hook command»
<!-- bf:decision/card -->

- 📌 **Decision:** `node <path to the project copy>/dist/bin.js hook`, with the path found when init runs and written from the folder each agent starts its hook in.
- 📌 **Where the copy is:** `installDir` in the config names the beautifact folder itself, relative or absolute, such as `../../node_modules/beautifact`. The folder can have any name, so a checkout works too. With no `installDir`, only the project root. There is no search, so nothing runs unless the project names it. Replaces the upward search.
- 📌 **Trust:** `installDir` is trusted to name a local folder, inside or outside the project, whose copy the hooks run. A network path is refused before any file access. A mapped drive, a local link to a share, or an automount folder such as `/net` still works (known limit).
- 📌 **Old hooks:** init replaces a hook that runs `dist/bin.js` in a folder named `beautifact`, or in the folder `installDir` names now. Known limit: after you change `installDir` away from a folder with another name, you remove its old hook yourself.
- 📌 **Safe path:** the path lands in a shell command for Cursor and Antigravity, so only plain characters pass, and a path with a space or a bracket is quoted.
- 📌 **Claude Code:** it runs hooks in the current folder, so its hook is `"command": "node"` with `"args": ["${CLAUDE_PROJECT_DIR}/<path to the copy>/dist/bin.js", "hook"]`, and `bf hook` takes `CLAUDE_PROJECT_DIR` as the project root. No shell reads the path.
- 📌 **Known limit:** another agent that reads `.claude/settings.json` and ignores `args` starts plain `node` with the tool call as its program. It fails with a syntax error, runs nothing, and rebuilds nothing through that hook.
- 📌 **Trust:** `CLAUDE_PROJECT_DIR` is trusted, because the agent's process sets it. A field of the tool call never sets the root.
- ❌ **Rejected:** `npx --no-install bf`, because it falls back to a global `bf`.
- 💡 **Why:** only the version the project installed runs.

### D12 «Show and patch»
<!-- bf:decision/card -->

- 📌 **Decision:** two commands that share one way to find the range of a block. `bf patch` parses the new source before it writes it.
- ❌ **Rejected:** one command with a flag, because reading and writing should be easy to allow separately in an agent.
- 💡 **Why:** a bad patch is refused before the file changes.

## Limits
<!-- bf:ref -->

- **Page size:** 50,000,000 bytes.
- **Piped answers:** 64 KB, and 30 seconds with no new input.
- **Description:** 300 characters.
- **Main skill:** 1200 tokens outside its map.
- **History in a new project:** 15 versions.

## Security
<!-- bf:sec -->

- Hint values, theme descriptions, piped answers, and the text for `bf patch` are untrusted.
- `bf patch` writes one source inside the project, with the same path and symlink rules as `bf identify`.
- A template that puts a value inside its own `javascript:`, `vbscript:`, or `data:` URL is a template error, because HTML escaping does not protect code inside a URL. `data:image/` is allowed.
- `parse5` only parses text. The parser still makes no network call.
- `bf serve` still listens on `127.0.0.1` only. Other users of the same computer can reach it, and that stays accepted.

## Accepted limits
<!-- bf:sec -->

- With `trustedSources` set to `["*"]`, a page has no policy.
- A script can still send data to a trusted source, or in the address of a page it opens.
- A `data:image/` SVG in `iframe`, `embed`, or `object` can run script from a value. It runs isolated, so it cannot read the page.
- `theme.html` only escapes `{{page.title}}`. Use it there only as text or in a plain attribute.
- On Windows, a network link swapped in between the link check and the open could still be opened. Whoever does that can already write in the project.
- With a restrictive list, the policy still allows `file:`, which pages opened from disk need. Unchecked SVG in a diagram block can name a `file:` URL with a host, and Windows could then contact that network share.
- With a restrictive list, every `file:` URL in `imagesrcset` counts as not listed, even a local one.
