#!/usr/bin/env python3
"""Cursor preToolUse adapter for the /tdd spec guard.

Translates Cursor hook JSON into the tool_input.file_path shape that
`.claude/hooks/spec_guard.py hook` expects, then returns that command's exit code.
Exit code 2 blocks the edit. While no /tdd run is in progress, every edit is allowed.
"""

import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from tests_lock_cursor import file_from  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
GUARD = ROOT / ".claude" / "hooks" / "spec_guard.py"
STATE = ROOT / ".claude" / "tdd" / "state.json"


def main() -> int:
    raw = sys.stdin.read()
    try:
        payload = json.loads(raw) if raw.strip() else {}
    except json.JSONDecodeError:
        payload = {}
    if not isinstance(payload, dict):
        payload = {}
    payload = file_from(payload)
    result = subprocess.run(
        [sys.executable, str(GUARD), "hook"],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
        cwd=ROOT,
    )
    if result.stderr:
        sys.stderr.write(result.stderr)
    if result.returncode == 2:
        return 2
    if result.returncode != 0 and STATE.exists():
        print(f"A /tdd run is in progress and the edit could not be checked (exit {result.returncode}).",
              file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        if STATE.exists():
            print(f"A /tdd run is in progress and the edit could not be checked ({error}).", file=sys.stderr)
            sys.exit(2)
        sys.exit(0)
