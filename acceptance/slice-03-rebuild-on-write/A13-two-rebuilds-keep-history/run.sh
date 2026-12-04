#!/usr/bin/env bash
# A13: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show 'bf build docs/login.md'
  show "sed -i 's/15 min/20 min/' docs/login.md && bf build docs/login.md"
  show "sed -i 's/20 min/30 min/' docs/login.md"
  bf build docs/login.md & a=$!; bf build docs/login.md & b=$!
  wait $a; ca=$?; wait $b; cb=$?; echo "two builds at once: exit $ca and $cb"
  show 'ls beautyfact/history/docs/login.md/'
  show 'grep -H "min" beautyfact/history/docs/login.md/v000?.md'
  check "both builds exit 0" '[ $ca -eq 0 ] && [ $cb -eq 0 ]'
  check "history holds v0001 to v0003" '[ "$(cd beautyfact/history/docs/login.md && echo *.md)" = "v0001.md v0002.md v0003.md" ]'
  check "v0001 has 15, v0002 has 20, v0003 has 30" 'cd beautyfact/history/docs/login.md && grep -q "15 min" v0001.md && grep -q "20 min" v0002.md && grep -q "for 30 min" v0003.md'
  cd "$PROJ"
}

run_step "$HERE"
