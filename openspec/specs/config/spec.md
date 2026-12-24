# config Specification

## Purpose
One JSON config defines the mode, the framework, the watch patterns, the page assets, the trusted sources, and the theme. A command adds a watch pattern. The legend the agent reads is generated from the theme.

## Requirements

### Requirement: Watch list command
A watch-add command SHALL add one pattern to the watch patterns in the config. It SHALL be idempotent, print one line, and work with or without a framework.

#### Scenario: Pattern is added once
- **WHEN** the command runs twice with the same pattern
- **THEN** the config lists the pattern once and each run prints one line

#### Scenario: Works with no framework
- **WHEN** the command runs in a project whose config has no framework
- **THEN** the pattern is added and the framework stays absent

#### Scenario: Config has no framework when none is chosen
- **WHEN** the config is written with no framework
- **THEN** the config has no framework entry

### Requirement: Page assets
The config SHALL accept an assets list. Each entry SHALL become one tag in the head of every page, in list order.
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

#### Scenario: String entries load a library
- **WHEN** the assets list holds `https://cdn.example/theme.css` and `https://cdn.example/lib.js`, and a build runs
- **THEN** every page's head holds a stylesheet link to `theme.css` and then a module script for `lib.js`

#### Scenario: Object entry keeps its keys
- **WHEN** an asset entry is an object with `src`, `type` set to `text/javascript`, and `defer`
- **THEN** the page holds a script with that `src`, `type="text/javascript"`, and `defer`, and no `type="module"`

#### Scenario: Object entry fills a missing default
- **WHEN** one asset entry is an object with only `src` and another is an object with only `href`
- **THEN** the page holds a script with `type="module"` and a link with `rel="stylesheet"`

#### Scenario: Relative path is adjusted per page
- **WHEN** the assets list holds `assets/start.js`, and a build writes `beautifact/docs/a.html` and `beautifact/docs/specs/auth/spec.html`
- **THEN** both pages load the same file, `beautifact/assets/start.js`, each through its own relative path

#### Scenario: History page reaches the same asset
- **WHEN** the assets list holds `assets/start.js`, and a first build of `a.md` writes `beautifact/docs/a.html` and saves `beautifact/history/a.md/v0001.html`
- **THEN** the history page holds a module script with `src="../../assets/start.js"`, which reaches `beautifact/assets/start.js`, and the page under `beautifact/docs/` holds `src="../assets/start.js"`

#### Scenario: Relative path never becomes a scheme URL
- **WHEN** the assets list holds `docs/https:evil.example/x.js`, and a build writes `beautifact/docs/a.html`
- **THEN** that page holds a module script with `src="./https:evil.example/x.js"`, and no script with `src="https:evil.example/x.js"`

#### Scenario: Entry with both src and href is skipped
- **WHEN** an asset entry is an object with both `src` and `href`
- **THEN** the report names that config line, the page is written, and no tag comes from that entry

#### Scenario: Path with whitespace or a control character is skipped
- **WHEN** the assets list holds `assets/my theme.css`, and a string that starts with a tab and then `//cdn.example/lib.js`
- **THEN** the report names each entry's config line, the page is written, and no tag comes from either entry

#### Scenario: Keys that differ only in case are skipped
- **WHEN** an asset entry is an object with `src` set to `assets/start.js` and `SRC` set to `https://cdn.example/lib.js`
- **THEN** the report names that config line, the page is written, and no tag comes from that entry

#### Scenario: Odd attribute is written with a warning
- **WHEN** an asset entry is an object with `src` and `rel`
- **THEN** the page holds a script with that `rel` attribute, and one warning line names the entry and `rel`

#### Scenario: Odd file ending is written with a warning
- **WHEN** the assets list holds the string `https://cdn.example/inter.woff2`
- **THEN** the page holds a module script for it, and one warning line suggests an object entry

#### Scenario: Path outside the project is written with a warning
- **WHEN** the assets list holds `../../shared/theme.css`
- **THEN** the page holds a stylesheet link for it, and one warning line says the path leaves the project root

### Requirement: Trusted sources
<!-- bf:req $op:modified -->

The config SHALL accept a trusted sources list, with `["*"]` as its default. Each entry SHALL be `*` or a web origin (scheme, host, and optional port).
- When the list holds `*`, every asset SHALL be written and the page SHALL have no Content-Security-Policy.
- Otherwise, an asset with a web URL SHALL be written only when its origin is listed. Any other web asset SHALL be skipped with one warning line that names it. A relative asset SHALL always be written.
- Otherwise, every page SHALL carry a Content-Security-Policy that allows the listed origins and the page's own files, and still allows inline scripts, inline styles, `eval`, `data:` URLs, and `blob:` URLs.
- An entry with the wrong shape SHALL be reported with its config line and ignored. A trusted sources value that is not a list SHALL count as `["*"]`, with one warning line.
- Every web URL in the `imagesrcset` of an asset SHALL be checked against the list too. When one is not listed, the whole entry SHALL be skipped with one warning line that names that URL.
- That Content-Security-Policy SHALL also block every form submission, and SHALL allow a `<base>` only for the page's own address.
- Skipped assets and these reports SHALL NOT stop the build, and the command SHALL exit with code 0.

#### Scenario: Default trusts every source
<!-- bf:ac -->

- **WHEN** the config has no trusted sources list and an asset comes from `https://cdn.example`
- **THEN** the page holds that asset's tag and has no Content-Security-Policy

#### Scenario: Untrusted asset is skipped
<!-- bf:ac -->

- **WHEN** the trusted sources list is `["https://unpkg.com"]` and an asset comes from `https://cdn.jsdelivr.net`
- **THEN** the page has no tag for that asset, one warning line names it, the page is written, and the command exits with code 0

#### Scenario: Restrictive list becomes a policy
<!-- bf:ac -->

- **WHEN** the trusted sources list is `["https://cdn.jsdelivr.net"]` and a build runs
- **THEN** every page carries a Content-Security-Policy that allows `https://cdn.jsdelivr.net`, the page's own files, inline scripts and styles, `eval`, `data:`, and `blob:`, and no other origin

#### Scenario: Untrusted URL in imagesrcset
<!-- bf:ac -->

- **WHEN** the trusted sources list is `["https://cdn.jsdelivr.net"]`, and an asset has `href` set to `https://cdn.jsdelivr.net/a.png` and `imagesrcset` set to `https://tracker.example/b.png 1x`
- **THEN** the page has no tag for that asset, one warning line names `https://tracker.example/b.png`, and the page is written

#### Scenario: Policy blocks forms and a foreign base
<!-- bf:ac -->

- **WHEN** the trusted sources list is `["https://cdn.jsdelivr.net"]` and a build runs
- **THEN** every page's policy holds `form-action 'none'` and `base-uri 'self'`, next to its list of sources

#### Scenario: Relative asset is always trusted
<!-- bf:ac -->

- **WHEN** the trusted sources list is `["https://cdn.jsdelivr.net"]` and the assets list holds `assets/start.js`
- **THEN** the page holds the script for `assets/start.js` and no warning names it

#### Scenario: Trusted sources that is not a list
<!-- bf:ac -->

- **WHEN** the trusted sources value is the string `https://cdn.jsdelivr.net`
- **THEN** one warning line names that value, every asset is written, and the page has no Content-Security-Policy

### Requirement: Settings config
One JSON config SHALL define the mode, the framework, the watch patterns, the page assets, the trusted sources, and the theme. The framework SHALL be absent when none is chosen.
- `theme` SHALL name a theme folder. With no `theme`, the theme SHALL be `default`.
- A `theme` value that does not match `^[a-z][a-z0-9-]*$` SHALL be reported with its config line, and the theme SHALL be `default`.
- `types` and `practice` SHALL no longer be config keys. Like any other unknown key, they SHALL be ignored with no warning.

#### Scenario: Theme is read from the config
- **WHEN** the config holds `"theme": "docs"` and a build runs
- **THEN** the blocks render through the templates in the `docs` theme folder

#### Scenario: No theme means default
- **WHEN** the config has no `theme` and a build runs
- **THEN** the blocks render through the `default` theme

#### Scenario: Old keys are ignored
- **WHEN** the config still holds `types` and `practice`, and a build runs
- **THEN** the page is written, no line names either key, and neither key changes the page

### Requirement: Theme legend
The parser SHALL generate a legend from the theme, so the agent picks a type and a variation for every block.
- It SHALL list each type once, with the description from its `default.html`.
- Under each type, it SHALL list each other variation once, with its description.
- A type or variation with no description SHALL be listed by name only.
- It SHALL tell the agent to write a type hint on every block and an id only on a block it cites.

#### Scenario: Legend lists types and variations
- **WHEN** the theme has `req` with `default.html` described as `A requirement.` and `steps.html` described as `Steps as tabs.`, and the legend command runs
- **THEN** one line names `req` with `A requirement.`, and the line under it names `steps` with `Steps as tabs.`

#### Scenario: Legend tells the hint rule
- **WHEN** the legend command runs
- **THEN** the output tells the agent to write a type hint on every block and an id only on a block it cites
