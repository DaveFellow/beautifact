"""Test lock for the TDD pipeline.

Once the user approves the failing tests, `lock` records a hash of every file
in the tests folder (`tests_dir` in .claude/tdd-config.json). While the lock exists:
  - `hook` (a PreToolUse hook on Write|Edit) refuses any edit inside that folder;
  - `verify` proves no test file was changed, added, or removed.
`unlock` lifts it for a new red step; `unlock --keep-baseline` lets red add new
tests while `verify --baseline` still proves the previously locked ones are untouched.
The files listed in `locked_config` (test runner and compiler configuration) are
locked and verified the same way, so no one can change what a test checks from outside it.
`lock` also keeps a copy of every locked file, so `restore` can put back a file that was
changed or removed, and move aside a file that was added, instead of stopping the run.
`release <file>` lets red rewrite one locked file when a test in it was found wrong;
`diff` shows what changed in released files, so the oracle can check nothing else moved.
The files listed in `locked_tooling` (check scripts, hooks and their settings) are protected
from the first `lock` that records them. `tooling open` lifts that part alone when the user asks
to change the workflow, and `tooling close` locks the new content; `verify` fails in between.
"""

import difflib
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / ".claude" / "tdd-config.json").read_text(encoding="utf-8"))
TESTS = ROOT / CONFIG["tests_dir"]
LOCKED_CONFIG = [ROOT / name for name in CONFIG.get("locked_config", [])]
TOOLING = {name: ROOT / name for name in CONFIG.get("locked_tooling", [])}
LOCK = ROOT / ".claude" / "tdd" / "tests.lock.json"
BASELINE = ROOT / ".claude" / "tdd" / "tests.baseline.json"
STORE = ROOT / ".claude" / "tdd" / "locked-files"
QUARANTINE = ROOT / ".claude" / "tdd" / "quarantine"


def snapshot() -> dict[str, str]:
    files = {}
    paths = sorted(TESTS.rglob("*")) + [p for p in [*LOCKED_CONFIG, *TOOLING.values()] if p.exists()]
    for path in paths:
        if path.is_file() and "__pycache__" not in path.parts:
            files[path.relative_to(ROOT).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return files


def is_locked_path(target: str) -> bool:
    resolved = Path(target).resolve()
    if resolved.is_relative_to(TESTS.resolve()):
        return True
    if any(resolved == path.resolve() for path in LOCKED_CONFIG):
        return True
    # Tooling counts only once a lock has recorded it, and not while `tooling open` holds.
    recorded = json.loads(LOCK.read_text())["files"] if LOCK.exists() else {}
    return any(name in recorded and resolved == path.resolve() for name, path in TOOLING.items())


def compare(expected: dict[str, str], *, allow_added: bool) -> list[str]:
    current = snapshot()
    problems = [f"changed: {p}" for p in expected if p in current and current[p] != expected[p]]
    problems += [f"removed: {p}" for p in expected if p not in current]
    if not allow_added:
        problems += [f"added: {p}" for p in current if p not in expected and p not in TOOLING]
    return problems


def keep_copies(files: dict[str, str]) -> None:
    """Store each locked file by its hash. Only the files of the current lock are kept."""
    STORE.mkdir(parents=True, exist_ok=True)
    for old in STORE.iterdir():
        if old.name not in files.values():
            old.unlink()
    for name, digest in files.items():
        copy = STORE / digest
        if not copy.exists():
            copy.write_bytes((ROOT / name).read_bytes())


def backfill(expected: dict[str, str]) -> None:
    """Store a copy of each locked file that still matches its hash, when no copy exists yet."""
    STORE.mkdir(parents=True, exist_ok=True)
    current = snapshot()
    for name, digest in expected.items():
        if current.get(name) == digest and not (STORE / digest).exists():
            (STORE / digest).write_bytes((ROOT / name).read_bytes())


def from_git(name: str, digest: str) -> bytes | None:
    """The locked content from a commit, when the copy is missing. Checks HEAD and the last 50 commits."""
    import subprocess
    revs = subprocess.run(["git", "rev-list", "-50", "HEAD", "--", name], cwd=ROOT,
                          capture_output=True, text=True).stdout.split()
    for rev in revs or ["HEAD"]:
        # As checkout would write it (line endings included), then as stored.
        for command in (["git", "cat-file", "--filters", f"{rev}:{name}"], ["git", "show", f"{rev}:{name}"]):
            shown = subprocess.run(command, cwd=ROOT, capture_output=True)
            if shown.returncode == 0 and hashlib.sha256(shown.stdout).hexdigest() == digest:
                return shown.stdout
    return None


def lock(label: str) -> int:
    LOCK.parent.mkdir(parents=True, exist_ok=True)
    files = snapshot()
    keep_copies(files)
    LOCK.write_text(json.dumps({"label": label, "files": files}, indent=2))
    BASELINE.unlink(missing_ok=True)
    print(f"Tests locked ({label}): {len(snapshot())} files.")
    return 0


def unlock(keep_baseline: bool) -> int:
    if keep_baseline and LOCK.exists():
        backfill(json.loads(LOCK.read_text())["files"])
        BASELINE.write_text(LOCK.read_text())
    LOCK.unlink(missing_ok=True)
    print("Tests unlocked" + (" (baseline kept; existing tests must stay unchanged)." if keep_baseline else "."))
    return 0


def verify(use_baseline: bool) -> int:
    source = BASELINE if use_baseline else LOCK
    if not source.exists():
        print(f"No {'baseline' if use_baseline else 'lock'} to verify against.")
        return 1
    data = json.loads(source.read_text())
    problems = compare(data["files"], allow_added=use_baseline)
    if data.get("tooling_open"):
        problems.append("tooling window is open: run `tooling close` once the user's workflow edit is done")
    if problems:
        print("TEST LOCK VIOLATED:\n" + "\n".join(f"  {p}" for p in problems))
        return 1
    backfill(json.loads(source.read_text())["files"])
    print("Tests verified: no locked test file was " + ("changed or removed." if use_baseline else "changed, removed, or added."))
    return 0


def restore(use_baseline: bool) -> int:
    """Undo every change to a locked file. Exit 1 if a file has no stored copy to put back."""
    source = BASELINE if use_baseline else LOCK
    if not source.exists():
        print(f"No {'baseline' if use_baseline else 'lock'} to restore from.")
        return 1
    expected = json.loads(source.read_text())["files"]
    current = snapshot()
    done, missing = [], []
    for name, digest in expected.items():
        if current.get(name) == digest:
            continue
        copy = STORE / digest
        content = copy.read_bytes() if copy.exists() else from_git(name, digest)
        if content is None:
            missing.append(name)
            continue
        target = ROOT / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        done.append(f"put back: {name}")
    if not use_baseline:
        for name in current:
            if name not in expected and name not in TOOLING:
                moved = QUARANTINE / name
                moved.parent.mkdir(parents=True, exist_ok=True)
                (ROOT / name).replace(moved)
                done.append(f"moved aside: {name} (now in {moved.relative_to(ROOT).as_posix()})")
    for line in done:
        print(line)
    if missing:
        print("No stored copy, so these could not be put back:\n" + "\n".join(f"  {m}" for m in missing))
        return 1
    print(f"Restored {len(done)} locked files." if done else "Nothing to restore.")
    return 0


def release(names: list[str]) -> int:
    """Take files out of the baseline, so red may rewrite a test in them. The stored copy stays, for `diff`."""
    if not BASELINE.exists():
        print("No baseline: run `unlock --keep-baseline` first.")
        return 1
    data = json.loads(BASELINE.read_text())
    released = data.setdefault("released", {})
    for name in names:
        name = Path(name).as_posix()
        if name not in data["files"]:
            print(f"Not locked: {name}")
            return 1
        released[name] = data["files"].pop(name)
    BASELINE.write_text(json.dumps(data, indent=2))
    print("Released for a test fix: " + ", ".join(names))
    return 0


def diff() -> int:
    """Unified diff of every released file against its locked copy."""
    if not BASELINE.exists():
        return 0
    for name, digest in json.loads(BASELINE.read_text()).get("released", {}).items():
        old = (STORE / digest).read_text(encoding="utf-8").splitlines(keepends=True)
        path = ROOT / name
        new = path.read_text(encoding="utf-8").splitlines(keepends=True) if path.exists() else []
        sys.stdout.writelines(difflib.unified_diff(old, new, f"locked/{name}", name))
    return 0


def tooling(opening: bool) -> int:
    """Lift or restore the protection of `locked_tooling` files. The tests stay locked."""
    source = LOCK if LOCK.exists() else BASELINE
    if not source.exists():
        print("No lock, so the tooling files are not protected right now.")
        return 0
    data = json.loads(source.read_text())
    if opening:
        for name in TOOLING:
            data["files"].pop(name, None)
        data["tooling_open"] = True
    else:
        STORE.mkdir(parents=True, exist_ok=True)
        for name, path in TOOLING.items():
            if path.exists():
                content = path.read_bytes()
                digest = hashlib.sha256(content).hexdigest()
                data["files"][name] = digest
                (STORE / digest).write_bytes(content)
        data.pop("tooling_open", None)
    source.write_text(json.dumps(data, indent=2))
    print("Tooling files are open for a workflow edit." if opening else "Tooling files are locked.")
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
        print(f"Tests are locked: {target} cannot be edited. Production code must pass the approved tests, their configuration and the check scripts as they are.", file=sys.stderr)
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
    if command == "restore":
        sys.exit(restore("--baseline" in args))
    if command == "release":
        sys.exit(release(args[1:]))
    if command == "tooling" and args[1:] in (["open"], ["close"]):
        sys.exit(tooling(args[1] == "open"))
    if command == "diff":
        sys.exit(diff())
    if command == "hook":
        sys.exit(hook())
    sys.exit(status())
