"""Engine of the /tdd pipeline.

The orchestrator model does not carry the pipeline in its head. It runs
`tdd.py next`, does the one thing it prints (start an agent, show a gate, or
stop), reports back with `tdd.py done` or `tdd.py answer`, and repeats.
Everything mechanical (coverage, the red check, ticks, the lock, the ledger,
slice status) happens inside this script.

Commands:
  start <change>          begin or resume a change (number or folder name)
  next                    run pending mechanical steps, print the next action
  done                    the agent reports for the current step are saved
  answer <choice> [text]  the user's reply to the open gate
  resume                  continue after a STOP the user has resolved
  prefs preapprove on|off pre-approve test plans
  prefs preapprove-red on|off
                          pre-approve the red gate: an audited red locks without stopping
  spec-window open|close  allow edits to specs and design.md
  state | coverage | red-check | doctor | manifest
  hook-prompt | hook-edit harness hooks (user turn counter, spec guard)
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = Path(os.environ.get("TDD_ROOT") or HERE.parents[2])
CLAUDE = ROOT / ".claude"
WORK = CLAUDE / "tdd"
STATE = WORK / "state.json"
PREFS = WORK / "prefs.json"
TURNS = WORK / "turns"
LEDGER = WORK / "rounds.jsonl"
REPORTS = WORK / "reports"
FINDINGS = WORK / "findings.md"
MAX_RETRIES = 2
SELF = "python .claude/hooks/tdd.py"


class Refused(Exception):
    """A command the engine will not carry out. The message says why."""


# ---------------------------------------------------------------- files

def read_json(path, default=None):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def config():
    data = read_json(CLAUDE / "tdd-config.json")
    if data is None:
        raise Refused("No .claude/tdd-config.json. Install the kit first.")
    return data


def load_state():
    state = read_json(STATE)
    if state is None:
        raise Refused(f"No run in progress. Start one with: {SELF} start <change>")
    return state


def save_state(state):
    write_json(STATE, state)


def user_turn():
    """Number of user messages seen by the hook, or None when it is not installed."""
    return int(TURNS.read_text()) if TURNS.exists() else None


def need_user_turn(opened_at, what):
    now = user_turn()
    if now is None:
        print("⚠️ The user-turn hook is not installed, so this reply cannot be checked.")
        return
    if opened_at is not None and now <= opened_at:
        raise Refused(f"{what} needs the user's reply. No user message has arrived since it was shown.")


def run(command, cwd=None):
    """Run a shell command. Returns (exit code, combined output)."""
    done = subprocess.run(command, shell=True, cwd=cwd or ROOT, capture_output=True, text=True)
    return done.returncode, (done.stdout + done.stderr).strip()


def lock_tool(*args):
    return run(f'"{sys.executable}" "{HERE.parent / "tests_lock.py"}" ' + " ".join(args))


def ledger(state, verdict, detail="", tests=0):
    started = state.get("step_started") or time.time()
    line = {
        "at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "change": state["change"], "slice": state["slice"], "round": state["round"],
        "step": state["step"], "verdict": verdict, "detail": detail,
        "tests": tests, "minutes": round((time.time() - started) / 60, 1),
    }
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    with LEDGER.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(line, ensure_ascii=False) + "\n")


# ---------------------------------------------------------------- planning files

def change_dir(state_or_name):
    name = state_or_name["change"] if isinstance(state_or_name, dict) else state_or_name
    return ROOT / "openspec" / "changes" / name


def resolve_change(arg):
    words = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9}
    base = ROOT / "openspec" / "changes"
    if (base / arg).is_dir():
        return arg
    number = words.get(arg.lower()) or (int(arg) if arg.isdigit() else None)
    if number is None:
        raise Refused(f"«{arg}» is neither a change number nor a change folder.")
    found = sorted(p.name for p in base.glob(f"{number:03d}-*") if p.is_dir())
    if len(found) != 1:
        raise Refused(f"Change {number:03d} matches {len(found)} folders: {', '.join(found) or 'none'}.")
    return found[0]


SLICE_HEAD = re.compile(r"^## (\d+)\. Slice (\d+) · (.+?)\s*$")


def slices(change):
    """The slice map: [{number, name, status, delivers: [(capability, requirement)]}]."""
    path = change_dir(change) / "tasks.md"
    found, current = [], None
    for line in path.read_text(encoding="utf-8").splitlines():
        head = SLICE_HEAD.match(line)
        if head:
            current = {"number": int(head.group(2)), "name": head.group(3), "status": "pending", "delivers": []}
            found.append(current)
        elif line.startswith("## "):
            current = None
        elif current and line.startswith("- **Status:**"):
            current["status"] = line.split("**Status:**", 1)[1].strip()
        elif current and line.startswith("- **Delivers:**"):
            for part in line.split("**Delivers:**", 1)[1].split(";"):
                capability = re.search(r"`([^`]+)`", part)
                if capability:
                    current["delivers"] += [(capability.group(1), name) for name in re.findall(r"«([^»]+)»", part)]
    if not found:
        raise Refused(f"{path.relative_to(ROOT)} has no `## N. Slice N · <name>` heading.")
    return found


def set_slice_status(change, number, status):
    path = change_dir(change) / "tasks.md"
    lines, inside, done = path.read_text(encoding="utf-8").splitlines(keepends=True), False, False
    for index, line in enumerate(lines):
        head = SLICE_HEAD.match(line)
        if head:
            inside = int(head.group(2)) == number
        elif inside and line.startswith("- **Status:**"):
            lines[index] = f"- **Status:** {status}\n"
            done = True
    if not done:
        raise Refused(f"Slice {number} has no `- **Status:**` line in tasks.md.")
    path.write_text("".join(lines), encoding="utf-8")


def slice_scenarios(change, slice_):
    """Every scenario of the requirements the slice delivers, as a set of names."""
    names, problems = set(), []
    by_capability = {}
    for capability, requirement in slice_["delivers"]:
        by_capability.setdefault(capability, set()).add(requirement)
    for capability, wanted in by_capability.items():
        spec = change_dir(change) / "specs" / capability / "spec.md"
        if not spec.exists():
            problems.append(f"no spec file for capability `{capability}`")
            continue
        current, seen = None, set()
        for line in spec.read_text(encoding="utf-8").splitlines():
            if line.startswith("### Requirement:"):
                current = line.split(":", 1)[1].strip()
                seen.add(current)
            elif line.startswith("#### Scenario:") and current in wanted:
                names.add(line.split(":", 1)[1].strip())
        problems += [f"`{capability}` has no requirement «{name}»" for name in sorted(wanted - seen)]
    if not slice_["delivers"]:
        problems.append("the slice has no **Delivers** line")
    return names, problems


PLAN_ENTRY = re.compile(r"^- \[([ x])\] (T\d+\.\d+)\b(.*?)«(.+)»[^«»]*$")


def plan_file(state):
    found = sorted((change_dir(state) / "test-plans").glob(f"slice-{state['slice']:02d}-*.md"))
    if len(found) != 1:
        raise Refused(f"Expected one test plan for slice {state['slice']}, found {len(found)}.")
    return found[0]


def plan_entries(state):
    """[{id, ticked, scenario, ui}] in file order."""
    entries = []
    for line in plan_file(state).read_text(encoding="utf-8").splitlines():
        match = PLAN_ENTRY.match(line)
        if match:
            entries.append({"id": match.group(2), "ticked": match.group(1) == "x",
                            "scenario": match.group(4), "ui": "[ui]" in match.group(3)})
    return entries


def full_id(state, short):
    """`T1.1` becomes `001-S02-T1.1`: unique across slices and changes."""
    return f"{state['change'][:3]}-S{state['slice']:02d}-{short}"


BY_HAND = "## Checked at acceptance"


def by_hand(state):
    """Scenarios the plan leaves to the acceptance walk: {scenario: reason}."""
    found, inside = {}, False
    for line in plan_file(state).read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            inside = line.strip() == BY_HAND
        elif inside and line.startswith("- «"):
            name, _, reason = line[3:].partition("»")
            found[name] = reason.lstrip(": ").strip()
    return found


def plan_assumptions(state):
    """Choices the planner made alone, as listed under `## Assumptions`."""
    found, inside = [], False
    for line in plan_file(state).read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            inside = line.strip() == "## Assumptions"
        elif inside and line.startswith("- ") and not is_none(line[2:]):
            found.append(line[2:].strip())
    return found


DECISION = re.compile(r"^(?:\[([\w-]+)\]\s*)?(.*)$")
DECISION_LINE = re.compile(r"^- D(\d+) (.*)$")


def record_decisions(state):
    """Write the slice's accepted assumptions to decisions/<part>.md. A later value replaces an earlier one."""
    found = list(dict.fromkeys(plan_assumptions(state) + state.get("assumptions", [])))
    specs = [ROOT / "openspec" / "specs", change_dir(state) / "specs"]
    parts = {folder.name for base in specs if base.exists() for folder in base.iterdir() if folder.is_dir()}
    written = []
    for entry in found:
        part, text = DECISION.match(entry).groups()
        part = part if part in parts else "general"
        path = ROOT / "decisions" / f"{part}.md"
        path.parent.mkdir(exist_ok=True)
        lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else [
            f"# Decisions · {part}", "",
            "Choices the AI made without asking. To change one, name its id.", ""]
        name = re.match(r"«.+?»", text)
        key = name.group(0) if name else text
        ids, same = [0], None
        for index, line in enumerate(lines):
            match = DECISION_LINE.match(line)
            if match:
                ids.append(int(match.group(1)))
                if match.group(2).startswith(key):
                    same = (index, match.group(1))
        text, _, options = text.partition(" Other options: ")
        source = f" (change {state['change'][:3]}, slice {state['slice']})"
        more = [f"  - Other options: {options}"] if options else []
        if same:
            end = same[0] + 1
            while end < len(lines) and lines[end].startswith("  "):
                end += 1
            lines[same[0]:end] = [f"- D{same[1]} {text}{source}"] + more
        else:
            lines += [f"- D{max(ids) + 1} {text}{source}"] + more
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        written.append(path.relative_to(ROOT).as_posix())
    return sorted(set(written))


def show_assumptions(found):
    return [f"- Assumptions, decided without asking: {len(found)}"] + [f"  - {a}" for a in found] if found else []


def coverage(state):
    """Scenarios with no plan entry, and plan entries that name no scenario of the slice."""
    slice_ = next(s for s in slices(state["change"]) if s["number"] == state["slice"])
    scenarios, problems = slice_scenarios(state["change"], slice_)
    planned = {entry["scenario"] for entry in plan_entries(state)}
    manual = by_hand(state)
    problems += [f"no test for scenario «{name}»" for name in sorted(scenarios - planned - set(manual))]
    problems += [f"«{name}» is left to acceptance with no reason" for name, why in sorted(manual.items()) if not why]
    named = planned | set(manual)
    problems += [f"plan names «{name}», which is not a scenario of this slice" for name in sorted(named - scenarios)]
    ids = [entry["id"] for entry in plan_entries(state)]
    problems += [f"id {i} appears twice in the plan" for i in sorted({i for i in ids if ids.count(i) > 1})]
    return len(scenarios), problems


def tick(state, short_ids):
    path = plan_file(state)
    lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    for index, line in enumerate(lines):
        match = PLAN_ENTRY.match(line.rstrip("\n"))
        if match and match.group(2) in short_ids:
            lines[index] = line.replace("- [ ]", "- [x]", 1)
    path.write_text("".join(lines), encoding="utf-8")


# ---------------------------------------------------------------- test results

# Runners that cannot put `-` or `.` in a test name may write `001_S02_T1_1`.
TEST_ID = re.compile(r"(?<![0-9A-Za-z])(\d{3})[-_]S(\d{2})[-_]T(\d+)[._](\d+)(?![0-9])")


SHORT_ID = re.compile(r"(?<![0-9A-Za-z-])T(\d+)\.(\d+)(?![0-9])")


def test_results(state):
    """Run the suite with a JUnit report. Returns {test: [statuses]} or None when not configured.

    A test is keyed by its full id. A test from before the kit carried full ids holds only a
    short id (`T1.1`): it is keyed to the slice named by `legacy_ids_slice` in the config.
    Any other test is keyed by its name, so a failure in it is never missed.
    """
    cfg = config()
    command, report = cfg.get("test_report_command", ""), cfg.get("test_report_file", "")
    if not command or not report:
        return None
    path = ROOT / cfg.get("workdir", ".") / report
    path.unlink(missing_ok=True)
    code, output = run(command, ROOT / cfg.get("workdir", "."))
    if not path.exists():
        raise Refused(f"`{command}` wrote no report at {report} (exit {code}).\n{output[-2000:]}")
    results = {}
    for case in ET.parse(path).getroot().iter("testcase"):
        name = case.get("name", "")
        match, short = TEST_ID.search(name), SHORT_ID.search(name)
        if match:
            test = "{}-S{}-T{}.{}".format(*match.groups())
        elif short and cfg.get("legacy_ids_slice"):
            test = f"{state['change'][:3]}-S{int(cfg['legacy_ids_slice']):02d}-T{short.group(1)}.{short.group(2)}"
        else:
            test = f"«{name}»"
        if case.find("skipped") is not None:
            status = "skip"
        elif case.find("failure") is not None or case.find("error") is not None:
            status = "fail"
        else:
            status = "pass"
        results.setdefault(test, []).append(status)
    return results


def red_check(state):
    """Every new test exists once and fails. Every earlier test still passes.

    In a return round the new tests come from mutation gaps: the code is already right and the
    test was missing. Such a test passes at once, and the mutation step proves it kills its mutant.
    """
    results = test_results(state)
    if results is None:
        return None
    new = {full_id(state, short) for short in state["new_tests"]}
    problems = []
    state["red_passing"] = []
    for test in sorted(new):
        statuses = results.get(test, [])
        if not statuses:
            problems.append(f"test {test}: no test carries this id in its name")
        elif len(statuses) > 1:
            problems.append(f"test {test}: {len(statuses)} tests carry this id; one entry is one test")
        elif statuses[0] == "pass" and state["round"] > 0:
            state["red_passing"].append(test)
        elif statuses[0] == "pass":
            problems.append(f"test {test}: it passes before any implementation, so it checks nothing")
        elif statuses[0] == "skip":
            problems.append(f"test {test}: it is skipped; a red test must run and fail")
    for test, statuses in sorted(results.items()):
        if test not in new and "fail" in statuses:
            problems.append(f"test {test}: an earlier test now fails; red must not break approved behavior")
    return problems


# ---------------------------------------------------------------- agent reports

FIELD = re.compile(r"^([A-Z][A-Z -]{2,}):[ \t]*(.*)$")


def parse_report(text):
    """Split an agent's final report into {FIELD: text}. The last value of a field wins."""
    fields, current = {}, None
    for line in text.splitlines():
        match = FIELD.match(line)
        if match:
            current = match.group(1).strip()
            fields[current] = match.group(2)
        elif current:
            fields[current] += "\n" + line
    return {key: value.strip() for key, value in fields.items()}


def is_none(value):
    value = (value or "").strip().strip('"').lower()
    return value in ("", "none", "none.", '(or "none")') or value.startswith("none ")


def items(value):
    return [line.strip()[2:].strip() for line in (value or "").splitlines() if line.strip().startswith("- ")]


def report_path(state, agent=None):
    name = state["step"] + (f".{agent}" if agent else "")
    return REPORTS / f"{name}.txt"


def read_report(state, agent=None):
    path = report_path(state, agent)
    if not path.exists() or not path.read_text(encoding="utf-8").strip():
        raise Refused(f"No report at {path.relative_to(ROOT)}. Save the agent's final report there, then run `done`.")
    return path.read_text(encoding="utf-8")


def need(fields, name, agent):
    if name not in fields:
        raise Refused(f"The {agent} report has no `{name}:` line. Ask the agent for its report in the exact format.")
    return fields[name]


# ---------------------------------------------------------------- actions

class Action(Exception):
    """Something the orchestrator or the user must do. Printing it ends `next`."""


def go(state, step):
    state["step"] = step
    state["step_started"] = time.time()
    save_state(state)


def stop(state, reason, text, resume_step, spec=False):
    state["stop"] = {"reason": reason, "text": text, "resume": resume_step, "turn": user_turn()}
    state["spec_window"] = state.get("spec_window") or spec
    ledger(state, "stop", reason)
    save_state(state)
    raise Action()


def open_gate(state, gate, show, question, choices):
    if state.get("gate", {}).get("id") != gate:
        state["gate"] = {"id": gate, "turn": user_turn()}
        save_state(state)
    lines = [f"GATE: {gate}", "🟨 YOUR CALL — show the user exactly this, then stop and wait:", ""] + show + ["", question, ""]
    lines += ["When the user replies, run one of:"] + [f"  {SELF} answer {choice}" for choice in choices]
    raise Action("\n".join(lines))


def agents(state, briefs):
    """Ask the orchestrator to start one or more agents."""
    REPORTS.mkdir(parents=True, exist_ok=True)
    many = len(briefs) > 1
    lines = [f"STEP: {state['step']}"]
    lines.append("DO: start these agents in parallel, each with exactly its brief:" if many
                 else "DO: start this agent with exactly this brief:")
    for agent, brief in briefs:
        path = report_path(state, agent if many else None)
        path.unlink(missing_ok=True)
        lines += ["", f"--- agent: {agent}", brief.strip(), f"--- save its final report to: {path.relative_to(ROOT)}"]
    lines += ["", f"THEN: {SELF} done"]
    raise Action("\n".join(lines))


def base_brief(state):
    return (f"Change folder: {change_dir(state).relative_to(ROOT)}\n"
            f"Slice: {state['slice']} · {state['slice_name']}\n")


def verbatim(label, text):
    return f"\n{label}, quoted verbatim:\n<<<\n{text.strip()}\n>>>\n" if text and text.strip() else ""


# ---------------------------------------------------------------- the steps

def begin_slice(state, slice_):
    state.update({
        "slice": slice_["number"], "slice_name": slice_["name"], "round": 0,
        "retries": {}, "new_tests": [], "changed_files": [], "stories": "none",
        "feedback": "", "refactor": "", "audit_agents": [], "after_audit": "mutation.agent", "locked_tests": [],
        "non_blocking": [], "assumptions": [], "gate": {}, "stop": None, "spec_window": False,
    })
    set_slice_status(state["change"], slice_["number"], "in progress")
    go(state, "plan.agent")


def retry(state, counter, findings, back_to):
    """Send findings back to an agent, or stop after two failed rounds."""
    count = state["retries"].get(counter, 0) + 1
    state["retries"][counter] = count
    state["feedback"] = findings
    if count > MAX_RETRIES:
        ledger(state, "fail", f"{counter}: round {count}")
        stop(state, f"{counter} failed {MAX_RETRIES} rounds", findings, back_to)
    ledger(state, "retry", f"{counter}: round {count}")
    go(state, back_to)


def step_plan_agent(state):
    brief = base_brief(state) + verbatim("The user's feedback on the test plan", state["feedback"])
    agents(state, [("test-planner", brief)])


def done_plan_agent(state):
    fields = parse_report(read_report(state))
    tests = need(fields, "TESTS", "test-planner")
    state["plan_notes"] = need(fields, "NOTES", "test-planner")
    state["feedback"] = ""
    if not re.match(r"[1-9]", tests):
        ledger(state, "no tests")
        stop(state, "manual slice", "The planner found no behavior to test. This slice is manual setup: "
             "list its tasks for the user. When they say it is done, run `resume`.", "slice.close")
    ledger(state, "written", tests)
    go(state, "plan.coverage")


def step_plan_coverage(state):
    total, problems = coverage(state)
    state["coverage"] = {"scenarios": total, "problems": problems}
    known = set(state.get("locked_tests", []))
    state["new_tests"] = [e["id"] for e in plan_entries(state) if not e["ticked"] and e["id"] not in known]
    ledger(state, "gap" if problems else "complete", f"{total} scenarios", len(state["new_tests"]))
    go(state, "plan.gate")


def step_plan_gate(state):
    cover, notes = state["coverage"], state.get("plan_notes", "none")
    clean = not cover["problems"] and is_none(notes) and (state["round"] > 0 or not by_hand(state))
    count = len(state["new_tests"])
    if clean and (state["round"] > 0 or (read_json(PREFS, {}) or {}).get("preapprove_test_plans")):
        why = "return round" if state["round"] > 0 else "pre-approved"
        print(f"Test plan {why}: {count} tests, full coverage — {plan_file(state).relative_to(ROOT)}")
        if state["round"] == 0:
            for line in show_assumptions(plan_assumptions(state)):
                print(f"⚠️ {line.strip()}")
        ledger(state, why)
        return go(state, "red.unlock")
    show = [f"- Test plan: {plan_file(state).relative_to(ROOT)}", f"- Tests to write: {count}",
            f"- Coverage: {cover['scenarios']} scenarios, " + ("all covered" if not cover["problems"] else f"{len(cover['problems'])} problems")]
    show += [f"  - {p}" for p in cover["problems"]]
    manual = by_hand(state)
    if manual:
        show.append(f"- 🧍 No automated test, you check these by hand at acceptance: {len(manual)}")
        show += [f"  - «{name}»: {why}" for name, why in manual.items()]
    show += show_assumptions(plan_assumptions(state))
    show.append(f"- Planner notes: {notes}")
    open_gate(state, "plan", show, "Do you approve this test plan, or what should change?",
              ["approve", 'changes "<the user\'s words, verbatim>"'])


def answer_plan(state, choice, text):
    if choice == "approve":
        if state["coverage"]["problems"]:
            raise Refused("The plan has coverage problems. It cannot be approved; ask for changes.")
        ledger(state, "approved")
        return go(state, "red.unlock")
    state["feedback"] = need_text(text)
    ledger(state, "changes")
    go(state, "plan.agent")


def step_red_unlock(state):
    code, output = lock_tool("status")
    lock_tool("unlock", "--keep-baseline") if output.startswith("locked") or "baseline" in output else lock_tool("unlock")
    go(state, "red.agent")


def step_red_agent(state):
    ids = "\n".join(f"- {short} → name the test `{full_id(state, short)} «<scenario>»`" for short in state["new_tests"])
    brief = (base_brief(state) + f"Test plan: {plan_file(state).relative_to(ROOT)}\n"
             f"Write exactly these tests. Each test's name starts with its full id:\n{ids}\n"
             + verbatim("Findings to fix from the last round", state["feedback"]))
    agents(state, [("test-writer", brief)])


def done_red_agent(state):
    fields = parse_report(read_report(state))
    need(fields, "MUST FAIL", "test-writer")
    state["red"] = {key: fields.get(key, "") for key in ("MUST FAIL", "STATIC", "TESTS", "NOTES")}
    state["test_files"] = sorted({item.split("::")[0].strip() for item in items(fields.get("TESTS"))})
    state["feedback"] = ""
    code, output = lock_tool("status")
    if "baseline" in output:
        code, output = lock_tool("verify", "--baseline")
        if code:
            ledger(state, "lock violated")
            stop(state, "red changed approved tests", output, "red.agent")
    ledger(state, "written", state["red"]["MUST FAIL"])
    go(state, "red.audit")


def step_red_audit(state):
    ids = ", ".join(full_id(state, short) for short in state["new_tests"])
    brief = (base_brief(state) + f"Test plan: {plan_file(state).relative_to(ROOT)}\n"
             f"Test ids: {ids}\nTest files:\n" + "\n".join(f"- {f}" for f in state["test_files"]))
    agents(state, [("test-auditor", brief)])


def done_red_audit(state):
    fields = parse_report(read_report(state))
    verdict = need(fields, "VERDICT", "test-auditor")
    if verdict.startswith("FAIL"):
        return retry(state, "red", fields.get("FINDINGS", ""), "red.agent")
    ledger(state, "pass")
    go(state, "red.check")


def step_red_check(state):
    problems = red_check(state)
    if problems is None:
        state["red"]["CHECK"] = "⚠️ skipped: no test_report_command, so failures were not checked by the script"
    elif problems:
        return retry(state, "red", "\n".join(f"- {p}" for p in problems), "red.agent")
    else:
        passing = len(state.get("red_passing", []))
        state["red"]["CHECK"] = f"{len(state['new_tests']) - passing} new tests fail, earlier tests pass"
        if passing:
            state["red"]["CHECK"] += (f". {passing} new tests already pass: they pin behavior the code has, "
                                      "and mutation will prove they catch a wrong version")
    ledger(state, "pass", state["red"]["CHECK"])
    go(state, "red.gate")


def step_red_gate(state):
    red = state["red"]
    show = [f"- Must fail: {red['MUST FAIL']}", f"- Red check: {red['CHECK']}", f"- Static: {red['STATIC']}",
            "- Test audit: PASS", f"- Test-writer notes: {red['NOTES'] or 'none'}"]
    if (read_json(PREFS, {}) or {}).get("preapprove_red"):
        print("Red pre-approved: the tests are locked without stopping.")
        for line in show:
            print(line)
        for line in show_assumptions(plan_assumptions(state)):
            print(f"⚠️ {line.strip()}")
        ledger(state, "pre-approved")
        return answer_red(state, "approve", "")
    open_gate(state, "red", show,
              "Approving locks these tests. Do you approve red? You may add a refactor request for after green.",
              ["approve", 'approve "<refactor request, verbatim>"', 'changes "<the user\'s words, verbatim>"'])


def answer_red(state, choice, text):
    if choice != "approve":
        state["feedback"] = need_text(text)
        ledger(state, "changes")
        return go(state, "red.agent")
    state["refactor"] = text or ""
    code, output = lock_tool("lock", f"{state['change']}-slice-{state['slice']}-red")
    if code:
        raise Refused(f"The lock failed:\n{output}")
    state["locked_tests"] = sorted(set(state.get("locked_tests", [])) | set(state["new_tests"]))
    state["retries"] = {}
    ledger(state, "approved and locked", output, len(state["new_tests"]))
    if state["new_tests"] and len(state.get("red_passing", [])) == len(state["new_tests"]):
        # Nothing to implement: every new test pins behavior the code already has.
        tick(state, state["new_tests"])
        print("Every new test already passes, so green and the audits are skipped: no code changes.")
        return go(state, "mutation.agent")
    go(state, "green.agent")


def step_green_agent(state):
    brief = (base_brief(state) + "Test files:\n" + "\n".join(f"- {f}" for f in state["test_files"]) + "\n"
             + verbatim("Failures or findings to fix", state["feedback"]))
    agents(state, [("implementer", brief)])


def note_changes(state, fields):
    known = state.setdefault("assumptions", [])
    known += [a for a in items(fields.get("ASSUMPTIONS")) if not is_none(a) and a not in known]
    state["changed_files"] = sorted(set(state["changed_files"]) | set(items(fields.get("CHANGED FILES"))))
    if not is_none(fields.get("STORIES")):
        state["stories"] = fields["STORIES"]


def suite_failures(state):
    """Failing tests after an implementation step, as text; '' when the suite is green."""
    results = test_results(state)
    if results is None:
        cfg = config()
        code, output = run(cfg["test_summary_command"], ROOT / cfg.get("workdir", "."))
        return output[-4000:] if code else ""
    failing = sorted(test for test, statuses in results.items() if "fail" in statuses)
    return "\n".join(f"- test {test} fails" for test in failing)


def check_lock(state, back_to):
    code, output = lock_tool("verify")
    if code:
        ledger(state, "lock violated")
        stop(state, "locked tests or locked config changed", output, back_to)


def done_green_agent(state):
    fields = parse_report(read_report(state))
    need(fields, "CHANGED FILES", "implementer")
    note_changes(state, fields)
    state["feedback"] = ""
    check_lock(state, "green.agent")
    failures = suite_failures(state)
    if failures:
        return retry(state, "green", failures, "green.agent")
    tick(state, state["new_tests"])
    after = "refactor.agent" if state["refactor"] else "verify.run"
    ledger(state, "green", "", len(state["new_tests"]))
    asks = [f"{key}: {fields[key]}" for key in ("SUSPECT TESTS", "NOTES") if not is_none(fields.get(key))]
    if asks:
        stop(state, "the implementer needs the user", "\n".join(asks), after)
    go(state, after)


def step_refactor_agent(state):
    agents(state, [("refactorer", base_brief(state) + verbatim("The user's refactor request", state["refactor"]))])


def done_refactor_agent(state):
    fields = parse_report(read_report(state))
    note_changes(state, fields)
    state["refactor"] = ""
    check_lock(state, "refactor.agent")
    failures = suite_failures(state)
    if failures:
        ledger(state, "fail")
        stop(state, "the refactor broke the suite", failures, "verify.run")
    ledger(state, "done")
    go(state, "verify.run")


def step_verify_run(state):
    cfg = config()
    check_lock(state, "verify.run")
    if not cfg.get("verify_command"):
        print("⚠️ verify_command is empty: only the test suite is checked for this slice.")
        failures = suite_failures(state)
        if failures:
            return retry(state, "verify", failures, "verify.fix")
    else:
        code, output = run(cfg["verify_command"], ROOT / cfg.get("workdir", "."))
        if code:
            return retry(state, "verify", output[-6000:], "verify.fix")
    state["retries"].pop("verify", None)
    ledger(state, "pass")
    go(state, "audit.agents")


def done_fix(state):
    """An implementer fix for VERIFY, an audit, or acceptance. VERIFY runs again after it."""
    fields = parse_report(read_report(state))
    note_changes(state, fields)
    state["feedback"] = ""
    ledger(state, "fixed")
    go(state, "verify.run")


def audit_list(state):
    wanted = ["reviewer", "security-auditor"]
    if config().get("design_mcp_server") and any(e["ui"] for e in plan_entries(state)):
        wanted.append("design-auditor")
    return wanted


def step_audit_agents(state):
    if not state["audit_agents"]:
        state["audit_agents"] = audit_list(state)
        save_state(state)
    files = "\n".join(f"- {f}" for f in state["changed_files"])
    briefs = []
    for agent in state["audit_agents"]:
        extra = f"Stories: {state['stories']}\n" if agent == "design-auditor" else ""
        briefs.append((agent, base_brief(state) + f"Changed files:\n{files}\n{extra}"))
    agents(state, briefs)


EASY = "[easy]"


def easy_issue(item):
    """A spec issue the auditor tagged as cheap to undo. Untagged means the user decides."""
    text = item.lower()
    # Auditors may put a file path before the tag. Any [ask] on the line wins.
    return EASY in text and "[ask]" not in text


def done_audit_agents(state):
    names = state["audit_agents"]
    many = len(names) > 1
    reports = {a: parse_report(read_report(state, a if many else None)) for a in names}
    blockers, blocking, spec, easy, blocked = [], [], [], [], []
    for agent, fields in reports.items():
        verdict = need(fields, "VERDICT", agent)
        if verdict.startswith("BLOCKED"):
            blocked.append(agent)
        # The report block's closing fence is not part of the last field.
        issues = chr(10).join(line for line in fields.get("SPEC ISSUES", "").splitlines()
                           if not line.strip().startswith("```")).strip()
        if not is_none(issues):
            for item in items(issues) or [issues]:
                (easy if easy_issue(item) else spec).append(f"{agent}: {item}")
        if not is_none(fields.get("BLOCKING")):
            blockers.append(agent)
            blocking += [f"{agent}: {item}" for item in items(fields["BLOCKING"])]
        notes = [f"{agent}: {item}" for item in items(fields.get("NON-BLOCKING"))]
        state["non_blocking"] += [note for note in notes if note not in state["non_blocking"]]
    FINDINGS.parent.mkdir(parents=True, exist_ok=True)
    with FINDINGS.open("a", encoding="utf-8") as handle:
        for kind, found in (("spec issue", spec), ("easy spec issue", easy), ("blocking", blocking)):
            handle.writelines(f"- slice {state['slice']} · {kind} · {line}\n" for line in found)
    if blocked:
        state["audit_agents"] = blocked
        ledger(state, "blocked")
        stop(state, "the design tool is down", "Ask the user to bring the design tool up.", "audit.agents")
    if spec:
        ledger(state, "spec issues", str(len(spec)))
        stop(state, "spec issues", "\n".join(f"- {s}" for s in spec + easy)
             + f"\nCode is not changed for a spec problem. Hand off: /opsx:update {state['change'][:3]}",
             "audit.agents", spec=True)
    if blocking:
        state["audit_agents"] = blockers
        retry(state, "audit", "\n".join(f"- {b}" for b in blocking), "audit.fix")
    else:
        state["audit_agents"], after = [], state["after_audit"]
        state["after_audit"] = "mutation.agent"
        state["retries"].pop("audit", None)
        ledger(state, "pass", f"{len(state['non_blocking'])} non-blocking")
        go(state, after)
    if easy:
        # Cheap to undo, so no stop: fix the planning text first, then carry on where the audit pointed.
        state.update({"spec_fix": easy, "after_spec_fix": state["step"], "spec_window": True})
        ledger(state, "easy spec issues", str(len(easy)))
        go(state, "spec.fix")


def step_spec_fix(state):
    lines = [f"STEP: {state['step']}",
             "DO: settle these spec issues yourself, without asking the user. Edit no code and no test.", ""]
    lines += [f"- {item}" for item in state["spec_fix"]]
    lines += ["", "For each one:",
              "- take the recommended fix: design.md wording, a known limit (also a BACKLOG.md line), "
              "or a scenario under a requirement this slice delivers (also in specs.md)",
              "- log it in decisions/to-review.md",
              "- if it turns out to be on the Always ask list of .claude/rules/workflow.md, leave it and ask the user",
              "", f"THEN: {SELF} done"]
    raise Action("\n".join(lines))


def done_spec_fix(state):
    state["non_blocking"] += [f"spec issue settled without asking: {item}" for item in state["spec_fix"]]
    after = state["after_spec_fix"]
    state.update({"spec_fix": [], "spec_window": False})
    ledger(state, "fixed")
    if coverage(state)[1]:
        # A new scenario needs its test: a return round, which later runs every audit again.
        state.update({"round": state["round"] + 1, "audit_agents": [], "feedback": "", "plan_notes": "none"})
        return go(state, "plan.agent")
    go(state, after)


def step_fix(state):
    agents(state, [("implementer", base_brief(state) + verbatim("Fix exactly this", state["feedback"]))])


def step_mutation_agent(state):
    if not config().get("mutation_command"):
        print("⚠️ mutation_command is empty: mutation testing is skipped for this slice.")
        return go(state, "accept.agent")
    agents(state, [("mutation-auditor", base_brief(state) + f"Test plan: {plan_file(state).relative_to(ROOT)}\n")])


ENTRY_START = re.compile(r"^\s*- \[ \] T\d+\.\d+")


def proposed_entries(blocking):
    """Lift the proposed test entries out of the mutation report, at plan indentation."""
    lines, block = blocking.splitlines(), []
    out = []
    for line in lines:
        if ENTRY_START.match(line):
            if block:
                out.append(block)
            indent = len(line) - len(line.lstrip())
            block = [(indent, line)]
        elif block and line.strip() and len(line) - len(line.lstrip()) > block[0][0]:
            block.append((block[0][0], line))
        elif block:
            out.append(block)
            block = []
    if block:
        out.append(block)
    return ["\n".join(line[indent:] for indent, line in entry) for entry in out]


def done_mutation_agent(state):
    fields = parse_report(read_report(state))
    blocking = need(fields, "BLOCKING", "mutation-auditor")
    count = re.match(r"\d+", blocking)
    if not count:
        raise Refused("The mutation report's `BLOCKING:` line does not start with a count.")
    if int(count.group()) == 0:
        ledger(state, "pass", fields.get("MUTANTS", ""))
        return go(state, "accept.agent")
    entries = proposed_entries(blocking)
    if not entries:
        raise Refused("The mutation report blocks but proposes no test entry in plan format.")
    state["round"] += 1
    path = plan_file(state)
    text = path.read_text(encoding="utf-8")
    addition = f"## Return round {state['round']} · mutation gaps\n\n" + "\n\n".join(entries) + "\n\n"
    marker = "## Summary"
    text = text.replace(marker, addition + marker, 1) if marker in text else text.rstrip("\n") + "\n\n" + addition
    path.write_text(text, encoding="utf-8")
    state["plan_notes"] = "none"
    ledger(state, "return round", fields.get("MUTANTS", ""), len(entries))
    go(state, "plan.coverage")


def step_accept_agent(state):
    manual = "".join(f"- «{name}»: {why}\n" for name, why in by_hand(state).items())
    brief = base_brief(state) + f"Test plan: {plan_file(state).relative_to(ROOT)}\n"
    if manual:
        brief += f"These scenarios have no automated test. Each one needs its own step:\n{manual}"
    agents(state, [("acceptance-writer", brief)])


def done_accept_agent(state):
    fields = parse_report(read_report(state))
    state["acceptance"] = {"files": items(need(fields, "FILES", "acceptance-writer")),
                           "start": fields.get("START COMMAND", "").strip()}
    ledger(state, "written")
    go(state, "accept.gate")


def step_accept_gate(state):
    acc = state["acceptance"]
    show = ["- Checklist: " + ", ".join(acc["files"]),
            "- 🟧 YOU RUN, from the repo root: " + (acc["start"] or "⚠️ no start command is configured"),
            f"- Non-blocking findings: {len(state['non_blocking'])}"]
    show += [f"  - {line}" for line in state["non_blocking"]]
    show += show_assumptions(list(dict.fromkeys(plan_assumptions(state) + state.get("assumptions", []))))
    open_gate(state, "acceptance", show, "Do you accept this slice, or what is wrong?",
              ["approve", 'problem "<the user\'s words, verbatim>"   (the specs already cover it)',
               'behavior "<the user\'s words, verbatim>"  (it changes what the product does)'])


def answer_acceptance(state, choice, text):
    if choice == "approve":
        ledger(state, "accepted")
        return go(state, "slice.close")
    if choice == "behavior":
        ledger(state, "behavior change")
        stop(state, "behavior change", need_text(text) + f"\nHand off: /opsx:update {state['change'][:3]}",
             "accept.gate", spec=True)
    state["feedback"] = need_text(text)
    state["after_audit"] = "accept.gate"
    ledger(state, "problem")
    go(state, "accept.fix")


def step_slice_close(state):
    for path in record_decisions(state):
        print(f"⚠️ The AI's choices are saved in {path}")
    set_slice_status(state["change"], state["slice"], "accepted")
    print(f"Slice {state['slice']} · {state['slice_name']} is accepted. Its tests stay locked.")
    print("🟧 YOU RUN — suggest a commit for this slice to the user.")
    following = next((s for s in slices(state["change"]) if s["status"] != "accepted"), None)
    if following:
        return begin_slice(state, following)
    go(state, "archive")


def step_archive(state):
    binary = config().get("openspec_command", "openspec")
    code, output = run(f'{binary} archive "{state["change"]}" --yes')
    if code:
        stop(state, "archive failed", output, "archive")
    ledger(state, "archived")
    STATE.unlink()
    raise Action(f"Change {state['change']} is archived. 🟧 YOU RUN — suggest the final commit to the user.")


STEPS = {
    "plan.agent": step_plan_agent, "plan.coverage": step_plan_coverage, "plan.gate": step_plan_gate,
    "red.unlock": step_red_unlock, "red.agent": step_red_agent, "red.audit": step_red_audit,
    "red.check": step_red_check, "red.gate": step_red_gate, "green.agent": step_green_agent,
    "refactor.agent": step_refactor_agent, "verify.run": step_verify_run, "verify.fix": step_fix,
    "audit.agents": step_audit_agents, "spec.fix": step_spec_fix, "audit.fix": step_fix, "accept.fix": step_fix,
    "mutation.agent": step_mutation_agent, "accept.agent": step_accept_agent,
    "accept.gate": step_accept_gate, "slice.close": step_slice_close, "archive": step_archive,
}
DONE = {
    "plan.agent": done_plan_agent, "red.agent": done_red_agent, "red.audit": done_red_audit,
    "green.agent": done_green_agent, "refactor.agent": done_refactor_agent, "verify.fix": done_fix,
    "audit.agents": done_audit_agents, "spec.fix": done_spec_fix, "audit.fix": done_fix, "accept.fix": done_fix,
    "mutation.agent": done_mutation_agent, "accept.agent": done_accept_agent,
}
ANSWERS = {"plan": answer_plan, "red": answer_red, "acceptance": answer_acceptance}


def need_text(text):
    if not text or not text.strip():
        raise Refused("This answer needs the user's words, quoted verbatim, as a second argument.")
    return text.strip()


# ---------------------------------------------------------------- commands

def advance(state):
    """Run steps until one needs the orchestrator or the user."""
    try:
        while True:
            if state.get("stop"):
                halt = state["stop"]
                raise Action(f"🟥 STOP — {halt['reason']}\n\n{halt['text']}\n\n"
                             f"Show this to the user and wait. When they have resolved it, run: {SELF} resume")
            STEPS[state["step"]](state)
    except Action as action:
        if str(action):
            print(action)
        elif state.get("stop"):
            return advance(state)


def cmd_start(args):
    if not args:
        raise Refused("Usage: start <change number or folder name>")
    change = resolve_change(args[0])
    existing = read_json(STATE)
    if existing and existing["change"] != change:
        raise Refused(f"A run of {existing['change']} is in progress. Finish it or delete .claude/tdd/state.json.")
    if existing:
        print(f"Resuming {change}: slice {existing['slice']}, step {existing['step']}.")
        return advance(existing)
    binary = config().get("openspec_command", "openspec")
    code, output = run(f'{binary} status --change "{change}" --json')
    if code:
        raise Refused(f"`openspec status` failed:\n{output}")
    status = json.loads(output[output.index("{"):])
    if not status.get("isPlanningComplete", status.get("isComplete")):
        raise Refused(f"Planning is not complete. Hand off: /opsx:continue {change[:3]}")
    todo = next((s for s in slices(change) if s["status"] != "accepted"), None)
    state = {"change": change, "locked_tests": []}
    if todo is None:
        state.update({"slice": 0, "slice_name": "", "round": 0})
        go(state, "archive")
    else:
        begin_slice(state, todo)
    advance(state)


def cmd_done(args):
    state = load_state()
    if state.get("stop") or state["step"] not in DONE:
        raise Refused(f"Step {state['step']} is not waiting for an agent report. Run `next`.")
    try:
        DONE[state["step"]](state)
    except Action:
        pass
    advance(state)


def cmd_answer(args):
    state = load_state()
    gate = state.get("gate", {})
    if not state["step"].endswith(".gate") or not gate.get("id") or state.get("stop"):
        raise Refused("No gate is open. Run `next`.")
    if not args:
        raise Refused("Usage: answer <choice> [\"the user's words\"]")
    need_user_turn(gate.get("turn"), f"The {gate['id']} gate")
    handler, choice = ANSWERS[gate["id"]], args[0]
    allowed = {"plan": ("approve", "changes"), "red": ("approve", "changes"),
               "acceptance": ("approve", "problem", "behavior")}[gate["id"]]
    if choice not in allowed:
        raise Refused(f"The {gate['id']} gate takes: {', '.join(allowed)}.")
    state["gate"] = {}
    try:
        handler(state, choice, args[1] if len(args) > 1 else "")
    except Action:
        pass
    advance(state)


def cmd_resume(args):
    state = load_state()
    halt = state.get("stop")
    if not halt:
        raise Refused("The run is not stopped.")
    need_user_turn(halt.get("turn"), "A stop")
    state["stop"], state["spec_window"] = None, False
    state["retries"] = {}
    ledger(state, "resumed", halt["reason"])
    go(state, halt["resume"])
    advance(state)


def cmd_prefs(args):
    keys = {"preapprove": ("preapprove_test_plans", "Test plans", "plan"),
            "preapprove-red": ("preapprove_red", "Red gates", "red gate")}
    if len(args) != 2 or args[0] not in keys or args[1] not in ("on", "off"):
        raise Refused("Usage: prefs preapprove|preapprove-red on|off")
    key, subject, unit = keys[args[0]]
    write_json(PREFS, {**(read_json(PREFS, {}) or {}), key: args[1] == "on"})
    print(f"{subject} are {'pre-approved' if args[1] == 'on' else 'approved by hand'} from the next {unit} on.")


def cmd_spec_window(args):
    state = load_state()
    if args[:1] not in (["open"], ["close"]):
        raise Refused("Usage: spec-window open|close")
    state["spec_window"] = args[0] == "open"
    save_state(state)
    print("Specs and design.md can be edited." if state["spec_window"] else "Specs and design.md are guarded again.")


def cmd_state(args):
    state = load_state()
    print(f"change: {state['change']}\nslice: {state['slice']} · {state['slice_name']}\n"
          f"step: {state['step']}\nround: {state['round']}\n"
          f"stopped: {state['stop']['reason'] if state.get('stop') else 'no'}\n"
          f"locked tests: {len(state.get('locked_tests', []))}")


def cmd_coverage(args):
    total, problems = coverage(load_state())
    print(f"{total} scenarios, " + ("all covered." if not problems else f"{len(problems)} problems:"))
    print("\n".join(f"- {p}" for p in problems))
    return 1 if problems else 0


def cmd_red_check(args):
    problems = red_check(load_state())
    if problems is None:
        print("⚠️ No test_report_command: the red check cannot run.")
        return 1
    print("Red check passed." if not problems else "\n".join(f"- {p}" for p in problems))
    return 1 if problems else 0


# ---------------------------------------------------------------- doctor

GENERIC = ("skills/tdd/SKILL.md", "agents/*.md", "hooks/*.py")
COMMAND_KEYS = ("test_command", "static_command", "verify_command", "mutation_command", "shot_command")


def file_hashes(base):
    found = {}
    for pattern in GENERIC:
        for path in sorted(base.glob(pattern)):
            found[path.relative_to(base).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return found


def cmd_manifest(args):
    """Kit maintenance: record the version and the hash of every generic file."""
    base = HERE.parents[1]
    version = (HERE.parents[3] / "VERSION").read_text().strip()
    write_json(base / "tdd-manifest.json", {"kit_version": version, "files": file_hashes(base)})
    print(f"Manifest written for kit {version}.")


def cmd_doctor(args):
    bad, warn = [], []
    cfg = read_json(CLAUDE / "tdd-config.json")
    if cfg is None:
        print("❌ .claude/tdd-config.json is missing.")
        return 1
    for key in ("workdir", "source_dir", "tests_dir", "test_command", "test_summary_command", "locked_config"):
        if key not in cfg:
            bad.append(f"tdd-config.json has no `{key}`.")
    bad += [f"`{key}` still holds its placeholder." for key, value in cfg.items()
            if isinstance(value, str) and value.startswith("<")]
    if not cfg.get("test_report_command") or not cfg.get("test_report_file"):
        warn.append("`test_report_command` or `test_report_file` is empty: the red check and ticks cannot be mechanical.")
    manifest = read_json(CLAUDE / "tdd-manifest.json")
    if manifest is None:
        warn.append(".claude/tdd-manifest.json is missing: drift from the kit cannot be checked.")
    else:
        if cfg.get("kit_version") != manifest["kit_version"]:
            bad.append(f"kit_version is {cfg.get('kit_version')!r}, the installed files are {manifest['kit_version']}.")
        current = file_hashes(CLAUDE)
        for name, digest in manifest["files"].items():
            if name not in current:
                bad.append(f"generic file .claude/{name} is missing.")
            elif current[name] != digest:
                warn.append(f"generic file .claude/{name} differs from the kit.")
    binary, pin = cfg.get("openspec_command", "openspec"), cfg.get("openspec_version", "")
    code, version = run(f"{binary} --version")
    if code:
        bad.append("the OpenSpec CLI does not run.")
    elif not pin:
        warn.append(f"`openspec_version` is not pinned (installed: {version.splitlines()[-1]}).")
    elif not version.splitlines()[-1].startswith(pin):
        bad.append(f"OpenSpec is {version.splitlines()[-1]}, the kit is pinned to {pin}.")
    if not (CLAUDE / "commands" / "opsx" / "update.md").exists() and not (CLAUDE / "skills" / "openspec-update-change").exists():
        warn.append("no `/opsx:update` command is installed for this tool.")
    for path in sorted((CLAUDE / "agents").glob("*.md")):
        text = path.read_text(encoding="utf-8")
        tools = re.search(r"^tools:(.*)$", text, re.M)
        runs = [key for key in COMMAND_KEYS if re.search(rf"\b[Rr]un[^.\n]*`{key}`", text)]
        if runs and tools and "Bash" not in tools.group(1):
            bad.append(f"agent {path.stem} is told to run `{runs[0]}` but has no Bash tool.")
    settings = (CLAUDE / "settings.json").read_text(encoding="utf-8") if (CLAUDE / "settings.json").exists() else ""
    for hook, what in (("hook-prompt", "gate replies are not checked"), ("hook-edit", "specs are not guarded")):
        if f"tdd.py\\\" {hook}" not in settings and f"tdd.py {hook}" not in settings:
            warn.append(f"the `{hook}` hook is not in .claude/settings.json: {what}.")
    for line in bad:
        print(f"❌ {line}")
    for line in warn:
        print(f"⚠️ {line}")
    print(f"doctor: {len(bad)} errors, {len(warn)} warnings.")
    return 1 if bad or (warn and "--strict" in args) else 0


# ---------------------------------------------------------------- hooks

def cmd_hook_prompt(args):
    """UserPromptSubmit: count user messages, so a gate reply can be told from a model's own."""
    WORK.mkdir(parents=True, exist_ok=True)
    TURNS.write_text(str((user_turn() or 0) + 1))


def cmd_hook_edit(args):
    """PreToolUse on Write|Edit: during a run, specs and design.md change only in a spec window."""
    state = read_json(STATE)
    if not state or state.get("spec_window"):
        return 0
    try:
        target = (json.load(sys.stdin).get("tool_input") or {}).get("file_path") or ""
        resolved = Path(target).resolve()
        base = change_dir(state).resolve()
        guarded = bool(target) and (resolved == base / "design.md" or resolved.is_relative_to(base / "specs"))
    except Exception as error:
        print(f"A /tdd run is in progress and the edit could not be checked ({error}).", file=sys.stderr)
        return 2
    if guarded:
        print(f"{target} is planning content and a /tdd run is in progress. Specs and design.md change "
              "through /opsx:update after the user agrees: run `tdd.py spec-window open` first.", file=sys.stderr)
        return 2
    return 0


COMMANDS = {
    "start": cmd_start, "next": lambda args: advance(load_state()), "done": cmd_done, "answer": cmd_answer,
    "resume": cmd_resume, "prefs": cmd_prefs, "spec-window": cmd_spec_window, "state": cmd_state,
    "coverage": cmd_coverage, "red-check": cmd_red_check, "doctor": cmd_doctor, "manifest": cmd_manifest,
    "hook-prompt": cmd_hook_prompt, "hook-edit": cmd_hook_edit,
}


def main(argv):
    if not argv or argv[0] not in COMMANDS:
        print(__doc__)
        return 1
    try:
        return COMMANDS[argv[0]](argv[1:]) or 0
    except Refused as refusal:
        print(f"REFUSED: {refusal}")
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
