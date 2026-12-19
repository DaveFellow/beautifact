"""Antigravity lifecycle hook adapter for the /tdd workflow.

Translates Antigravity's `.agents/hooks.json` stdin/stdout JSON contract to the
shared hook scripts in `.claude/hooks/`:
  - `pre-tool-use`  -> `.claude/hooks/tests_lock.py hook` + `.claude/hooks/spec_guard.py hook`
  - `post-tool-use` -> `.claude/hooks/open_preview.py`

Antigravity workspace hooks fail open on non-zero exit codes, so policy denials
always exit 0 with `{"decision": "deny", "reason": "..."}` on stdout.
"""

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CLAUDE_HOOKS = ROOT / ".claude" / "hooks"
TDD_DIR = ROOT / ".claude" / "tdd"


def read_payload() -> dict:
    raw = sys.stdin.read().strip()
    if not raw:
        return {}
    return json.loads(raw)


def emit(obj: dict) -> int:
    print(json.dumps(obj, ensure_ascii=False))
    return 0


def extract_file_path(payload: dict) -> str:
    tool_call = payload.get("toolCall") or {}
    args = tool_call.get("args") or {}
    for key in ("Path", "path", "file_path"):
        value = args.get(key)
        if isinstance(value, str) and value:
            return value
    return ""


def run_claude_hook(script: str, extra_args: list[str], stdin_obj: dict | None = None) -> subprocess.CompletedProcess:
    cmd = [sys.executable, str(CLAUDE_HOOKS / script), *extra_args]
    stdin_text = json.dumps(stdin_obj, ensure_ascii=False) if stdin_obj is not None else ""
    return subprocess.run(cmd, input=stdin_text, text=True, capture_output=True, cwd=ROOT)


def handle_pre_tool_use() -> int:
    lock_active = (TDD_DIR / "tests.lock.json").exists()
    run_active = (TDD_DIR / "state.json").exists()
    try:
        payload = read_payload()
        target = extract_file_path(payload)
        claude_input = {"tool_input": {"file_path": target}}
        for script, extra_args in (("tests_lock.py", ["hook"]), ("spec_guard.py", ["hook"])):
            done = run_claude_hook(script, extra_args, claude_input)
            if done.returncode != 0:
                reason = (done.stderr or done.stdout or "Blocked by /tdd guard.").strip()
                return emit({"decision": "deny", "reason": reason})
    except Exception as error:
        if lock_active or run_active:
            return emit({"decision": "deny", "reason": f"/tdd guard could not verify edit ({error})."})
    return emit({"decision": "allow"})


def handle_post_tool_use() -> int:
    try:
        payload = read_payload()
        target = extract_file_path(payload)
        if target:
            run_claude_hook("open_preview.py", [], {"tool_input": {"file_path": target}})
    except Exception:
        pass
    return emit({})


HANDLERS = {
    "pre-tool-use": handle_pre_tool_use,
    "post-tool-use": handle_post_tool_use,
}


def main(argv: list[str]) -> int:
    mode = argv[0] if argv else ""
    handler = HANDLERS.get(mode)
    if not handler:
        return emit({})
    return handler()


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
