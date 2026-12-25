# Acceptance · 008 Hardening and settings · Slice 4 «Asset policy»

## What to check

- S1 shows that one URL that is not listed, inside `imagesrcset`, now skips the whole asset.
- With a list in `trustedSources`, every page now blocks all form submissions.
- A `file:` URL in `imagesrcset` counts as not listed, even a local one.
- There is no manual walk, because this slice has no screen.
- You pre-approved this slice, so it is already marked accepted.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

The project has one source, `docs/login.md`, and was set up with `bf init --yes`.
Its config lists one trusted source, `https://cdn.jsdelivr.net`.
Each run also prints an `E-missing-hint` line about the sample's heading, which is left out here.

### S1 «Untrusted URL in imagesrcset»

👉 **Ran:** added a preload asset whose `imagesrcset` ends with `https://tracker.example/b.png 2x`, and `assets/start.js`, then `node dist/bin.js build docs/login.md`.

📄 **CLI output:** exit code 0.

```text
W-asset-untrusted "https://tracker.example/b.png" beautifact/config.json:13 is not in trustedSources, so it is skipped
```

📄 **Generated HTML snippet:** the page does not hold `tracker.example`, and the other asset is still written.

```html
<meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39; file: &#39;unsafe-inline&#39; &#39;unsafe-eval&#39; data: blob: https://cdn.jsdelivr.net; form-action &#39;none&#39;; base-uri &#39;self&#39;">
<script type="module" src="../../assets/start.js">
```

### S2 «Another spelling of a host»

👉 **Ran:** changed `imagesrcset` to `//evil.example/b.png 1x`, then built again.

📄 **CLI output:** exit code 0.

```text
W-asset-untrusted "//evil.example/b.png" beautifact/config.json:13 is not in trustedSources, so it is skipped
```

📄 **Generated HTML snippet:** the page has no preload `link`, and does not hold `evil.example`.

### S3 «Listed URLs are still written»

👉 **Ran:** changed `imagesrcset` to two listed URLs, one with a comma in its name, then built again.

📄 **CLI output:** exit code 0, and no `W-` line.

📄 **Generated HTML snippet:**

```html
<link rel="preload" as="image" href="https://cdn.jsdelivr.net/a.png" imagesrcset="https://cdn.jsdelivr.net/a.png 1x, https://cdn.jsdelivr.net/b,c.png 2x">
```

🔁 **Rerun it yourself:**

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { npx.cmd vitest run tests/e2e/asset-policy.test.ts }
```

## Proven by locked tests

- «Untrusted URL in imagesrcset»: T1.1 to T1.6 and T1.10 to T1.12. They cover later candidates, lookalike hosts, and other spellings.
- «Untrusted asset is skipped»: T1.7.
- «Default trusts every source»: T1.8.
- «Trusted sources that is not a list»: T1.9.
- «Policy blocks forms and a foreign base»: T2.1.
- «Restrictive list becomes a policy»: T2.2.
- «Relative asset is always trusted»: T2.3.

All test IDs start with `008-S04-`.

```powershell
npx.cmd vitest run tests/parser/asset-policy.test.ts tests/e2e/asset-policy.test.ts tests/parser/asset-policy-mutation-gaps.test.ts tests/parser/content-security-policy.test.ts
```

## Summary

- [x] URLs in `imagesrcset` follow the trusted sources list.
- [x] The policy blocks forms and a foreign `<base>`.
- [x] Relative assets and the default «trust everything» behave as before.
