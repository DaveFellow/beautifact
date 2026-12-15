#!/usr/bin/env bash
set -u

BF=(node "$REPO/dist/bin.js")
PAGE="$WORK/beautifact/docs/docs/login.html"

cd "$WORK" || { echo "FAIL E2: cannot enter WORK"; exit 1; }

# Writes docs/login.md from stdin, creates the config with bf init, then builds it.
# bf build refuses to run without beautifact/config.json, so init must run first.
build() {
  rm -rf beautifact
  mkdir -p docs
  cat > docs/login.md
  "${BF[@]}" init --framework none --mode manual --yes > init.log 2>&1
  BUILD_CODE=$?
  if [ "$BUILD_CODE" -eq 0 ]; then
    # The plan config gives the sec type the class area, which init does not set.
    node -e 'const fs=require("fs");const f="beautifact/config.json";const c=JSON.parse(fs.readFileSync(f,"utf8"));c.types.sec=Object.assign({},c.types.sec,{class:["area"]});fs.writeFileSync(f,JSON.stringify(c,null,2)+"\n");' || BUILD_CODE=1
  fi
  if [ "$BUILD_CODE" -eq 0 ]; then
    "${BF[@]}" build docs/login.md > build.log 2>&1
    BUILD_CODE=$?
  fi
}

echo "=== E2.1"
build <<'EOF'
<!-- bf:diagram d3k8 -->
<svg-chart onclick="go()"></svg-chart>
EOF
if [ "$BUILD_CODE" -eq 0 ] \
  && grep -qF '&lt;svg-chart' "$PAGE" 2>/dev/null \
  && ! grep -qF '<svg-chart' "$PAGE" 2>/dev/null; then
  echo "PASS E2.1"
else
  echo "FAIL E2.1: build exit $BUILD_CODE, or svg-chart is live or missing as text"
fi

echo "=== E2.2"
build <<'EOF'
<!-- bf:diagram d3k8 -->
<svg onclick="go()">

<!-- bf:sec x8r5 -->
Users sign in with email.
EOF
if [ "$BUILD_CODE" -eq 0 ] \
  && grep -qF '&lt;svg onclick' "$PAGE" 2>/dev/null \
  && ! grep -qF '<svg onclick' "$PAGE" 2>/dev/null \
  && grep -qF 'Users sign in with email.' "$PAGE" 2>/dev/null; then
  echo "PASS E2.2"
else
  echo "FAIL E2.2: build exit $BUILD_CODE, or the unclosed SVG is live or the paragraph is missing"
fi

echo "=== E2.3"
build <<'EOF'
<!-- bf:diagram d3k8 -->
<svg onclick="go()">
<!-- bf:sec x8r5 -->
Users sign in with email.
EOF
if [ "$BUILD_CODE" -eq 0 ] \
  && grep -qF 'class="area"' "$PAGE" 2>/dev/null \
  && grep -qF 'Users sign in with email.' "$PAGE" 2>/dev/null \
  && ! grep -qF '<svg onclick' "$PAGE" 2>/dev/null \
  && ! grep -qF 'bf:sec' "$PAGE" 2>/dev/null; then
  echo "PASS E2.3"
else
  echo "FAIL E2.3: build exit $BUILD_CODE, or the hint after the unclosed SVG did not start its own section"
fi

echo "=== E2.4"
build <<'EOF'
## Login
<!-- bf:sec m4q1 -->

<div>
~~~
<!-- bf:sec x8r5 -->
Users sign in with email.
~~~
</div>
EOF
AREA_COUNT=$(grep -o 'class="area"' "$PAGE" 2>/dev/null | wc -l)
if [ "$BUILD_CODE" -eq 0 ] \
  && grep -qF '&lt;!-- bf:sec x8r5' "$PAGE" 2>/dev/null \
  && grep -qF 'Users sign in with email.' "$PAGE" 2>/dev/null \
  && [ "$AREA_COUNT" -eq 1 ]; then
  echo "PASS E2.4"
else
  echo "FAIL E2.4: build exit $BUILD_CODE, or the hint in the fence did not stay text (area count $AREA_COUNT)"
fi
