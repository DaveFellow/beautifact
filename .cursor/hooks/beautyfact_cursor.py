#!/usr/bin/env python3
"""Cursor adapter for the beautyfact Claude Code hooks.

Translates Cursor hook JSON into the tool_input.file_path shape the kit
expects, and Cursor's additional_context back out. Project policy on top
of automatic mode:

- A spec (specs.md or spec.md) is never mirrored. A change asks the
  subagent to apply the beautyfact format to that file itself.
- Any other review document with no mirror yet asks for the mirror, then
  for the agent to stop so the user can read and approve it.
- A later change to one of those documents asks for the mirror to be updated.
"""

import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HOOKS = {
    "companion": ROOT / ".claude" / "hooks" / "beautyfact_companion.py",
    "check": ROOT / ".claude" / "hooks" / "beautyfact_check.py",
    "guard": ROOT / ".claude" / "hooks" / "beautyfact_read_guard.py",
}
# Kit review names, plus this project's root spec.
ROOT_REVIEW = {
    "proposal.md",
    "design.md",
    "tasks.md",
    "spec.md",
    "specs.md",
    "constitution.md",
    "plan.md",
    "research.md",
    "data-model.md",
    "quickstart.md",
}
UPDATE = (
    " The source changed, so update that mirror in this turn and do not leave it "
    "on the previous text. Do not ask for approval again."
)
NEW = (
    " This mirror is new. After the subagent writes it, stop. Tell the user the "
    "mirror path and ask them to read and approve it before you generate or change "
    "another artifact."
)
FALLBACK = (
    " If subagent_type bflegacy is not available, use one foreground generalPurpose "
    "task whose prompt says it is the bflegacy subagent and must follow "
    ".cursor/agents/bflegacy.md."
)


def file_from(payload: dict) -> tuple[dict, str]:
    tool_input = payload.get("tool_input")
    if isinstance(tool_input, str):
        try:
            tool_input = json.loads(tool_input)
        except json.JSONDecodeError:
            tool_input = {}
    if not isinstance(tool_input, dict):
        tool_input = {}
    path = tool_input.get("file_path") or tool_input.get("path") or payload.get("file_path") or ""
    tool_input["file_path"] = path
    payload["tool_input"] = tool_input
    return payload, path


def context_from(raw: str) -> str:
    raw = raw.strip()
    if not raw:
        return ""
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return ""
    return (
        data.get("additional_context")
        or (data.get("hookSpecificOutput") or {}).get("additionalContext")
        or ""
    )


def run_hook(which: str, payload: dict) -> str:
    proc = subprocess.run(
        ["python3", str(HOOKS[which])],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
    )
    return context_from(proc.stdout)


def root_review(path: Path) -> bool:
    try:
        parts = path.resolve().relative_to(ROOT).parts
    except ValueError:
        return False
    return (
        len(parts) == 1
        and path.suffix.lower() == ".md"
        and not path.stem.endswith("_beautyfact")
        and path.name.lower() in ROOT_REVIEW
    )


def is_spec(path: Path) -> bool:
    return (
        path.suffix.lower() == ".md"
        and not path.stem.endswith("_beautyfact")
        and path.name.lower() in {"spec.md", "specs.md"}
    )


def spec_message(target: str) -> str:
    return (
        f"Spec changed: {target}. Do not write a _beautyfact.md mirror of this spec. "
        "Delegate to the bflegacy subagent to apply the beautyfact format to this file itself. "
        "Pass the path, not the file body. The skill is .claude/skills/bflegacy/SKILL.md. "
        "Leave every other file untouched."
    )


def root_message(target: str) -> str:
    path = Path(target)
    if not root_review(path) or is_spec(path):
        return ""
    companion = path.with_name(path.stem + "_beautyfact" + path.suffix)
    need = (
        f"Its beautyfact mirror {companion} already exists: ask the subagent to update it. "
        if companion.is_file()
        else f"A beautyfact mirror is required at {companion}. "
    )
    return (
        f"Artifact written: {target}. {need}"
        "Do not write it yourself and do not read the beautyfact examples. "
        "ALWAYS delegate to the bflegacy subagent and wait for it "
        "(Cursor: Task tool, subagent_type bflegacy, foreground). "
        f"Pass paths, not the file body: source {target}, destination {companion}, "
        "the original stays untouched, and the skill is .claude/skills/bflegacy/SKILL.md. "
        "The subagent reads the skill and writes the mirror."
    )


def apply_policy(ctx: str) -> str:
    if not ctx:
        return ""
    if "already exists" in ctx:
        ctx += UPDATE
    elif "mirror is required" in ctx:
        ctx += NEW
    if "beautyfact subagent" in ctx and "generalPurpose" not in ctx:
        ctx += FALLBACK
    return ctx


def claim(kind: str, path: str) -> bool:
    """Drop a second hook event for the same file a moment later."""
    folder = ROOT / ".beautyfact"
    folder.mkdir(exist_ok=True)
    stamp = folder / "cursor-hook-stamp"
    now = time.time()
    key = f"{kind}\n{path}"
    try:
        prev_time, prev_key = stamp.read_text().split("\n", 1)
        if key == prev_key and now - float(prev_time) < 3:
            return False
    except (OSError, ValueError):
        pass
    stamp.write_text(f"{now}\n{key}")
    return True


def main() -> None:
    which = sys.argv[1]
    raw = sys.stdin.read()
    try:
        payload = json.loads(raw) if raw.strip() else {}
    except json.JSONDecodeError:
        return
    payload, path = file_from(payload)
    ctx = run_hook(which, payload)
    target = Path(path) if path else None
    if which == "companion" and target is not None and is_spec(target) and (ctx or root_review(target)):
        ctx = spec_message(path)
    elif which == "companion" and not ctx:
        ctx = root_message(path)
    if which == "companion":
        ctx = apply_policy(ctx)
    if not ctx or not claim(which, path):
        return
    print(json.dumps({"additional_context": ctx}))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        pass
    sys.exit(0)
