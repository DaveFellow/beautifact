#!/usr/bin/env bash
# A3: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  i=0
  for input in '' 'not json' '{"tool_name":"Write"' '{"hello":1}' "$(call Read docs/login.md)"; do
    i=$((i+1)); echo "input $i: [$input]"
    out="$(printf '%s' "$input" | bf hook)"; code=$?
    echo "output: [$out] exit $code"
    check "input $i prints nothing and exits 0" '[ -z "$out" ] && [ $code -eq 0 ]'
  done
  check "no page was written" '[ ! -d beautyfact/docs ]'
}

run_step "$HERE"
