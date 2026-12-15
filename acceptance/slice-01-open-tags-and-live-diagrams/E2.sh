#!/usr/bin/env bash
# E2: config tags drive the page. Writes only inside $WORK.
set -u

BIN="$REPO/dist/bin.js"
if [ ! -f "$BIN" ]; then
  echo "FAIL E2: $BIN is missing, run the start command first"
  exit 1
fi

bf() { node "$BIN" "$@"; }

cur=""
why=""
start() { cur=$1; why=""; echo "=== $1"; }
note() { why="${why:+$why; }$*"; }
report() { if [ -z "$why" ]; then echo "PASS $cur"; else echo "FAIL $cur: $why"; fi; }

# Sets one type in beautifact/config.json. Arguments: type name, JSON patch.
set_type() {
  node -e 'const fs=require("fs");const f="beautifact/config.json";const c=JSON.parse(fs.readFileSync(f,"utf8"));const t=process.argv[1];c.types[t]=Object.assign({},c.types[t],JSON.parse(process.argv[2]));fs.writeFileSync(f,JSON.stringify(c,null,2)+"\n");' "$1" "$2" || note "could not change type $1"
}

# Makes an empty project in $WORK/<name> with the default config.
new_project() {
  cd "$WORK" || exit 1
  mkdir -p "$1/docs" && cd "$1" || exit 1
  bf init --framework none --mode manual --yes > /dev/null 2>&1
}

# Builds one file. Output: $WORK/out.txt; out and build log together: $WORK/all.txt.
build() {
  rm -f beautifact/build.log
  bf build "$1" > "$WORK/out.txt" 2>&1
  BUILD_CODE=$?
  cat "$WORK/out.txt" beautifact/build.log > "$WORK/all.txt" 2>/dev/null
}

html() { cat beautifact/docs/docs/login.html 2>/dev/null; }

start E2.1
new_project e2-1
set_type req '{"tag":"My Card","class":["card"]}'
cat > docs/login.md <<'EOF'
### Requirement: Login lockout
<!-- bf:req k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ -f beautifact/docs/docs/login.html ] || note "no page was written"
grep -q 'config.json' "$WORK/all.txt" || note "no report names config.json"
html | grep -Eq '<div[^>]*id="k7m2"' || note "k7m2 is not a plain div"
report

start E2.2
new_project e2-2
set_type sec '{"tag":"script"}'
cat > docs/login.md <<'EOF'
## Login
<!-- bf:sec m4q1 -->
Users sign in with email.
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -Eq '<script[^>]*id="m4q1"' || note "m4q1 is not a script element"
grep -q 'config.json' "$WORK/all.txt" && note "a report names config.json"
report

start E2.3
new_project e2-3
set_type req '{"tag":"md-outlined-card","class":["card"],"mods":["wide","warn"]}'
cat > docs/login.md <<'EOF'
### Requirement: Login lockout
<!-- bf:req.wide.purple k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
tag_line="$(html | grep -E '<md-outlined-card[^>]*id="k7m2"')"
[ -n "$tag_line" ] || note "k7m2 is not an md-outlined-card element"
cls="$(printf '%s' "$tag_line" | grep -o 'class="[^"]*"' | sed 's/class="//; s/"$//')"
case " $cls " in *" card "*) ;; *) note "no card class, got \"$cls\"" ;; esac
case " $cls " in *" wide "*) ;; *) note "no wide class, got \"$cls\"" ;; esac
case " $cls " in *" purple "*) note "the purple class is on the element" ;; esac
report
