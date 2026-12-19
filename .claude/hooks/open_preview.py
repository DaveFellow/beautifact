"""PostToolUse hook: open each newly written Markdown artifact in VS Code.

Runs after the Write tool. When the written file is a .md under openspec/ or an
acceptance/ folder, it opens it in the current VS Code window, where
.vscode/settings.json shows it as a rendered preview. It never blocks the agent:
any problem (no `code` command, unexpected input) is ignored silently.
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def is_interview_change(path: Path) -> bool:
    """Interview changes are approved in chat. Do not open their files."""
    try:
        resolved = path.resolve()
        parts = resolved.relative_to(ROOT).parts
    except ValueError:
        return False
    if parts[:2] != ("openspec", "changes") or len(parts) < 4:
        return False
    return (ROOT / "openspec" / "changes" / parts[2] / "interview.md").is_file()


def is_artifact(path: Path) -> bool:
    if path.suffix.lower() != ".md":
        return False
    try:
        parts = path.resolve().relative_to(ROOT).parts
    except ValueError:
        return False
    if path.name.lower() == "interview.md" or "test-plans" in parts[:-1] or is_interview_change(path):
        return False
    return parts[:1] == ("openspec",) or "acceptance" in parts[:-1]


def main() -> None:
    payload = json.load(sys.stdin)
    target = (payload.get("tool_input") or {}).get("file_path") or ""
    code = shutil.which("code")
    if target and code and is_artifact(Path(target)):
        subprocess.Popen([code, "--reuse-window", target], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
