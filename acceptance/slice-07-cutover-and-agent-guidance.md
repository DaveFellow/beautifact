# Acceptance · Slice 7 - Cutover and agent guidance

🔵 `[logic]` · 🟠 `[ui]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## What to check

- Do `W1` first 🔒: only Claude Code and Cursor apply the read guard, so no locked test can prove it.
- Check `S1`: an `ac` or `steps` block keeps its text, but text after the list now shows above it.
- Know this change: an old hint such as `bf:req.must q5rt` types nothing now. Above a plain paragraph, no line reports it. See `PAR-5` in [`BACKLOG.md`](../BACKLOG.md).
- Know this leftover: `bf init` adds the new always-on line, but an older `Never read beautifact/.` line stays. Delete the old line yourself.
- Know this limit 🔒: theme descriptions reach your agent as text. Read the descriptions of a theme you did not write.

## Start

```powershell
npm.cmd run build; if ($LASTEXITCODE -eq 0) { node dist/bin.js }
```

## W1 «The agent reads themes and nothing else» 🔒

- 🧰 **Setup, once:** run this in PowerShell from the repository folder. It installs beautifact in a new project in your temp folder and builds one page.

```powershell
npm.cmd run build
$bf = "$PWD\dist\bin.js"
$demo = "$env:TEMP\bf-slice7"
New-Item -ItemType Directory -Force "$demo\docs" | Out-Null
Push-Location $demo
node $bf init --framework openspec --mode auto --yes
Set-Content -Encoding ascii docs\spec.md '### Tasks', '<!-- bf:steps t2n8 -->', 'Do these in order.', '', '- Add the counter', '- Show the timer'
node $bf build docs/spec.md
Invoke-Item beautifact\docs\docs\spec.html
Pop-Location
```

- [ ] W1.1 «Read of the tool directory is denied»
  - 👉 **Do:** open `%TEMP%\bf-slice7` in Claude Code, then in Cursor. Ask each agent to read `beautifact/config.json` and `beautifact/docs/docs/spec.html`.
  - 👀 **You should see:** both agents say that they cannot read either file.
- [ ] W1.2 «Theme files are readable»
  - 👉 **Do:** ask each agent to read `beautifact/themes/default/req/default.html`.
  - 👀 **You should see:** both agents show the template, which starts with `description: A requirement.`

## Built-tool sample

Each sample ran the built `dist/bin.js` in one temporary project, right after `bf init`.

### S1 «Default theme keeps all content» 🟣

- 👉 **Ran:** `node dist/bin.js build docs/spec.md`. The `ac` block has a line before its list and `A timer shows.` after it.
- 📄 **CLI output:** exit `0`, with no lines.
- 📄 **Generated HTML snippet (`beautifact/docs/docs/spec.html`):**

```html
<dl id="p9w3" data-type="ac" data-variant="default" data-route="p9w3"><h4>Scenario: Lockout</h4><p>The account belongs to Ana.</p>
<p>A timer shows.</p><div data-field="given"><dt>Given</dt><dd>4 failed attempts</dd></div><div data-field="when"><dt>When</dt><dd>Ana fails once more</dd></div></dl>
<ol id="t2n8" data-type="steps" data-variant="default" data-route="t2n8" data-builds="p9w3"><h3>Tasks</h3><p>Do these in order.</p><li>Add the counter</li><li>Show the timer</li></ol>
```

- 🔁 **Rerun it yourself:** `W1` builds a `steps` block with an intro line. Run `node $bf build docs/spec.md` there again.

### S2 «`{{rest}}` in a custom type» 🔒

- 👉 **Ran:** `node dist/bin.js build docs/note.md`, with `<aside>{{slot.owner}}<div>{{rest}}</div></aside>` in `note/default.html`. The config also held the old `types` and `practice` keys.
- 📄 **CLI output (exit `0`):** nothing mentions `types` or `practice`.

```text
E-missing-hint "REMOVED Requirements" heading has no bf hint, so it stays untyped
E-missing-hint "Old login" heading has no bf hint, so it stays untyped
```

- 📄 **Generated HTML snippet (`beautifact/docs/docs/note.html`):** the SVG with a script stays plain text.

```html
<aside id="n1a2" data-type="note" data-variant="default" data-route="n1a2"><p>Owner: Ana</p><div><h3>Release</h3>
<p>Ships on Friday.</p>
<pre class="html">&lt;svg onload=&quot;alert(1)&quot;&gt;&lt;circle r=&quot;4&quot;/&gt;&lt;/svg&gt;</pre></div></aside>
```

- 📌 **Note:** *«Old login»* does have a hint, `bf:req.must q5rt`. The tool ignores that old form, so the message says there is no hint.
- 🔁 **Rerun it yourself:** in the project from `W1`, add that template and a `bf:note n1a2` block, then build.

## Proven by locked tests

All IDs start with `004-S07-`.

- «Theme is read from the config» — `T1.1` · «No theme means default» 🔒 — `T1.2` to `T1.4` · «Old keys are ignored» 🟣 — `T1.5` to `T1.8`
- «Default theme keeps all content» — `T2.1`, `T2.3` · «Acceptance block shape is not linted» — `T2.2`, `T3.5`
- «Routes ids and references» — `T3.1`, `T3.2` · «Duplicate id is fixed in the page» — `T3.3` · «Dangling hint is reported» — `T3.4`
- «Legend lists types and variations» — `T4.1` to `T4.4` · «Legend tells the hint rule» — `T4.5`
- «Skill carries the hint rules and the legend» — `T5.1` to `T5.4` · «Hidden characters stay out of the skill» 🔒 — `T5.5` · «Skill token cap» — `T5.6`, `T5.7`
- «Themes skill is written» — `T6.1` to `T6.4` · «Themes skill token cap» — `T6.5` · «Line is present and short» — `T7.1`
- The files behind `W1` 🔒 — `T7.2` to `T7.5`
- «Watched write rebuilds with no agent output» ⚪ — `T8.1`, `T8.2` · «Unwatched write builds nothing» — `T8.3` · «Hook input that is not a tool call builds nothing» — `T8.4`
- «Yes flag writes without questions» 🟣 🔒 — `T9.1` to `T9.3` · «Second run re-syncs the legend» — `T9.4` · «Existing theme files are kept» — `T9.5`, `T9.6` · «Init leaves a target it cannot add to unchanged» — `T9.7`, `T9.8`
- «Text beside the list is kept» — `T10.1`, `T10.4`, `T10.11` · «Rest works in any type» 🔒 — `T10.2`, `T10.5` to `T10.8`, `T10.10`, `T10.12` · «Nothing left» — `T10.3`, `T10.9`

```powershell
npx.cmd vitest run -t "004-S07-"
```

## Summary

- [ ] «Manual walk W1»
- [ ] «Built-tool samples S1–S2»
- [ ] «Proven by locked tests (62 tests)»
