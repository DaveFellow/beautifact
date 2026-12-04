# Acceptance · Slice 3 - Rebuild on write

## What to check
- The hook prints nothing for the agent, except the practice prompt when a block fails.
- The subagent rewrite touches only the listed blocks. No test checks this. You check it by hand (A6).
- A burst of five writes makes one rebuild, and it keeps the last content (A11).
- Two rebuilds at once keep both ids and both history versions (A12, A13).
- The hook adds at most `1 s` per write. You time it by hand (A4).

🔵 `[logic]` · 🟣 `[e2e]` · ⚪ `[perf]` · 🔒 security

## Scripted run

Scripts, instructions, and evidence for each step: [`slice-03-rebuild-on-write/`](slice-03-rebuild-on-write/README.md).

## Start

Run these in a terminal. This builds the tool from the repo, and makes a throwaway project outside the repo.

```
cd /home/david/beautyfact && npm run build
REPO=/home/david/beautyfact
PROJ="$HOME/bf-acceptance-s3"
bf() { node "$REPO/dist/bin.js" "$@"; }
hookw() { printf '%s' "{\"hook_event_name\":\"PostToolUse\",\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$PROJ/$1\"}}" | bf hook; echo "exit $?"; }
fresh() {
  rm -rf "$PROJ" && mkdir -p "$PROJ/beautyfact" "$PROJ/docs" && cd "$PROJ" || return 1
  cat > beautyfact/config.json <<'JSON'
{
  "mode": "auto",
  "practice": [],
  "watch": ["docs/*.md"],
  "types": {
    "req": { "tag": "article", "class": ["card"], "mods": ["wide", "warn", "must", "should", "could", "wont"] },
    "sec": { "tag": "section" },
    "steps": { "tag": "ol" }
  }
}
JSON
  cat > docs/login.md <<'MD'
## Login
<!-- bf:sec m4q1 -->

### Requirement: Login lockout
<!-- bf:req.must k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

### Requirement: Session timeout
<!-- bf:req.should x8r5 -->
WHEN 30 min pass THE SYSTEM SHALL end the session
MD
  cp docs/login.md beautyfact/fixture-login.md.txt
}
```

- Paste this block once in each new terminal.
- Each group starts with `fresh`. It empties `~/bf-acceptance-s3` and writes `docs/login.md` (Source P) and `beautyfact/config.json`.
- `bf` is the built tool. Its subcommands (`hook`, `watch`, `build`, `identify`, `status`) follow `node dist/bin.js`.

## Hook after a write

Run `fresh` first.

- [ ] A1 «Watched write rebuilds with no agent output»
  - 👉 **Do:** Run `hookw docs/login.md`.
  - 👀 **You should see:** no text printed, then `exit 0`.
    `ls beautyfact/docs/docs/login.html` shows the file.
    `cmp docs/login.md beautyfact/fixture-login.md.txt` prints nothing.
- [ ] A2 «Unwatched write builds nothing»
  - 👉 **Do:** Run `mkdir -p notes && printf '## Session timeout\n<!-- bf:sec x8r5 -->\n' > notes/todo.md && hookw notes/todo.md`.
  - 👀 **You should see:** no text printed, then `exit 0`.
    `ls beautyfact/docs` lists only `docs`: there is no page for `notes`.
- [ ] A3 «Hook input that is not a tool call builds nothing»
  - 👉 **Do:** Run each line, one at a time:
    ```
    printf '' | bf hook; echo "exit $?"
    printf 'not json' | bf hook; echo "exit $?"
    printf '%s' '{"tool_name":"Write"' | bf hook; echo "exit $?"
    printf '%s' '{"hello":1}' | bf hook; echo "exit $?"
    printf '%s' "{\"hook_event_name\":\"PostToolUse\",\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$PROJ/docs/login.md\"}}" | bf hook; echo "exit $?"
    ```
  - 👀 **You should see:** each line prints no text and ends with `exit 0`.
    No new file appears under `beautyfact/`.
- [ ] A4 «Hook adds at most 1 s per write» (not a scenario, checked by hand per QR2)
  - 👉 **Do:** Run `fresh`, then `cp "$REPO/specs.md" docs/specs.md`. Then run `time hookw docs/specs.md`.
  - 👀 **You should see:** `real` is at most `1.000s`.
    If `specs.md` is not at the repo root, stop and report it.

## Practice prompt

Run `fresh` first, then:

```
sed -i 's/"practice": \[\]/"practice": ["must-task"]/' beautyfact/config.json
```

- [ ] A5 «Practice prompt lists only the failing block»
  - 👉 **Do:** Run `hookw docs/login.md`.
  - 👀 **You should see:** one JSON line that starts with `{"hookSpecificOutput"`.
    Its `additionalContext` names `docs/login.md`, and holds one block: `must-task` and `k7m2`.
    The text does not name `x8r5` or «Session timeout».
    `ls beautyfact/docs/docs/login.html` shows the page.
- [ ] A6 «Subagent gets only the failing lines» (the rewrite half, by hand)
  - 👉 **Do:** Run `hookw docs/login.md` and copy the `additionalContext` text.
    Give that text to an agent chat and let it rewrite `docs/login.md`.
    Then run `diff beautyfact/fixture-login.md.txt docs/login.md`.
  - 👀 **You should see:** only the `k7m2` block changed.
    The `m4q1` and `x8r5` blocks match the fixture.
- [ ] A7 «Prompt carries source text as cleaned data»
  - 👉 **Do:** Run `node -e 'const f="docs/login.md",fs=require("fs");fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace("Login lockout","Login\u001b[31m lockout‮\u{E0041}"))'`, then `hookw docs/login.md | cat -v`.
  - 👀 **You should see:** the quoted text reads `Login lockout`.
    `cat -v` shows no `^[[31m`, no `^[`, and no bidi or hidden characters.

## File watcher

Run `fresh` first.

- [ ] A8 «Archive is rebuilt by the watcher»
  - 👉 **Do:** Run `bf build docs/login.md`. Then start the watcher: `node "$REPO/dist/bin.js" watch & WATCH=$!; sleep 1`.
    Change the source: `sed -i 's/15 min/30 min/' docs/login.md; sleep 2`.
    Stop the watcher: `kill $WATCH`.
  - 👀 **You should see:** the watcher printed `watching for writes, press Ctrl+C to stop`.
    `grep -c '30 min' beautyfact/docs/docs/login.html` prints `2` (the new line and the one already there).
    `grep -c '15 min' beautyfact/docs/docs/login.html` prints `0`.
- [ ] A9 «Watcher ignores the tool directory»
  - 👉 **Do:** Start the watcher: `node "$REPO/dist/bin.js" watch & WATCH=$!; sleep 1`.
    Create the file: `printf '## Session timeout\n<!-- bf:sec x8r5 -->\n' > beautyfact/notes.md; sleep 2; kill $WATCH`.
  - 👀 **You should see:** `ls beautyfact/docs/beautyfact` fails, because that folder does not exist.
    `find beautyfact -name 'notes*'` lists only `beautyfact/notes.md`.
- [ ] A10 «Watcher skips a symlink that leaves the project»
  - 👉 **Do:** Run:
    ```
    fresh
    OUT="$(dirname "$PROJ")/outside.md"
    printf '## Outside\n<!-- bf:sec q9z1 -->\n' > "$OUT"
    node "$REPO/dist/bin.js" watch & WATCH=$!; sleep 1
    ln -s "$OUT" docs/outside.md
    printf '\n' >> docs/outside.md; sleep 2
    sed -i 's/15 min/45 min/' docs/login.md; sleep 2
    kill $WATCH
    ```
  - 👀 **You should see:** one warning, `W-symlink "docs/outside.md" resolves outside the project root, so it is skipped`.
    `ls beautyfact/docs/docs/outside.html` fails, and `grep -r q9z1 beautyfact` finds nothing.
    `cat beautyfact/build.log` shows that warning once.
    `grep -c '45 min' beautyfact/docs/docs/login.html` prints `1`.
- [ ] A11 «A burst of writes rebuilds once»
  - 👉 **Do:** Run `fresh`, then `bf build docs/login.md`. Start the watcher: `node "$REPO/dist/bin.js" watch & WATCH=$!; sleep 1`.
    Then run:
    ```
    for v in 1 2 3 4 5; do sed -i -E "s/[0-9]+ min/$v min/" docs/login.md; sleep 0.02; done
    sleep 2; kill $WATCH
    ```
  - 👀 **You should see:** `grep -c '5 min' beautyfact/docs/docs/login.html` prints `2`, and `grep -E '[1-4] min'` prints nothing.
    `ls beautyfact/history/docs/login.md/` lists only versions `v0001` and `v0002` (a `.md` and a `.html` each).
    `grep '5 min' beautyfact/history/docs/login.md/v0002.md` finds a line.

## Rebuilds at the same time

Run `fresh` first.

- [ ] A12 «Two rebuilds at once keep both ids»
  - 👉 **Do:** Run:
    ```
    for n in 1 2 3 4 5 6 7 8; do printf '### Requirement: Rule %s\n<!-- bf:req -->\n' "$n" > docs/f$n.md; done
    pids=""
    for n in 1 2 3 4 5 6 7 8; do bf identify docs/f$n.md & pids="$pids $!"; done
    for p in $pids; do wait $p; echo "exit $?"; done
    ```
  - 👀 **You should see:** eight `exit 0` lines.
    `grep -h 'bf:req' docs/f*.md` shows eight different ids.
    `cat beautyfact/ids.json` lists all eight ids.
- [ ] A13 «Two rebuilds at once keep both history versions»
  - 👉 **Do:** Run `bf build docs/login.md`. Then `sed -i 's/15 min/20 min/' docs/login.md && bf build docs/login.md`.
    Then `sed -i 's/20 min/30 min/' docs/login.md`, and run:
    ```
    bf build docs/login.md & a=$!
    bf build docs/login.md & b=$!
    wait $a; echo "exit $?"; wait $b; echo "exit $?"
    ```
  - 👀 **You should see:** both `exit 0`.
    `ls beautyfact/history/docs/login.md/` lists only versions `v0001` to `v0003` (a `.md` and a `.html` each).
    `grep -h 'min' beautyfact/history/docs/login.md/v000[123].md` shows `15 min`, `20 min`, and `30 min`, one per file.

## Auto and manual modes

Run `fresh` first.

- [ ] A14 «Auto rebuilds a watched write»
  - 👉 **Do:** Run `bf build docs/login.md`, then `sed -i 's/15 min/30 min/' docs/login.md && hookw docs/login.md`.
  - 👀 **You should see:** no text printed for the agent, then `exit 0`.
    `grep -c '30 min' beautyfact/docs/docs/login.html` prints `2`.
- [ ] A15 «Manual flags a stale page»
  - 👉 **Do:** Run `sed -i 's/"mode": "auto"/"mode": "manual"/' beautyfact/config.json`.
    Run `bf build docs/login.md`, then `sed -i 's/15 min/30 min/' docs/login.md`.
    Run `hookw docs/login.md`, then `bf status`.
  - 👀 **You should see:** the hook prints no prompt, then `exit 0`.
    `grep -c '15 min' beautyfact/docs/docs/login.html` prints `1`, so the page was not rebuilt.
    `bf status` prints `stale: docs/login.md beautyfact/docs/docs/login.html`.

## Decisions made without asking

The rejected options were written at acceptance; the build steps recorded none.

### Hook input

- [ ] D1 🧭 «Hook input fields»
  - 📌 **Decision:** the path is read from `tool_input.file_path`, or top-level `file_path` for Cursor `afterFileEdit`.
  - ❌ **Rejected:** reading only the Claude Code field.
  - 💡 **Why:** these are the two documented payloads.
- [ ] D2 🧭 «Which agent sent the call»
  - 📌 **Decision:** `hook_event_name` `PostToolUse` is Claude Code; `postToolUse` and `afterFileEdit` are Cursor.
  - ❌ **Rejected:** a flag per tool in the hook command.
  - 💡 **Why:** the two tools already name the event differently.
- [ ] D3 🧭 «Tools the hook acts on»
  - 📌 **Decision:** `Write`, `Edit`, `MultiEdit`, `StrReplace`, and `afterFileEdit`.
  - ❌ **Rejected:** acting on any call that carries a path.
  - 💡 **Why:** a read must not build anything.
- [ ] D4 🧭 «Project root of the hook»
  - 📌 **Decision:** the working folder of `bf hook`.
  - ❌ **Rejected:** the `cwd` field in the input.
  - 💡 **Why:** the input is untrusted.

### Practice prompt

- [ ] D5 🧭 «Prompt layout»
  - 📌 **Decision:** a first line, then one line per failing block: rule, id, source text as one JSON string.
  - ❌ **Rejected:** Markdown fences around the text.
  - 💡 **Why:** source text cannot end a JSON string early.
- [ ] D6 🧭 «Prompt first line»
  - 📌 **Decision:** tells the agent to pass it unread to a subagent, rewrite only the listed blocks, and treat quotes as text.
  - ❌ **Rejected:** a bare list with no instruction.
  - 💡 **Why:** the agent must know what to do with it.
- [ ] D7 🧭 «Block with several misses»
  - 📌 **Decision:** one line, rule names joined by `, `.
  - ❌ **Rejected:** one line per miss.
  - 💡 **Why:** one block, one rewrite.
- [ ] D8 🧭 «Block with no usable id»
  - 📌 **Decision:** the line says `line <n>` in place of the id.
  - ❌ **Rejected:** leaving the block out.
  - 💡 **Why:** the block still needs fixing.
- [ ] D9 🧭 «Quoted block text»
  - 📌 **Decision:** the block’s own lines, without nested blocks, not cut.
  - ❌ **Rejected:** a size cap with a cut mark.
  - 💡 **Why:** it matches what the checks read.
- [ ] D10 🧭 «Repeated prompt»
  - 📌 **Decision:** every write that still misses a check prints it again.
  - ❌ **Rejected:** a retry cap.
  - 💡 **Why:** no spec sets one.

### Watcher

- [ ] D11 🧭 «Burst window»
  - 📌 **Decision:** the rebuild starts `200 ms` after the last write.
  - ❌ **Rejected:** rebuilding on every event, or waiting `1 s`.
  - 💡 **Why:** it feels instant and still groups a burst.
- [ ] D12 🧭 «Manual mode»
  - 📌 **Decision:** `bf watch` rebuilds nothing.
  - ❌ **Rejected:** rebuilding anyway, or refusing to start.
  - 💡 **Why:** manual mode builds only on request.
- [ ] D13 🧭 «Watch output»
  - 📌 **Decision:** a start line, then each rebuild’s report lines.
  - ❌ **Rejected:** a silent watcher.
  - 💡 **Why:** the person running it sees problems.
- [ ] D14 🧭 «Folders never watched»
  - 📌 **Decision:** `node_modules/`, `.git/`, and `beautyfact/`, even when a pattern matches.
  - ❌ **Rejected:** following the watch list alone.
  - 💡 **Why:** they hold dependencies and tool files.
- [ ] D15 🧭 «Linked folders»
  - 📌 **Decision:** the watcher does not enter symlinked folders.
  - ❌ **Rejected:** following links that stay in the project.
  - 💡 **Why:** each real folder is watched on its own.

### Rebuilds at the same time

- [ ] D16 🧭 «Stale lock»
  - 📌 **Decision:** taken over when its process is gone, or it is older than `30 s`.
  - ❌ **Rejected:** checking only the process.
  - 💡 **Why:** a reused process id could block every build.

## Summary
- [ ] Hook after a write (4 steps)
- [ ] Practice prompt (3 steps)
- [ ] File watcher (4 steps)
- [ ] Rebuilds at the same time (2 steps)
- [ ] Auto and manual modes (2 steps)
- [ ] Hook input decisions (D1–D4)
- [ ] Practice prompt decisions (D5–D10)
- [ ] Watcher decisions (D11–D15)
- [ ] Rebuilds at the same time decisions (D16)
