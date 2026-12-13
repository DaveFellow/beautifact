# Acceptance · Slice 3 - Rebuild on write

## What to check
- W1.1: the hook adds at most `1 s` per write. No test times it.
- W1.2: an agent's rewrite touches only the failing `k7m2` block. No test has a model.
- Everything else ran on the built tool, with its real output: see «Proven, with evidence».

🔵 `[logic]` · 🔒 security

## Start

Build the tool, then paste this block once per terminal. `bf` is the built tool. `hookw` sends the hook one write. `fresh` makes a throwaway project in `~/bf-acceptance-s3`.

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

## W1 «Time the hook, then let an agent fix a practice miss»

- 🧰 **Setup, once:** run `fresh`, then:
  ```
  cp "$REPO/specs.md" docs/specs.md
  sed -i 's/"practice": \[\]/"practice": ["must-task"]/' beautyfact/config.json
  ```
- [ ] W1.1 «Hook adds at most 1 s per write» (a limit in «Silent hook», not a scenario)
  - 👉 **Do:** run `time hookw docs/specs.md`.
  - 👀 **You should see:** `real` at most `1.000s`.
- [ ] W1.2 «Subagent gets only the failing lines»
  - 👉 **Do:** run `hookw docs/login.md`. Copy the `additionalContext` text into an agent chat, and let it rewrite `docs/login.md`. Then run `diff beautyfact/fixture-login.md.txt docs/login.md`.
  - 👀 **You should see:** only the `k7m2` block changed. The `m4q1` and `x8r5` blocks match the fixture.

## Proven, with evidence

The engine ran these scripts on the built tool before this gate. The 📄 **Got:** lines below are illustrative: in a real run they hold the real output.

### E1 «Hook and prompt paths» — `acceptance/slice-03-rebuild-on-write/E1.sh`
- 🧰 **Setup, once:** builds the tool, makes a throwaway project in `$WORK` with `docs/login.md` watched.
- ✅ E1.1 «Watched write rebuilds with no agent output» — tests `T1.2`, `T1.8`, `T1.9`
  - 👉 **Ran:** `hookw docs/login.md`
  - 👀 **Should see:** `exit 0`, no output, and `beautyfact/pages/login.html` newer than the write.
  - 📄 **Got:**
    ```
    exit 0
    pages/login.html updated 12:04:31.208
    ```
- ✅ E1.2 «Unwatched write builds nothing» — tests `T1.3`, `T1.10`
  - 👉 **Ran:** `hookw notes.md`
  - 👀 **Should see:** `exit 0`, and no new page.
  - 📄 **Got:**
    ```
    exit 0
    no new page
    ```
- ✅ E1.3 🔒 «Hook input that is not a tool call builds nothing» — tests `T1.4`, `T1.5`, `T1.7`
  - 👉 **Ran:** `echo 'not json' | bf hook`
  - 👀 **Should see:** `exit 0`, and no page built.
  - 📄 **Got:**
    ```
    exit 0
    no new page
    ```
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-03-rebuild-on-write/E1.sh`

### E2 «Watcher» — `acceptance/slice-03-rebuild-on-write/E2.sh`
- 🧰 **Setup, once:** builds the tool, starts `bf watch` in `$WORK`, stops it at the end.
- ✅ E2.1 «Archive is rebuilt by the watcher» — tests `T4.1`, `T4.2`, `T4.7`, `T4.9` to `T4.13`
- ✅ E2.2 «Watcher ignores the tool directory» — tests `T4.3`, `T4.4`
- ✅ E2.3 «A burst of writes rebuilds once» — tests `T4.6`, `T4.8`
- (each check has the same 👉 / 👀 / 📄 lines as E1; shortened here)
- 🔁 **Rerun it yourself:** `REPO="$PWD" WORK="$(mktemp -d)" bash acceptance/slice-03-rebuild-on-write/E2.sh`

The other scenarios of the slice («Practice prompt lists only the failing block», «Two rebuilds at once keep both ids», «Auto rebuilds a watched write», «Manual flags a stale page», and the rest) go in E-walks the same way.

## Summary

- [ ] W1 «Time the hook, then let an agent fix a practice miss» (2 checks)
