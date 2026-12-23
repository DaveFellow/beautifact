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

  mutate-ranges [<base-ref>] [<file> ...]
      Emit a comma-separated Stryker `--mutate` spec scoped strictly to new
      untracked `src/*.ts` files (whole file) and added/modified line ranges
      (`file:start-end`) from `git diff -U0 <base-ref> -- src/` (default base:
      `HEAD`). Optional `<file> ...` filters output to only those files.

  tree-snapshot
      Record a hash of every file git can see (tracked or untracked, not ignored).

  tree-check
      Compare the files with that record. Fails when a read-only agent changed,
      added, or removed one.

  evidence <change> <slice> <test_plan_file> <out_file> [--verbose-log <path>]
      Generate a human-readable Markdown evidence report combining real stdout
      from coverage, tests_lock.py verify, red-check --allow-passing, optional
      Vitest verbose console output, and per-test Did/Result/PASS entries.
"""

import hashlib
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / ".claude" / "tdd-config.json").read_text(encoding="utf-8"))
TREE = ROOT / ".claude" / "tdd" / "tree.json"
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


def cmd_mutate_ranges(args: list[str]) -> int:
    base_ref = "HEAD"
    filters: list[str] = []
    if args:
        first = args[0].replace("\\", "/")
        if not first.startswith("src/") and not first.endswith(".ts"):
            base_ref = args[0]
            filters = [a.replace("\\", "/") for a in args[1:]]
        else:
            filters = [a.replace("\\", "/") for a in args]
    filter_set = set(filters)

    untracked_out = subprocess.run(
        ["git", "ls-files", "--others", "--exclude-standard", "--", "src"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    if untracked_out.returncode != 0:
        print(f"MUTATE-RANGES FAIL: git ls-files failed: {untracked_out.stderr.strip()}", file=sys.stderr)
        return 1

    diff_out = subprocess.run(
        ["git", "diff", "-U0", base_ref, "--", "src"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    if diff_out.returncode != 0:
        print(f"MUTATE-RANGES FAIL: git diff failed: {diff_out.stderr.strip()}", file=sys.stderr)
        return 1

    specs: list[str] = []
    for raw in untracked_out.stdout.splitlines():
        path = raw.strip().replace("\\", "/")
        if path.startswith("src/") and path.endswith(".ts"):
            if not filter_set or path in filter_set:
                specs.append(path)

    current: str | None = None
    hunk_re = re.compile(r"^@@\s+-\d+(?:,\d+)?\s+\+(\d+)(?:,(\d+))?\s+@@")
    for line in diff_out.stdout.splitlines():
        if line.startswith("+++ b/"):
            candidate = line[6:].strip().replace("\\", "/")
            if candidate.startswith("src/") and candidate.endswith(".ts"):
                current = candidate
            else:
                current = None
        elif current is not None and line.startswith("@@ "):
            if filter_set and current not in filter_set:
                continue
            m = hunk_re.match(line)
            if not m:
                continue
            start = int(m.group(1))
            count = 1 if m.group(2) is None else int(m.group(2))
            if count > 0:
                specs.append(f"{current}:{start}-{start + count - 1}")

    if not specs:
        print("MUTATE-RANGES FAIL: no new or modified src/*.ts lines found.", file=sys.stderr)
        return 1

    print(",".join(specs))
    return 0


ANSI_RE = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")


def strip_ansi(text: str) -> str:
    return ANSI_RE.sub("", text)


def read_log_text(path: Path) -> str:
    raw = path.read_bytes()
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16", errors="replace")
    return raw.decode("utf-8-sig", errors="replace")


def parse_plan_detailed(plan_path: Path) -> tuple[list[tuple[str, list[dict[str, str]]]], list[tuple[str, str]]]:
    text = plan_path.read_text(encoding="utf-8")
    sections: list[tuple[str, list[dict[str, str]]]] = []
    manual: list[tuple[str, str]] = []
    current_heading = ""
    current_items: list[dict[str, str]] = []
    current_item: dict[str, str] | None = None
    in_manual = False
    skip_section = False

    def flush_item() -> None:
        nonlocal current_item
        if current_item is not None:
            current_items.append(current_item)
            current_item = None

    def flush_section() -> None:
        nonlocal current_items
        flush_item()
        if current_items:
            sections.append((current_heading, current_items))
            current_items = []

    entry_re = re.compile(r"^-\s+(?:\[[ xX]\]\s+)?(T\d+\.\d+)\s+\[([^\]]+)\]\s+«([^»]+)»")
    manual_re = re.compile(r"^-\s+«([^»]+)»(?::\s*(.*))?$")

    for raw_line in text.splitlines():
        if raw_line.startswith("## "):
            flush_section()
            heading = raw_line[3:].strip()
            in_manual = heading == "Checked at acceptance"
            skip_section = heading in {"Assumptions", "Checked at acceptance"}
            current_heading = heading
            continue
        if in_manual:
            mm = manual_re.match(raw_line)
            if mm:
                manual.append((mm.group(1).strip(), (mm.group(2) or "").strip()))
            continue
        if skip_section:
            continue
        em = entry_re.match(raw_line)
        if em:
            flush_item()
            current_item = {
                "tid": em.group(1),
                "tag": em.group(2).strip(),
                "scenario": em.group(3).strip(),
                "input": "",
                "expect": "",
            }
            continue
        if current_item is not None:
            stripped = raw_line.strip()
            if stripped.startswith("- Input:"):
                current_item["input"] = stripped[len("- Input:"):].strip()
            elif stripped.startswith("- Expect:"):
                current_item["expect"] = stripped[len("- Expect:"):].strip()

    flush_section()
    return sections, manual


def run_receipt(cmd: list[str]) -> str:
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, check=False)
    out = strip_ansi((proc.stdout + ("\n" + proc.stderr if proc.stderr.strip() else "")).strip())
    return out or f"(exit {proc.returncode})"


def cmd_evidence(args: list[str]) -> int:
    verbose_log: Path | None = None
    positional: list[str] = []
    i = 0
    while i < len(args):
        if args[i] == "--verbose-log" and i + 1 < len(args):
            verbose_log = Path(args[i + 1])
            if not verbose_log.is_absolute():
                verbose_log = ROOT / verbose_log
            i += 2
        else:
            positional.append(args[i])
            i += 1
    if len(positional) != 4:
        print("Usage: tdd_checks.py evidence <change> <slice> <test_plan_file> <out_file> [--verbose-log <path>]", file=sys.stderr)
        return 1

    change, slice_str, plan_arg, out_arg = positional
    slice_num = int(slice_str)
    plan_path = Path(plan_arg) if Path(plan_arg).is_absolute() else ROOT / plan_arg
    out_path = Path(out_arg) if Path(out_arg).is_absolute() else ROOT / out_arg

    if not JUNIT.is_file():
        print(f"EVIDENCE FAIL: JUnit file not found at {JUNIT}.", file=sys.stderr)
        return 1

    tree = ET.parse(JUNIT)
    junit_map: dict[str, dict[str, str]] = {}
    id_re = re.compile(r"\b(\d+-S\d+-T\d+\.\d+)\b")
    for tc in tree.iter("testcase"):
        name = tc.attrib.get("name", "")
        m = id_re.search(name)
        if not m:
            continue
        tid = m.group(1)
        if tc.find("failure") is not None or tc.find("error") is not None:
            status = "FAIL"
        elif tc.find("skipped") is not None:
            status = "SKIP"
        else:
            status = "PASS"
        secs = float(tc.attrib.get("time", "0") or 0)
        ms = round(secs * 1000)
        file_path = tc.attrib.get("file", "") or tc.attrib.get("classname", "")
        junit_map[tid] = {"status": status, "ms": str(ms), "file": file_path.replace("\\", "/")}

    sections, manual = parse_plan_detailed(plan_path)
    prefix = f"{change_num(change)}-S{slice_num:02d}-"

    missing: list[str] = []
    total = 0
    passed = 0
    for _, items in sections:
        for item in items:
            total += 1
            full_id = f"{prefix}{item['tid']}"
            hit = junit_map.get(full_id)
            if not hit:
                missing.append(full_id)
            elif hit["status"] == "PASS":
                passed += 1
    if missing:
        print(f"EVIDENCE FAIL: missing IDs in JUnit ({len(missing)}): {', '.join(missing[:10])}", file=sys.stderr)
        return 1

    cov_out = run_receipt([sys.executable, str(ROOT / ".claude" / "hooks" / "tdd_checks.py"), "coverage", change, str(slice_num)])
    lock_out = run_receipt([sys.executable, str(ROOT / ".claude" / "hooks" / "tests_lock.py"), "verify"])
    red_out = run_receipt([
        sys.executable,
        str(ROOT / ".claude" / "hooks" / "tdd_checks.py"),
        "red-check",
        change,
        str(slice_num),
        plan_path.relative_to(ROOT).as_posix() if plan_path.is_relative_to(ROOT) else str(plan_path),
        "--allow-passing",
    ])

    lines: list[str] = [
        f"# Test evidence · {change} · Slice {slice_num}",
        "",
        f"Verified **{passed} / {total}** planned tests passing from `.claude/tdd/junit.xml`.",
        "",
        "## Built-CLI console receipts",
        "",
        "See `S1`–`S3` in the slice acceptance checklist for real built `dist/bin.js` stdout and rendered HTML snippets.",
        "",
        "## Mechanical receipts",
        "",
        "```text",
        f"$ python .claude/hooks/tdd_checks.py coverage {change} {slice_num}",
        cov_out,
        "",
        "$ python .claude/hooks/tests_lock.py verify",
        lock_out,
        "",
        f"$ python .claude/hooks/tdd_checks.py red-check {change} {slice_num} {plan_path.relative_to(ROOT).as_posix() if plan_path.is_relative_to(ROOT) else str(plan_path)} --allow-passing",
        red_out,
        "```",
        "",
    ]

    if verbose_log is not None and verbose_log.is_file():
        vtext = strip_ansi(read_log_text(verbose_log)).strip()
        lines.extend([
            "## Vitest console transcript",
            "",
            "```text",
            vtext,
            "```",
            "",
        ])

    lines.extend(["## Scenario-by-scenario evidence", ""])
    for heading, items in sections:
        lines.extend([f"### {heading}", ""])
        for item in items:
            full_id = f"{prefix}{item['tid']}"
            hit = junit_map[full_id]
            mark = "✅" if hit["status"] == "PASS" else ("⏭️" if hit["status"] == "SKIP" else "❌")
            loc = f"{hit['ms']} ms · {hit['file']}" if hit["file"] else f"{hit['ms']} ms"
            lines.append(f"{mark} `{full_id}` `[{item['tag']}]` «{item['scenario']}» — **{hit['status']}** ({loc})")
            lines.append(f"- **Did:** {item['input']}")
            lines.append(f"- **Result:** {item['expect']}")
            lines.append("")

    if manual:
        lines.extend(["## Checked at acceptance", ""])
        for name, reason in manual:
            lines.append(f"- «{name}»: {reason}")
        lines.append("")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
    print(f"EVIDENCE PASS: wrote {passed}/{total} passing tests to {out_path.relative_to(ROOT).as_posix() if out_path.is_relative_to(ROOT) else out_path}.")
    return 0


def tree_hashes() -> dict[str, str]:
    listed = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z"],
                            cwd=ROOT, capture_output=True, check=True).stdout.decode("utf-8")
    hashes = {}
    for name in filter(None, listed.split("\0")):
        path = ROOT / name
        if path.is_file() and "__pycache__" not in path.parts:
            hashes[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    return hashes


def cmd_tree_snapshot() -> int:
    TREE.parent.mkdir(parents=True, exist_ok=True)
    hashes = tree_hashes()
    TREE.write_text(json.dumps(hashes, indent=1), encoding="utf-8")
    print(f"TREE SNAPSHOT: {len(hashes)} files.")
    return 0


def cmd_tree_check() -> int:
    if not TREE.exists():
        print("TREE CHECK FAIL: no snapshot. Run `tree-snapshot` before the read-only agent starts.")
        return 1
    before = json.loads(TREE.read_text(encoding="utf-8"))
    now = tree_hashes()
    problems = [f"changed: {n}" for n in before if n in now and now[n] != before[n]]
    problems += [f"removed: {n}" for n in before if n not in now]
    problems += [f"added: {n}" for n in now if n not in before]
    if problems:
        print("TREE CHECK FAIL:\n" + "\n".join(f"  {p}" for p in problems))
        return 1
    print("TREE CHECK PASS: no file changed.")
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
    if cmd == "mutate-ranges":
        return cmd_mutate_ranges(argv[1:])
    if cmd == "tree-snapshot":
        return cmd_tree_snapshot()
    if cmd == "tree-check":
        return cmd_tree_check()
    if cmd == "evidence":
        return cmd_evidence(argv[1:])
    print(__doc__.strip())
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
