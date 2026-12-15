#!/usr/bin/env bash
set -u

BF=(node "$REPO/dist/bin.js")
PAGE="$WORK/beautifact/docs/docs/login.html"

cd "$WORK" || { echo "FAIL E1: cannot enter WORK"; exit 1; }

# Writes docs/login.md from stdin, creates the config with bf init, then builds it.
# bf build refuses to run without beautifact/config.json, so init must run first.
build() {
  rm -rf beautifact
  mkdir -p docs
  cat > docs/login.md
  "${BF[@]}" init --framework none --mode manual --yes > init.log 2>&1
  BUILD_CODE=$?
  if [ "$BUILD_CODE" -eq 0 ]; then
    "${BF[@]}" build docs/login.md > build.log 2>&1
    BUILD_CODE=$?
  fi
}

echo "=== E1.1"
build <<'EOF'
<!-- bf:diagram d3k8 -->
<svg><circle onclick="go()" r="4"/></svg>
EOF
if [ "$BUILD_CODE" -eq 0 ] && grep -qF '<svg><circle onclick="go()" r="4"/></svg>' "$PAGE" 2>/dev/null; then
  echo "PASS E1.1"
else
  echo "FAIL E1.1: build exit $BUILD_CODE, or the page lacks the live SVG string"
fi

echo "=== E1.2"
build <<'EOF'
<!-- bf:diagram d3k8 -->
```mermaid
graph TD; A-->B
```
EOF
if [ "$BUILD_CODE" -eq 0 ] \
  && grep -qF '<pre class="mermaid">' "$PAGE" 2>/dev/null \
  && grep -qE 'graph TD; A--(&gt;|>)B' "$PAGE" 2>/dev/null \
  && ! grep -qF '<pre class="mermaid"><code' "$PAGE" 2>/dev/null; then
  echo "PASS E1.2"
else
  echo "FAIL E1.2: build exit $BUILD_CODE, or the mermaid pre is missing, holds a code element, or lacks the source"
fi

echo "=== E1.3"
build <<'EOF'
```html
<script>go()</script>
```
EOF
if [ "$BUILD_CODE" -eq 0 ] \
  && grep -qF '&lt;script&gt;go()&lt;/script&gt;' "$PAGE" 2>/dev/null \
  && ! grep -qF '<script>go()' "$PAGE" 2>/dev/null; then
  echo "PASS E1.3"
else
  echo "FAIL E1.3: build exit $BUILD_CODE, or the script text is missing or live"
fi

echo "=== E1.4"
build <<'EOF'
Users sign in with email.

<svg><circle onclick="go()" r="4"/></svg>
EOF
if [ "$BUILD_CODE" -eq 0 ] \
  && grep -qF '&lt;svg' "$PAGE" 2>/dev/null \
  && ! grep -qF '<circle' "$PAGE" 2>/dev/null; then
  echo "PASS E1.4"
else
  echo "FAIL E1.4: build exit $BUILD_CODE, or the SVG outside a diagram is live or missing as text"
fi
