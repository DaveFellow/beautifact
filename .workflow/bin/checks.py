"""Mechanical checks for /tdd. Every command and folder comes from .workflow/config.json.

Commands:
  run <name>
      Run a configured command from `workdir`: test, report, summary, static, verify, build.
      `report` deletes the old JUnit report first, so a stale one is never read.
      An empty command prints SKIPPED and passes.

  plan <change>
      The build map (slices.md) agrees with the plan: every scenario it names is in the plan word for
      word, in one slice only. With `plan_scenario_pattern`, none of the plan's scenarios is missing.

  coverage <change> <slice>
      Every scenario the slice delivers has an entry in its test plan, or is listed under
      `## Checked at acceptance`.

  anticheat <test file> ...
      Scan test files for skipped or focused tests, silenced type errors, and mocked project code.

  red-check <change> <slice> [--allow-passing]
      Read the JUnit report: every planned test ran exactly once and fails on an assertion, no
      earlier test fails, and nothing is skipped. With --allow-passing, new tests may pass.

  mutate <base-ref> [<file> ...]
      Run `mutation_command` on the code that changed since <base-ref> only.

  survivors [<file> ...]
      One line per surviving or uncovered mutant.

  mutant <id>
      One mutant in full: its file, line, and replacement.

  tree-snapshot / tree-check
      Record every file git can see, then prove that a read-only agent changed none.

  evidence <change> <slice> <out file>
      Write a Markdown report of the real results, one entry per planned test.
"""

import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import tests_lock  # noqa: E402
import verify  # noqa: E402
from common import (HOME, ROOT, STATE_DIR, config, digest, git, in_plan, is_source, matches,  # noqa: E402
                    plan_paths, project_files, read_json, relative, write_json)

TREE = STATE_DIR / "tree.json"
RUN_KEYS = {"test": "test_command", "report": "test_report_command", "summary": "test_summary_command",
            "static": "static_command", "verify": "verify_command", "build": "build_command"}


class CheckError(Exception):
    """A problem to show as one line instead of a traceback."""


# --- Commands from the configuration ---

def shell(command: str) -> int:
    print(f"$ {command}", flush=True)
    return subprocess.run(command, shell=True, cwd=ROOT / config()["workdir"]).returncode


def cmd_run(name: str) -> int:
    if name not in RUN_KEYS:
        raise CheckError(f"Unknown command «{name}». Use one of: {', '.join(RUN_KEYS)}.")
    command = config().get(RUN_KEYS[name]) or ""
    if name == "verify" and not command:
        return verify.main()
    if not command:
        print(f"SKIPPED: `{RUN_KEYS[name]}` is empty in .workflow/config.json.")
        return 0
    if name == "report":
        for old in report_files():
            old.unlink()
    code = shell(command)
    if name == "report":
        print(f"JUnit reports: {len(report_files())}. Exit code {code} (a red suite exits non-zero).")
    return code


# --- Change folder: the build map and the test plans ---

def change_dir(change: str) -> Path:
    path = ROOT / config()["runs_dir"] / change
    if not path.is_dir():
        raise CheckError(f"No change folder {path.relative_to(ROOT).as_posix()}")
    return path


def flat(text: str) -> str:
    return " ".join(text.split())


NAMED = re.compile(r"-\s+«(.+?)»(?:\s*$|:\s*(.*))")


def build_map(change: str) -> tuple[dict[int, list[tuple[str, str]]], set[str]]:
    """The (scenario, plan file) pairs each slice delivers, and the scenarios left out on purpose."""
    path = change_dir(change) / "slices.md"
    if not path.is_file():
        raise CheckError(f"No build map {path.relative_to(ROOT).as_posix()}")
    slices, left_out, current, listing_delivered = {}, set(), None, False
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            m = re.match(r"##\s+(\d+)\.\s+Slice\s+(\d+)\b", line)
            current, listing_delivered = (int(m[1]) if m else flat(line[3:])), False
            if m:
                if m[1] != m[2] or int(m[1]) in slices:
                    raise CheckError(f"Wrong or repeated slice number: {line}")
                slices[int(m[1])] = []
        elif line.startswith("- **"):
            listing_delivered = line.startswith("- **Delivers:**")
        elif current == "Not built here" and (m := NAMED.match(line)):
            if not m[2]:
                raise CheckError(f"«{m[1]}» is not built here, but gives no reason")
            left_out.add(flat(m[1]))
        elif listing_delivered and isinstance(current, int) and line.strip():
            m = NAMED.match(line.strip())
            source = re.match(r"`([^`]+)`", m[2] or "") if m else None
            if not source:
                raise CheckError(f"Slice {current}: write «scenario»: `plan file` instead of: {line.strip()}")
            slices[current].append((flat(m[1]), source[1].replace("\\", "/")))
    return slices, left_out


def delivered(change: str, slice_num: int) -> list[tuple[str, str]]:
    slices, _ = build_map(change)
    if slice_num not in slices:
        raise CheckError(f"Slice {slice_num} not found in the slices.md of {change}")
    return slices[slice_num]


def unfounded(change: str, pairs: list[tuple[str, str]]) -> list[str]:
    """Scenarios that the plan does not contain word for word, so the build map invented or changed them."""
    problems = []
    for name, source in pairs:
        path = ROOT / source
        if not in_plan(source, change):
            problems.append(f"«{name}» comes from {source}, which is not on the **Plan:** line")
        elif not path.is_file():
            problems.append(f"«{name}» comes from {source}, which does not exist")
        elif name not in flat(path.read_text(encoding="utf-8", errors="replace")):
            problems.append(f"«{name}» is not in {source} word for word")
    return problems


def cmd_plan(change: str) -> int:
    slices, left_out = build_map(change)
    paths, pairs = plan_paths(change), [pair for found in slices.values() for pair in found]
    problems = [] if paths else ["The build map has no **Plan:** line with a path"]
    problems += [f"The plan {p} does not exist" for p in paths if not (ROOT / p).exists()]
    if not slices:
        problems.append("The build map has no slice")
    problems += unfounded(change, pairs)
    problems += [f"«{name}» of {source} is in more than one place" for (name, source), n in Counter(pairs).items() if n > 1]
    pattern, note = config().get("plan_scenario_pattern") or "", ""
    if pattern:
        named, count = set(pairs), 0
        for path in paths:
            root = ROOT / path
            for file in [root] if root.is_file() else sorted(p for p in root.rglob("*") if p.is_file()):
                source = file.relative_to(ROOT).as_posix()
                for m in re.finditer(pattern, file.read_text(encoding="utf-8", errors="replace"), re.MULTILINE):
                    name, count = flat(m[1]), count + 1
                    if (name, source) not in named and name not in left_out:
                        problems.append(f"No slice delivers «{name}» of {source}")
        if not count:
            problems.append("`plan_scenario_pattern` finds nothing in this plan. Correct it, or empty it")
    else:
        note = " `plan_scenario_pattern` is empty, so nothing proves that the map names every scenario."
    return report("PLAN", list(dict.fromkeys(problems)),
                  f"{len(pairs)} scenarios in {len(slices)} slices, all found in the plan.{note}")


def plan_file(change: str, slice_num: int) -> Path:
    found = sorted((change_dir(change) / "test-plans").glob(f"slice-{slice_num:02d}-*.md"))
    if len(found) != 1:
        raise CheckError(f"Expected 1 test plan slice-{slice_num:02d}-*.md in {change}, found {len(found)}")
    return found[0]


def read_plan(path: Path) -> tuple[list[dict], list[tuple[str, str]]]:
    """The planned tests, and the scenarios that are checked by hand with their reason."""
    entries, manual, heading = [], [], ""
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            heading = line[3:].strip()
        elif heading == "Checked at acceptance":
            if m := NAMED.match(line):
                manual.append((flat(m[1]), (m[2] or "").strip()))
        elif heading == "Assumptions":
            continue
        elif m := re.match(r"-\s+(?:\[[ xX]\]\s+)?(T\d+\.\d+)\s+([^«]*)«(.+)»", line):
            entries.append({"id": m[1], "tags": m[2].strip(), "scenario": flat(m[3]), "Input": "", "Expect": ""})
        elif entries and (m := re.match(r"\s+-\s+(Input|Expect):\s*(.*)", line)):
            entries[-1][m[1]] = m[2].strip()
    return entries, manual


def cmd_coverage(change: str, slice_num: int) -> int:
    pairs = delivered(change, slice_num)
    if not pairs:
        print(f"Slice {slice_num} delivers no scenario (setup slice).")
        return 0
    plan = plan_file(change, slice_num)
    entries, manual = read_plan(plan)
    planned = {e["scenario"] for e in entries} | {name for name, _ in manual}
    problems, expected = unfounded(change, pairs), [name for name, _ in pairs]
    problems += [f"Missing plan entry for scenario «{s}»" for s in expected if s not in planned]
    problems += [f"Plan entry for a scenario this slice does not deliver: «{s}»" for s in sorted(planned - set(expected))]
    problems += [f"Duplicate test plan id: {i}" for i, n in Counter(e["id"] for e in entries).items() if n > 1]
    return report("COVERAGE", problems, f"{len(expected)} scenarios covered by {len(entries)} plan entries "
                                        f"(+{len(manual)} checked at acceptance) in {plan.relative_to(ROOT).as_posix()}.")


def report(name: str, problems: list[str], success: str) -> int:
    if problems:
        print(f"{name} FAIL:\n" + "\n".join(f"- {p}" for p in problems))
        return 1
    print(f"{name} PASS: {success}")
    return 0


# --- Anti-cheat scan ---

SCRIPT = (".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".mts", ".cts", ".vue", ".svelte")
JVM = (".java", ".kt", ".kts", ".scala", ".groovy")
CHEATS = [
    (SCRIPT, r"\b(?:it|test|describe|suite|context)(?:\.\w+)*\.(?:skip|only|todo|fixme|skipIf|runIf)\b", "skipped, focused, or todo test"),
    (SCRIPT, r"\b(?:xit|xtest|xdescribe|fit|fdescribe)\s*\(", "skipped or focused test"),
    (SCRIPT, r"\bexpect\.assertions\s*\(\s*0\s*\)", "expect.assertions(0)"),
    (SCRIPT, r"@ts-(?:ignore|expect-error|nocheck)\b", "silenced type error"),
    ((".py",), r"\bpytest\.(?:mark\.)?(?:skip|skipif|xfail|importorskip)\b|\bunittest\.(?:skip\w*|expectedFailure)\b|\bself\.skipTest\b", "skipped or expected-failure test"),
    ((".py",), r"#\s*type:\s*ignore", "silenced type error"),
    ((".go",), r"\b[tbf]\.Skip(?:f|Now)?\s*\(", "skipped test"),
    ((".rs",), r"#\[\s*ignore", "ignored test"),
    (JVM, r"@(?:Disabled|Ignore)\w*\b|\bassume(?:True|False|That)\s*\(", "disabled or conditional test"),
    ((".cs", ".fs", ".vb"), r"\bSkip\s*=\s*\"|\[\s*Ignore\b|\bAssert\.(?:Ignore|Inconclusive|Skip)\b", "skipped test"),
    ((".rb",), r"^\s*(?:xit|xdescribe|xcontext|fit|fdescribe|fcontext|pending|skip)\b", "skipped or focused test"),
    ((".php",), r"\bmarkTest(?:Skipped|Incomplete)\s*\(|->(?:skip|only|todo)\s*\(", "skipped or focused test"),
    ((".swift",), r"\bXCTSkip\w*|\.disabled\s*\(", "skipped test"),
    ((".ex", ".exs"), r"@(?:module)?tag\s+:?skip", "skipped test"),
    ((".dart",), r"\bskip:\s*(?:true|['\"])|@Skip\b", "skipped test"),
]
JS_MOCK = re.compile(r"\b(?:vi|jest)\.(?:do|unstable_)?[mM]ock(?:Module)?\s*\(\s*(?:import\s*\(\s*)?['\"]([^'\"]+)")
PY_MOCK = re.compile(r"\bpatch\s*\(\s*['\"]([\w.]+)")


def mocks_project_code(path: Path, line: str) -> bool:
    if path.suffix in SCRIPT:
        for target in JS_MOCK.findall(line):
            if target.startswith("."):
                name = relative(str(path.parent / target))
                if name and matches(name, config()["source_dirs"]):
                    return True
    if path.suffix == ".py":
        packages = set()
        for folder in config()["source_dirs"]:
            root = ROOT / folder
            packages.add(root.name)
            packages |= {p.stem for p in root.glob("*") if p.is_dir() or p.suffix == ".py"}
        return any(target.split(".")[0] in packages for target in PY_MOCK.findall(line))
    return False


def cmd_anticheat(files: list[str]) -> int:
    extra = [(re.compile(p), "pattern from `anticheat_patterns`") for p in config().get("anticheat_patterns") or []]
    problems = []
    for name in files:
        path = Path(name) if Path(name).is_absolute() else ROOT / name
        if not path.is_file():
            problems.append(f"{name}: file not found")
            continue
        rules = [(re.compile(p), label) for ends, p, label in CHEATS if path.suffix in ends] + extra
        for number, line in enumerate(path.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            hits = [label for pattern, label in rules if pattern.search(line)]
            if mocks_project_code(path, line):
                hits.append("mocked project code")
            problems += [f"{name}:{number} — {label}: {line.strip()[:100]}" for label in hits]
    return report("ANTICHEAT", problems, f"{len(files)} test files clean.")


# --- JUnit results ---

# 001-S02-T1.1, or 001_s02_t1_1 where a test name cannot hold `-` or `.`
TEST_ID = re.compile(r"(?<!\d)(\d+)[-_]S(\d+)[-_]T(\d+)[._](\d+)(?!\d)", re.IGNORECASE)


def report_files() -> list[Path]:
    # Reports are usually ignored by git, so this looks on disk.
    return sorted({p for pattern in config()["test_report_files"] for p in ROOT.glob(pattern) if p.is_file()})


def full_id(change: str, slice_num: int, plan_id: str) -> str:
    number = re.match(r"\d+", change)
    if not number:
        raise CheckError(f"The change «{change}» does not start with a number")
    return f"{int(number[0]):03d}-S{slice_num:02d}-{plan_id}"


def test_results() -> list[dict]:
    files = report_files()
    if not files:
        raise CheckError("No JUnit report. Run `checks.py run report` first.")
    results = []
    for file in files:
        try:
            cases = list(ET.parse(file).iter("testcase"))
        except ET.ParseError as error:
            raise CheckError(f"{file.relative_to(ROOT).as_posix()} is not a complete JUnit report ({error})") from error
        for case in cases:
            name = case.get("name", "")
            m = TEST_ID.search(name)
            tags = [kind for kind in ("skipped", "error", "failure") if case.find(kind) is not None]
            results.append({
                "name": name, "class": case.get("classname", ""), "status": tags[0] if tags else "passed",
                "id": f"{int(m[1]):03d}-S{int(m[2]):02d}-T{m[3]}.{m[4]}" if m else "",
                "file": (case.get("file") or case.get("classname") or "").replace("\\", "/"),
                "ms": round(float((case.get("time") or "0").replace(",", "")) * 1000),
            })
    return results


def listing(names: list[str]) -> str:
    return ", ".join(names[:10]) + (f" and {len(names) - 10} more" if len(names) > 10 else "")


def cmd_red_check(change: str, slice_num: int, allow_passing: bool) -> int:
    entries, _ = read_plan(plan_file(change, slice_num))
    expected = [full_id(change, slice_num, e["id"]) for e in entries]
    results = test_results()
    planned = [r for r in results if r["id"] in expected]
    # A runner may also report the parent of a failing subtest. The subtest already counts.
    parents = {r["name"].rsplit("/", 1)[0] for r in planned if "/" in r["name"]}
    failing = ("failure", "error")
    # The cases of one parametrized test share its name up to the bracket.
    hits = {i: {(r["class"], r["name"].split("[")[0]) for r in planned if r["id"] == i} for i in expected}
    earlier = [r["name"] for r in results if r["id"] not in expected and r["status"] in failing and r["name"] not in parents]
    errors = [r["id"] for r in planned if r["status"] == "error"]
    passing = [i for i in expected if hits[i] and all(r["status"] == "passed" for r in planned if r["id"] == i)]
    failing_count = len({r["id"] for r in planned if r["status"] in failing})

    problems = []
    if not entries:
        problems.append("The test plan has no entries")
    for label, names in (
        ("Planned tests missing from the report", [i for i in expected if not hits[i]]),
        ("Planned tests found more than once", [i for i in expected if len(hits[i]) > 1]),
        ("Planned tests skipped", [r["id"] for r in planned if r["status"] == "skipped"]),
        ("Earlier tests failed", earlier),
        ("Tests that crashed instead of failing an assertion", errors),
        ("New tests that already pass", [] if allow_passing else passing),
    ):
        if names:
            problems.append(f"{label} ({len(names)}): {listing(names)}")
    return report("RED-CHECK", problems, f"{len(expected)} planned tests found ({failing_count} failing, "
                                         f"{len(passing)} passing), 0 earlier failures.")


# --- Mutation ---

def changed_ranges(base: str, only: list[str]) -> dict[str, list[tuple[int, int]] | None]:
    """Changed source files: None for a new file (all of it), or the changed line ranges."""
    wanted = {relative(f) for f in only}
    changed: dict[str, list[tuple[int, int]] | None] = {}
    untracked = git("ls-files", "--others", "--exclude-standard", "-z")
    diff = git("diff", "--no-ext-diff", "--no-color", "--relative", "--src-prefix=a/", "--dst-prefix=b/", "-U0", base)
    if diff.returncode != 0:
        raise CheckError(f"git diff failed: {diff.stderr.strip()}")
    current = None
    for line in diff.stdout.splitlines():
        if line.startswith("+++ "):
            name = line[4:].rstrip("\t").strip('"')
            current = name[2:] if name.startswith("b/") else None
        elif current and (m := re.match(r"@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@", line)):
            start, count = int(m[1]), int(m[2] or 1)
            if count:
                changed.setdefault(current, []).append((start, start + count - 1))
    for name in filter(None, untracked.stdout.split("\0")):
        changed[name] = None
    return {n: r for n, r in changed.items() if is_source(n) and (not wanted or n in wanted)}


def mutation_targets(base: str, only: list[str]) -> str:
    changed = changed_ranges(base, only)
    if not changed:
        return ""
    style = config().get("mutation_target_format") or "files"
    if style == "ref":
        return base
    if style == "diff":
        # Git leaves new files out of a diff until they are announced.
        untracked = [n for n, r in changed.items() if r is None]
        if untracked:
            git("add", "--intent-to-add", "--", *untracked)
        path = STATE_DIR / "slice.diff"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(git("diff", "--no-ext-diff", "--no-color", "--relative", base, "--", *changed).stdout,
                        encoding="utf-8", newline="\n")
        if untracked:
            git("reset", "-q", "--", *untracked)
        return str(path)
    workdir = config()["workdir"].strip("./")
    targets = []
    for name, ranges in changed.items():
        shown = name.removeprefix(workdir + "/") if workdir else name
        targets += [shown] if ranges is None or style != "ranges" else [f"{shown}:{a}-{b}" for a, b in ranges]
    return (" " if style == "files" else ",").join(targets)


def cmd_mutate(base: str, only: list[str]) -> int:
    command = config().get("mutation_command") or ""
    if not command:
        print("SKIPPED: `mutation_command` is empty in .workflow/config.json.")
        return 0
    targets = mutation_targets(base, only)
    if not targets:
        print(f"SKIPPED: no source line changed since {base}.")
        return 0
    path = report_path()
    if path:
        path.unlink(missing_ok=True)
    code = shell(command.replace("{targets}", targets))
    if path and path.is_file():
        counts = Counter(m["status"] for _, _, m in mutants())
        print(f"MUTANTS: {sum(counts.values())} total, " + ", ".join(f"{n} {s}" for s, n in sorted(counts.items())))
        if not counts:
            print("MUTATION FAIL: the run tested no mutant, so it proves nothing.")
            return 1
    return code


def report_path() -> Path | None:
    name = config().get("mutation_report") or ""
    return ROOT / name if name else None


def mutants() -> list[tuple[str, dict, dict]]:
    """Every mutant of a report in the mutation-testing-elements format, which Stryker writes."""
    path = report_path()
    if path is None or not path.is_file():
        raise CheckError("No mutation report. Set `mutation_report`, then run `checks.py mutate <base-ref>`.")
    files = json.loads(path.read_text(encoding="utf-8")).get("files") or {}
    return [(name.replace("\\", "/"), entry, m) for name, entry in files.items() for m in entry.get("mutants") or []]


def original(entry: dict, mutant: dict) -> str:
    start, end = mutant["location"]["start"], mutant["location"]["end"]
    lines = (entry.get("source") or "").split("\n")[start["line"] - 1:end["line"]]
    if len(lines) == 1:
        return lines[0][start["column"] - 1:end["column"] - 1]
    return "\n".join(lines)


def one_line(text: str) -> str:
    flat = " ".join(str(text).split())
    return flat if len(flat) <= 80 else flat[:77] + "..."


def cmd_survivors(files: list[str]) -> int:
    command = config().get("mutation_survivors_command") or ""
    if command:
        return shell(command)
    wanted = [f.replace("\\", "/") for f in files]
    shown = 0
    for name, entry, m in mutants():
        if m["status"] not in ("Survived", "NoCoverage"):
            continue
        if wanted and not any(name == w or name.endswith("/" + w) or w.endswith("/" + name) for w in wanted):
            continue
        shown += 1
        print(f"{m['id']} {m['status']} {name}:{m['location']['start']['line']} {m['mutatorName']}: "
              f"{one_line(original(entry, m))} -> {one_line(m.get('replacement') or '(not recorded)')}")
    print(f"{shown} surviving or uncovered mutants.")
    return 0


def cmd_mutant(wanted: str) -> int:
    for name, entry, m in mutants():
        if str(m["id"]) == wanted:
            print(f"Mutant:      {m['id']} ({m['mutatorName']}, {m['status']})\n"
                  f"Place:       {name}:{m['location']['start']['line']}\n"
                  f"Original:    {original(entry, m)}\n"
                  f"Replacement: {m.get('replacement') or '(not recorded)'}")
            return 0
    raise CheckError(f"No mutant with id {wanted}")


# --- Read-only agents ---

def tree() -> dict[str, str]:
    return {n: digest((ROOT / n).read_bytes()) for n in project_files() if "__pycache__" not in n}


def cmd_tree_snapshot() -> int:
    files = tree()
    write_json(TREE, files)
    print(f"TREE SNAPSHOT: {len(files)} files.")
    return 0


def cmd_tree_check() -> int:
    if not TREE.exists():
        raise CheckError("No snapshot. Run `tree-snapshot` before the read-only agent starts.")
    before, now = read_json(TREE), tree()
    problems = [f"changed: {n}" for n in before if n in now and now[n] != before[n]]
    problems += [f"removed: {n}" for n in before if n not in now]
    problems += [f"added: {n}" for n in now if n not in before]
    return report("TREE CHECK", problems, "no file changed.")


# --- Evidence report ---

def receipt(title: str, script: str, *args: str) -> list[str]:
    done = subprocess.run([sys.executable, str(HOME / "bin" / script), *args], cwd=ROOT, capture_output=True,
                          text=True, encoding="utf-8")
    return [f"$ {title}", (done.stdout + done.stderr).strip(), ""]


def cmd_evidence(change: str, slice_num: int, out: str) -> int:
    entries, manual = read_plan(plan_file(change, slice_num))
    by_id: dict[str, list[dict]] = {}
    for result in test_results():
        by_id.setdefault(result["id"], []).append(result)
    lines, passed = [], 0
    for entry in entries:
        test = full_id(change, slice_num, entry["id"])
        found = by_id.get(test, [])
        good = bool(found) and all(r["status"] == "passed" for r in found)
        passed += good
        status = "PASS" if good else "NOT RUN" if not found else "FAIL"
        where = f" ({sum(r['ms'] for r in found)} ms · {found[0]['file']})" if found else ""
        lines += [f"### {'✅' if good else '❌'} `{test}` «{entry['scenario']}»", "",
                  f"- **Did:** {entry['Input']}", f"- **Result:** {entry['Expect']}", f"- **{status}**{where}", ""]
    number = str(slice_num)
    head = [f"# Test evidence · {change} · Slice {slice_num}", "",
            f"**{passed} of {len(entries)}** planned tests pass in the last test report.", "",
            "## Checks", "", "```text",
            *receipt(f"checks.py coverage {change} {number}", "checks.py", "coverage", change, number),
            *receipt("tests_lock.py verify", "tests_lock.py", "verify"),
            *receipt(f"checks.py red-check {change} {number} --allow-passing", "checks.py", "red-check", change, number, "--allow-passing"),
            "```", "", "## Every planned test", ""]
    if manual:
        lines += ["## Checked at acceptance", "", *(f"- «{name}»: {why}" for name, why in manual)]
    # beautifact types a section by the hint under its heading. The check output is a code block without headings.
    page = head + lines
    if (ROOT / "beautifact" / "config.json").is_file():
        page = [part for line in page for part in ([line, "<!-- bf:sec -->"] if line.startswith("#") else [line])]
    path = ROOT / out
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(page).rstrip() + "\n", encoding="utf-8")
    return report("EVIDENCE", [] if passed == len(entries) else [f"{len(entries) - passed} planned tests do not pass"],
                  f"{passed} passing tests written to {out}.")


def main(args: list[str]) -> int:
    command, rest = (args[0], args[1:]) if args else ("", [])
    flags = [a for a in rest if a == "--allow-passing"]
    rest = [a for a in rest if a not in flags]
    if command == "run" and len(rest) == 1:
        return cmd_run(rest[0])
    if command == "plan" and len(rest) == 1:
        return cmd_plan(rest[0])
    if command == "coverage" and len(rest) == 2:
        return cmd_coverage(rest[0], int(rest[1]))
    if command == "anticheat" and rest:
        return cmd_anticheat(rest)
    if command == "red-check" and len(rest) == 2:
        return cmd_red_check(rest[0], int(rest[1]), bool(flags))
    if command == "mutate" and rest:
        return cmd_mutate(rest[0], rest[1:])
    if command == "survivors":
        return cmd_survivors(rest)
    if command == "mutant" and len(rest) == 1:
        return cmd_mutant(rest[0])
    if command == "tree-snapshot":
        return cmd_tree_snapshot()
    if command == "tree-check":
        return cmd_tree_check()
    if command == "evidence" and len(rest) == 3:
        return cmd_evidence(rest[0], int(rest[1]), rest[2])
    print(__doc__.strip())
    return 1


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (CheckError, RuntimeError) as error:
        print(f"CHECK FAIL: {error}")
        sys.exit(1)
