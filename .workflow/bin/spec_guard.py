"""Spec guard for /tdd.

While a run is active (.workflow/state/state.json exists), the plan that the build map names is
read-only, so an agent cannot rewrite the promise to fit its code.

Commands:
  status   Say whether the approved plan can be edited now
  open     Allow edits to the plan of the active change
  close    Make it read-only again
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import STATE, in_plan, read_json, relative, write_json  # noqa: E402


def guarded_reason(target: str) -> str | None:
    """Why this file cannot be edited now, or None when it can."""
    if not STATE.exists():
        return None
    state = read_json(STATE)
    name, change = relative(target), state.get("change")
    if state.get("spec_window") or not change or name is None:
        return None
    if in_plan(name, change):
        return (f"{name} is part of the approved plan and a /tdd run is in progress. "
                "The orchestrator opens a spec window first: `.workflow/bin/spec_guard.py open`.")
    return None


def main(args: list[str]) -> int:
    command = args[0] if args else ""
    if command not in ("status", "open", "close"):
        print(__doc__.strip())
        return 1
    if not STATE.exists():
        print("No /tdd run is active, so the plan is not guarded.")
        return 0 if command == "status" else 1
    state = read_json(STATE)
    if command != "status":
        state["spec_window"] = command == "open"
        write_json(STATE, state)
    print(f"Spec window {'open' if state.get('spec_window') else 'closed'} for {state.get('change', 'unknown')}.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
