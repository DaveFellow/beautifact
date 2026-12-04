#!/usr/bin/env bash
# A6: the model half is done by a person.
#   ./run.sh                 prints the prompt, keeps a project folder, writes evidence.txt
#   ./run.sh check <folder>  after the agent rewrote the file, checks what changed
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

if [ "$1" = "check" ]; then
  other() { node -e 'const t=require("fs").readFileSync(process.argv[1],"utf8");const parts=t.split(/(?=^##)/m);console.log(JSON.stringify([parts.length,...parts.filter(p=>!p.includes("k7m2")).map(p=>p.trim())]))' "$1"; }
  rm -rf "$WORKDIR"; PROJ="$2"; WORKDIR="$(dirname "$2")"; cd "$PROJ" || exit 1
  {
    echo; echo "## Check after the rewrite, $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    diff "$WORKDIR/fixture-login.md" docs/login.md
    check "the file changed" '! cmp -s "$WORKDIR/fixture-login.md" docs/login.md'
    check "every block but k7m2 is the same" '[ "$(other "$WORKDIR/fixture-login.md")" = "$(other docs/login.md)" ]'
    [ "$FAILED" -eq 0 ] && echo "RESULT: PASS" || echo "RESULT: FAIL"
  } 2>&1 | tee -a "$HERE/evidence.txt"
  exit
fi

KEEP="$WORKDIR"
VERDICT="NOT RUN (the rewrite needs a model; only the prompt was produced)"
cleanup() { :; }
steps() {
  show "sed -i 's/\"practice\": \[\]/\"practice\": [\"must-task\"]/' beautyfact/config.json"
  echo "--- give this text to an agent, working in the project folder"
  hookw docs/login.md | node -e 'console.log(JSON.parse(require("fs").readFileSync(0,"utf8")).hookSpecificOutput.additionalContext)'
}
run_step "$HERE"
echo; echo "Project folder: $KEEP/project"
echo "After the rewrite run:  $HERE/run.sh check $KEEP/project"
