# Shared helpers for the slice 2 evidence scripts (E1.sh to E4.sh).
# Sourced, not run. Uses only $REPO (read) and $WORK (write).
set -u
BIN="$REPO/dist/bin.js"
SRC_LOGIN="$WORK/src/login.md"
SRC_LINK="$WORK/src/link.md"
SRC_DIAG="$WORK/src/diagram.md"

# Writes the Markdown sources and the base config the checks use.
# The base config is the specs.md section 7 config, with watch set to docs
# and the sec, steps, and diagram types added.
mk_sources() {
  mkdir -p "$WORK/src"
  printf '## Login\n\n<!-- bf:sec m4q1 -->\nUsers sign in with email.\n' > "$SRC_LOGIN"
  printf '## Login\n\n<!-- bf:sec m4q1 -->\nSee [x](//host/path).\n' > "$SRC_LINK"
  printf '## Login\n\n<!-- bf:diagram d3k8 -->\n<svg viewBox="0 0 10 10"><image href="https://example.com/x.png" width="10" height="10"/></svg>\n' > "$SRC_DIAG"
  cat > "$WORK/base-config.json" <<'EOF'
{
  "framework": "openspec",
  "mode": "auto",
  "practice": ["must-task", "task-done-when", "removed-reason"],
  "watch": ["docs/*.md"],
  "types": {
    "req": {
      "tag": "article",
      "class": ["card"],
      "mods": ["wide", "warn", "must", "should", "could", "wont"],
      "variants": {
        "card": {
          "events": [{ "name": "openModal", "on": "click", "call": "button.open" }],
          "children": { "button": { "tag": "button", "functions": ["open"] } }
        }
      }
    },
    "ac": { "tag": "dl", "fields": ["given", "when", "then", "and", "but"] },
    "sec": { "tag": "section", "class": ["area"] },
    "steps": { "tag": "ol" },
    "diagram": { "tag": "figure" }
  }
}
EOF
}

# build NAME ASSETS TRUSTED [SOURCE]
#   ASSETS and TRUSTED are JSON text, "-" leaves the field as it is,
#   "absent" removes it, and "@file" reads the JSON from a file in $WORK.
#   Writes $WORK/NAME/out.txt (output) and $WORK/NAME/code.txt (exit code).
build() {
  local d="$WORK/$1" src="${4:-$SRC_LOGIN}"
  rm -rf "$d"
  mkdir -p "$d/docs" "$d/beautifact"
  cp "$src" "$d/docs/login.md" || return 1
  cp "$WORK/base-config.json" "$d/beautifact/config.json" || return 1
  node -e '
    const fs = require("fs");
    const [f, a, t] = process.argv.slice(1);
    const val = (s) => (s.startsWith("@") ? fs.readFileSync(s.slice(1), "utf8") : s);
    const c = JSON.parse(fs.readFileSync(f, "utf8"));
    if (a === "absent") delete c.assets; else if (a !== "-") c.assets = JSON.parse(val(a));
    if (t === "absent") delete c.trustedSources; else if (t !== "-") c.trustedSources = JSON.parse(val(t));
    fs.writeFileSync(f, JSON.stringify(c, null, 2));
  ' "$d/beautifact/config.json" "$2" "$3" || return 1
  (cd "$d" && node "$BIN" build docs/login.md) > "$d/out.txt" 2>&1
  echo $? > "$d/code.txt"
}

# Path of the login page in build NAME.
page() { echo "$WORK/$1/beautifact/docs/docs/login.html"; }

# has FILE TEXT: TEXT appears in FILE (exact).
has() { grep -qF -- "$2" "$1"; }

# hasre FILE REGEX: REGEX matches in FILE (extended).
hasre() { grep -qE -- "$2" "$1"; }

# code0 NAME: build NAME exited with code 0.
code0() { [ "$(cat "$WORK/$1/code.txt")" = "0" ]; }

# added BASE NEW: output lines that NEW has and BASE does not.
added() { diff "$WORK/$1/out.txt" "$WORK/$2/out.txt" | grep '^>' || true; }

# same_output BASE NEW: both builds print the same lines.
same_output() { diff -q "$WORK/$1/out.txt" "$WORK/$2/out.txt" > /dev/null; }
