#!/usr/bin/env bash
# E1: fields on the page, and lint around them. Writes only inside $WORK.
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

# Makes an empty project in $WORK/<name> with the default config.
new_project() {
  cd "$WORK" || exit 1
  mkdir -p "$1/docs" && cd "$1" || exit 1
  bf init --framework none --mode manual --yes > /dev/null 2>&1
}

# Writes docs/login.md: the Fifth failure heading, its hint, then the given lines.
login() {
  { printf '#### Scenario: Fifth failure\n<!-- bf:ac p9w3 -->\n'; printf '%s\n' "$@"; } > docs/login.md
}

# Builds one file. Output: $WORK/out.txt; out and build log together: $WORK/all.txt.
build() {
  rm -f beautifact/build.log
  bf build "$1" > "$WORK/out.txt" 2>&1
  BUILD_CODE=$?
  cat "$WORK/out.txt" beautifact/build.log > "$WORK/all.txt" 2>/dev/null
}

html() { cat beautifact/docs/docs/login.html 2>/dev/null; }

# The data-field values of the page, in order, space separated.
fields() {
  html | grep -o 'data-field="[a-z]*"' | sed 's/data-field="//; s/"$//' | tr '\n' ' ' | sed 's/ $//'
}

# True when the texts appear on the page in the given order.
in_order() {
  local args=() want="" p
  for p in "$@"; do
    args+=(-e "$p")
    want="${want:+$want|}$p"
  done
  GOT_ORDER="$(html | grep -o -F "${args[@]}" | paste -sd'|' -)"
  [ "$GOT_ORDER" = "$want" ]
}

# True when the build report has no line for this block id and no shape code.
shape_ok() { ! grep -q -e "$1" -e missing-when -e missing-then "$WORK/all.txt"; }

start E1.1
new_project e1-1
login '- **Given** 4 failed attempts' '- **When** the user fails once more' '- **Then** login is blocked' '- **Then** a timer is shown' '- **But** the counter is not reset'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "given when then then but" ] || note "fields were \"$(fields)\""
shape_ok p9w3 || note "a shape report was written"
report

start E1.2
new_project e1-2
login '- **Given** 4 failed attempts'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "given" ] || note "fields were \"$(fields)\""
html | grep -q -F '4 failed attempts' || note "the given text is missing"
shape_ok p9w3 || note "a shape report was written"
report

start E1.3
new_project e1-3
login '- **Given** 4 failed attempts' '- **Then** login is blocked'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "given then" ] || note "fields were \"$(fields)\""
in_order '4 failed attempts' 'login is blocked' || note "texts were \"$GOT_ORDER\""
shape_ok p9w3 || note "a shape report was written"
report

start E1.4
new_project e1-4
login '- **Given** 4 failed attempts' '- **When** the user fails once more'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "given when" ] || note "fields were \"$(fields)\""
in_order '4 failed attempts' 'the user fails once more' || note "texts were \"$GOT_ORDER\""
shape_ok p9w3 || note "a shape report was written"
report

start E1.5
new_project e1-5
login '- **Given** 4 failed attempts' '- **When** the user fails once more' '- **When** the user waits 1 min' '- **Then** login is blocked'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "given when when then" ] || note "fields were \"$(fields)\""
in_order '4 failed attempts' 'the user fails once more' 'the user waits 1 min' 'login is blocked' || note "texts were \"$GOT_ORDER\""
shape_ok p9w3 || note "a shape report was written"
report

start E1.6
new_project e1-6
login '- **Then** login is blocked' '- **When** the user fails once more' '- **And** a timer is shown'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "then when and" ] || note "fields were \"$(fields)\""
in_order 'login is blocked' 'the user fails once more' 'a timer is shown' || note "texts were \"$GOT_ORDER\""
shape_ok p9w3 || note "a shape report was written"
report

start E1.7
new_project e1-7
login '- **And** 4 failed attempts' '- **When** the user fails once more' '- **Then** login is blocked'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "and when then" ] || note "fields were \"$(fields)\""
in_order '4 failed attempts' 'the user fails once more' 'login is blocked' || note "texts were \"$GOT_ORDER\""
shape_ok p9w3 || note "a shape report was written"
report

start E1.8
new_project e1-8
login '- **But** the counter is not reset' '- **When** the user fails once more' '- **Then** login is blocked'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "but when then" ] || note "fields were \"$(fields)\""
in_order 'the counter is not reset' 'the user fails once more' 'login is blocked' || note "texts were \"$GOT_ORDER\""
shape_ok p9w3 || note "a shape report was written"
report

start E1.9
new_project e1-9
printf '%s\n' '#### Scenario: Fifth failure' '<!-- bf:ac p9w3 -->' '' 'The lockout rule is still open.' > docs/login.md
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -q -F 'id="p9w3"' || note "no element with id p9w3"
html | grep -q -F 'The lockout rule is still open.' || note "the paragraph is missing"
shape_ok p9w3 || note "a shape report was written"
report

start E1.10
new_project e1-10
node -e 'const fs=require("fs");const f="beautifact/config.json";const c=JSON.parse(fs.readFileSync(f,"utf8"));c.types.check={tag:"section",fields:["given","when","then","and","but"]};fs.writeFileSync(f,JSON.stringify(c,null,2)+"\n");' || note "could not add the check type"
printf '%s\n' '#### Check: Fifth failure' '<!-- bf:check c3v7 -->' '- **Given** 4 failed attempts' '- **Then** login is blocked' > docs/login.md
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(fields)" = "given then" ] || note "fields were \"$(fields)\""
in_order '4 failed attempts' 'login is blocked' || note "texts were \"$GOT_ORDER\""
shape_ok c3v7 || note "a shape report was written"
report

start E1.11
new_project e1-11
login '- **Given** <img src=x onerror="globalThis.bfRan = 1">' '- **Then** login is blocked'
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep -q -F '&lt;img src=x' || note "the given text is not shown as text"
html | grep -q '<img' && note "an img element is on the page"
html | grep -Eq '<[^>]* on[a-z]*=' && note "an on-attribute is on the page"
shape_ok p9w3 || note "a shape report was written"
report

start E1.12
new_project e1-12
login '- **Given** 4 failed attempts' '- **Then** login is blocked'
printf '\n## Notes\n\nOpen items\n' >> docs/login.md
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ "$(grep -c 'missing-hint' "$WORK/out.txt")" = 1 ] || note "missing-hint lines: $(grep -c 'missing-hint' "$WORK/out.txt")"
grep 'missing-hint' "$WORK/out.txt" | grep -q 'Notes' || note "the missing-hint line does not name Notes"
grep -q -e p9w3 -e missing-when -e missing-then "$WORK/out.txt" && note "shape text is in the output"
report

start E1.13
new_project e1-13
cat > docs/login.md <<'EOF'
#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **Then** login is blocked

#### Scenario: Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass

#### Scenario: Retry
<!-- bf:ac k2d4 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **When** the user waits 1 min
- **Then** login is blocked
EOF
before="$(cksum < docs/login.md)"
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
[ -f beautifact/docs/docs/login.html ] || note "no page was written"
grep -q -e p9w3 -e r6v1 -e k2d4 -e missing-when -e missing-then "$WORK/all.txt" && note "a shape report was written"
[ "$(cksum < docs/login.md)" = "$before" ] || note "the source changed"
report

start E1.14
new_project e1-14
cat > docs/login.md <<'EOF'
### Requirement: Login lockout
<!-- bf:req.wde k7m2 -->
WHEN 5 failed attempts THE SYSTEM SHALL lock for 15 min

#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **Then** login is blocked
EOF
build docs/login.md
[ "$BUILD_CODE" -eq 0 ] || note "build exited $BUILD_CODE"
html | grep 'k7m2' | grep -q 'wide' || note "k7m2 does not have the class wide"
[ "$(grep -c 'fixed:' "$WORK/out.txt")" = 1 ] || note "fixed lines: $(grep -c 'fixed:' "$WORK/out.txt")"
fixed_line="$(grep 'fixed:' "$WORK/out.txt")"
case "$fixed_line" in *wde*wide*) ;; *) note "the fixed line does not name wde and wide" ;; esac
grep -q 'req.wde' docs/login.md || note "the source lost .wde"
grep -q -e p9w3 -e missing-when -e missing-then "$WORK/out.txt" && note "shape text is in the output"
report

start E1.15
new_project e1-15
cat > docs/login.md <<'EOF'
#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more

<!-- bf:sec z5c2 -->
EOF
before="$(cksum < docs/login.md)"
build docs/login.md
[ "$(grep -c 'z5c2' "$WORK/out.txt")" = 1 ] || note "z5c2 lines: $(grep -c 'z5c2' "$WORK/out.txt")"
grep 'z5c2' "$WORK/out.txt" | grep -q 'dangling' || note "the z5c2 line does not say dangling"
[ "$(cksum < docs/login.md)" = "$before" ] || note "the source changed"
grep -q -e p9w3 -e missing-when -e missing-then "$WORK/out.txt" && note "shape text is in the output"
report
