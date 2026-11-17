"""Test lock for the TDD pipeline.

Once the user approves the failing tests, `lock` records a hash of every file
in the tests folder (`tests_dir` in .claude/tdd-config.json). While the lock exists:
  - `hook` (a PreToolUse hook on Write|Edit) refuses any edit inside that folder;
  - `verify` proves no test file was changed, added, or removed.
`unlock` lifts it for a new red step; `unlock --keep-baseline` lets red add new
tests while `verify --baseline` still proves the previously locked ones are untouched.
The files listed in `locked_config` (test runner and compiler configuration) are
locked and verified the same way, so no one can change what a test checks from outside it.
"""

import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / ".claude" / "tdd-config.json").read_text(encoding="utf-8"))
TESTS = ROOT / CONFIG["tests_dir"]
LOCKED_CONFIG = [ROOT / name for name in CONFIG.get("locked_config", [])]
LOCK = ROOT / ".claude" / "tdd" / "tests.lock.json"
BASELINE = ROOT / ".claude" / "tdd" / "tests.baseline.json"


def snapshot() -> dict[str, str]:
    files = {}
    paths = sorted(TESTS.rglob("*")) + [p for p in LOCKED_CONFIG if p.exists()]
    for path in paths:
        if path.is_file() and "__pycache__" not in path.parts:
            files[path.relative_to(ROOT).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return files


def is_locked_path(target: str) -> bool:
    resolved = Path(target).resolve()
    if resolved.is_relative_to(TESTS.resolve()):
        return True
    return any(resolved == path.resolve() for path in LOCKED_CONFIG)


def compare(expected: dict[str, str], *, allow_added: bool) -> list[str]:
    current = snapshot()
    problems = [f"changed: {p}" for p in expected if p in current and current[p] != expected[p]]
    problems += [f"removed: {p}" for p in expected if p not in current]
    if not allow_added:
        problems += [f"added: {p}" for p in current if p not in expected]
    return problems


def lock(label: str) -> int:
    LOCK.parent.mkdir(parents=True, exist_ok=True)
    LOCK.write_text(json.dumps({"label": label, "files": snapshot()}, indent=2))
    BASELINE.unlink(missing_ok=True)
    print(f"Tests locked ({label}): {len(snapshot())} files.")
    return 0


def unlock(keep_baseline: bool) -> int:
    if keep_baseline and LOCK.exists():
        BASELINE.write_text(LOCK.read_text())
    LOCK.unlink(missing_ok=True)
    print("Tests unlocked" + (" (baseline kept; existing tests must stay unchanged)." if keep_baseline else "."))
    return 0


def verify(use_baseline: bool) -> int:
    source = BASELINE if use_baseline else LOCK
    if not source.exists():
        print(f"No {'baseline' if use_baseline else 'lock'} to verify against.")
        return 1
    problems = compare(json.loads(source.read_text())["files"], allow_added=use_baseline)
    if problems:
        print("TEST LOCK VIOLATED:\n" + "\n".join(f"  {p}" for p in problems))
        return 1
    print("Tests verified: no locked test file was " + ("changed or removed." if use_baseline else "changed, removed, or added."))
    return 0


def hook() -> int:
    if not LOCK.exists():
        return 0
    try:
        payload = json.load(sys.stdin)
        target = (payload.get("tool_input") or {}).get("file_path") or ""
        inside = bool(target) and is_locked_path(target)
    except Exception as error:
        # Fail closed: while tests are locked, an unreadable request is refused.
        print(f"Tests are locked and the edit request could not be checked ({error}).", file=sys.stderr)
        return 2
    if inside:
        print(f"Tests are locked: {target} cannot be edited. Production code must pass the approved tests and their configuration as they are.", file=sys.stderr)
        return 2
    return 0


def status() -> int:
    if LOCK.exists():
        print(f"locked ({json.loads(LOCK.read_text())['label']})")
    else:
        print("unlocked" + (" (baseline kept)" if BASELINE.exists() else ""))
    return 0


if __name__ == "__main__":
    args = sys.argv[1:]
    command = args[0] if args else "status"
    if command == "lock":
        sys.exit(lock(args[1] if len(args) > 1 else "tests"))
    if command == "unlock":
        sys.exit(unlock("--keep-baseline" in args))
    if command == "verify":
        sys.exit(verify("--baseline" in args))
    if command == "hook":
        sys.exit(hook())
    sys.exit(status())
