#!/usr/bin/env bash
# A2: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'mkdir -p notes && printf "## Session timeout\n<!-- bf:sec x8r5 -->\n" > notes/todo.md'
  show 'out="$(hookw notes/todo.md)"; code=$?; echo "output: [$out] exit $code"'
  show 'find beautyfact -type f'
  check "the hook prints nothing and exits 0" '[ -z "$out" ] && [ $code -eq 0 ]'
  check "only config.json is under beautyfact/" '[ "$(find beautyfact -type f)" = "beautyfact/config.json" ]'
}

run_step "$HERE"
