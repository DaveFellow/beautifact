# Config
<!-- bf:sec -->

## Behavior
<!-- bf:sec -->

### Watch list command
<!-- bf:req -->

- A watch-add command SHALL add one pattern to the watch patterns in the config.
- It SHALL be idempotent, print one line, and work with or without a framework.

#### Pattern is added once
<!-- bf:ac -->

- **When:** the command runs twice with the same pattern
- **Then:** the config lists the pattern once and each run prints one line

#### Works with no framework
<!-- bf:ac -->

- **When:** the command runs in a project whose config has no framework
- **Then:** the pattern is added and the framework stays absent

#### Config has no framework when none is chosen
<!-- bf:ac -->

- **When:** the config is written with no framework
- **Then:** the config has no framework entry

### Page assets
<!-- bf:req -->

- The config SHALL accept an assets list.
- Each entry SHALL become one tag in the head of every page, in list order.

- A string entry whose path ends in `.css` SHALL become a stylesheet link. Any other string entry SHALL become a module script.
- An object entry with `src` SHALL become a script, and an object entry with `href` SHALL become a link. Every key SHALL become an attribute, with its value escaped.
- A script with no `type` SHALL get `type="module"`. A link with no `rel` SHALL get `rel="stylesheet"`. A key the entry gives SHALL replace that default.
- A relative path SHALL be read relative to the tool directory, and each page SHALL get the path that reaches the same file from where that page sits. A page saved in the history, at `beautifact/history/<source path>/vNNNN.html`, SHALL get the path computed from its own folder.
- The path a page gets SHALL stay a relative reference. When its first segment holds `:`, it SHALL start with `./`, so a browser cannot read that segment as a scheme.
- The parser SHALL NOT read, fetch, or check an asset file.
- An entry with the wrong shape SHALL be reported with its config line and ignored, and the page SHALL still be written. This includes an object with both `src` and `href`, an object with neither, and a string that is neither a web URL nor a relative path.
- A path that holds a control character or whitespace SHALL have the wrong shape. An object with two keys that differ only in case, such as `src` and `SRC`, SHALL have the wrong shape. An entry over a size limit SHALL have the wrong shape. Entries past the list's size limit SHALL be skipped, with one report line for the list.
- These odd entries SHALL be written with one warning line each: an attribute that the tag's standard attributes do not include, other than global, `data-*`, and `aria-*` attributes; a string entry that does not end in `.css`, `.js`, or `.mjs`; and a relative path that leaves the project root.
- With no assets list, a page SHALL have no asset tags.

#### String entries load a library
<!-- bf:ac -->

- **When:** the assets list holds `https://cdn.example/theme.css` and `https://cdn.example/lib.js`, and a build runs
- **Then:** every page's head holds a stylesheet link to `theme.css` and then a module script for `lib.js`

#### Object entry keeps its keys
<!-- bf:ac -->

- **When:** an asset entry is an object with `src`, `type` set to `text/javascript`, and `defer`
- **Then:** the page holds a script with that `src`, `type="text/javascript"`, and `defer`, and no `type="module"`

#### Object entry fills a missing default
<!-- bf:ac -->

- **When:** one asset entry is an object with only `src` and another is an object with only `href`
- **Then:** the page holds a script with `type="module"` and a link with `rel="stylesheet"`

#### Relative path is adjusted per page
<!-- bf:ac -->

- **When:** the assets list holds `assets/start.js`, and a build writes `beautifact/docs/a.html` and `beautifact/docs/specs/auth/spec.html`
- **Then:** both pages load the same file, `beautifact/assets/start.js`, each through its own relative path

#### History page reaches the same asset
<!-- bf:ac -->

- **When:** the assets list holds `assets/start.js`, and a first build of `a.md` writes `beautifact/docs/a.html` and saves `beautifact/history/a.md/v0001.html`
- **Then:** the history page holds a module script with `src="../../assets/start.js"`, which reaches `beautifact/assets/start.js`, and the page under `beautifact/docs/` holds `src="../assets/start.js"`

#### Relative path never becomes a scheme URL
<!-- bf:ac -->

- **When:** the assets list holds `docs/https:evil.example/x.js`, and a build writes `beautifact/docs/a.html`
- **Then:** that page holds a module script with `src="./https:evil.example/x.js"`, and no script with `src="https:evil.example/x.js"`

#### Entry with both src and href is skipped
<!-- bf:ac -->

- **When:** an asset entry is an object with both `src` and `href`
- **Then:** the report names that config line, the page is written, and no tag comes from that entry

#### Path with whitespace or a control character is skipped
<!-- bf:ac -->

- **When:** the assets list holds `assets/my theme.css`, and a string that starts with a tab and then `//cdn.example/lib.js`
- **Then:** the report names each entry's config line, the page is written, and no tag comes from either entry

#### Keys that differ only in case are skipped
<!-- bf:ac -->

- **When:** an asset entry is an object with `src` set to `assets/start.js` and `SRC` set to `https://cdn.example/lib.js`
- **Then:** the report names that config line, the page is written, and no tag comes from that entry

#### Odd attribute is written with a warning
<!-- bf:ac -->

- **When:** an asset entry is an object with `src` and `rel`
- **Then:** the page holds a script with that `rel` attribute, and one warning line names the entry and `rel`

#### Odd file ending is written with a warning
<!-- bf:ac -->

- **When:** the assets list holds the string `https://cdn.example/inter.woff2`
- **Then:** the page holds a module script for it, and one warning line suggests an object entry

#### Path outside the project is written with a warning
<!-- bf:ac -->

- **When:** the assets list holds `../../shared/theme.css`
- **Then:** the page holds a stylesheet link for it, and one warning line says the path leaves the project root

### Trusted sources
<!-- bf:req -->

- The config SHALL accept a trusted sources list, with `["*"]` as its default.
- Each entry SHALL be `*` or a web origin (scheme, host, and optional port).

- When the list holds `*`, every asset SHALL be written and the page SHALL have no Content-Security-Policy.
- Otherwise, an asset with a web URL SHALL be written only when its origin is listed. Any other web asset SHALL be skipped with one warning line that names it. A relative asset SHALL always be written.
- Otherwise, every page SHALL carry a Content-Security-Policy that allows the listed origins and the page's own files, and still allows inline scripts, inline styles, `eval`, `data:` URLs, and `blob:` URLs.
- An entry with the wrong shape SHALL be reported with its config line and ignored. A trusted sources value that is not a list SHALL count as `["*"]`, with one warning line.
- Every web URL in the `imagesrcset` of an asset SHALL be checked against the list too. When one is not listed, the whole entry SHALL be skipped with one warning line that names that URL.
- That Content-Security-Policy SHALL also block every form submission, and SHALL allow a `<base>` only for the page's own address.
- Skipped assets and these reports SHALL NOT stop the build, and the command SHALL exit with code 0.

#### Default trusts every source
<!-- bf:ac -->

- **When:** the config has no trusted sources list and an asset comes from `https://cdn.example`
- **Then:** the page holds that asset's tag and has no Content-Security-Policy

#### Untrusted asset is skipped
<!-- bf:ac -->

- **When:** the trusted sources list is `["https://unpkg.com"]` and an asset comes from `https://cdn.jsdelivr.net`
- **Then:** the page has no tag for that asset, one warning line names it, the page is written, and the command exits with code 0

#### Restrictive list becomes a policy
<!-- bf:ac -->

- **When:** the trusted sources list is `["https://cdn.jsdelivr.net"]` and a build runs
- **Then:** every page carries a Content-Security-Policy that allows `https://cdn.jsdelivr.net`, the page's own files, inline scripts and styles, `eval`, `data:`, and `blob:`, and no other origin

#### Untrusted URL in imagesrcset
<!-- bf:ac -->

- **When:** the trusted sources list is `["https://cdn.jsdelivr.net"]`, and an asset has `href` set to `https://cdn.jsdelivr.net/a.png` and `imagesrcset` set to `https://tracker.example/b.png 1x`
- **Then:** the page has no tag for that asset, one warning line names `https://tracker.example/b.png`, and the page is written

#### Policy blocks forms and a foreign base
<!-- bf:ac -->

- **When:** the trusted sources list is `["https://cdn.jsdelivr.net"]` and a build runs
- **Then:** every page's policy holds `form-action 'none'` and `base-uri 'self'`, next to its list of sources

#### Relative asset is always trusted
<!-- bf:ac -->

- **When:** the trusted sources list is `["https://cdn.jsdelivr.net"]` and the assets list holds `assets/start.js`
- **Then:** the page holds the script for `assets/start.js` and no warning names it

#### Trusted sources that is not a list
<!-- bf:ac -->

- **When:** the trusted sources value is the string `https://cdn.jsdelivr.net`
- **Then:** one warning line names that value, every asset is written, and the page has no Content-Security-Policy

### Settings config
<!-- bf:req -->

- One JSON config SHALL define the mode, the framework, the watch patterns, the page assets, the trusted sources, and the theme.
- The framework SHALL be absent when none is chosen.

- `theme` SHALL name a theme folder. With no `theme`, the theme SHALL be `default`.
- A `theme` value that does not match `^[a-z][a-z0-9-]*$` SHALL be reported with its config line, and the theme SHALL be `default`.
- `types` and `practice` SHALL no longer be config keys. Like any other unknown key, they SHALL be ignored with no warning.

#### Theme is read from the config
<!-- bf:ac -->

- **When:** the config holds `"theme": "docs"` and a build runs
- **Then:** the blocks render through the templates in the `docs` theme folder

#### No theme means default
<!-- bf:ac -->

- **When:** the config has no `theme` and a build runs
- **Then:** the blocks render through the `default` theme

#### Old keys are ignored
<!-- bf:ac -->

- **When:** the config still holds `types` and `practice`, and a build runs
- **Then:** the page is written, no line names either key, and neither key changes the page

### Theme legend
<!-- bf:req -->

- The parser SHALL generate a legend from the theme, so the agent picks a type and a variation for every block.

- It SHALL list each type once, with the description from its `default.html`.
- Under each type, it SHALL list each other variation once, with its description.
- A type or variation with no description SHALL be listed by name only.
- It SHALL tell the agent to write a type hint on every block and an id only on a block it cites.

#### Legend lists types and variations
<!-- bf:ac -->

- **When:** the theme has `req` with `default.html` described as `A requirement.` and `steps.html` described as `Steps as tabs.`, and the legend command runs
- **Then:** one line names `req` with `A requirement.`, and the line under it names `steps` with `Steps as tabs.`

#### Legend tells the hint rule
<!-- bf:ac -->

- **When:** the legend command runs
- **Then:** the output tells the agent to write a type hint on every block and an id only on a block it cites
