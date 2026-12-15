# Interview

AI-facing. The user does not review this file.

- **Step:** handoff (approved)
- **Feature:** open design systems (any third-party design system or web component library, no tool-side limits)
- **Approved:** intent, scope, spec; design recorded (no new open choice); slices decided

## Settled

- Intent: remove blockers so any external design system (Material Web, Web Awesome, shadcn CSS, etc.) can be used without limits.
- Tags: type and child tags accept any name matching `^[a-z][a-z0-9-]*$`, including script, style, iframe, object, embed. The forbidden list goes away.
- Diagram: inside a diagram block, an SVG (raw HTML node starting with `<svg`) renders as live markup; Mermaid renders as its source text in `<pre class="mermaid">`. No checks on either.
- Assets: new config field `assets`, a list of library URLs. The parser writes a `<link>` for each `.css` URL and a `<script>` for every other URL into every page. New feature, not an allow list.
- trustedSources: new config field, default `["*"]`. One list, two jobs: an asset whose origin is not listed is skipped with one warning line, and the list becomes each page's Content-Security-Policy. `"*"` means nothing is skipped and no policy is written. Name chosen by the user over allowedOrigins.
- Network: pages may load files from the network. The parser still makes no network call.
- Security rule: `.claude/rules/security.md` no longer flags script that comes from a diagram block. Code fences and inline code stay escaped.
- Specs, specs.md, and locked tests for the changed rules change to match; proposal approves the locked-test changes (as in 002).
- Out of scope: raw HTML in Markdown stays escaped text (user will overhaul hints later); link targets unchanged; config type properties (TP-1) later; install helper to backlog.
- Backlog item to add: an install helper where the agent installs library dependencies into the `beautifact/` folder and adds the URLs each library depends on (e.g. an icon library) to `trustedSources`.
- Reminder owed: after planning ends, remind the user about config type properties (TP-1).

- Assets entries: string inferred by ending (.css link, else module script); object with src = script, href = link, every key an escaped attribute; missing type = module, missing rel = stylesheet; both or neither = malformed.
- Odd entries warn and are still written: attribute not used by the tag, string not .css/.js/.mjs, relative path leaving project root.
- Relative asset paths written once, relative to `beautifact/`, adjusted per page. Path rules for sources do not apply to assets (parser never opens them).
- CSP for a restrictive list limits origins only: allows self, inline scripts/styles, eval, data:, blob:.
- Bad entries reported with config line and ignored; trustedSources not a list = ["*"] + one warning.
- Slices: 1 open tags + live diagrams; 2 assets + trustedSources + offline rule.
- Rules updated in planning: security.md, ui.md; BACKLOG TP-1.7.6 dropped, INS-9 added.

## Open

- None. Handoff approved 2026-12-14; artifact-only points 1–8 approved in chat.

## Assumptions

- trustedSources entry: an origin (scheme, host, port); a URL matches when all three match — user may change.
- A relative asset path is always allowed by trustedSources — user may change.
- Change name `003-open-design-systems` — internal.
