#!/usr/bin/env bash
# E2: feature export. Writes only inside $WORK.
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

# Makes an empty project in $WORK/<name> with the default config.
new_project() {
  cd "$WORK" || exit 1
  mkdir -p "$1/docs" && cd "$1" || exit 1
  bf init --framework none --mode manual --yes > /dev/null 2>&1
}

# Runs export. Output: $WORK/out.txt. Exit code: EXIT.
export_run() {
  bf export --feature "$1" > "$WORK/out.txt" 2>&1
  EXIT=$?
}

# The Scenario and step lines of a feature file, trimmed, in file order.
lines_feature() {
  sed 's/^[[:space:]]*//; s/[[:space:]]*$//' "$1" | grep -E '^(Scenario:|Given |When |Then |And |But )'
}

start E2.1
new_project e2-1
cat > docs/login.md <<'EOF'
#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **When** the user fails once more
- **Then** login is blocked

#### Scenario: Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
- **When** 15 min pass
- **Then** login is allowed
EOF
export_run docs/login.md
[ "$EXIT" -eq 0 ] || note "export exited $EXIT"
cat > "$WORK/e2-1.expected" <<'EOF'
Scenario: Fifth failure
Given 4 failed attempts
When the user fails once more
Then login is blocked
Scenario: Lock expires
Given the account is locked
When 15 min pass
Then login is allowed
EOF
got="$(lines_feature beautifact/features/docs-login.feature)"
[ "$got" = "$(cat "$WORK/e2-1.expected")" ] || note "feature lines were: $(echo "$got" | paste -sd'|' -)"
report

start E2.2
new_project e2-2
mkdir -p openspec/changes/001-demo/specs/auth
cat > openspec/changes/001-demo/specs/auth/spec.md <<'EOF'
#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **Then** login is blocked
EOF
export_run openspec/changes/001-demo/specs/auth/spec.md
[ "$EXIT" -eq 0 ] || note "export exited $EXIT"
[ -f beautifact/features/openspec-changes-001-demo-specs-auth-spec.feature ] || note "the feature file name is wrong"
[ "$(ls -1 beautifact/features 2>/dev/null | wc -l | tr -d ' ')" = 1 ] || note "the features folder does not hold exactly one file"
report

start E2.3
new_project e2-3
mkdir -p docs/a
cat > docs/a-b.md <<'EOF'
#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **Then** login is blocked
EOF
cat > docs/a/b.md <<'EOF'
#### Scenario: Lock expires
<!-- bf:ac r6v1 -->
- **Given** the account is locked
EOF
export_run docs/a-b.md
[ "$EXIT" -eq 0 ] || note "first export exited $EXIT"
first="$(cksum < beautifact/features/docs-a-b.feature)"
export_run docs/a/b.md
[ "$EXIT" -eq 0 ] || note "second export exited $EXIT"
[ "$(cksum < beautifact/features/docs-a-b.feature)" = "$first" ] || note "the first feature file changed"
feature="$(cat beautifact/features/docs-a-b.feature)"
case "$feature" in *"Fifth failure"*) ;; *) note "the file lost Fifth failure" ;; esac
case "$feature" in *"Lock expires"*) note "the file gained Lock expires" ;; esac
[ "$(wc -l < "$WORK/out.txt" | tr -d ' ')" = 1 ] || note "the second export did not print exactly one line"
grep -q 'docs/a-b.md' "$WORK/out.txt" && grep -q 'docs/a/b.md' "$WORK/out.txt" || note "the line does not name both sources"
report

start E2.4
new_project e2-4
cat > docs/login.md <<'EOF'
#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Given** 4 failed attempts
- **Then** login is blocked
EOF
export_run docs/login.md
[ "$EXIT" -eq 0 ] || note "export exited $EXIT"
want="$(printf '%s\n' 'Scenario: Fifth failure' 'Given 4 failed attempts' 'Then login is blocked')"
got="$(lines_feature beautifact/features/docs-login.feature)"
[ "$got" = "$want" ] || note "feature lines were: $(echo "$got" | paste -sd'|' -)"
report

start E2.5
new_project e2-5
printf '%s\n' '#### Scenario: Fifth failure' '<!-- bf:ac p9w3 -->' '' 'The lockout rule is still open.' > docs/login.md
export_run docs/login.md
[ "$EXIT" -eq 0 ] || note "export exited $EXIT"
lines_feature beautifact/features/docs-login.feature | grep -qx 'Scenario: Fifth failure' || note "the Scenario line is missing"
[ -z "$(lines_feature beautifact/features/docs-login.feature | grep -E '^(Given|When|Then|And|But) ')" ] || note "a step line was written"
report

start E2.6
new_project e2-6
cat > docs/login.md <<'EOF'
#### Scenario: Fifth failure
<!-- bf:ac p9w3 -->
- **Then** login is blocked
- **When** the user fails once more
- **And** a timer is shown
EOF
export_run docs/login.md
[ "$EXIT" -eq 0 ] || note "export exited $EXIT"
want="$(printf '%s\n' 'Then login is blocked' 'When the user fails once more' 'And a timer is shown')"
got="$(lines_feature beautifact/features/docs-login.feature | grep -v '^Scenario:')"
[ "$got" = "$want" ] || note "step lines were: $(echo "$got" | paste -sd'|' -)"
report
