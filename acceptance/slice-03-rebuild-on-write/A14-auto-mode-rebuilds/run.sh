#!/usr/bin/env bash
# A14: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'bf build docs/login.md'
  show "sed -i 's/15 min/30 min/' docs/login.md"
  show 'out="$(hookw docs/login.md)"; code=$?; echo "output: [$out] exit $code"'
  check "the hook prints nothing and exits 0" '[ -z "$out" ] && [ $code -eq 0 ]'
  check "the page has 30 min on 2 lines" '[ "$(grep -c "30 min" $PAGE)" -eq 2 ]'
}

run_step "$HERE"
