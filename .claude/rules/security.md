---
paths:
  - "src/**"
---

# Security baseline

The security-auditor checks every slice against this file.

- **Trust boundaries:** Markdown, including SVG and Mermaid inside a diagram block, is untrusted input. The parser validates structure. It does not fetch URLs found in that input.
- **Untrusted content:** a hint inside a code fence or inline code stays literal text. This phase does not add an HTML sanitizer; the security-auditor still flags a page that would run script taken from the Markdown.
- **Secrets:** the tool has none. It does not read credentials, and it does not send file contents anywhere.
- **Platform hardening:** the parser is offline. A page opens from disk. A later shared script is a relative URL, not a server.
- **Code:** no `eval`, no `Function`, and no shell built from document text.
