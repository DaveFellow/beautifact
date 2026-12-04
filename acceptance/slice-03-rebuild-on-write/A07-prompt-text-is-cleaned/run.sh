#!/usr/bin/env bash
# A7: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show "sed -i 's/\"practice\": \[\]/\"practice\": [\"must-task\"]/' beautyfact/config.json"
  node -e 'const f="docs/login.md",fs=require("fs");fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace("Login lockout","Login\u001b[31m lockout‮\u{E0041}"))'
  echo "--- heading as written"; grep Requirement docs/login.md | head -1 | cat -v
  out="$(hookw docs/login.md)"; echo "--- hook output"; printf '%s\n' "$out" | cat -v
  check "the quoted heading reads Login lockout" 'grep -qF "Requirement: Login lockout" <<<"$out"'
  check "no escape, bidi, or tag character is left" 'printf "%s" "$out" | node -e '"'"'const o=JSON.parse(require("fs").readFileSync(0,"utf8")).hookSpecificOutput.additionalContext;process.exit(/[\u001b‮\u{E0041}]|\[31m/u.test(o)?1:0)'"'"''
}

run_step "$HERE"
