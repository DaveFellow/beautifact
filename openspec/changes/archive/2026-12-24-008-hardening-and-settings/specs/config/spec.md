# config Specification Delta

## MODIFIED Requirements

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
