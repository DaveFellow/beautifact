#!/usr/bin/env bash
# E1: live diagrams and escaped text. Writes only inside $WORK.
set -u

BIN="$REPO/dist/bin.js"
if [ ! -f "$BIN" ]; then
  echo "FAIL E1: $BIN is missing, run the start command first"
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

# Makes an empty project in $WORK/<name> with the default config and the diagram tag figure.
new_project() {
  cd "$WORK" || exit 1
  mkdir -p "$1/docs" && cd "$1" || exit 1
  bf init --framework none --mode manual --yes > /dev/null 2>&1
  set_type diagram '{"tag":"figure"}'
}

# Builds one file. Output: $WORK/out.txt; out and build log together: $WORK/all.txt.
build() {
  rm -f beautifact/build.log
  bf build "$1" > "$WORK/out.txt" 2>&1
  BUILD_CODE=$?
  cat "$WORK/out.txt" beautifact/build.log > "$WORK/all.txt" 2>/dev/null
}

html() { cat beautifact/docs/docs/login.html 2>/dev/null; }

start E1.1
new_project e1-1
cat > docs/login.md <<'EOF'
<!-- bf:diagram d3k8 -->
<svg><circle onclick="go()" r="4"/></svg>
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -q -F '<svg><circle onclick="go()" r="4"/></svg>' || note "the SVG is not on the page as written"
report

start E1.2
new_project e1-2
cat > docs/login.md <<'EOF'
<!-- bf:diagram d3k8 -->
```mermaid
graph TD; A-->B
```
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -q -F '<pre class="mermaid">graph TD; A--&gt;B' || note "the mermaid pre does not hold the source text"
html | grep -q -F '<pre class="mermaid"><code' && note "a code element is inside the mermaid pre"
report

start E1.3
new_project e1-3
cat > docs/login.md <<'EOF'
## Login
<!-- bf:sec m4q1 -->
Users sign in with email.

<svg><circle onclick="go()" r="4"/></svg>
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -q -F '&lt;svg&gt;&lt;circle' || note "the SVG is not shown as text"
html | grep -q '<circle' && note "a live circle is on the page"
html | grep -q '<svg' && note "a live svg is on the page"
report

start E1.4
new_project e1-4
cat > docs/login.md <<'EOF'
## Login
<!-- bf:sec m4q1 -->
```html
<script>go()</script>
```
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -q -F '&lt;script&gt;go()&lt;/script&gt;' || note "the code is not shown as escaped text"
html | grep -q -F '<script>go()' && note "a live script from the code is on the page"
report

start E1.5
new_project e1-5
cat > docs/login.md <<'EOF'
<!-- bf:diagram d3k8 -->
<svg-chart onclick="go()"></svg-chart>
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -q -F '&lt;svg-chart' || note "the svg-chart source is not shown as text"
html | grep -q '<svg' && note "a live svg or svg-chart is on the page"
report

start E1.6
new_project e1-6
cat > docs/login.md <<'EOF'
<!-- bf:diagram d3k8 -->
<svg onclick="go()">
  <rect onclick="go()" width="4" height="4"/>
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -q -F '&lt;svg onclick=' || note "the unclosed svg is not shown as text"
html | grep -q '<svg' && note "a live svg is on the page"
html | grep -q '<rect' && note "a live rect is on the page"
report
