#!/usr/bin/env python3
"""Cursor preToolUse adapter for the test lock.

Translates Cursor hook JSON into the tool_input.file_path shape
.claude/hooks/tests_lock.py expects, then returns that script's exit code.
Exit code 2 blocks the edit. While no lock exists, a bad payload is allowed.
"""

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOCK_SCRIPT = ROOT / ".claude" / "hooks" / "tests_lock.py"
LOCK_FILE = ROOT / ".claude" / "tdd" / "tests.lock.json"


def file_from(payload: dict) -> dict:
    tool_input = payload.get("tool_input")
    if isinstance(tool_input, str):
        try:
            tool_input = json.loads(tool_input)
        except json.JSONDecodeError:
            tool_input = {}
    if not isinstance(tool_input, dict):
        tool_input = {}
    path = (
        tool_input.get("file_path")
        or tool_input.get("path")
        or payload.get("file_path")
        or payload.get("path")
        or ""
    )
    tool_input["file_path"] = path
    payload["tool_input"] = tool_input
    return payload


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
        [sys.executable, str(LOCK_SCRIPT), "hook"],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
    )
    if result.stderr:
        sys.stderr.write(result.stderr)
    if result.stdout:
        sys.stdout.write(result.stdout)
    if result.returncode == 2:
        return 2
    if result.returncode != 0 and LOCK_FILE.exists():
        print(
            f"Tests are locked and the edit could not be checked (exit {result.returncode}).",
            file=sys.stderr,
        )
        return 2
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        if LOCK_FILE.exists():
            print(
                f"Tests are locked and the edit could not be checked ({error}).",
                file=sys.stderr,
            )
            sys.exit(2)
        sys.exit(0)
