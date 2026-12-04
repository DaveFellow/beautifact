#!/usr/bin/env bash
# A5: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show "sed -i 's/\"practice\": \[\]/\"practice\": [\"must-task\"]/' beautyfact/config.json"
  show 'out="$(hookw docs/login.md)"; echo "$out"'
  prompt="$(printf '%s' "$out" | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0,"utf8")).hookSpecificOutput.additionalContext)')"
  echo "--- prompt"; echo "$prompt"
  check "it names the file" 'grep -qF docs/login.md <<<"$prompt"'
  check "exactly one block line" '[ "$(wc -l <<<"$prompt")" -eq 2 ]'
  check "the block line is must-task k7m2" 'grep -q "^must-task k7m2 " <<<"$prompt"'
  check "x8r5 and Session timeout are not named" '! grep -qE "x8r5|Session timeout" <<<"$prompt"'
  check "the page exists" '[ -f $PAGE ]'
}

run_step "$HERE"
