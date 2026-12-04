#!/usr/bin/env bash
# A1: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'out="$(hookw docs/login.md)"; code=$?; echo "output: [$out] exit $code"'
  show 'ls beautyfact/docs/docs'
  check "the hook prints nothing and exits 0" '[ -z "$out" ] && [ $code -eq 0 ]'
  check "the page exists" '[ -f $PAGE ]'
  check "the source bytes are unchanged" 'cmp docs/login.md "$WORKDIR/fixture-login.md"'
}

run_step "$HERE"
