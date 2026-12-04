#!/usr/bin/env bash
# A8: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'bf build docs/login.md'
  start_watch
  show "sed -i 's/15 min/30 min/' docs/login.md; sleep 2"
  stop_watch
  check "the start line is printed" 'grep -qF "watching for writes, press Ctrl+C to stop" "$WORKDIR/watch.out"'
  check "the page has 30 min on 2 lines" '[ "$(grep -c "30 min" $PAGE)" -eq 2 ]'
  check "the page has no 15 min" '! grep -q "15 min" $PAGE'
}

run_step "$HERE"
