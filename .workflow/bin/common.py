"""Shared helpers for the workflow scripts: configuration, paths, and file lists."""

import functools
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HOME = ROOT / ".workflow"
STATE_DIR = HOME / "state"
STATE = STATE_DIR / "state.json"
LOCK = STATE_DIR / "tests.lock.json"
BASELINE = STATE_DIR / "tests.baseline.json"

# Names like «Order» must print on a Windows console that is not UTF-8.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")


@functools.lru_cache(maxsize=1)
def config() -> dict:
    return json.loads((HOME / "config.json").read_text(encoding="utf-8-sig"))


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def digest(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def git(*args: str) -> subprocess.CompletedProcess:
    # quotepath off keeps non-ASCII file names readable.
    return subprocess.run(["git", "-c", "core.quotepath=off", *args], cwd=ROOT, capture_output=True,
                          text=True, encoding="utf-8", errors="replace")


@functools.lru_cache(maxsize=None)
def glob_regex(pattern: str) -> re.Pattern:
    """`**` crosses folders, `*` and `?` stay inside one. A plain folder name covers everything in it."""
    pattern = pattern.replace("\\", "/").removeprefix("./").rstrip("/")
    out, i = "", 0
    while i < len(pattern):
        if pattern.startswith("**/", i):
            out += "(?:.*/)?"
            i += 3
        elif pattern.startswith("**", i):
            out += ".*"
            i += 2
        elif pattern[i] == "*":
            out += "[^/]*"
            i += 1
        elif pattern[i] == "?":
            out += "[^/]"
            i += 1
        else:
            out += re.escape(pattern[i])
            i += 1
    if not re.search(r"[*?]", pattern):
        out += "(?:/.*)?"
    return re.compile(out + r"\Z")


def matches(name: str, patterns: list[str]) -> bool:
    return any(glob_regex(p).match(name) for p in patterns)


def relative(target: str) -> str | None:
    """The path from the project root with forward slashes, or None when it is outside the project."""
    path = Path(target)
    path = path if path.is_absolute() else ROOT / path
    try:
        return path.resolve().relative_to(ROOT.resolve()).as_posix()
    except ValueError:
        return None


def project_files() -> list[str]:
    """Every existing file git can see: tracked or new, not ignored."""
    listed = git("ls-files", "-co", "--exclude-standard", "-z")
    if listed.returncode != 0:
        raise RuntimeError(f"git ls-files failed: {listed.stderr.strip()}")
    names = sorted({n for n in listed.stdout.split("\0") if n})
    return [n for n in names if (ROOT / n).is_file()]


def is_test(name: str) -> bool:
    return matches(name, config()["test_globs"])


def is_source(name: str) -> bool:
    extensions = config().get("source_extensions") or []
    return (matches(name, config()["source_dirs"]) and not is_test(name)
            and (not extensions or Path(name).suffix in extensions))


# --- The build map: which plan a change builds ---

def map_file(change: str) -> Path:
    return ROOT / config()["runs_dir"] / change / "slices.md"


def plan_paths(change: str) -> list[str]:
    """The files and folders on the build map's `**Plan:**` line, whichever framework wrote them."""
    path = map_file(change)
    found = re.search(r"(?m)^-\s+\*\*Plan:\*\*(.*)$", path.read_text(encoding="utf-8")) if path.is_file() else None
    return [p.replace("\\", "/").removeprefix("./").rstrip("/") for p in re.findall(r"`([^`]+)`", found[1])] if found else []


def in_plan(name: str, change: str) -> bool:
    return any(name == p or name.startswith(p + "/") for p in plan_paths(change))
