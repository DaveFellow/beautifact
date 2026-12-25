"""Test lock for /tdd.

After red, `lock` records a hash and a copy of every test file (`test_globs` in
.workflow/config.json), of the files that configure the test tools (`locked_config`), and of the
scripts and hooks that run the checks (`locked_tooling`). While the lock exists, the edit hook
refuses to change them, and `verify` proves that nothing changed.

Commands:
  status                      Say whether the tests are locked
  lock <label>                Record and lock the current files
  unlock [--keep-baseline]    Lift the lock. With a baseline, red may add tests, and
                              `verify --baseline` still protects the existing ones
  verify [--baseline]         Fail if a locked file was changed, removed, or added
  restore [--baseline]        Put locked files back, and move added ones to state/quarantine
  release <file> ...          Let red rewrite these locked files (needs a baseline)
  diff                        Show what changed in the released files
  tooling open|close          Let the user's workflow edit through, then lock the new content
"""

import difflib
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (BASELINE, LOCK, ROOT, STATE_DIR, config, digest, git, is_test,  # noqa: E402
                    project_files, read_json, relative, write_json)

STORE = STATE_DIR / "locked-files"
QUARANTINE = STATE_DIR / "quarantine"


def tooling_names() -> list[str]:
    return config().get("locked_tooling") or []


def snapshot() -> dict[str, str]:
    names = [n for n in project_files() if is_test(n)]
    names += [n for n in [*(config().get("locked_config") or []), *tooling_names()] if (ROOT / n).is_file()]
    return {name: digest((ROOT / name).read_bytes()) for name in names if "__pycache__" not in name}


def locked_reason(target: str) -> str | None:
    """Why this file cannot be edited now, or None when it can."""
    if not LOCK.exists():
        return None
    name = relative(target)
    if name is None:
        return None
    # Tooling counts only once a lock has recorded it, and not while `tooling open` holds.
    recorded = read_json(LOCK)["files"]
    if is_test(name) or name in (config().get("locked_config") or []) or (name in tooling_names() and name in recorded):
        return (f"Tests are locked: {name} cannot be edited. Production code must pass the approved tests, "
                "their configuration, and the check scripts as they are.")
    return None


def keep_copies(files: dict[str, str]) -> None:
    """Store each locked file by its hash. Only the files of the current lock are kept."""
    STORE.mkdir(parents=True, exist_ok=True)
    wanted = set(files.values())
    for old in STORE.iterdir():
        if old.name not in wanted:
            old.unlink()
    for name, sha in files.items():
        if not (STORE / sha).exists():
            (STORE / sha).write_bytes((ROOT / name).read_bytes())


def from_git(name: str, sha: str) -> bytes | None:
    """The locked content from one of the last 50 commits, when the stored copy is missing."""
    for rev in git("rev-list", "-50", "HEAD", "--", name).stdout.split():
        # As checkout would write it (line endings included), then as stored.
        for command in (["git", "cat-file", "--filters", f"{rev}:./{name}"], ["git", "show", f"{rev}:./{name}"]):
            shown = subprocess.run(command, cwd=ROOT, capture_output=True)
            if shown.returncode == 0 and digest(shown.stdout) == sha:
                return shown.stdout
    return None


def lock(label: str) -> int:
    files = snapshot()
    keep_copies(files)
    write_json(LOCK, {"label": label, "files": files})
    BASELINE.unlink(missing_ok=True)
    print(f"Tests locked ({label}): {len(files)} files.")
    return 0


def unlock(keep_baseline: bool) -> int:
    if keep_baseline and LOCK.exists():
        write_json(BASELINE, read_json(LOCK))
    elif not keep_baseline:
        BASELINE.unlink(missing_ok=True)
    LOCK.unlink(missing_ok=True)
    kept = keep_baseline and BASELINE.exists()
    print("Tests unlocked" + (" (baseline kept; existing tests must stay unchanged)." if kept else "."))
    return 0


def source_for(use_baseline: bool) -> Path | None:
    source = BASELINE if use_baseline else LOCK
    if source.exists():
        return source
    print(f"No {'baseline' if use_baseline else 'lock'} on record.")
    return None


def verify(use_baseline: bool) -> int:
    source = source_for(use_baseline)
    if source is None:
        return 1
    data = read_json(source)
    expected, current = data["files"], snapshot()
    problems = [f"changed: {n}" for n in expected if n in current and current[n] != expected[n]]
    problems += [f"removed: {n}" for n in expected if n not in current]
    if not use_baseline:
        problems += [f"added: {n}" for n in current if n not in expected and n not in tooling_names()]
    if data.get("tooling_open"):
        problems.append("tooling window is open: run `tooling close` once the user's workflow edit is done")
    if problems:
        print("TEST LOCK VIOLATED:\n" + "\n".join(f"  {p}" for p in problems))
        return 1
    print("Tests verified: no locked file was " + ("changed or removed." if use_baseline else "changed, removed, or added."))
    return 0


def restore(use_baseline: bool) -> int:
    source = source_for(use_baseline)
    if source is None:
        return 1
    expected, current = read_json(source)["files"], snapshot()
    done, missing = [], []
    for name, sha in expected.items():
        if current.get(name) == sha:
            continue
        copy = STORE / sha
        content = copy.read_bytes() if copy.exists() else from_git(name, sha)
        if content is None:
            missing.append(name)
            continue
        (ROOT / name).parent.mkdir(parents=True, exist_ok=True)
        (ROOT / name).write_bytes(content)
        done.append(f"put back: {name}")
    if not use_baseline:
        for name in current:
            if name not in expected and name not in tooling_names():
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


def release(targets: list[str]) -> int:
    if not targets:
        print("Name the files to release.")
        return 1
    if source_for(True) is None:
        return 1
    data = read_json(BASELINE)
    released = data.setdefault("released", {})
    for target in targets:
        name = relative(target)
        if name in released:
            continue
        if name not in data["files"]:
            print(f"Not locked: {target}")
            return 1
        released[name] = data["files"].pop(name)
    write_json(BASELINE, data)
    print("Released for a test change: " + ", ".join(targets))
    return 0


def diff() -> int:
    if not BASELINE.exists():
        return 0
    for name, sha in read_json(BASELINE).get("released", {}).items():
        path = ROOT / name
        old = (STORE / sha).read_text(encoding="utf-8", errors="replace").splitlines()
        new = path.read_text(encoding="utf-8", errors="replace").splitlines() if path.exists() else []
        for line in difflib.unified_diff(old, new, f"locked/{name}", name, lineterm=""):
            print(line)
    return 0


def tooling(opening: bool) -> int:
    source = LOCK if LOCK.exists() else BASELINE
    if not source.exists():
        print("No lock, so the tooling files are not protected right now.")
        return 0
    data = read_json(source)
    if opening:
        for name in tooling_names():
            data["files"].pop(name, None)
        data["tooling_open"] = True
    else:
        STORE.mkdir(parents=True, exist_ok=True)
        for name in tooling_names():
            if (ROOT / name).is_file():
                content = (ROOT / name).read_bytes()
                data["files"][name] = digest(content)
                (STORE / digest(content)).write_bytes(content)
        data.pop("tooling_open", None)
    write_json(source, data)
    print("Tooling files are open for a workflow edit." if opening else "Tooling files are locked.")
    return 0


def status() -> int:
    if LOCK.exists():
        print(f"locked ({read_json(LOCK)['label']})")
    else:
        print("unlocked" + (" (baseline kept)" if BASELINE.exists() else ""))
    return 0


def main(args: list[str]) -> int:
    command, rest = (args[0], args[1:]) if args else ("status", [])
    if command == "status":
        return status()
    if command == "lock":
        return lock(rest[0] if rest else "tests")
    if command == "unlock":
        return unlock("--keep-baseline" in rest)
    if command == "verify":
        return verify("--baseline" in rest)
    if command == "restore":
        return restore("--baseline" in rest)
    if command == "release":
        return release(rest)
    if command == "diff":
        return diff()
    if command == "tooling" and rest in (["open"], ["close"]):
        return tooling(rest == ["open"])
    print(__doc__.strip())
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
