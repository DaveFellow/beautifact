"""PostToolUse hook: open each new acceptance checklist in VS Code.

.vscode/settings.json shows it there as a rendered preview. Claude Code and Antigravity both run it.
It never blocks the agent: any problem, such as no `code` command, is ignored.
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main() -> None:
    payload = json.load(sys.stdin)
    args = payload.get("tool_input") or (payload.get("toolCall") or {}).get("args") or {}
    target = args.get("file_path") or args.get("Path") or args.get("path") or ""
    code = shutil.which("code")
    if not target or not code:
        return
    parts = Path(target).resolve().relative_to(ROOT).parts
    if parts[0] == "implementation" and "acceptance" in parts[:-1] and target.lower().endswith(".md"):
        subprocess.Popen([code, "--reuse-window", target], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    print("{}")
    sys.exit(0)
