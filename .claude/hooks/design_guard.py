"""PreToolUse hook: no design-file edits during implementation.

While a /tdd run is active (.claude/tdd/state.json exists), any tool of the
design MCP server (`design_mcp_server` in .claude/tdd-config.json) that is not
in the read-only allow list of .claude/settings.json is refused. Outside /tdd
(planning), write tools are not pre-allowed, so Claude Code asks the user to
approve each call. Without `design_mcp_server`, the hook does nothing.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STATE = ROOT / ".claude" / "tdd" / "state.json"


def main() -> int:
    if not STATE.exists():
        return 0
    try:
        config = json.loads((ROOT / ".claude" / "tdd-config.json").read_text(encoding="utf-8"))
        server = config.get("design_mcp_server") or ""
        if not server:
            return 0
        prefix = f"mcp__{server}__"
        settings = json.loads((ROOT / ".claude" / "settings.json").read_text(encoding="utf-8"))
        allowed = {rule for rule in settings.get("permissions", {}).get("allow", []) if rule.startswith(prefix)}
        tool = json.load(sys.stdin).get("tool_name") or ""
    except Exception as error:
        # Fail closed: during /tdd, an unreadable request is refused.
        print(f"Design guard could not check the request ({error}).", file=sys.stderr)
        return 2
    if tool.startswith(prefix) and tool not in allowed:
        print(f"{tool} is refused: the design file is read-only during /tdd. Edit it during planning, with the user's approval.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
