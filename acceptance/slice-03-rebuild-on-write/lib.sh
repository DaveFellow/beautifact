# Shared helpers for the slice 3 acceptance steps. Sourced by every run.sh.
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORKDIR="$(mktemp -d "${TMPDIR:-/tmp}/bf-s3.XXXXXX")"
PROJ="$WORKDIR/project"
WATCH=""
FAILED=0
PAGE="beautyfact/docs/docs/login.html"

bf() { node "$REPO/dist/bin.js" "$@"; }
call() { printf '{"hook_event_name":"PostToolUse","tool_name":"%s","tool_input":{"file_path":"%s"}}' "$1" "$PROJ/$2"; }
hookw() { call Write "$1" | bf hook; }

fresh() {
  mkdir -p "$PROJ/beautyfact" "$PROJ/docs" && cd "$PROJ" || exit 1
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
  cp docs/login.md "$WORKDIR/fixture-login.md"
}

# The watcher is started as node itself, so that `kill` stops the real process.
start_watch() { node "$REPO/dist/bin.js" watch > "$WORKDIR/watch.out" 2>&1 & WATCH=$!; sleep 1; }
stop_watch() { [ -n "$WATCH" ] && kill "$WATCH" 2>/dev/null; wait "$WATCH" 2>/dev/null; WATCH=""; echo "--- watcher output"; cat "$WORKDIR/watch.out"; }
cleanup() { [ -n "$WATCH" ] && kill "$WATCH" 2>/dev/null; rm -rf "$WORKDIR"; }

# show "<command>": print the command, then run it in this shell.
show() { printf '$ %s\n' "$1"; eval "$1"; }
# check "<what is expected>" "<test command>"
check() {
  if eval "$2" >/dev/null 2>&1; then echo "PASS  $1"; else echo "FAIL  $1"; FAILED=1; fi
}

# run_step <folder of run.sh> : run `steps`, and keep what happened in evidence.txt.
run_step() {
  local dir="$1"
  [ -f "$REPO/dist/bin.js" ] || (cd "$REPO" && npm run build) || exit 1
  trap cleanup EXIT
  {
    echo "# Evidence: $(basename "$dir")"
    echo "date:   $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "commit: $(git -C "$REPO" rev-parse --short HEAD)"
    echo "src:    sha256 $(cat "$REPO"/src/*.ts | sha256sum | cut -c1-16) (all of src/*.ts as run)"
    echo "node:   $(node --version)"
    echo
    fresh
    steps
    echo
    if [ "$FAILED" -eq 0 ]; then echo "RESULT: ${VERDICT:-PASS}"; else echo "RESULT: FAIL"; fi
    trap - EXIT; cleanup
    exit "$FAILED"
  } 2>&1 | sed -u -e "s#$PROJ#\$PROJ#g" -e "s#$WORKDIR#\$WORKDIR#g" -e "s#$REPO#\$REPO#g" | tee "$dir/evidence.txt"
  return "${PIPESTATUS[0]}"
}
