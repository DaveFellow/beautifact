#!/usr/bin/env bash
# A10: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'printf "## Outside\n<!-- bf:sec q9z1 -->\n" > "$WORKDIR/outside.md"'
  start_watch
  show 'ln -s "$WORKDIR/outside.md" docs/outside.md; printf "\n" >> docs/outside.md; sleep 2'
  show "sed -i 's/15 min/45 min/' docs/login.md; sleep 2"
  stop_watch
  show 'cat beautyfact/build.log'
  check "no page for the outside file" '[ ! -e beautyfact/docs/docs/outside.html ]'
  check "nothing under beautyfact/ holds q9z1" '! grep -rq q9z1 beautyfact'
  check "one warning names docs/outside.md" '[ "$(grep -c "docs/outside.md" beautyfact/build.log)" -eq 1 ]'
  check "the other write was still rebuilt" 'grep -q "45 min" $PAGE'
}

run_step "$HERE"
