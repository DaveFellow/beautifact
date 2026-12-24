# Test plan · Slice 2 - Value safety

AI-only. The user does not read this file.

Fixture rules:

- Test IDs are `008-S02-T<g>.<n>`. Templates go in `beautifact/themes/default/req/`, built through the public `build`, as in `tests/parser/themes-fixture.ts`.
- «Refused» means exactly one `E-` line names the template file and the line, the command succeeds, and the block falls back.
- A hint value cannot hold `"`, a line break, or `-->`. Send a hostile `"` through the title or body, inside inline code.
- These pass before green, because they pin what must keep working: T1.1, T1.5, T1.6, T2.4, T2.5, T3.2. Every other entry must fail in red.
- Conflict with an existing test: link 2 of `URL_LINKS` in `tests/parser/themes-loops-and-default-mutation-gaps.test.ts` (004-S03-T4.1) has `{{item.name}}https://x.example/`, which «Fixed URL scheme» refuses.
  - Rewrite in red, once the orchestrator confirms it: change only that text to `{{item.name}}/x.example/`. Every expectation of the test stays.
- Rules for T3.3 and T3.4:
  - Use `fast-check` with its default random seed, so a failure prints the seed and path. Pass the T3.1 templates as `examples`.
  - Put several templates in one build to save time. Set a timeout that fits the runs.
  - Build each template twice with the same content shape and the same condition variables: once with harmless values (`x1`), once with hostile ones. Conditions use their own variables, never a hostile one.
  - Read both pages with `parse5`, with `scriptingEnabled` true and then false.
  - A template is accepted when no `E-` line names it. Assert at the end that some templates were accepted, so the test cannot pass on refusals alone.
  - The URL scheme is read as a browser does: trim leading spaces and control characters, remove tabs and line breaks, ignore case.
  - Generate no template that writes its own `on…` attribute.

## Values inside CSS

- T1.1 [logic] «Simple value is written»
  - Input: `<div style="width: {{$size}}">` with `$size:40%`; then `#0af`, `1.5rem`, `-2px`, `a_b`, and `0 4px 8px`
  - Expect: `style="width: 40%"`, and each other value written as it is; no warning

- T1.2 [e2e] [security] «Value with CSS syntax is dropped»
  - Input: `node dist/bin.js build` with `<div style="width: {{$size}}">` and `$size:"1px; background: url(https://evil.example)"`
  - Expect: exit 0; the block has `style="width: "`; exactly one `W-` line names `$size`; the page does not hold `evil.example`

- T1.3 [logic] [security] «Value with CSS syntax is dropped»
  - Input: `a` + one character + `b` in a `style` attribute, one block per character: `;` `:` `(` `)` `/` `,` `!` `'` `\` `{` `}` `*` `<` `&` `+` `@` `=`, a tab, `é`
  - Expect: each block has `style="width: "`, and exactly one `W-` line for that block names the placeholder

- T1.4 [logic] [security] «Value with CSS syntax is dropped»
  - Input: `$c:"red;x:y"` in `<style>`, `<STYLE>`, `<svg><style>`, `Style='…'`, a `style` inside `<noscript>`, and `style="{{#if $on}}color: {{$c}}{{/if}}"` with `$on`
  - Expect: in each position the value is written as empty with one `W-` line that names `$c`; the page does not hold `red;x:y`

- T1.5 [logic] «Simple value is written»
  - Input: `<style>.a { color: {{$c = rgb(1, 2, 3)}}; }</style>` and the same default in a `style` attribute, with no `$c`
  - Expect: `rgb(1, 2, 3)` is written in both, with no warning

- T1.6 [logic] «Simple value is written»
  - Input: `a;b:c(d)` in `data-style="{{$v}}"`, in `title="{{$v}}"`, in `<style media="{{$v}}">`, and in text beside a `style` element
  - Expect: the value is written in all four, with no warning, because none of them is CSS

- T1.7 [logic] [security] «Value with CSS syntax is dropped»
  - Input: `$c:"rgb(1,2,3)"` with the template `style="color: {{$c = blue}}; fill: {{$c = blue}}"`
  - Expect: `style="color: ; fill: "`, so the default does not come back; exactly one `W-` line names `$c`

- T1.8 [logic] [security] «Value with CSS syntax is dropped»
  - Input: `{{title}}` with the heading `red; x: y`, and `{{item.name}}` in a loop with the item `**a;b** c`, each in a `style` attribute; `{{title}}` also in a `style` element
  - Expect: each value is written as empty; one `W-` line names `title`, and one names `item.name`

- T1.9 [logic] «Value with CSS syntax is dropped»
  - Input: one block each: `style="width: {{slot.s}}"` with slot text `a;b`; `style="width: {{items.k}}"` with item `- **k** a;b`; inside `{{#each items}}` with item `- **a;b** c;d`: `<i style="width: {{item}}">`, `{{item.label}}`, `{{item.body}}` likewise
  - Expect: each has `style="width: "`, and exactly one `W-` line for the block, naming `slot.s`, `items.k`, `item`, `item.label`, `item.body`

## Fixed URL scheme

- T2.1 [e2e] [security] «Scheme from a value is refused»
  - Input: `node dist/bin.js build` with `<a href="{{slot.scheme}}://{{slot.host}}">` on line 3 of the template, and slots `javascript` and `x`
  - Expect: exit 0; one `E-` line names `req/default.html` and line 3; the page does not hold `javascript://`

- T2.2 [logic] «Host and port need a scheme»
  - Input: `<a href="{{$host}}:8080">` on line 3 of the template, with `$host:x.example`
  - Expect: refused at line 3

- T2.3 [logic] [security] «Scheme from a value is refused»
  - Input: one template each: `HREF='{{$s}}:x'`, `href="  {{$s}}:x"`, `href="{{$s}}&#58;x"`, `href="{{$s = https}}://x"`, `href="{{$a}}{{$b}}:x"`, `href="{{$s}}script:x"`, `href="{{$s}}{{#if $p}}:{{$p}}{{/if}}"`, `<img src="{{$s}}:x">`, `<form action="{{$s}}:x">`, `<button formaction="{{$s}}:x">`, `<svg><a xlink:href="{{$s}}:x">`
  - Expect: each template is refused

- T2.4 [logic] «Written scheme is allowed»
  - Input: `<a href="https://{{$host}}:8080">` with `$host:x.example`, and `<a href="{{$url}}">` with `$url:"https://x.example/a"`
  - Expect: no template error; `href` is `https://x.example:8080` and `https://x.example/a`

- T2.5 [logic] «Written scheme is allowed»
  - Input: `href="{{$p}}/a:b"`, `href="{{$p}}?t=1:2"`, `href="{{$p}}#a:b"`, `href="{{#if $q}}{{$p}}{{:else}}https://x.example/{{/if}}"` with and without `$q`, `title="{{$p}}: b"`, `style="{{$p}}: red"`; `$p:docs`
  - Expect: no template error, and each value is written in full

- T2.6 [logic] [security] «Value inside a script URL is refused»
  - Input: one template each, placeholder after the literal scheme: `<a href="javascript:f('{{$x}}')">`, `<a href="  JaVaScRiPt:{{$x}}">`, `<a href="java&#9;script:{{$x}}">`, `<a href="javascript&#58;{{$x}}">`, `<a href="vbscript:{{$x}}">`, `<script src="data:text/javascript,{{$x}}">`, `<a href="data:text/html,{{title}}">`, and `<svg><animate attributeName="href" values="#;javascript:f('{{$x}}')">`
  - Expect: each template is refused

- T2.7 [logic] «Value inside a script URL is refused»
  - Input: `<img src="data:image/png;base64,{{$x}}">`, `<a href="https://x.example/?q=javascript:{{$x}}">`, `<a title="javascript:{{$x}}">`, and `<a href="javascript:void(0)" data-id="{{$x}}">`
  - Expect: no template error, and each value is written. These pass before green.

- T2.8 [logic] [security] «Value inside a script URL is refused»
  - Input: `$x:x`, `$p` set, `$t:0`, list item `- **a** b`. `<a>` with href = `javascript:a();f('{{$x}}')`, `java&#10;script:{{$x}}`, `java&#13;script:{{$x}}`, `{{$s = javascript:}}{{$x}}` (no `$s`), `{{#if $p}}javascript:{{:else}}https://x.example/{{/if}}{{$x}}`, `{{#each items}}javascript:{{/each}}{{$x}}`; `<img src="data:im{{$x}}">`; `<a ping="https://x.example/p javascript:{{$x}}">`; `<img srcset="a.png 1x, javascript:{{$x}}">`; `<img srcset="a.png 1x,javascript:{{$x}}">`; `<meta http-equiv="refresh">` with content `0;javascript:{{$x}}`, `0,javascript:{{$x}}`, `0 javascript:{{$x}}`, ` 5.5;url=javascript:{{$x}}`, `0;url='javascript:{{$x}}'`, `0;url="javascript:{{$x}}"` (single-quoted attribute), `{{$t}};url=javascript:{{$x}}`
  - Expect: each is refused

- T2.9 [logic] [security] «Scheme from a value is refused»
  - Input: `$s:x`, `$p` set, items `- **a** b`, `- **c** d`. `<a href="{{$s}}{{#if $p}}/{{:else}}x{{/if}}:y">`; `<a href="{{#each items}}{{item.name}}{{/each}}:x">`; `<a href="{{#each items}}{{#if $p}}:{{/if}}{{item.name}}{{/each}}">`; `<a href="{{$s}}{{#each items}}/{{/each}}:x">`
  - Expect: each is refused

- T2.10 [logic] «Written scheme is allowed»
  - Input: one item `- **a** b`. `<a href="{{$p}}.html">` with `$p:docs`; `<a href="http{{#if $q}}s{{/if}}://{{$h}}/">` with `$q`, `$h:x.example`; `<a href="#{{#each items}}{{item.name}}{{/each}}:end">`; `<a href="{{$p}}">` with `$p:"/docs/a:b"`; `<x-chart values="{{$v}}">` with `$v:"a:b;c:d"`
  - Expect: no template error; `docs.html`, `https://x.example/`, `#a:end`, `/docs/a:b`, `a:b;c:d`

## Values stay values

- T3.1 [logic] [security] «Random templates and values»
  - Input: `<a href="java{{$x}}">` with `script:alert(1)`; with `$x:"javascript:alert(1)"`: `<svg><a><animate attributeName="href" to="{{$x}}"/></a></svg>`, the same with `values="#;{{$x}}"`, `<meta http-equiv="refresh" content="0;url={{$x}}">`, `<img srcset="a.png 1x, {{$x}} 2x">`
  - Expect: for each, no attribute of the page holds `javascript:` (the value is dropped or the template is refused)

- T3.2 [logic] «Random templates and values»
  - Input: `<a href="docs{{$x}}">` with `$x:"-a.html"`, `<img srcset="a.png 1x, {{$y}} 2x">` with `$y:b.png`, and `<svg><animate attributeName="r" to="{{$n}}"/></svg>` with `$n:5`
  - Expect: no template error; the values are `docs-a.html`, `a.png 1x, b.png 2x`, and `5`

- T3.3 [logic] [security] «Random templates and values»
  - Input: random single templates: odd tag case and spacing, both quotes, `svg`, `math`, `noscript`, `textarea`, `title`, `style`, `table`, conditions, loops, URL and `style` attributes, variables, title, body, and slots; hostile values hold `<`, `>`, `'`, `"`, `&`, closing tags, `onerror=`, `javascript:`, `data:`
  - Expect: both pages have the same elements and attribute names in the same order; every URL attribute has no scheme, `http`, `https`, or the one the template writes in full

- T3.4 [logic] [security] «Random templates and values»
  - Input: the same generator, with a random child block inside the `{{body}}` of a random parent template. A comment names the known limit, which is left out: a child whose script holds markup and an odd quote, inside a parent's `<svg>`
  - Expect: the same as T3.3

- T3.5 [logic] [security] «Random templates and values»
  - Input: `$x:"javascript:alert(1)"`: `<object data="{{$x}}">`, `<video poster="{{$x}}">`, `<blockquote cite="{{$x}}">`, `<table background="{{$x}}">`; `<svg><a><set attributeName="href" to="{{$x}}"/></a></svg>`; `<animate attributeName="href">` (in `<svg><a>`) with `from="{{$x}}"`, `by="{{$x}}"`, `values="#;  {{$x}}"` (two spaces); `<a ping="https://x.example/p {{$x}}">`; `<img srcset="a.png, {{$x}}">`; `<link imagesrcset="a.png 1x, {{$x}} 2x">`; `<meta http-equiv="refresh">` content `10;url={{$x}}`, ` 0;url={{$x}}`, `0 url={{$x}}`, `0;url = {{$x}}`, `0;url='{{$x}}'`, `0;url="{{$x}}"`. Also with `$x:"script:alert(1)"`: `<svg><a><animate attributeName="href" values="#;java&#9;{{$x}}"/></a></svg>`
  - Expect: no template error; the named attribute is exactly empty; no attribute holds `javascript:` after removing tabs and line breaks

- T3.6 [logic] [security] «Random templates and values»
  - Input: `values` ones on `<svg><a><animate attributeName="href" values="…"/></a></svg>`: `javascript:void(0);{{$x}}` with `$x:"javascript:alert(1)"`, and with `$x:"#b"`; `<a href="mail{{$x}}">` with `$x:"to:a"`; `mailto:a;{{$x}}` with `$x:"tel:1"`; `{{$x}}mailto:a` with `$x:"mailto:b;"`
  - Expect: no template error; each attribute is exactly empty, except the `#b` one: `javascript:void(0);#b`

## Assumptions

- [themes] «Letters and digits in a CSS value»: `A-Z`, `a-z`, and `0-9` only — a short fixed list is easy to check, as D4 of the design wants. Change it in the CSS value check in `src/template.ts`. Other options: letters of every language (harmless, but the list is harder to explain).
- [themes] «Repeated CSS warning»: one line per block and placeholder, also when the template writes it twice or in a loop — it follows D40. Change it in the CSS value check in `src/`. Other options: one line per place (repeats the same mistake).
- [themes] «Dropped CSS value with a default»: written as empty, not as the default — the spec says «written as empty». Change it in the CSS value check in `src/template.ts`. Other options: use the default (hides the bad value in the page).
- [themes] «Colon in another branch»: a `:` in `{{:else}}` does not count as after a placeholder in the `{{#if}}` part — the two are never written together. Change it in the URL scheme check in `src/template.ts`. Other options: refuse it too (breaks a working template with no gain).
- [themes] «Page shell»: the three requirements cover the templates of block types, not `theme.html` — the shell takes no hint value, and `{{theme.path}}` needs `/` inside CSS. Change it in the shell renderer in `src/render.ts`.
