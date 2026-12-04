#!/usr/bin/env bash
# A15: see README.md. Runs the step in a throwaway folder and writes evidence.txt.
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/../lib.sh"

steps() {
  show "sed -i 's/\"mode\": \"auto\"/\"mode\": \"manual\"/' beautyfact/config.json"
  show 'bf build docs/login.md'
  before="$(find beautyfact/docs beautyfact/history -type f -exec sha256sum {} + | sort)"
  show "sed -i 's/15 min/30 min/' docs/login.md"
  show 'out="$(hookw docs/login.md)"; code=$?; echo "output: [$out] exit $code"'
  show 'status="$(bf status)"; echo "$status"'
  check "the hook prints nothing and exits 0" '[ -z "$out" ] && [ $code -eq 0 ]'
  check "pages and history are unchanged" '[ "$before" = "$(find beautyfact/docs beautyfact/history -type f -exec sha256sum {} + | sort)" ]'
  check "status lists the page as stale" 'grep -qF "stale: docs/login.md $PAGE" <<<"$status"'
}

run_step "$HERE"
