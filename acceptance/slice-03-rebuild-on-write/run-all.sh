#!/usr/bin/env bash
# Builds, runs the test suite, runs every acceptance step, and writes SUMMARY.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
cd "$REPO" || exit 1
npm run build >/dev/null || { echo "build failed"; exit 1; }
tests="$(npx vitest run --reporter=dot 2>&1)"; tests_code=$?
failed=0
{
  echo "# Slice 3 acceptance run"
  echo "date:   $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "commit: $(git rev-parse --short HEAD)"
  echo "src:    sha256 $(cat src/*.ts | sha256sum | cut -c1-16)"
  echo "uncommitted files under src/ and tests/: $(git status --porcelain src tests | wc -l)"
  echo "node:   $(node --version)"
  echo
  echo "## Test suite (exit $tests_code)"
  printf '%s\n' "$tests" | grep -E "Test Files|Tests |Duration|FAIL"
  echo
  echo "## Steps"
} > "$HERE/SUMMARY.txt"
[ "$tests_code" -eq 0 ] || failed=1
for dir in "$HERE"/A*/; do
  dir="${dir%/}"
  "$dir/run.sh" >/dev/null 2>&1 || failed=1
  printf '%-36s %s\n' "$(basename "$dir")" "$(grep '^RESULT:' "$dir/evidence.txt" | tail -1 | cut -c9-)" >> "$HERE/SUMMARY.txt"
done
cat "$HERE/SUMMARY.txt"
exit "$failed"
