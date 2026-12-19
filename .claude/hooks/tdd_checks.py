"""Mechanical, zero-state-machine verification helpers for /tdd.

Commands:
  coverage <change> <slice>
      Verify every delivered `#### Scenario:` for the slice has an entry in its
      test plan (or appears under `## Checked at acceptance`).

  anticheat <test_file> [<test_file> ...]
      Scan test files for cheating patterns (.skip, .only, .todo,
      expect.assertions(0), @ts-ignore/@ts-expect-error, vi.mock on src/).

  red-check <change> <slice> <test_plan_file> [--allow-passing]
      Verify `.claude/tdd/junit.xml` after Vitest runs:
      - every planned test ID (<NNN>-S<NN>-T<g>.<n>) appears exactly once;
      - every new test fails on an assertion (unless --allow-passing);
      - every previously existing test in the suite passes.
"""

import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / ".claude" / "tdd-config.json").read_text(encoding="utf-8"))
JUNIT = ROOT / CONFIG.get("test_report_file", ".claude/tdd/junit.xml")

ANTICHEAT_PATTERNS = [
    (re.compile(r"\b(?:it|test|describe)\.(skip|only|todo)\s*\("), "skipped, focused, or todo test"),
    (re.compile(r"\bexpect\.assertions\s*\(\s*0\s*\)"), "expect.assertions(0)"),
    (re.compile(r"@ts-(?:ignore|expect-error)\b"), "TypeScript suppression comment"),
    (re.compile(r"\bvi\.(?:do)?[Mm]ock\s*\(\s*['\"](?:\.\./)+src/"), "mocking a production src/ module"),
]


def change_num(change: str) -> str:
    m = re.match(r"^(\d+)", change)
    return m.group(1) if m else change


def parse_slice_delivers(change: str, slice_num: int) -> list[tuple[str, str]]:
    tasks = (ROOT / "openspec" / "changes" / change / "tasks.md").read_text(encoding="utf-8")
    sections = re.split(r"(?m)^##\s+", tasks)
    target = None
    for sec in sections[1:]:
        if re.match(rf"^{slice_num}\.\s+Slice\s+{slice_num}\b", sec):
            target = sec
            break
    if not target:
        raise ValueError(f"Slice {slice_num} not found in openspec/changes/{change}/tasks.md")
    m = re.search(r"(?m)^-\s+\*\*Delivers:\*\*\s*(.+)$", target)
    if not m:
        return []
    line = m.group(1)
    pairs: list[tuple[str, str]] = []
    for part in line.split(";"):
        part = part.strip()
        if not part:
            continue
        cap_m = re.search(r"`([^`]+)`", part)
        if not cap_m:
            continue
        cap = cap_m.group(1).strip()
        for req in re.findall(r"«([^»]+)»", part):
            pairs.append((cap, req.strip()))
    return pairs


def extract_scenarios(change: str, cap: str, req_name: str) -> list[str]:
    spec_path = ROOT / "openspec" / "changes" / change / "specs" / cap / "spec.md"
    if not spec_path.exists():
        raise ValueError(f"Missing spec file: {spec_path.relative_to(ROOT).as_posix()}")
    text = spec_path.read_text(encoding="utf-8")
    blocks = re.split(r"(?m)^###\s+Requirement:\s*", text)
    for blk in blocks[1:]:
        header = blk.splitlines()[0].strip()
        if header == req_name:
            body = re.split(r"(?m)^##\s+", blk, maxsplit=1)[0]
            return [m.group(1).strip() for m in re.finditer(r"(?m)^####\s+Scenario:\s*(.+)$", body)]
    raise ValueError(f"Requirement «{req_name}» not found in {spec_path.relative_to(ROOT).as_posix()}")


def find_plan_file(change: str, slice_num: int) -> Path:
    plans_dir = ROOT / "openspec" / "changes" / change / "test-plans"
    prefix = f"slice-{slice_num:02d}-"
    matches = sorted(plans_dir.glob(f"{prefix}*.md")) if plans_dir.exists() else []
    if len(matches) != 1:
        raise ValueError(f"Expected 1 test plan matching {prefix}*.md in {plans_dir}, found {len(matches)}")
    return matches[0]


def parse_plan(plan_path: Path) -> tuple[list[tuple[str, str]], set[str]]:
    text = plan_path.read_text(encoding="utf-8")
    entries: list[tuple[str, str]] = []
    for m in re.finditer(r"(?m)^-\s+(?:\[[ xX]\]\s+)?(T\d+\.\d+)\b[^«\n]*«([^»]+)»", text):
        entries.append((m.group(1), m.group(2).strip()))
    accepted_manual: set[str] = set()
    sec = re.search(r"(?ms)^##\s+Checked at acceptance\s*\n(.*?)(?=^##\s+|\Z)", text)
    if sec:
        for m in re.finditer(r"(?m)^-\s+«([^»]+)»", sec.group(1)):
            accepted_manual.add(m.group(1).strip())
    return entries, accepted_manual


def cmd_coverage(change: str, slice_str: str) -> int:
    slice_num = int(slice_str)
    delivers = parse_slice_delivers(change, slice_num)
    if not delivers:
        print(f"Slice {slice_num} has no delivered requirements (tooling/setup slice).")
        return 0
    plan_path = find_plan_file(change, slice_num)
    entries, manual = parse_plan(plan_path)
    covered = {scen for _, scen in entries} | manual

    expected: list[str] = []
    problems: list[str] = []
    for cap, req in delivers:
        try:
            scens = extract_scenarios(change, cap, req)
        except ValueError as err:
            problems.append(str(err))
            continue
        if not scens:
            problems.append(f"Requirement `{cap}` › «{req}» has 0 scenarios")
        expected.extend(scens)

    missing = [s for s in expected if s not in covered]
    for s in missing:
        problems.append(f"Missing plan entry for scenario: «{s}»")

    ids = [tid for tid, _ in entries]
    dups = sorted({tid for tid in ids if ids.count(tid) > 1})
    for tid in dups:
        problems.append(f"Duplicate test plan ID: {tid}")

    if problems:
        print("COVERAGE FAIL:")
        for p in problems:
            print(f"- {p}")
        return 1

    print(
        f"COVERAGE PASS: {len(expected)} scenarios covered by {len(entries)} plan entries "
        f"(+{len(manual)} checked at acceptance) in {plan_path.relative_to(ROOT).as_posix()}."
    )
    return 0


def cmd_anticheat(files: list[str]) -> int:
    if not files:
        print("Usage: tdd_checks.py anticheat <test_file> ...", file=sys.stderr)
        return 1
    violations: list[str] = []
    for raw in files:
        p = Path(raw)
        if not p.is_absolute():
            p = ROOT / p
        if not p.is_file():
            violations.append(f"{raw}: file not found")
            continue
        lines = p.read_text(encoding="utf-8", errors="replace").splitlines()
        rel = p.resolve().relative_to(ROOT.resolve()).as_posix() if p.resolve().is_relative_to(ROOT.resolve()) else raw
        for idx, line in enumerate(lines, 1):
            stripped = line.strip()
            if stripped.startswith("//") and "@ts-" not in stripped:
                continue
            for regex, label in ANTICHEAT_PATTERNS:
                if regex.search(line):
                    violations.append(f"{rel}:{idx} — {label}: {stripped[:100]}")
    if violations:
        print("ANTICHEAT FAIL:")
        for v in violations:
            print(f"- {v}")
        return 1
    print(f"ANTICHEAT PASS: {len(files)} test file(s) clean.")
    return 0


def cmd_red_check(change: str, slice_str: str, plan_arg: str, allow_passing: bool) -> int:
    slice_num = int(slice_str)
    plan_path = Path(plan_arg)
    if not plan_path.is_absolute():
        plan_path = ROOT / plan_path
    if not JUNIT.is_file():
        print(f"RED-CHECK FAIL: JUnit file not found at {JUNIT}. Run test_report_command first.")
        return 1

    entries, _ = parse_plan(plan_path)
    prefix = f"{change_num(change)}-S{slice_num:02d}-"
    expected_ids = [f"{prefix}{tid}" for tid, _ in entries]
    expected_set = set(expected_ids)

    tree = ET.parse(JUNIT)
    cases = list(tree.iter("testcase"))
    seen: dict[str, list[tuple[str, bool, bool]]] = {}
    older_failures: list[str] = []
    skipped_cases: list[str] = []

    id_re = re.compile(r"\b(\d+-S\d+-T\d+\.\d+)\b")
    for tc in cases:
        name = tc.attrib.get("name", "")
        is_failed = tc.find("failure") is not None
        is_error = tc.find("error") is not None
        is_skipped = tc.find("skipped") is not None
        m = id_re.search(name)
        tid = m.group(1) if m else ""
        if tid in expected_set:
            if is_skipped:
                skipped_cases.append(name)
            seen.setdefault(tid, []).append((name, is_failed, is_error))
        elif is_failed or is_error:
            older_failures.append(name)

    problems: list[str] = []
    if skipped_cases:
        problems.append(f"Skipped tests found ({len(skipped_cases)}): {', '.join(skipped_cases[:5])}")
    if older_failures:
        problems.append(f"Earlier locked tests failed ({len(older_failures)}): {', '.join(older_failures[:8])}")

    missing = [tid for tid in expected_ids if tid not in seen]
    if missing:
        problems.append(f"Missing planned test IDs in JUnit ({len(missing)}): {', '.join(missing[:10])}")

    dups = [tid for tid, hits in seen.items() if len(hits) > 1]
    if dups:
        problems.append(f"Duplicate planned test IDs in JUnit ({len(dups)}): {', '.join(dups[:10])}")

    passing_new: list[str] = []
    failing_new = 0
    for tid in expected_ids:
        for name, is_failed, is_error in seen.get(tid, []):
            if is_failed or is_error:
                failing_new += 1
            else:
                passing_new.append(tid)

    if passing_new and not allow_passing:
        problems.append(
            f"New tests already pass in Red ({len(passing_new)}): {', '.join(passing_new[:10])} "
            "(if they pin already-implemented behavior, verify they fail on broken code or pass --allow-passing)"
        )

    if problems:
        print("RED-CHECK FAIL:")
        for p in problems:
            print(f"- {p}")
        return 1

    print(
        f"RED-CHECK PASS: {len(expected_ids)} planned tests found "
        f"({failing_new} failing, {len(passing_new)} passing), 0 earlier test failures, 0 skipped."
    )
    return 0


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__.strip())
        return 1
    cmd = argv[0]
    if cmd == "coverage" and len(argv) == 3:
        return cmd_coverage(argv[1], argv[2])
    if cmd == "anticheat" and len(argv) >= 2:
        return cmd_anticheat(argv[1:])
    if cmd == "red-check" and len(argv) >= 4:
        allow_passing = "--allow-passing" in argv[4:]
        return cmd_red_check(argv[1], argv[2], argv[3], allow_passing)
    print(__doc__.strip())
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
