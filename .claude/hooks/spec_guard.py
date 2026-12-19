"""Standalone spec guard for the /tdd workflow.

During an active /tdd run (`.claude/tdd/state.json` exists), `specs/**` and
`design.md` inside the active change folder are read-only unless `spec_window`
is true.

Commands:
  hook   PreToolUse hook (reads Claude-format JSON on stdin; exit 2 blocks)
  open   Allow edits to active change specs/ and design.md
  close  Re-lock active change specs/ and design.md
"""

import json
import os
import sys
from pathlib import Path

ROOT = Path(os.environ.get("TDD_ROOT") or Path(__file__).resolve().parents[2])
STATE = ROOT / ".claude" / "tdd" / "state.json"


def read_state() -> dict | None:
    if not STATE.exists():
        return None
    return json.loads(STATE.read_text(encoding="utf-8"))


def write_state(data: dict) -> None:
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def cmd_hook() -> int:
    state = read_state()
    if not state or state.get("spec_window"):
        return 0
    change = state.get("change") or ""
    if not change:
        return 0
    try:
        payload = json.load(sys.stdin)
        target = (payload.get("tool_input") or {}).get("file_path") or ""
        if not target:
            return 0
        resolved = Path(target).resolve()
        base = (ROOT / "openspec" / "changes" / change).resolve()
        guarded = resolved == base / "design.md" or resolved.is_relative_to(base / "specs")
    except Exception as error:
        print(f"A /tdd run is in progress and the edit could not be checked ({error}).", file=sys.stderr)
        return 2
    if guarded:
        print(
            f"{target} is planning content and a /tdd run is in progress. "
            "Open a spec window first (`python .claude/hooks/spec_guard.py open`).",
            file=sys.stderr,
        )
        return 2
    return 0


def cmd_toggle(value: bool) -> int:
    state = read_state()
    if not state:
        print("No active /tdd state.json found.", file=sys.stderr)
        return 1
    state["spec_window"] = value
    write_state(state)
    print(f"spec_window={'open' if value else 'closed'} for {state.get('change', 'unknown')}.")
    return 0


def main(argv: list[str]) -> int:
    cmd = argv[0] if argv else ""
    if cmd == "hook":
        return cmd_hook()
    if cmd == "open":
        return cmd_toggle(True)
    if cmd == "close":
        return cmd_toggle(False)
    print(__doc__.strip())
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
