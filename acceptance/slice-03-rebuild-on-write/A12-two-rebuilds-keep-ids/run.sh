#!/usr/bin/env bash
# A12: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'for n in 1 2 3 4 5 6 7 8; do printf "### Requirement: Rule %s\n<!-- bf:req -->\n" "$n" > docs/f$n.md; done'
  pids=""; for n in 1 2 3 4 5 6 7 8; do bf identify docs/f$n.md & pids="$pids $!"; done
  codes=""; for p in $pids; do wait $p; codes="$codes$?"; done
  echo "exit codes: $codes"
  show 'grep -h "bf:req" docs/f*.md'
  show 'cat beautyfact/ids.json'
  ids="$(sed -n "s/<!-- bf:req \([a-z0-9]*\) -->/\1/p" docs/f*.md)"
  check "all eight commands exit 0" '[ "$codes" = "00000000" ]'
  check "eight different ids" '[ "$(sort -u <<<"$ids" | wc -l)" -eq 8 ]'
  check "ids.json lists all eight" 'for id in $ids; do grep -q "\"$id\"" beautyfact/ids.json || exit 1; done'
}

run_step "$HERE"
