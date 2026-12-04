#!/usr/bin/env bash
# A9: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  start_watch
  show 'printf "## Session timeout\n<!-- bf:sec x8r5 -->\n" > beautyfact/notes.md; sleep 2'
  stop_watch
  show 'find beautyfact -name "notes*"'
  check "no page was written for it" '[ ! -e beautyfact/docs/beautyfact ]'
  check "only the source itself is there" '[ "$(find beautyfact -name "notes*")" = "beautyfact/notes.md" ]'
}

run_step "$HERE"
