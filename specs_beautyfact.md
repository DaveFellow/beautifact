# Spec · beautyfact: readable HTML for SDD artifacts

> Visual version of [specs.md](specs.md) (original untouched). Nothing omitted. Every section links to its raw source lines.

**Legend:** 🔗 source line · 🎯 result · 📌 rule · ⚠️ edge case · 💬 UI text · 🖱️ user action · 🔒 security · ❓ question

## 1. 📄 Summary
<!-- bf:sec s1m4 -->

🔗 Source: [specs.md L3–L23](specs.md#L3)

beautyfact is the library. The installed skill in this repo is the previous version and moves to a legacy repo. The command and the hint prefix are `bf`. Everything the tool owns lives in the `beautyfact/` directory.

AI agents keep writing SDD artifacts in plain Markdown, with small hints (HTML comments) that name what a block is. An offline parser turns them into structured HTML for humans, so writing costs about the same as Markdown. It works with any SDD framework, or «**none**», and never becomes one.

<!-- bf:diagram d1ly -->

```mermaid
flowchart TD
  root["beautyfact, agnostic formatter"] --> src["Source: Markdown + hints<br/>AI writes it, any framework or none"]
  root --> cfg["Config: beautyfact/config.json<br/>types, mods, mode, watch paths"]
  root --> parser["Parser, offline<br/>hints, lint, IDs, diff"]
  root --> wiz["Wizard + hooks<br/>auto or manual conversion"]
  root --> css["CSS + JS library<br/>look and behavior, later phase"]
  parser --> html["beautyfact/**/*.html<br/>readable pages + UI hooks"]
  parser --> leg["legend + skill<br/>for the AI"]
  parser --> hist["beautyfact/history/<br/>versions"]
```

<!-- bf:callout g0a1 ~n1a3 -->
- 🎯 Hints add about 5–10% tokens over the same plain Markdown (RNF-01).
<!-- bf:callout g0b2 ~n2b4 -->
- 🎯 Conversion costs the AI 0 tokens (RNF-02).
<!-- bf:callout g0c3 ~n5e7 -->
- 🎯 bf never changes the source files, except `bf identify`, so framework commands keep working (RNF-05).

## 2. 📐 Scope
<!-- bf:sec s2c8 -->

🔗 Source: [specs.md L25–L42](specs.md#L25)

<!-- bf:columns c2io -->

| IN | OUT |
| --- | --- |
| Markdown + hint syntax | Being an SDD framework/workflow |
| Framework adapters | Changing framework files or cmds |
| Offline parser + CLI | AI writing HTML directly |
| JSON config + setup wizard | Visual design and UI (§8) |
| Lint with auto-fix | Server, hosting, sync |
| Stable IDs, history, diff | Non-SDD documents (v1) |
| HTML output with UI hooks | |
| Skill, always-on line, hooks | |
| .feature export | |

- 📌 Frameworks in v1: «**OpenSpec**» and «**Spec Kit**» adapters, plus «**none**» (proposal).
- 📌 Platforms: parser on any OS with a JS runtime (proposal). Agent hooks in this phase: «**Claude Code**» and «**Cursor**».

## 3. 🔄 Main flow
<!-- bf:sec s3f2 -->

🔗 Source: [specs.md L44–L85](specs.md#L44)

### 🔄 Auto mode 🔗 [L46–L64](specs.md#L46)
<!-- bf:sec f3au -->

🔗 Source: [specs.md L46–L64](specs.md#L46)

A watched write is parsed, linted, and snapshotted. Issues are shown to the user, never to the AI.

<!-- bf:diagram d3au -->

```mermaid
flowchart TD
  write(["AI writes or edits a Markdown artifact"]) --> hook{"watched path?"}
  hook -->|"no"| skip["nothing happens"]
  hook -->|"yes"| parse["Parser: hints to blocks"]
  parse --> lint["Lint + auto-fix in the output only"]
  lint --> snap["Snapshot to history/<br/>write beautyfact/(same path).html"]
  snap --> show["Issues shown to the user, never to the AI"]
```

### 🧙 Setup wizard 🔗 [L67–L85](specs.md#L67)
<!-- bf:sec f3wz -->

🔗 Source: [specs.md L67–L85](specs.md#L67)

<!-- bf:steps t3wz -->

1. `bf init`
2. Detect `openspec/` · `.specify/`
3. Confirm framework (or «**none**») ──▶ watch patterns
4. Mode: «**Auto**» or «**Manual**»
5. Write `beautyfact/config.json`, skill, `AGENTS.md` line, hooks

<!-- bf:callout k3mn -->
- 🖱️ «**Manual**» mode: the user (or the AI on request) runs `bf build <file>`; stale pages are flagged.
<!-- bf:callout k3sc -->
- 📌 Secondary: the AI asks for `bf index` to reference IDs; the user asks for a diff by ID.

## 4. 📌 Functional requirements
<!-- bf:sec s4r7 -->

🔗 Source: [specs.md L87–L136](specs.md#L87)

Thirty-seven requirements: thirty-one [M] and six [S] (grouping).

<!-- bf:columns c4ov -->

| Group (grouping) | [M] | [S] | IDs |
| --- | --- | --- | --- |
| Source format | ▓▓▓▓▓▓▓▓ 8 | ▓ 1 | RF-01–RF-09 |
| Adapters | ▓▓▓ 3 | 0 | RF-10–RF-12 |
| Config and legend | ▓▓▓ 3 | 0 | RF-13–RF-14, RF-48 |
| Parser | ▓▓▓▓▓▓▓▓▓▓▓ 11 | ▓▓ 2 | RF-15–RF-26, RF-47 |
| Agent integration | ▓▓▓ 3 | ▓▓ 2 | RF-27–RF-31 |
| Wizard | ▓▓▓ 3 | ▓ 1 | RF-32–RF-35 |

### 📝 Source format 🔗 [L89–L98](specs.md#L89)
<!-- bf:sec f4sf -->

🔗 Source: [specs.md L89–L98](specs.md#L89)

<!-- bf:diagram d4ht -->

```mermaid
flowchart LR
  typ["type"] --> var["/variant"]
  var --> mod[".mod"]
  mod --> ident["id, optional"]
  ident --> one["|action"]
  ident --> many["|on:action repeated"]
  ident --> dep["^id depends"]
  ident --> men["~id mentions"]
```

### 📌 Requirement: RF-01 Source stays Markdown 🔗 [L90](specs.md#L90)
<!-- bf:req/card.must q1a7 -->

🔗 Source: [specs.md L90](specs.md#L90)

- 📌 The source is plain Markdown and stays valid, readable Markdown for any tool or framework. [M]

### 📌 Requirement: RF-02 Hint types the next element 🔗 [L91](specs.md#L91)
<!-- bf:req/card.must.wide q2b8 -->

🔗 Source: [specs.md L91](specs.md#L91)

- 📌 A hint `<!-- bf:type/variant.mod id -->` on its own line types the next element. Before a heading, it types the whole section (to the next heading of the same or higher level). A hint on the first line under a heading types that same section, heading included. `/variant` selects a variant. `.mod` are modifiers. The `id` is optional. The AI writes one only on a block it cites, and uses the same ID in the citation. `bf identify` gives every other typed block a free random ID (RF-47). In an OpenSpec spec delta, the hint goes under the heading: archive copies a requirement from the `### Requirement:` line, so a hint above that heading is not kept. `openspec validate --strict` ignores a closed hint. [M]

### 📌 Requirement: RF-03 Modifiers and priority 🔗 [L92](specs.md#L92)
<!-- bf:req/card.must q3c9 -->

🔗 Source: [specs.md L92](specs.md#L92)

- 📌 Modifiers `.mod` add classes; only those whitelisted for the type are valid. A base-less hint `<!-- bf:.mod -->` styles the element without changing its type. Priority is one of `.must`, `.should`, `.could`, or `.wont`. A requirement carries one. The default practice check applies to `.must` only. A base-less hint works only inside a typed block, against that block's `mods`. Outside a block it is reported and nothing is applied. [M]

### 📌 Requirement: RF-04 Variant events 🔗 [L93](specs.md#L93)
<!-- bf:req/card.must.wide q4d2 ~u6v7 -->

🔗 Source: [specs.md L93](specs.md#L93)

- 📌 Each variant carries its own events. Every event has `name`, `on` (the trigger), and `call` (the action). `call` may name a child function, such as `button.open`. A child function has no trigger. It runs because the parent event calls it. A variant may list no events. A half pair is reported and not guessed. The hint selects the variant with `/`, never with a dot, so a modifier such as `.warn` cannot be read as a variant. One event in the hint names only the action, `|openModal`. The parser finds that event, copies `on`, and follows `call`. Several events name both sides: `|click:openModal|hover:preview|focus:highlight`. A bare action among several, or an action that matches more than one event, is reported and not guessed. The parser writes `data-on` and `data-call` on the block, and `data-part` and `data-fn` on the child. The script that runs the call is UI backlog (RF-46). [M]

### 📌 Requirement: RF-05 Nesting from headings 🔗 [L94](specs.md#L94)
<!-- bf:req/card.must q5e3 -->

🔗 Source: [specs.md L94](specs.md#L94)

- 📌 Nesting comes from heading levels; no extra markers. [M]

### 📌 Requirement: RF-06 Gherkin fields in ac 🔗 [L95](specs.md#L95)
<!-- bf:req/card.must q6f4 -->

🔗 Source: [specs.md L95](specs.md#L95)

- 📌 In an `ac` block, list items starting with a bold Gherkin label (`**Given**`, `**When**`, `**Then**`, `**And**`, `**But**`, any case) fill those fields: one When, one or more Then. Rendered as `<dl>` with `data-field`. [M]

### 📌 Requirement: RF-07 Citations in the hint 🔗 [L96](specs.md#L96)
<!-- bf:req/card.must q7g5 -->

🔗 Source: [specs.md L96](specs.md#L96)

- 📌 A citation sits in the hint, separated by a space. `^m4q1` depends on that block. `~m4q1` only mentions it. A bare ID has the relation the two block types already imply, such as a task citing a requirement. The page records a citation as a data attribute: `data-depends`, `data-mentions`, or `data-builds`. It adds no visible sentence, and the prose does not carry the words. An ID that matches no block is reported. [M]

### 📌 Requirement: RF-08 Hint in code stays text 🔗 [L97](specs.md#L97)
<!-- bf:req/card.must q8h6 -->

🔗 Source: [specs.md L97](specs.md#L97)

- 📌 A hint inside a code fence, in inline code or not on its own line is plain text. [M]

### 📌 Requirement: RF-09 Diagram source as-is 🔗 [L98](specs.md#L98)
<!-- bf:req/card.should q9i7 -->

🔗 Source: [specs.md L98](specs.md#L98)

- 📌 A `diagram` type holds Mermaid or SVG source as-is; the parser validates nothing visual. 🔒 The one exception is safety: the parser escapes `<script>` elements and `on*` attributes in SVG and keeps everything visual unchanged. [S]

### 🧭 Adapters 🔗 [L100–L103](specs.md#L100)
<!-- bf:sec f4ad -->

🔗 Source: [specs.md L100–L103](specs.md#L100)

### 📌 Requirement: RF-10 Every block has a type hint 🔗 [L101](specs.md#L101)
<!-- bf:req/card.must r0j8 -->

🔗 Source: [specs.md L101](specs.md#L101)

- 📌 Every block has a type hint. A block with no hint stays untyped and is reported. The parser does not infer a type. A typed block with no ID is the normal state until `bf identify` runs, and it is not an error. [M]

### 📌 Requirement: RF-11 Framework headings need hints 🔗 [L102](specs.md#L102)
<!-- bf:req/card.must r1k9 -->

🔗 Source: [specs.md L102](specs.md#L102)

- 📌 «**OpenSpec**» and «**Spec Kit**» files follow the same rule. A `### Requirement:` or `#### Scenario:` heading without a hint stays untyped. For a requirement, put the hint on the first line under the heading so `openspec archive` keeps it. [M]

### 📌 Requirement: RF-12 Adapter watch patterns 🔗 [L103](specs.md#L103)
<!-- bf:req/card.must r2l3 -->

🔗 Source: [specs.md L103](specs.md#L103)

- 📌 Each adapter lists the framework files that need human approval, used as the default watch patterns. «**OpenSpec**»: the proposal, design, tasks, and spec deltas of a change. «**Spec Kit**»: `specs/*/{spec,plan,tasks}.md`. [M]

### ⚙️ Config and legend 🔗 [L105–L108](specs.md#L105)
<!-- bf:sec f4cf -->

🔗 Source: [specs.md L105–L108](specs.md#L105)

### 📌 Requirement: RF-13 One JSON config 🔗 [L106](specs.md#L106)
<!-- bf:req/card.must r3m4 -->

🔗 Source: [specs.md L106](specs.md#L106)

- 📌 One JSON config (`beautyfact/config.json`) defines types (tag, classes, variants and the events each one carries (`name`, `on`, `call`), child functions, allowed modifiers, fields), the `practice` list, mode, framework and watch patterns. `framework` is absent when none is chosen. [M]

### 📌 Requirement: RF-14 Generated AI legend 🔗 [L107](specs.md#L107)
<!-- bf:req/card.must r4n5 -->

🔗 Source: [specs.md L107](specs.md#L107)

- 📌 The parser generates a compact AI legend from the config, listing every type, so the AI puts a type hint on every block, and an ID only on a block it cites. [M]

### 📌 Requirement: RF-48 Add a watch pattern 🔗 [L108](specs.md#L108)
<!-- bf:req/card.must r8y2 -->

🔗 Source: [specs.md L108](specs.md#L108)

- 📌 `bf watch add <glob>` adds a pattern to `watch` in `beautyfact/config.json`. It is idempotent, prints one line, and works with or without a framework. The generated skill tells the agent to run it for an approval file that no pattern matches. [M]

### 🔧 Parser 🔗 [L110–L123](specs.md#L110)
<!-- bf:sec f4ps -->

🔗 Source: [specs.md L110–L123](specs.md#L110)

### 📌 Requirement: RF-15 bf build writes HTML 🔗 [L111](specs.md#L111)
<!-- bf:req/card.must r5p6 -->

🔗 Source: [specs.md L111](specs.md#L111)

- 📌 `bf build` writes HTML under `beautyfact/`, mirroring the source path. It never writes to source files. [M]

### 📌 Requirement: RF-16 Block ID from the hint 🔗 [L112](specs.md#L112)
<!-- bf:req/card.must.wide r6q7 -->

🔗 Source: [specs.md L112](specs.md#L112)

- 📌 The block ID is the one in the hint, when the hint has one. The parser reads it and records it in `beautyfact/ids.json`. It does not match a block by title or content. The first block with an ID keeps it. Each later duplicate, including a retired ID, is replaced on the page only with a free random ID, checked again until it is neither active nor retired. `ids.json` stores the replacement, and the next build reuses it for the same duplicate. `bf build` and lint never edit the source. A block with no ID is not an error and gets no `id` attribute on the page. An ID is retired only when it appears in no watched file, and a retired ID is never issued again. [M]

### 📌 Requirement: RF-17 Lint and auto-fix 🔗 [L113](specs.md#L113)
<!-- bf:req/card.must r7s8 -->

🔗 Source: [specs.md L113](specs.md#L113)

- 📌 Lint checks a missing hint, unknown types and modifiers, dangling hints, broken references (a citation to an unknown ID), and an `ac` without When or Then. A typed block with no ID is not checked. Unambiguous issues are fixed in the output, reported as `fixed:` lines, and the source is left untouched. A duplicate ID is one of those fixes: `fixed: k7m2 ──▶ a9qx`. A missing hint is not guessed. [M]

### 📌 Requirement: RF-18 Ambiguous issues 🔗 [L114](specs.md#L114)
<!-- bf:req/card.must.warn r8t9 -->

🔗 Source: [specs.md L114](specs.md#L114)

- ⚠️ Ambiguous issues leave the element untyped and are reported; the page still builds. `--strict` turns any structural issue into a failed build. A practice warning never does. [M]

### 📌 Requirement: RF-19 History before rebuild 🔗 [L115](specs.md#L115)
<!-- bf:req/card.must r9u2 -->

🔗 Source: [specs.md L115](specs.md#L115)

- 📌 Before every rebuild, the previous source and page are saved in `beautyfact/history/`. [M]

### 📌 Requirement: RF-20 Diff by ID 🔗 [L116](specs.md#L116)
<!-- bf:req/card.must r0v3 -->

🔗 Source: [specs.md L116](specs.md#L116)

- 📌 Diffs two versions by ID: added, changed, removed, style-only. [M]

### 📌 Requirement: RF-21 Embedded JSON index 🔗 [L117](specs.md#L117)
<!-- bf:req/card.must r1w4 -->

🔗 Source: [specs.md L117](specs.md#L117)

- 📌 Each page embeds a JSON index (ID ──▶ title, file, status) covering other artifacts and removed IDs. [M]

### 📌 Requirement: RF-22 UI hooks 🔗 [L118](specs.md#L118)
<!-- bf:req/card.must r2x5|openModal -->

🔗 Source: [specs.md L118](specs.md#L118)

- 📌 HTML carries stable, non-visual UI hooks: `data-route` on top-level sections and artifacts, `id` on every block that has an ID, `data-ref` on every reference. [M]

### 📌 Requirement: RF-23 Source hash and bf status 🔗 [L119](specs.md#L119)
<!-- bf:req/card.must r3y6 -->

🔗 Source: [specs.md L119](specs.md#L119)

- 📌 Each page stores its source hash; `bf status` lists pages older than their source. [M]

### 📌 Requirement: RF-24 Practice lint 🔗 [L120](specs.md#L120)
<!-- bf:req/card.must.wide r4z7 -->

🔗 Source: [specs.md L120](specs.md#L120)

- 📌 Practice lint ships in this build. The default `practice` list is `must-task`, `task-done-when`, and `removed-reason`: a `.must` requirement without a task (a `steps` block that cites it), a task without 💬 «**done when**», and a removed requirement without a reason. A rule that is not in the list does not run. The whole document is parsed first. One prompt then goes to a subagent, listing only the failing blocks or lines. The subagent rewrites only that delta, and any retry stays inside it. It runs on a small model such as Haiku or Composer. The parent receives the result. Hints are written in the first pass, with the artifact. A skill gives the sentence shapes that avoid the warnings. The page is still written, the command still succeeds, and the user is not stopped. `--strict` does not apply to these warnings. The same lines are copied to `beautyfact/build.log`. [M]

### 📌 Requirement: RF-25 bf index 🔗 [L121](specs.md#L121)
<!-- bf:req/card.should r5a8 -->

🔗 Source: [specs.md L121](specs.md#L121)

- 📌 `bf index` prints `ID title`, one per line, for the AI. [S]

### 📌 Requirement: RF-26 Feature export 🔗 [L122](specs.md#L122)
<!-- bf:req/card.should r6b9 -->

🔗 Source: [specs.md L122](specs.md#L122)

- 📌 Exports `ac` blocks as a Gherkin `.feature` file at `beautyfact/features/<name>.feature`. [S]

### 📌 Requirement: RF-47 Identify blocks 🔗 [L123](specs.md#L123)
<!-- bf:req/card.must r7x1 -->

🔗 Source: [specs.md L123](specs.md#L123)

- 🔒 `bf identify <file…>` gives every typed block with no ID a free random ID, writes it into the source hint, and registers all IDs in `beautyfact/ids.json`. It prints one `wrote:` line per change. It is the one command that edits a source file, and it edits only hints. [M]

### 🤖 Agent integration 🔗 [L125–L130](specs.md#L125)
<!-- bf:sec f4ag -->

🔗 Source: [specs.md L125–L130](specs.md#L125)

### 📌 Requirement: RF-27 Skill from the config 🔗 [L126](specs.md#L126)
<!-- bf:req/card.must r7c2 -->

🔗 Source: [specs.md L126](specs.md#L126)

- 📌 A skill, generated from the config, loads when the AI writes an SDD artifact: legend, hint rules ("a type hint on every block, and an ID only on a block you cite"), and the practice sentence shapes. A must-level requirement is cited by a task. A task states 💬 «**done when**». A removed requirement states a reason. [M]

### 📌 Requirement: RF-28 Always-on line 🔗 [L127](specs.md#L127)
<!-- bf:req/card.must r8d3 -->

🔗 Source: [specs.md L127](specs.md#L127)

- 📌 One always-loaded line in `AGENTS.md`/`CLAUDE.md`: put a bf type hint on every block, an ID only on a block you cite; never read `beautyfact/`. [M]

### 🔒 Requirement: RF-29 Read guard 🔗 [L128](specs.md#L128)
<!-- bf:req/card.should r9e4 -->

🔗 Source: [specs.md L128](specs.md#L128)

- 🔒 Read guard: an agent permission rule denies reading `beautyfact/**` where the agent supports it. «**Claude Code**» and «**Cursor**» in this phase. [S]

### 📌 Requirement: RF-30 Auto hook 🔗 [L129](specs.md#L129)
<!-- bf:req/card.must.wide r0f5 -->

🔗 Source: [specs.md L129](specs.md#L129)

- 📌 Auto hook: after an AI write to a watched path, runs `bf build` on that file silently. Structural issues go to the user and `beautyfact/build.log`, never back to the AI. Practice warnings are the exception: after the whole file is parsed, one prompt to a subagent lists only the failing blocks or lines, and that subagent updates only those. This phase hooks «**Claude Code**» (`PostToolUse` on `Write|Edit|MultiEdit`) and «**Cursor**» (`postToolUse` on `Write|StrReplace|Edit`, and `afterFileEdit`). [M]

### 📌 Requirement: RF-31 bf watch 🔗 [L130](specs.md#L130)
<!-- bf:req/card.should r1g6 -->

🔗 Source: [specs.md L130](specs.md#L130)

- 📌 `bf watch` file watcher as an agent-agnostic fallback; it also catches shell writes such as `openspec archive`. [S]

### 🧙 Wizard 🔗 [L132–L136](specs.md#L132)
<!-- bf:sec f4wz -->

🔗 Source: [specs.md L132–L136](specs.md#L132)

### 📌 Requirement: RF-32 bf init 🔗 [L133](specs.md#L133)
<!-- bf:req/card.must r2h7 -->

🔗 Source: [specs.md L133](specs.md#L133)

- 📌 `bf init` detects frameworks by folder (`openspec/`, `.specify/`), asks to confirm the framework (or «**none**») and the mode, then writes the config, skill, always-on line and hooks. [M]

### 📌 Requirement: RF-33 Two modes 🔗 [L134](specs.md#L134)
<!-- bf:req/card.must r3i8 -->

🔗 Source: [specs.md L134](specs.md#L134)

- 📌 Two modes: «**Auto**» (watched artifacts rebuild on every write) and «**Manual**» (pages build only on request; stale pages flagged). [M]

### 📌 Requirement: RF-34 Framework files stay unchanged 🔗 [L135](specs.md#L135)
<!-- bf:req/card.must r4j9 -->

🔗 Source: [specs.md L135](specs.md#L135)

- 📌 When a framework is found, the wizard states that bf never changes its files, so its commands and validation keep working. [M]

### 📌 Requirement: RF-35 Non-interactive flags 🔗 [L136](specs.md#L136)
<!-- bf:req/card.should r5k2 -->

🔗 Source: [specs.md L136](specs.md#L136)

- 📌 `--framework`, `--mode` and `--yes` for non-interactive use; re-running re-syncs the skill and legend with the config. [S]

## 5. ⚙️ Non-functional requirements
<!-- bf:sec s5n3 -->

🔗 Source: [specs.md L138–L155](specs.md#L138)

### 📌 Requirement: RNF-01 Hint token cost 🔗 [L140](specs.md#L140)
<!-- bf:req/card n1a3 -->

🔗 Source: [specs.md L140](specs.md#L140)

- 📌 One hint per block adds about 5–10% tokens over the same plain Markdown, measured with `count_tokens` on a reference spec. About 20% is acceptable. Above that only when graphics need it.

### 📌 Requirement: RNF-02 Conversion adds no parent tokens 🔗 [L141](specs.md#L141)
<!-- bf:req/card n2b4 -->

🔗 Source: [specs.md L141](specs.md#L141)

- 📌 Conversion adds 0 tokens to the parent's context. The HTML and the structural issues never reach it. The one exception is a single practice-fix prompt, sent to a subagent after the whole file is parsed, containing only the failing blocks or lines.

### 📌 Requirement: RNF-03 Token budgets 🔗 [L142](specs.md#L142)
<!-- bf:req/card n3c5 -->

🔗 Source: [specs.md L142](specs.md#L142)

- 📌 Always-on line ≤ 40 tokens; legend ≤ 400; skill ≤ 1,000 including the legend.

### 📌 Requirement: RNF-04 Fully offline 🔗 [L143](specs.md#L143)
<!-- bf:req/card n4d6 -->

🔗 Source: [specs.md L143](specs.md#L143)

- 📌 Fully offline: no network in the parser; pages open via `file://`. This phase writes one self-contained HTML file per source. Shared CSS and JS belong to the UI backlog. When they are added, pages link to them with relative URLs.

### 📌 Requirement: RNF-05 Source stays byte-identical 🔗 [L144](specs.md#L144)
<!-- bf:req/card n5e7 -->

🔗 Source: [specs.md L144](specs.md#L144)

- 📌 Source files are byte-identical before and after any bf command, except `bf identify`, which adds IDs to hints only.

### 📌 Requirement: RNF-06 Same source and config 🔗 [L145](specs.md#L145)
<!-- bf:req/card n6f8 -->

🔗 Source: [specs.md L145](specs.md#L145)

- 📌 Same source + config ──▶ byte-identical HTML.

### 📌 Requirement: RNF-07 Build time 🔗 [L146](specs.md#L146)
<!-- bf:req/card n7g9 -->

🔗 Source: [specs.md L146](specs.md#L146)

- 📌 Build ≤ 500 ms per 1,000 blocks; the hook adds ≤ 1 s per write (estimates, to validate).

### 📌 Requirement: RNF-08 Owned files live in beautyfact/ 🔗 [L147](specs.md#L147)
<!-- bf:req/card n8h2 -->

🔗 Source: [specs.md L147](specs.md#L147)

- 📌 Everything beautyfact owns lives in `beautyfact/`: config, IDs, pages, history, log.

Cost basis (estimates, a 40-block spec over 1 write + 10 edits + 3 reads, in input + 5 × output units):

<!-- bf:columns c5ct -->

| Path | Units | Bar |
| --- | --- | --- |
| Plain Markdown | 43,000 | ▓▓▓▓▓▓▓▓▓▓ |
| Markdown + hints | 44,970 (+5%) | ▓▓▓▓▓▓▓▓▓▓▓ |
| AI writes HTML directly | 80,650 (+88%) | ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ |

- 📌 A type hint is about 6% of the plain file. An ID adds about 4% and appears only on a cited block. The table is the lifecycle cost of a file about 6% larger. Edits rarely touch a hint.

## 6. 🗂️ Data model
<!-- bf:sec s6d9 -->

🔗 Source: [specs.md L157–L181](specs.md#L157)

```text
 Source (.md, any folder)
 └── Document ── page beautyfact/<path>.html, source hash
      └──< Block
           ├── type (from the hint), id, title
           ├──< modifier, variant
           ├──< field (given, when, then, and, but)
           ├──< ref ──▶ Block.id
           └──< Block (child, deeper heading)
 ids.json   hint ID ──▶ block
 history/ ──< Version (source + page snapshot)
```

A hint ID is recorded as active, stays the same block across an edit, and is retired once it appears in no watched file.

<!-- bf:diagram d6st -->

```mermaid
stateDiagram-v2
  [*] --> active: build, recorded in ids.json
  active --> active: edit and build, same ID
  active --> removed: in no watched file, ID retired
```

- 📌 IDs are unique per project and never reused once retired. The same hint ID is the same block after a title or body edit.
- 📌 The first use of an ID is kept. A later duplicate is replaced until the new ID is free, and that replacement is reused on the next build. A block with no ID is normal until `bf identify` runs.
- 📌 Every referenced ID must resolve to an active block, or lint warns 💬 «**removed in vN**».

## 7. ✍️ Contracts
<!-- bf:sec s7k1 -->

🔗 Source: [specs.md L183–L257](specs.md#L183)

### ✍️ Source 🔗 [L185–L206](specs.md#L185)
<!-- bf:sec c7sr -->

🔗 Source: [specs.md L185–L206](specs.md#L185)

```markdown
<!-- bf:sec m4q1 -->
## Login

### Requirement: Login lockout
<!-- bf:req/card.must.warn k7m2|openModal ^m4q1 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked and a **timer** is shown
- **But** the failed-attempt counter is not reset

<!-- bf:steps t2n8 k7m2 -->
1. Add lockout counter
2. Show the timer
```

- 📌 The ID in the hint is the block ID. Only blocks that are cited carry one: `m4q1` and `k7m2`. `bf identify` fills in the rest later. `^m4q1` depends on another requirement. A bare `k7m2` on the task means that task builds the requirement. `/card` is the variant, `.must` is the priority, `.warn` is a look, and `|openModal` is the one event, so the hint omits its trigger. The requirement hint sits under the heading so OpenSpec archive keeps it. No heading is typed without a hint.

### 🧩 Config (`beautyfact/config.json`) 🔗 [L208–L231](specs.md#L208)
<!-- bf:sec c7js -->

🔗 Source: [specs.md L208–L231](specs.md#L208)

```json
{
  "framework": "openspec",
  "mode": "auto",
  "practice": ["must-task", "task-done-when", "removed-reason"],
  "watch": ["openspec/changes/*/{proposal,design,tasks}.md",
            "openspec/changes/*/specs/**/spec.md"],
  "types": {
    "req": {
      "tag": "article",
      "class": ["card"],
      "mods": ["wide", "warn", "must", "should", "could", "wont"],
      "variants": {
        "card": {
          "events": [{
            "name": "openModal",
            "on": "click",
            "call": "button.open"
          }],
          "children": {
            "button": {
              "tag": "button",
              "functions": ["open"]
            }
          }
        }
      }
    },
    "ac": {
      "tag": "dl",
      "fields": ["given", "when", "then", "and", "but"]
    }
  }
}
```

### 💻 CLI (names are proposals) 🔗 [L233–L238](specs.md#L233)
<!-- bf:sec c7cl -->

🔗 Source: [specs.md L233–L238](specs.md#L233)

- 📌 `bf init`: wizard; `bf build <file…>` or `--all`; `bf watch`; `bf watch add <glob>`; `bf status`.
- 🔒 `bf identify <file…>`: gives every typed block with no ID a free random ID. Prints `wrote: file ID` per change.
- 📌 `bf legend` and `bf index`: AI context. `bf diff <file> --from <version>`; `bf export --feature <file>` writes `beautyfact/features/<name>.feature`.
- 📌 `bf hook`: called by the agent hook; reads the tool call from stdin, exits 0 always.
- 📌 Fixes: one per line, `fixed: ID old ──▶ new`. Issues: `E-code ID message (candidates: …)`.

### 🪝 Hooks (this phase) 🔗 [L240–L257](specs.md#L240)
<!-- bf:sec c7hk -->

🔗 Source: [specs.md L240–L257](specs.md#L240)

«**Claude Code**» and «**Cursor**» both call `bf hook`. The command reads the tool call from stdin and exits 0.

<!-- bf:diagram d7hk -->

```mermaid
sequenceDiagram
  participant cc as Claude Code
  participant hook as bf hook
  participant cu as Cursor
  cc->>hook: PostToolUse on stdin
  hook-->>cc: exit 0
  cu->>hook: postToolUse or afterFileEdit
  hook-->>cu: exit 0
```

Claude Code:

```json
{
  "hooks": { "PostToolUse": [{ "matcher": "Write|Edit|MultiEdit",
    "hooks": [{ "type": "command", "command": "bf hook" }] }] },
  "permissions": { "deny": ["Read(./beautyfact/**)"] }
}
```

Cursor:

```json
{
  "hooks": {
    "postToolUse": [{
      "matcher": "Write|StrReplace|Edit",
      "command": "bf hook"
    }],
    "afterFileEdit": [{ "command": "bf hook" }]
  }
}
```

## 8. 🖼️ UI backlog (decide later)
<!-- bf:sec s8u5 -->

🔗 Source: [specs.md L259–L280](specs.md#L259)

<!-- bf:.warn k8ph -->
- ⚠️ Not in this phase. Kept so this phase's hooks still fit the shell.

```text
 ┌────────────────┬────────────────────────────────────┐
 │ Files          │ This section only                  │
 │  file          │                                    │
 │   section      │ block marked when it changed       │
 │   section      │ checkbox or ac keeps its value     │
 │  file          │ outdated note          [Open]      │
 └────────────────┴────────────────────────────────────┘
```

<!-- bf:diagram d8nv -->

```mermaid
flowchart LR
  menu["side menu of files"] --> fold["foldable sections"]
  fold --> route["section route"]
  route --> diff["diff of one block"]
```

- 📌 A shell holds a side menu. On a small screen the menu collapses. Each file is a top-level item, and each item opens a foldable submenu of that document's sections.
- 📌 A framework creates the UI elements. The shell is part of that framework, not a separate page.
- 📌 A section is a route and shows only that section, not the rest of the file.
- 📌 The AI lays out each section with the components available to it, including graphics, diagrams, and columns.
- 📌 A checkbox, an `ac`, or a similar block keeps its changed value.
- 📌 A block changed in the latest update is marked.
- 🖱️ The user can open the diff of one block.

### 📌 Requirement: RF-36 Subsections collapse 🔗 [L270](specs.md#L270)
<!-- bf:req/card.could u6k5 -->

🔗 Source: [specs.md L270](specs.md#L270)

- 📌 Subsections (nested blocks) are collapsible.

### 📌 Requirement: RF-38 Reference popover 🔗 [L271](specs.md#L271)
<!-- bf:req/card.could u8l6|hover:preview|click:open -->

🔗 Source: [specs.md L271](specs.md#L271)

- 📌 Hovering or tapping a reference shows the target block in a popover, even if its route is hidden; 💬 «**Open**» routes to it.

### 📌 Requirement: RF-39 Traceability matrix 🔗 [L272](specs.md#L272)
<!-- bf:req/card.could u9m7 -->

🔗 Source: [specs.md L272](specs.md#L272)

- 📌 Traceability matrix (requirement ──▶ task ──▶ test) with gaps flagged.

### 📌 Requirement: RF-40 Live task progress 🔗 [L273](specs.md#L273)
<!-- bf:req/card.could u0n8 -->

🔗 Source: [specs.md L273](specs.md#L273)

- 📌 Live task progress.

### 📌 Requirement: RF-41 Version picker with diff view 🔗 [L273](specs.md#L273)
<!-- bf:req/card.could u1p9 -->

🔗 Source: [specs.md L273](specs.md#L273)

- 📌 Version picker with diff view.

### 📌 Requirement: RF-42 Print shows everything expanded 🔗 [L273](specs.md#L273)
<!-- bf:req/card.could u2q3 -->

🔗 Source: [specs.md L273](specs.md#L273)

- 📌 Print shows everything expanded.

### 📌 Requirement: RF-43 Find reaches hidden routes 🔗 [L274](specs.md#L274)
<!-- bf:req/card.could u3r4 -->

🔗 Source: [specs.md L274](specs.md#L274)

- 📌 Browser find reaches hidden routes (`hidden="until-found"`).

### 📌 Requirement: RF-44 Diagram rendering 🔗 [L275](specs.md#L275)
<!-- bf:req/card.could u4s5 -->

🔗 Source: [specs.md L275](specs.md#L275)

- 📌 Diagram rendering (Mermaid or vector), at build time or in the browser.

### 📌 Requirement: RF-45 Stale page note 🔗 [L276](specs.md#L276)
<!-- bf:req/card.could u5t6 -->

🔗 Source: [specs.md L276](specs.md#L276)

- 📌 A stale page («**Manual**» mode) shows a 💬 «**outdated**» note.

### 📌 Requirement: RF-46 Component skill 🔗 [L277](specs.md#L277)
<!-- bf:req/card.could.wide u6v7 -->

🔗 Source: [specs.md L277](specs.md#L277)

- 📌 Component skill. Whoever codes a component, a person or an AI, gets this as a skill and as documentation. A variant event has `name`, `on`, and `call`. A child function has no trigger. The parser writes `data-on` and `data-call` on the block, and `data-part` and `data-fn` on the child. The author adds the function body to the shared script. The Markdown hint only names the event.

### 📌 Requirement: RNF-09 Keyboard and contrast 🔗 [L278](specs.md#L278)
<!-- bf:req/card.could n9i3 -->

🔗 Source: [specs.md L278](specs.md#L278)

- 📌 Keyboard-operable, ARIA on collapsibles, WCAG 2.2 AA contrast.

### 📌 Requirement: RNF-10 Hidden routes cost no layout 🔗 [L279](specs.md#L279)
<!-- bf:req/card.could n0j4 -->

🔗 Source: [specs.md L279](specs.md#L279)

- 📌 Hidden routes cost no layout; long routes use `content-visibility: auto`.

- 📌 Criteria to write later: popover on a hidden block, deep link opens its route.

## 9. ⚠️ Edge cases
<!-- bf:sec s9e6 -->

🔗 Source: [specs.md L282–L305](specs.md#L282)

<!-- bf:diagram d9ln -->

```mermaid
flowchart TD
  found(["Lint issue found"]) --> strict{"--strict?"}
  strict -->|"yes"| fail["build fails, page unchanged"]
  strict -->|"no"| obvious{"single obvious fix?"}
  obvious -->|"no"| raw["element untyped + reported"]
  obvious -->|"yes"| fix["fix in the output"]
```

- 💬 A single obvious fix is reported as 💬 «**fixed: ID old→new**». The source stays untouched.

<!-- bf:columns c9ed -->

| Case | Result |
| --- | --- |
| 🧱 Hint inside a code fence or inline code | stays literal |
| 🪧 Hint followed by nothing (end of file, blank section) | reported as dangling |
| 🔤 Modifier `wde` | renders as `wide`; two equally close candidates leave it unstyled |
| 🐚 Shell write (e.g. `openspec archive`) | skips the agent hook: `bf watch` rebuilds it, or `bf status` flags it |
| 🙈 AI trying to read `beautyfact/` | denied by the read guard where supported |
| 🗑️ Deleted source | moves its page to `history/`; its IDs are retired once they appear in no watched file |
| 🔖 Hint with only a modifier, outside any typed block | reported, applies nothing |

## 10. 🎯 Acceptance criteria
<!-- bf:sec s0a4 -->

🔗 Source: [specs.md L307–L350](specs.md#L307)

Twenty-one criteria in seven groups (grouping).

<!-- bf:columns c0gr -->

| Group (grouping) | Criteria |
| --- | --- |
| Build and IDs | CA-01 · CA-03 · CA-07 · CA-17 · CA-18 · CA-19 |
| Lint | CA-02 · CA-04 · CA-05 · CA-06 |
| Hook and mode | CA-08 · CA-09 · CA-10 |
| Wizard and framework | CA-11 · CA-12 |
| Page and cost | CA-13 · CA-15 · CA-16 |
| Guard | CA-14 |
| Watch and diagrams | CA-20 · CA-21 |

### 🎯 Scenario: CA-01 · Build 🔗 [L309–L310](specs.md#L309)
<!-- bf:ac c01a ^r5p6 ^r6q7 ^n5e7 -->

🔗 Source: [specs.md L309–L310](specs.md#L309)

- [ ] 🎯 **CA-01 · Build** 🔗 [L309–L310](specs.md#L309) (RF-15, RF-16, RNF-05)
  - **Given** Markdown with hints
  - ──▶ **When** `bf build` runs
  - ──▶ **Then** the page is written at the mirrored path under `beautyfact/` and each block that has an ID keeps the one in its hint
  - ──▶ **But** the source file is unchanged

### 🎯 Scenario: CA-02 · Missing hint 🔗 [L311–L312](specs.md#L311)
<!-- bf:ac c02b ^r0j8 ^r1k9 -->

🔗 Source: [specs.md L311–L312](specs.md#L311)

- [ ] 🎯 **CA-02 · Missing hint** 🔗 [L311–L312](specs.md#L311) (RF-10, RF-11)
  - **Given** an OpenSpec delta with no hints
  - ──▶ **When** it is built
  - ──▶ **Then** requirements and scenarios stay untyped and the missing hints are reported

### 🎯 Scenario: CA-03 · Hint types the block 🔗 [L313–L314](specs.md#L313)
<!-- bf:ac c03c ^q2b8 ^r0j8 -->

🔗 Source: [specs.md L313–L314](specs.md#L313)

- [ ] 🎯 **CA-03 · Hint types the block** 🔗 [L313–L314](specs.md#L313) (RF-02, RF-10)
  - **Given** `<!-- bf:req.warn k7m2 -->` above `### Requirement:`
  - ──▶ **When** it is built
  - ──▶ **Then** the block is a `req` with the `warn` class and the ID `k7m2`

### 🎯 Scenario: CA-04 · Auto-fix 🔗 [L315–L316](specs.md#L315)
<!-- bf:ac c04d ^r7s8 -->

🔗 Source: [specs.md L315–L316](specs.md#L315)

- [ ] 🎯 **CA-04 · Auto-fix** 🔗 [L315–L316](specs.md#L315) (RF-17)
  - **When** a hint uses modifier `wde`
  - ──▶ **Then** the page uses `wide` and one 💬 «**fixed:**» line is printed
  - ──▶ **But** the source still says `wde`

### 🎯 Scenario: CA-05 · Ambiguous issue 🔗 [L317–L318](specs.md#L317)
<!-- bf:ac c05e ^r8t9 -->

🔗 Source: [specs.md L317–L318](specs.md#L317)

- [ ] 🎯 **CA-05 · Ambiguous issue** 🔗 [L317–L318](specs.md#L317) (RF-18)
  - **When** a modifier is equally close to two valid ones
  - ──▶ **Then** the element builds unstyled and the issue lists both
  - ──▶ **And** with `--strict` the build fails

### 🎯 Scenario: CA-06 · Gherkin fields 🔗 [L319–L320](specs.md#L319)
<!-- bf:ac c06f ^q6f4 -->

🔗 Source: [specs.md L319–L320](specs.md#L319)

- [ ] 🎯 **CA-06 · Gherkin fields** 🔗 [L319–L320](specs.md#L319) (RF-06)
  - **Given** an `ac` with Given, When, two Then and But
  - ──▶ **When** it is built
  - ──▶ **Then** it renders as a `<dl>` with Given, When, Then, And, But in order

### 🎯 Scenario: CA-07 · Stable IDs 🔗 [L321–L322](specs.md#L321)
<!-- bf:ac c07g ^r6q7 ^r0v3 -->

🔗 Source: [specs.md L321–L322](specs.md#L321)

- [ ] 🎯 **CA-07 · Stable IDs** 🔗 [L321–L322](specs.md#L321) (RF-16, RF-20)
  - **Given** a block hinted `k7m2`
  - ──▶ **When** its title and body change and the hint still says `k7m2`
  - ──▶ **Then** the ID stays `k7m2` and the diff shows it as changed

### 🎯 Scenario: CA-08 · Silent auto hook 🔗 [L323–L324](specs.md#L323)
<!-- bf:ac c08h ^r0f5 ^n2b4 -->

🔗 Source: [specs.md L323–L324](specs.md#L323)

- [ ] 🎯 **CA-08 · Silent auto hook** 🔗 [L323–L324](specs.md#L323) (RF-30, RNF-02)
  - **Given** «**Auto mode**»
  - ──▶ **When** the AI writes a watched file
  - ──▶ **Then** its page is rebuilt
  - ──▶ **But** the AI receives no output

### 🎯 Scenario: CA-09 · Unwatched file 🔗 [L325–L326](specs.md#L325)
<!-- bf:ac c09i ^r0f5 -->

🔗 Source: [specs.md L325–L326](specs.md#L325)

- [ ] 🎯 **CA-09 · Unwatched file** 🔗 [L325–L326](specs.md#L325) (RF-30)
  - **Given** «**Auto mode**»
  - ──▶ **When** the AI writes a file outside the watch patterns
  - ──▶ **Then** nothing is built

### 🎯 Scenario: CA-10 · Manual stale page 🔗 [L327–L328](specs.md#L327)
<!-- bf:ac c10j ^r3y6 ^r3i8 -->

🔗 Source: [specs.md L327–L328](specs.md#L327)

- [ ] 🎯 **CA-10 · Manual stale page** 🔗 [L327–L328](specs.md#L327) (RF-23, RF-33)
  - **Given** «**Manual mode**» and a built page
  - ──▶ **When** its source is edited
  - ──▶ **Then** `bf status` lists the page as stale

### 🎯 Scenario: CA-11 · Wizard detection 🔗 [L329–L330](specs.md#L329)
<!-- bf:ac c11k ^r2h7 ^r4j9 -->

🔗 Source: [specs.md L329–L330](specs.md#L329)

- [ ] 🎯 **CA-11 · Wizard detection** 🔗 [L329–L330](specs.md#L329) (RF-32, RF-34)
  - **Given** a project with `openspec/`
  - ──▶ **When** `bf init` runs
  - ──▶ **Then** it proposes OpenSpec, states its files won't change, and writes the adapter's watch patterns

### 🎯 Scenario: CA-12 · Framework untouched 🔗 [L331–L332](specs.md#L331)
<!-- bf:ac c12l ^r4j9 ^n5e7 -->

🔗 Source: [specs.md L331–L332](specs.md#L331)

- [ ] 🎯 **CA-12 · Framework untouched** 🔗 [L331–L332](specs.md#L331) (RF-34, RNF-05)
  - **Given** an OpenSpec project in «**Auto mode**»
  - ──▶ **When** a change is written and built
  - ──▶ **Then** `openspec validate` gives the same result as without bf

### 🎯 Scenario: CA-13 · UI hooks 🔗 [L333–L334](specs.md#L333)
<!-- bf:ac c13m ^r1w4 ^r2x5 -->

🔗 Source: [specs.md L333–L334](specs.md#L333)

- [ ] 🎯 **CA-13 · UI hooks** 🔗 [L333–L334](specs.md#L333) (RF-21, RF-22)
  - **When** a spec with nested sections and references is built
  - ──▶ **Then** every block that has an ID has an `id`, every reference a `data-ref`, every top-level section a `data-route`, and the JSON index is embedded

### 🎯 Scenario: CA-14 · Read guard 🔗 [L335–L336](specs.md#L335)
<!-- bf:ac c14n ^r9e4 -->

🔗 Source: [specs.md L335–L336](specs.md#L335)

- [ ] 🔒 **CA-14 · Read guard** 🔗 [L335–L336](specs.md#L335) (RF-29)
  - **Given** «**Claude Code**» or «**Cursor**» with the guard
  - ──▶ **When** the AI tries to read a file under `beautyfact/`
  - ──▶ **Then** the read is denied

### 🎯 Scenario: CA-15 · Offline 🔗 [L337–L338](specs.md#L337)
<!-- bf:ac c15p ^n4d6 -->

🔗 Source: [specs.md L337–L338](specs.md#L337)

- [ ] 🎯 **CA-15 · Offline** 🔗 [L337–L338](specs.md#L337) (RNF-04)
  - **When** a page is opened via `file://` with no network
  - ──▶ **Then** it loads with all content and hooks

### 🎯 Scenario: CA-16 · Cost 🔗 [L339–L340](specs.md#L339)
<!-- bf:ac c16q ^n1a3 -->

🔗 Source: [specs.md L339–L340](specs.md#L339)

- [ ] 🎯 **CA-16 · Cost** 🔗 [L339–L340](specs.md#L339) (RNF-01)
  - **When** the reference spec is token-counted with and without hints
  - ──▶ **Then** one hint per block is within 110% of plain Markdown

### 🎯 Scenario: CA-17 · Duplicate ID 🔗 [L341–L342](specs.md#L341)
<!-- bf:ac c17r ^r6q7 ^r7s8 -->

🔗 Source: [specs.md L341–L342](specs.md#L341)

- [ ] 🎯 **CA-17 · Duplicate ID** 🔗 [L341–L342](specs.md#L341) (RF-16, RF-17)
  - **Given** two blocks hinted `k7m2`
  - ──▶ **When** `bf build` runs
  - ──▶ **Then** the first keeps `k7m2` and the second gets a new ID that is not active or retired
  - ──▶ **And** one 💬 «**fixed:**» line reports the change
  - ──▶ **But** both source hints still say `k7m2`

### 🎯 Scenario: CA-18 · Identify 🔗 [L343–L344](specs.md#L343)
<!-- bf:ac c18s ^r7x1 ^r6q7 ^n5e7 -->

🔗 Source: [specs.md L343–L344](specs.md#L343)

- [ ] 🎯 **CA-18 · Identify** 🔗 [L343–L344](specs.md#L343) (RF-47, RF-16, RNF-05)
  - **Given** two typed blocks with no ID
  - ──▶ **When** `bf identify` runs
  - ──▶ **Then** each hint gets a free random ID, `ids.json` lists both, and one 💬 «**wrote:**» line is printed per change
  - ──▶ **But** nothing else in the source changes

### 🎯 Scenario: CA-19 · Build never writes IDs 🔗 [L345–L346](specs.md#L345)
<!-- bf:ac c19t ^r6q7 ^r0j8 -->

🔗 Source: [specs.md L345–L346](specs.md#L345)

- [ ] 🎯 **CA-19 · Build never writes IDs** 🔗 [L345–L346](specs.md#L345) (RF-16, RF-10)
  - **Given** a typed block with no ID
  - ──▶ **When** `bf build` runs
  - ──▶ **Then** no error is reported and the block has no `id` attribute
  - ──▶ **But** the source is unchanged

### 🎯 Scenario: CA-20 · Watch add 🔗 [L347–L348](specs.md#L347)
<!-- bf:ac c20u ^r8y2 -->

🔗 Source: [specs.md L347–L348](specs.md#L347)

- [ ] 🎯 **CA-20 · Watch add** 🔗 [L347–L348](specs.md#L347) (RF-48)
  - **Given** a config with no pattern for `docs/plan.md`
  - ──▶ **When** `bf watch add docs/plan.md` runs twice
  - ──▶ **Then** `watch` lists the pattern once and each run prints one line

### 🎯 Scenario: CA-21 · Diagram script 🔗 [L349–L350](specs.md#L349)
<!-- bf:ac c21v ^q9i7 -->

🔗 Source: [specs.md L349–L350](specs.md#L349)

- [ ] 🎯 **CA-21 · Diagram script** 🔗 [L349–L350](specs.md#L349) (RF-09)
  - **Given** a `diagram` block with an SVG that has a `<script>` element and an `onclick` attribute
  - ──▶ **When** it is built
  - ──▶ **Then** both are escaped on the page and the visual SVG is unchanged

## 11. ❓ Open questions
<!-- bf:sec s0q2 -->

🔗 Source: [specs.md L352–L354](specs.md#L352)

- ❓ None.

## 12. 📝 Backlog
<!-- bf:sec s0b8 -->

🔗 Source: [specs.md L356–L358](specs.md#L356)

<!-- bf:callout b12p -->
- 📌 Patch by ID. The AI edits one block by its ID instead of rewriting the Markdown file. Estimate: −58% tokens per one-block edit. After v1.
