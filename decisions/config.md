# Decisions · config

Choices the AI made without asking. To change one, name its id.

- D1 «Origin match»: an asset is trusted when its scheme, host, and port equal one `trustedSources` entry; `http` and `https` differ — the standard meaning of an origin, and the one the Content-Security-Policy uses. Change it in the trusted sources check in `src/`. (change 003)
  - Other options: host only (would trust `http` for an `https` entry); prefix match on the URL (different from the policy, so the filter and the browser would disagree).
- D2 «Asset URL shapes»: an asset string is a web URL (`http://` or `https://`) or a relative path; `//host`, `/root`, and other schemes such as `data:` or `file:` have the wrong shape and are reported — matches the `//` link rule and keeps pages portable. Change it in the asset reader in `src/`. (change 003)
  - Other options: accept any string (a root path breaks when a page opens from disk).
- D3 «Boolean attributes»: in an object entry, `true` writes a bare attribute, `false` leaves it out, and a string is written escaped; any other value has the wrong shape — lets you write `"defer": true`. Change it in the asset reader in `src/`. (change 003)
  - Other options: strings only (`"defer": ""` is less natural).
- D4 «Standard attribute lists»: the odd-attribute warning uses the HTML standard attributes of `<script>` and `<link>`, plus global, `data-*`, and `aria-*` attributes, kept in one named constant — easy to extend when a library needs a new one. Change it in that constant in `src/`. (change 003)
- D5 «Policy for pages on disk»: a restrictive policy allows `'self'` and `file:` for the page's own files — a page opened from disk has no usable `'self'` in some browsers. Change it in the policy writer in `src/`. (change 003)
  - Other options: `'self'` only (relative assets fail from disk in Chromium).
- D6 «Tag order in the head»: the policy comes first, then the asset tags in list order, after the page title and meta tags — a policy only covers what comes after it. Change it in the page writer in `src/`. (change 003)
- D7 «Mermaid fence only»: inside a diagram block, only a code fence whose language is `mermaid` goes into `<pre class="mermaid">`; other content renders as it does elsewhere — the fence is how Mermaid source is marked in Markdown. Change it in the diagram renderer in `src/`. (change 003)
- D8 «Old config keys»: a config that still holds `types` or `practice` stays usable, and each key prints one warning line — an existing project keeps building after the upgrade. Change it in the config reader in `src/`. (change 004)
  - Other options: treat the config as unusable (every old project stops building until edited).
