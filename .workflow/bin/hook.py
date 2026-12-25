"""Edit guard that every coding agent runs before it changes a file.

Usage: hook.py <claude | cursor | codex | antigravity>   (the agent's JSON on stdin)

It reads the file paths out of the payload, whichever agent sent it, and refuses an edit to a
locked test or to the approved plan. While a run is active, an edit it cannot check is refused too.
"""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import LOCK, STATE, config  # noqa: E402
from spec_guard import guarded_reason  # noqa: E402
from tests_lock import locked_reason  # noqa: E402

PATH_KEYS = ("file_path", "path", "Path", "notebook_path", "filePath", "target_file")
PATCH_FILE = re.compile(r"(?m)^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+?)\s*$")


def targets(payload: dict) -> list[str]:
    """Every file the tool call would change."""
    call = payload.get("toolCall") or {}
    args = call.get("args") or payload.get("tool_input") or {}
    if isinstance(args, str):
        try:
            args = json.loads(args)
        except json.JSONDecodeError:
            args = {"command": args}
    found = [args[k] for k in PATH_KEYS if isinstance(args.get(k), str) and args[k]]
    found += [payload[k] for k in PATH_KEYS if isinstance(payload.get(k), str) and payload[k]]
    # Codex edits files with a patch, which can name several of them.
    patch = args.get("command") or args.get("patch") or ""
    if isinstance(patch, str):
        found += PATCH_FILE.findall(patch)
    cwd = payload.get("cwd")
    return [str(Path(cwd) / p) if cwd else p for p in found]


def design_reason(payload: dict) -> str | None:
    """During a run, only the read tools of the design server may be used."""
    server, tool = config().get("design_mcp_server") or "", payload.get("tool_name") or ""
    if not server or not STATE.exists() or not tool.startswith(f"mcp__{server}__"):
        return None
    if tool.removeprefix(f"mcp__{server}__") in (config().get("design_read_tools") or []):
        return None
    return f"{tool} is refused: the design file is read-only during /tdd. Edit it during planning, with the user's approval."


def decide() -> str | None:
    try:
        payload = json.loads(sys.stdin.buffer.read().decode("utf-8-sig"))
        if (payload.get("tool_name") or "").startswith("mcp__"):
            return design_reason(payload)
        files = targets(payload)
        if not files and (LOCK.exists() or STATE.exists()):
            return "A /tdd run is active and this edit names no file, so it could not be checked."
        return next((r for f in files for r in (locked_reason(f), guarded_reason(f)) if r), None)
    except Exception as error:  # noqa: BLE001 - whatever went wrong, the edit was not checked
        if LOCK.exists() or STATE.exists():
            return f"A /tdd run is active and this edit could not be checked ({error})."
        return None


def main(agent: str) -> int:
    reason = decide()
    if agent == "antigravity":
        # Antigravity lets the edit through on a non-zero exit code, so a refusal is JSON.
        print(json.dumps({"decision": "deny", "reason": reason} if reason else {"decision": "allow"}))
        return 0
    if reason:
        print(reason, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[-1]))
