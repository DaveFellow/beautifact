#!/usr/bin/env bash
# A4: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'cp "$REPO/specs.md" docs/specs.md'
  begin=$(date +%s%N); out="$(hookw docs/specs.md)"; code=$?; ms=$(( ($(date +%s%N) - begin) / 1000000 ))
  echo "hook on specs.md took ${ms} ms, exit $code"
  check "the hook built the page for specs.md" '[ -f beautyfact/docs/docs/specs.html ]'
  check "it took at most 1000 ms" '[ $ms -le 1000 ]'
}

run_step "$HERE"
