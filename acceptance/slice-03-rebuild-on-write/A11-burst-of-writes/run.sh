#!/usr/bin/env bash
# A11: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'bf build docs/login.md'
  start_watch
  show 'for v in 1 2 3 4 5; do sed -i -E "s/[0-9]+ min/$v min/" docs/login.md; sleep 0.02; done; sleep 2'
  stop_watch
  show 'ls beautyfact/history/docs/login.md/'
  check "the page shows 5 min" '[ "$(grep -c "5 min" $PAGE)" -eq 2 ]'
  check "the page shows none of 1 to 4 min" '! grep -qE "[1-4] min" $PAGE'
  check "history holds only v0001 and v0002" '[ "$(cd beautyfact/history/docs/login.md && echo *.md)" = "v0001.md v0002.md" ]'
  check "v0002 holds the 5 min source" 'grep -q "5 min" beautyfact/history/docs/login.md/v0002.md'
}

run_step "$HERE"
