---
paths:
  - "src/**"
---

# Security baseline

The security-auditor checks every slice against this file.

- **Trust boundaries:** Markdown is untrusted input. The parser validates structure. It does not fetch URLs found in that input, and it never reads or fetches an asset file.
- **Untrusted content:** raw HTML, a code fence, and inline code stay escaped text, hints included. An SVG inside a diagram block is written live with no checks, and the assets in the config run in every page. Both are approved (change 003): each design system library handles its own safety. The security-auditor flags script that reaches a page any other way.
- **Config values:** every asset attribute value is escaped, and an attribute name must be a valid HTML attribute name.
- **Secrets:** the tool has none. It does not read credentials, and it does not send file contents anywhere.
- **Platform hardening:** the parser is offline. A page opens from disk and may load its configured assets from the network. `trustedSources` limits those origins when it is not `["*"]`.
- **Code:** no `eval`, no `Function`, and no shell built from document text.
