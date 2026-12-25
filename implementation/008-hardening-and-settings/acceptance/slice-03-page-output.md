# Acceptance · 008 Hardening and settings · Slice 3 «Page output»

## What to check

- A page over `50,000,000 bytes` is now refused with one `E-page-size` line. The other files still build.
- A `bf:req` or other block build no longer slows down with deeply nested ranges.
- A theme shell can no longer put a script, stylesheet, or `link` ahead of the policy.
- There is no manual walk, because every scenario has a locked test.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## Built-tool sample

The runs used a temporary project with the `default` theme.
These samples show the CLI output only. A project rule blocks reading the generated pages, so the page HTML is proven by the locked tests.

### S1 «Theme that multiplies content»

- 👉 **Ran:** `bf build docs/big.md`, with `{{body}}{{body}}` in the `note` template and 30 nested ranges
- 📄 **CLI output:**

```text
E-page-size "docs/big.md" its page would be larger than 50,000,000 bytes, so it is not written
```

- 📄 **Result:** the command exits with code `0`, and no page is written for that file.

### S2 «Deeply nested ranges»

- 👉 **Ran:** `bf build docs/deep.md`, with 20,000 nested ranges
- 📄 **Result:** the build finishes in about `0.6 s` with no error line.

- 🔁 **Rerun it yourself:** use the command under «Proven by locked tests».

## Proven by locked tests

- 🔒 «Theme that multiplies content»: T1.1, T1.2, T1.3, T1.4, T1.7, T1.8
- 🔵 «Large normal page is written»: T1.5, T1.6
- 🔵 «Deeply nested ranges»: T2.1, T2.2, T2.3, T2.4
- 🔒 «Script before the head»: T3.1, T3.2, T3.4, T3.9, T3.10
- 🔵 «Build head items come first»: T3.3, T3.5, T3.11
- 🔵 «Shell wraps every page», «Paths per page», «Missing shell»: T3.6, T3.7, T3.8
- 🔵 Root element of a template: T3.12

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { npx.cmd vitest run tests/e2e/page-output.test.ts tests/parser/page-head-order.test.ts tests/parser/page-output-timing.test.ts tests/parser/page-size-limit.test.ts tests/parser/page-output-mutation-gaps.test.ts }
```

## Summary

- [x] Page size limit
- [x] Deep nesting builds in time
- [x] Page shell
