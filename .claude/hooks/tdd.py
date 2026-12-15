"""Engine of the /tdd pipeline.

The orchestrator model does not carry the pipeline in its head. It runs
`tdd.py next`, does the one thing it prints (start an agent, show a gate, or
stop), reports back with `tdd.py done` or `tdd.py answer`, and repeats.

The only gate is acceptance. The test plan and red do not stop: a plan with
coverage problems goes back to the planner, red locks once its audit passes, a
change to a locked test is undone by the engine, and spec issues are settled and
logged in decisions/. A red that fails twice goes back to the planner, a test the
implementer suspects goes to the test-arbiter, a setup slice goes straight to
acceptance, and a refactor starts from a checkpoint commit it can fall back to.
Only a critical security issue or a new dependency stops for the user.
Everything mechanical (coverage, the red check, ticks, the lock, the ledger,
slice status) happens inside this script.

Commands:
  start [<change>]        begin or resume a change (number or folder name; default:
                          the run in progress, else the lowest-numbered open change)
  next                    run pending mechanical steps, print the next action
  done                    the agent reports for the current step are saved
  answer <choice> [text]  the user's reply to the open gate
  resume ["<words>"]      continue after a STOP; the user's words go where the stop said
  refactor "<request>"    the user's refactor request, run after the next passing VERIFY
  spec-window open|close  allow edits to specs and design.md
  state | coverage | red-check | doctor | manifest
  hook-prompt | hook-edit harness hooks (user turn counter, spec guard)
"""

import hashlib
import json
import os
import re
import shlex
import shutil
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
TURNS = WORK / "turns"
LEDGER = WORK / "rounds.jsonl"
REPORTS = WORK / "reports"
FINDINGS = WORK / "findings.md"
MAX_RETRIES = 2
# Loops never stop for the user. Past this many rounds a runaway is assumed and a new way out is taken.
RUNAWAY_ROUNDS = 6
# After three runaways of the same loop, the failing part moves to a later slice when it can.
MOVE_LATER_AT = 4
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
        raise Refused(f"No run in progress. Start one with: {SELF} start")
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
    return run(f'"{sys.executable}" "{HERE.parent / "tests_lock.py"}" ' + " ".join(f'"{a}"' for a in args))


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
    short id (`T1.1`): it is keyed to the change named by `legacy_ids_change` (default `001`)
    and the slice named by `legacy_ids_slice` in the config.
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
            test = f"{cfg.get('legacy_ids_change', '001')}-S{int(cfg['legacy_ids_slice']):02d}-T{short.group(1)}.{short.group(2)}"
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

    A first round may also hold tests that already pass: a change that removes behavior has to pin
    what must survive. They are accepted only beside at least one failing new test, after the test
    audit. They are locked with the rest and must still pass once the code changes.
    """
    results = test_results(state)
    if results is None:
        return None
    new = {full_id(state, short) for short in state["new_tests"]}
    problems = []
    state["red_passing"] = []
    may_pass = state["round"] > 0 or any(results.get(test) == ["fail"] for test in new)
    for test in sorted(new):
        statuses = results.get(test, [])
        if not statuses:
            problems.append(f"test {test}: no test carries this id in its name")
        elif len(statuses) > 1:
            problems.append(f"test {test}: {len(statuses)} tests carry this id; one entry is one test")
        elif statuses[0] == "pass" and may_pass:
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
TRAILING_FENCE = re.compile(r"(\n[ \t]*```[ \t]*)+$")
CLOSING_FENCE = re.compile(r"^[ \t]*```[ \t]*$")
# A note that asks for one of the two decisions the implementer may stop for: a new package or a security choice.
DECISION_NOTE = re.compile(r"package|dependenc|npm (install|i|add)\b|secur", re.I)


def parse_report(text):
    """Split an agent's final report into {FIELD: text}. The last value of a field wins."""
    fields, current = {}, None
    for line in text.splitlines():
        if current and CLOSING_FENCE.match(line):
            # The report's closing fence ends its last field: text after it is prose, not a value.
            current = None
            continue
        match = FIELD.match(line)
        if match:
            current = match.group(1).strip()
            fields[current] = match.group(2)
        elif current:
            fields[current] += "\n" + line
    # A report often ends by closing its code fence: that line is not part of the last field.
    return {key: TRAILING_FENCE.sub("", value.strip()).strip() for key, value in fields.items()}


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


def stop(state, reason, text, resume_step, spec=False, answers=None, words_to=None):
    """Stop only for a decision the user can make. `answers` says what each reply does.

    words_to: where the user's own words go on `resume "<words>"`: ("spec", step) settles them in a
    spec.fix step then goes to step; ("agent", step) hands them to that agent step as its feedback.
    """
    if answers:
        text += "\n\nYour decision, and what happens:\n" + "\n".join(f"- {a}" for a in answers)
    state["stop"] = {"reason": reason, "text": text, "resume": resume_step, "turn": user_turn(),
                     "words_to": words_to}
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
    commit_before_step(state)
    many = len(briefs) > 1
    lines = [f"STEP: {state['step']}"]
    lines.append("DO: start these agents in parallel, each with exactly its brief:" if many
                 else "DO: start this agent with exactly this brief:")
    targets = config().get("agent_targets") or {}
    for agent, brief in briefs:
        path = report_path(state, agent if many else None)
        path.unlink(missing_ok=True)
        target = targets.get(agent)
        if target:
            lines += ["", f"--- agent: {agent}", delegate_line(target), delegate_task_text(agent, brief)]
        else:
            lines += ["", f"--- agent: {agent}", brief.strip()]
        lines.append(f"--- save its final report to: {path.relative_to(ROOT)}")
    lines += ["", f"THEN: {SELF} done"]
    raise Action("\n".join(lines))


def delegate_line(target):
    """How to start an agent that `agent_targets` sends to another provider."""
    options = json.dumps(target.get("options") or {}, ensure_ascii=False)
    return (f"--- start it with delegate_task: provider `{target['provider']}`, model `{target['model']}`, "
            f"options {options}. Its whole `task` is the text below, up to the save line.")


def delegate_task_text(agent, brief):
    """The task for a child on another provider. It has no agent definition, so it reads the agent's file."""
    return (f"You are the `{agent}` agent of the /tdd pipeline.\n"
            f"First read `.claude/agents/{agent}.md` and follow it exactly: it gives your role, your rules, "
            "and the exact format of your final report. Ignore its `model` and `effort` lines. "
            "Use only the tools its `tools` line names. Your final message is that report and nothing else.\n\n"
            "Your brief:\n" + brief.strip())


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
        "non_blocking": [], "assumptions": [], "hard_choices": [], "gate": {}, "stop": None, "spec_window": False,
        "installs": [], "setup": False, "evidence": {}, "evidence_retry": False, "mutants": "", "suspect": "", "fix_tests": [], "checkpoint": "",
        "audited_at": "", "spec_pending": [], "mutation_stays": "",
    })
    set_slice_status(state["change"], slice_["number"], "in progress")
    go(state, "plan.agent")


RUNAWAY_HELP = {
    "evidence": ("evidence checks kept failing on the real built tool", [
        "the expectation in the checklist does not match the spec: settle the spec or design.md",
        "the scenario cannot be shown from outside the tool: record it as a known limit (BACKLOG.md)"]),
    "plan": ("the planner kept missing scenarios of this slice", [
        "the scenario is unclear or untestable as written: reword it in the spec",
        "the scenario belongs to another slice: move it in tasks.md"]),
    "red-plan": ("the planner and test-writer could not produce tests the oracle accepts", [
        "the scenario promises several things at once: split it in the spec",
        "the scenario is vague: make its outcome concrete in the spec"]),
    "green": ("the implementer could not make the locked tests pass", [
        "design.md asks for something the tests contradict: settle design.md",
        "the slice is too big: move a task to the next slice in tasks.md"]),
    "verify": ("the implementer could not make VERIFY pass", [
        "a rule or config conflicts with design.md: settle design.md",
        "a check cannot pass in this slice: record it as a known limit (BACKLOG.md)"]),
    "mutation": ("the mutation run kept testing no mutant", [
        "a test cannot run under mutation: record it as a known limit (BACKLOG.md) and leave it out of the mutation config",
        "the mutation tool cannot run here: record it as a known limit (BACKLOG.md)"]),
    "audit": ("blocking audit findings kept coming back", [
        "the auditor and design.md disagree: settle design.md",
        "the finding is out of the slice's scope: record it as a known limit (BACKLOG.md)"]),
}


def loop(state, counter, findings, back_to):
    """Send findings back with no cap for the user. A runaway is settled by the agents, never by the user.

    First runaway: the orchestrator picks the way out and logs it as hard to undo.
    Second, for the plan: the planner leaves those scenarios to the acceptance walk.
    Fourth: the failing part moves to a later slice if nothing left here needs it, and the slice goes on.
    Past that, each runaway sends the orchestrator back for a different way out. It never stops:
    the user has no decision to make here.
    """
    count = state["retries"].get(counter, 0) + 1
    state["retries"][counter] = count
    state["feedback"] = findings
    if count <= RUNAWAY_ROUNDS:
        ledger(state, "retry", f"{counter}: round {count}")
        return go(state, back_to)
    runaways = state.setdefault("runaways", {})
    level = runaways.get(counter, 0) + 1
    runaways[counter] = level
    state["retries"][counter] = 0
    what, options = RUNAWAY_HELP[counter]
    ledger(state, "runaway", f"{counter}: level {level}")
    if level == 1:
        state.update({"spec_fix": [f"[hard] runaway: {what} in {RUNAWAY_ROUNDS} rounds. Still failing:\n{findings}\n"
                                   "Choose the way out yourself, without asking the user: "
                                   + " / ".join(options)],
                      "after_spec_fix": back_to, "spec_window": True})
        return go(state, "spec.fix")
    if level == MOVE_LATER_AT:
        state["move_later"] = {"what": what, "findings": findings, "back_to": back_to, "counter": counter,
                               "before": [list(d) for d in this_slice(state)["delivers"]]}
        return go(state, "move.later")
    if level == 2 and counter in ("plan", "red-plan"):
        state["feedback"] = ("These scenarios could not get an accepted test in many rounds. Move each one under "
                             "`## Checked at acceptance` with the reason «no automated test after repeated rounds», "
                             "and remove its entries that are not ticked:\n" + findings)
        state["hard_choices"].append(f"left to the acceptance walk after repeated rounds: {what}")
        return go(state, "plan.agent")
    # No stop: there is no decision for the user here. Try another way out, told what already failed.
    tried = state.setdefault("ways_out", {}).setdefault(counter, [])
    tried.append(findings[:500])
    state.update({"spec_fix": [f"[hard] runaway again ({level} times): {what}. Still failing:\n{findings}\n"
                               "These ways out were already taken and did not work; choose a different one, "
                               "without asking the user: " + " / ".join(options)
                               + " / move the task to the next slice in tasks.md"],
                  "after_spec_fix": back_to, "spec_window": True})
    go(state, "spec.fix")


def this_slice(state):
    return next(s for s in slices(state["change"]) if s["number"] == state["slice"])


def step_move_later(state):
    move = state["move_later"]
    state["spec_window"] = True
    save_state(state)
    failing = f"What kept failing: {move['what']}.\nStill failing:\n{move['findings'][-3000:]}\n"
    if move.get("user"):
        brief = (base_brief(state) + failing + verbatim("The user decided", move["user"])
                 + "Carry it out:\n"
                 "- «drop it»: remove its requirement from this slice's `**Delivers:**` line in tasks.md, with its "
                 "tasks, and add it to BACKLOG.md as not built in this change.\n"
                 "- a change to what it promises: make it in the specs, following the openspec-update-change skill.\n"
                 "- «keep trying»: change nothing.\nLog it in decisions/to-review.md as the user's decision.\n")
    else:
        brief = (base_brief(state) + "The same failure ran away three times.\n" + failing
                 + "Check whether the failing part can move to a later slice. It can when nothing left in this "
                 "slice needs it.\n"
                 "- If it can: in tasks.md, move its requirement on the `**Delivers:**` line, and its tasks, to the "
                 "next slice. If this is the last slice, add a new one at the end with `**Status:** pending`. Add a "
                 "BACKLOG.md line, and log it marked ⚠️ hard to undo.\n"
                 "- If it cannot: change nothing, and give the reason in plain words under REASON.\n")
    agents(state, [("spec-fixer", brief)])


def done_move_later(state):
    fields = parse_report(read_report(state))
    move = state["move_later"]
    needs_user(state, fields, "move.later")
    state.pop("move_later")
    state["spec_window"] = False
    after = {tuple(d) for d in this_slice(state)["delivers"]}
    moved = [d for d in map(tuple, move["before"]) if d not in after]
    if not moved and move.get("user"):
        # The user chose: keep trying, or a change to the specs. The loop starts fresh with their words.
        state["non_blocking"].append(f"done as you decided, after the agents could not finish it: {move['user']}")
        state.setdefault("runaways", {})[move["counter"]] = 0
        state.update({"retries": {}, "spec_window": False,
                      "feedback": f"The user decided, quoted verbatim: {move['user']}"})
        ledger(state, "user decision", move["user"])
        return go(state, move["back_to"])
    if not moved:
        reason = fields.get("REASON", "") if not is_none(fields.get("REASON")) else "no reason given"
        tried = state.get("ways_out", {}).get(move["counter"], [])
        ledger(state, "not movable", reason)
        state["move_pending"] = move
        stop(state, f"the agents could not finish this, and it cannot move to a later slice",
             f"What kept failing: {move['what']}.\n"
             f"Still failing:\n{move['findings'][-2000:]}\n\n"
             f"They tried {3 + len(tried)} ways out: rewording or settling the spec, leaving scenarios to your "
             "acceptance walk, and other fixes (each is logged in decisions/to-review.md).\n"
             f"Why it cannot move to a later slice: {reason}",
             "move.later", answers=[
                 "«drop it»: it leaves this change and goes to BACKLOG.md; its tests are removed in a red round "
                 "(the oracle checks only those go), and the rest of the slice goes on",
                 "say what it should promise instead, in your words: the specs change, and the agents try again "
                 "from scratch with that",
                 "«keep trying»: the agents start over with fresh rounds; if they fail again, you get this stop again"],
             words_to=("move", "move.later"))
    names = ", ".join(f"`{c}` «{r}»" for c, r in moved)
    if move.get("user"):
        state["non_blocking"].append(f"done as you decided: {names} left this slice ({move['user']})")
        state["spec_window"] = False
    else:
        state["hard_choices"].append(f"moved to a later slice after three runaways, the rest went on: {names} "
                                     f"({move['what']})")
    ledger(state, "moved later", names)
    # Drop the plan entries whose scenarios left the slice. Locked tests for them go in a red round.
    scenarios, _ = slice_scenarios(state["change"], this_slice(state))
    gone = [e["id"] for e in plan_entries(state) if e["scenario"] not in scenarios]
    drop_entries(state, gone, scenarios)
    locked = [t for t in gone if t in state.get("locked_tests", [])]
    state["locked_tests"] = [t for t in state.get("locked_tests", []) if t not in gone]
    state["new_tests"] = [t for t in state.get("new_tests", []) if t not in gone]
    state["retries"], state["feedback"] = {}, ""
    if not locked:
        return go(state, move["back_to"])
    code, status = lock_tool("status")
    if status.startswith("locked"):
        lock_tool("unlock", "--keep-baseline")
    lock_tool("release", *files_with_tests(state, locked))
    state.update({"drop_tests": locked, "new_tests": [], "round": state["round"] + 1,
                  "after_drop": move["back_to"]})
    go(state, "red.agent")


def drop_entries(state, ids, scenarios):
    """Remove these entries, and by-hand lines for scenarios no longer in the slice, from the test plan."""
    path = plan_file(state)
    lines, out, skip = path.read_text(encoding="utf-8").splitlines(), [], False
    inside_hand = False
    for line in lines:
        match = PLAN_ENTRY.match(line)
        if line.startswith("## "):
            inside_hand = line.strip() == BY_HAND
        if match:
            skip = match.group(2) in ids
        elif skip and not line.startswith("  "):
            skip = False
        if skip:
            continue
        if inside_hand and line.startswith("- «") and line[3:].partition("»")[0] not in scenarios:
            continue
        out.append(line)
    path.write_text("\n".join(out) + "\n", encoding="utf-8")


def step_plan_agent(state):
    brief = base_brief(state) + verbatim("Findings to fix in the test plan", state["feedback"])
    agents(state, [("test-planner", brief)])


def done_plan_agent(state):
    fields = parse_report(read_report(state))
    tests = need(fields, "TESTS", "test-planner")
    state["plan_notes"] = need(fields, "NOTES", "test-planner")
    state["feedback"] = ""
    if not re.match(r"[1-9]", tests) and state["round"] == 0:
        folder = change_dir(state) / "test-plans"
        if not list(folder.glob(f"slice-{state['slice']:02d}-*.md")):
            # Later steps read the plan: a setup slice gets one that says it has no tests.
            slug = re.sub(r"[^a-z0-9]+", "-", state["slice_name"].lower()).strip("-") or "setup"
            folder.mkdir(parents=True, exist_ok=True)
            (folder / f"slice-{state['slice']:02d}-{slug}.md").write_text(
                f"# Slice {state['slice']} · {state['slice_name']} · test plan\n\n"
                "No automated tests: this slice is setup. Its tasks are checked at acceptance.\n", encoding="utf-8")
        state["setup"] = True
        ledger(state, "no tests")
        return go(state, "setup.agent")
    ledger(state, "written", tests)
    go(state, "plan.coverage")


def step_plan_coverage(state):
    total, problems = coverage(state)
    state["coverage"] = {"scenarios": total, "problems": problems}
    known = set(state.get("locked_tests", []))
    state["new_tests"] = [e["id"] for e in plan_entries(state) if not e["ticked"] and e["id"] not in known]
    ledger(state, "gap" if problems else "complete", f"{total} scenarios", len(state["new_tests"]))
    go(state, "plan.check")


def planning_gap(problem):
    """A coverage problem in tasks.md or the specs, not in the test plan."""
    return problem.startswith("no spec file") or " has no requirement " in problem or "**Delivers**" in problem


def step_plan_check(state):
    """No gate. A gap goes back to the planner; the plan's notes are critical security questions."""
    cover, notes = state["coverage"], state.get("plan_notes", "none")
    planning = [p for p in cover["problems"] if planning_gap(p)]
    if planning:
        # The planner cannot fix the slice map or the specs: settle it like a spec issue, then plan again.
        state.update({"spec_fix": [f"coverage: [hard] {p}" for p in planning],
                      "after_spec_fix": "plan.coverage", "spec_window": True})
        return go(state, "spec.fix")
    if cover["problems"]:
        return loop(state, "plan", "\n".join(f"- {p}" for p in cover["problems"]), "plan.agent")
    state["retries"].pop("plan", None)
    if not is_none(notes):
        ledger(state, "critical security")
        stop(state, "a critical security question in the test plan", notes, "red.unlock",
             answers=SECURITY_ANSWERS, words_to=("spec", "plan.agent"))
    count = len(state["new_tests"])
    print(f"Test plan: {count} tests, full coverage — {plan_file(state).relative_to(ROOT)}")
    if state["round"] == 0:
        for line in show_assumptions(plan_assumptions(state)):
            print(f"⚠️ {line.strip()}")
        for name, why in by_hand(state).items():
            print(f"⚠️ 🧍 checked by hand at acceptance: «{name}»: {why}")
    ledger(state, "planned")
    go(state, "red.unlock")


def step_setup_agent(state):
    brief = (base_brief(state) + "This slice has no behavior a test can check: it is setup.\n"
             "Do its tasks in tasks.md that write or change files. Install nothing: put each install, "
             "as the exact command, under INSTALLS. Skip the test steps of your rules.\n")
    agents(state, [("implementer", brief)])


def done_setup_agent(state):
    fields = parse_report(read_report(state))
    note_changes(state, fields)
    state["installs"] = [i for i in items(fields.get("INSTALLS")) if not is_none(i)]
    ledger(state, "setup", "", 0)
    if state["installs"]:
        install_or_ask(state, state["installs"], "accept.agent")
    implementer_notes(state, fields, "accept.agent")
    go(state, "accept.agent")


PACKAGE = re.compile(r"^(@[a-z0-9][\w.~-]*/)?[a-z0-9][\w.~-]*(@[\w.^~<>=*|-]+)?$")
INSTALL_FLAGS = {"-D": "--save-dev", "--save-dev": "--save-dev", "-E": "--save-exact", "--save-exact": "--save-exact"}


def approved_packages():
    """Package names the user approved: the backticked names under «Allowed dependencies» in architecture.md."""
    path = CLAUDE / "rules" / "architecture.md"
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    section = text.split("## Allowed dependencies", 1)[-1].split("\n## ", 1)[0] if "## Allowed dependencies" in text else ""
    return set(re.findall(r"`(@?[a-z0-9][\w.~/-]*)`", section))


def parse_install(command):
    """(flags, packages) of a plain `npm install` command, or None when it is anything else."""
    try:
        words = shlex.split(command)
    except ValueError:
        return None
    if len(words) < 3 or words[0] != "npm" or words[1] not in ("install", "i", "add"):
        return None
    flags, names = set(), []
    for word in words[2:]:
        if word in INSTALL_FLAGS:
            flags.add(INSTALL_FLAGS[word])
        elif PACKAGE.match(word):
            names.append(word)
        else:
            return None
    return flags, names


def bare(name):
    return re.sub(r"(?<=.)@[^/]*$", "", name)


def install_or_ask(state, commands, after):
    """Run installs of approved packages; anything else is the user's decision (a new package)."""
    approved = approved_packages()
    run_now, ask = [], []
    for command in commands:
        parsed = parse_install(command)
        names = [bare(n) for n in parsed[1]] if parsed else []
        ok = parsed and names and all(n in approved or n.removeprefix("@types/") in approved for n in names)
        (run_now if ok else ask).append((command, parsed))
    if ask:
        stop(state, "a new package needs your decision", "These installs are not in architecture.md's allowed list:\n"
             + "\n".join(f"- {c}" for c, _ in ask), after, answers=[
                 "«yes»: the package is added to architecture.md and the engine installs it, then the run goes on",
                 "«no»: the implementer does it without that package, logged ⚠️"],
             words_to=("agent", "verify.fix"))
    npm = shutil.which("npm") or "npm"
    for command, (flags, names) in run_now:
        argv = [npm, "install", *sorted(flags | {"--save-exact"}), *names]
        done = subprocess.run(argv, cwd=ROOT / config().get("workdir", "."), capture_output=True, text=True)
        if done.returncode:
            stop(state, "an install failed", (done.stdout + done.stderr)[-3000:], after, answers=[
                "«retry» once the cause is fixed (network, registry login): the install runs again",
                "«skip»: the implementer works without that package, logged ⚠️"],
                words_to=("agent", "verify.fix"))
        state["non_blocking"].append("engine installed an approved package: " + " ".join(argv[1:]))
        print("Installed (approved in architecture.md): " + " ".join(argv[1:]))
        ledger(state, "installed", " ".join(names))


def implementer_notes(state, fields, after):
    """NOTES stops the run only for a new dependency or a critical security choice.

    Any other note asks the user nothing: it is logged as non-blocking and shown at acceptance.
    """
    note = fields.get("NOTES")
    if is_none(note):
        return
    if not DECISION_NOTE.search(note):
        flat = " ".join(note.split())
        state["non_blocking"].append(f"implementer note: {flat}")
        ledger(state, "note", flat[:200])
        print(f"⚠️ Implementer note, logged for acceptance (no decision needed): {flat}")
        return
    stop(state, "the implementer needs your decision", fields["NOTES"], after, answers=[
        "a new package: «yes» adds it to architecture.md and gives you its install command; "
        "«no» makes the implementer build it without the package, logged ⚠️",
        "a critical security choice: " + SECURITY_ANSWERS[0],
        "whatever you answer is passed to the implementer word for word, and the run goes on"],
        words_to=("agent", "verify.fix"))


def step_red_unlock(state):
    code, output = lock_tool("status")
    lock_tool("unlock", "--keep-baseline") if output.startswith("locked") or "baseline" in output else lock_tool("unlock")
    if state.get("fix_tests") or state.get("older_fix"):
        files = files_with_tests(state, state["fix_tests"]) if state.get("fix_tests") else []
        files = list(dict.fromkeys(files + [item["file"] for item in state.get("older_fix") or []]))
        code, output = lock_tool("release", *files)
        if code:
            raise Refused(f"The test files could not be released:\n{output}")
    go(state, "red.agent")


def files_with_tests(state, short_ids):
    """Test files that hold these tests, found by their full ids."""
    base = ROOT / config()["tests_dir"]
    ids = [full_id(state, short) for short in short_ids]
    found = [path.relative_to(ROOT).as_posix() for path in sorted(base.rglob("*"))
             if path.is_file() and "__pycache__" not in path.parts
             and any(i in path.read_text(encoding="utf-8", errors="ignore") for i in ids)]
    if not found:
        raise Refused("No test file holds " + ", ".join(ids) + ".")
    return found


def older_tests(state, suspect):
    """Suspect tests that are not this slice's, though they may share a number with one: {short id: file}.

    Numbers restart in every slice and change, so a test is told apart by its file and its number.
    A suspect test whose file does not have this slice's full id for that number is an older test.
    One line may name several tests, and "in the same file" means the last file named before.
    """
    tests_dir = config().get("tests_dir", "tests")
    older = {}
    planned = {entry["id"] for entry in plan_entries(state)}
    for short, paths in suspect_files(suspect, tests_dir):
        texts = {path: (ROOT / path).read_text(encoding="utf-8", errors="ignore")
                 for path in paths if (ROOT / path).is_file()}
        if not texts:
            continue
        # The file that holds the number wins: a path can stand before or after its test.
        path = next((p for p, text in texts.items() if short in {m.group(0) for m in SHORT_ID.finditer(text)}),
                    next(iter(texts)))
        full = full_id(state, short)
        if full in texts[path]:
            continue
        elsewhere = any(full in other.read_text(encoding="utf-8", errors="ignore")
                        for other in (ROOT / tests_dir).rglob("*") if other.is_file())
        if short not in planned or elsewhere:
            older.setdefault(short, path)
    return older


def suspect_files(suspect, tests_dir):
    """Every test number in the suspect text with the files it may be in: [(short id, [path, ...])].

    The candidates are the file named after the number, up to the next number, then the last file before it.
    """
    token = re.compile("(?P<path>" + re.escape(tests_dir) + r"/[^\s\"'`:]+)|(?P<id>" + SHORT_ID.pattern + ")")
    found = list(token.finditer(suspect))
    named, last = [], None
    for index, match in enumerate(found):
        if match.group("path"):
            last = match.group("path").rstrip(".,;)")
            continue
        after = found[index + 1].group("path") if index + 1 < len(found) else None
        paths = [p for p in (after and after.rstrip(".,;)"), last) if p]
        named.append((match.group("id"), paths))
    return named


def older_brief(state):
    older = state.get("older_fix") or []
    if not older:
        return ""
    return ("\nThese older tests were found wrong. Each is in the file named, under the id shown. It belongs to an "
            "earlier slice or change, so it is not in this test plan. It is rewritten in place to match the corrected "
            "entry: it keeps its id, its title changes if it now says the opposite, and nothing else changes.\n"
            + "".join(f"\nFile: {item['file']}\n{item['entry']}\n" for item in older))


def step_red_agent(state):
    ids = "\n".join(f"- {short} → name the test `{full_id(state, short)} «<scenario>»`" for short in state["new_tests"])
    drop = "Remove any test of this slice whose id is no longer in the plan, unless it is locked.\n"
    if state.get("drop_tests"):
        drop += ("Their scenarios moved to a later slice: remove exactly these tests, and nothing else: "
                 + ", ".join(full_id(state, t) for t in state["drop_tests"]) + "\n")
    fix = ("These tests exist and were found wrong. Their plan entries are corrected: rewrite each one "
           "to match its entry, in place, and change nothing else in their files.\n") if state.get("fix_tests") else ""
    write = f"Write exactly these tests. Each test's name starts with its full id:\n{ids}\n" if ids else ""
    brief = (base_brief(state) + f"Test plan: {plan_file(state).relative_to(ROOT)}\n" + fix + drop + write
             + older_brief(state)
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
        undone = restore_lock(state, "test-writer", baseline=True)
        if undone:
            return red_failed(state, undone + "\nThose tests were locked earlier. Leave them as they are.")
    ledger(state, "written", state["red"]["MUST FAIL"])
    go(state, "red.audit")


def step_red_audit(state):
    ids = ", ".join(full_id(state, short) for short in state["new_tests"])
    brief = (base_brief(state) + f"Test plan: {plan_file(state).relative_to(ROOT)}\n"
             f"Test ids: {ids}\nTest files:\n" + "\n".join(f"- {f}" for f in state["test_files"]))
    brief += older_brief(state)
    if state.get("drop_tests"):
        brief += ("\nThese locked tests were removed because their scenarios moved to a later slice: "
                  + ", ".join(full_id(state, t) for t in state["drop_tests"])
                  + ". Removing any other test is a finding.\n")
    if state.get("fix_tests") or state.get("older_fix") or state.get("drop_tests"):
        code, changes = lock_tool("diff")
        brief += ("\nThese tests replace locked ones that were found wrong. Below is every change to their files. "
                  "A change to any other test is a finding.\n" + verbatim("Changes to the locked files", changes))
    agents(state, [("test-auditor", brief)])


def done_red_audit(state):
    fields = parse_report(read_report(state))
    verdict = need(fields, "VERDICT", "test-auditor")
    if verdict.startswith("FAIL"):
        return red_failed(state, fields.get("FINDINGS", ""))
    ledger(state, "pass")
    go(state, "red.check")


def red_failed(state, findings):
    """The test-writer gets two tries. After that the plan entries are the problem: the planner rewrites them."""
    count = state["retries"].get("red", 0) + 1
    state["retries"]["red"] = count
    if count <= MAX_RETRIES:
        state["feedback"] = findings
        ledger(state, "retry", f"red: round {count}")
        return go(state, "red.agent")
    state["retries"]["red"] = 0
    return loop(state, "red-plan", "The test-writer failed twice on these. Make the entries clear and "
                "testable, without dropping any scenario:\n" + findings, "plan.agent")


def step_red_check(state):
    problems = red_check(state)
    if problems is None:
        state["red"]["CHECK"] = "⚠️ skipped: no test_report_command, so failures were not checked by the script"
    elif problems:
        return red_failed(state, "\n".join(f"- {p}" for p in problems))
    else:
        passing = len(state.get("red_passing", []))
        state["red"]["CHECK"] = f"{len(state['new_tests']) - passing} new tests fail, earlier tests pass"
        if passing:
            state["red"]["CHECK"] += (f". {passing} new tests already pass: they pin behavior the code has, "
                                      "and mutation will prove they catch a wrong version")
    ledger(state, "pass", state["red"]["CHECK"])
    go(state, "red.lock")


def step_red_lock(state):
    """No gate: an audited red locks at once."""
    red = state["red"]
    print(f"Red locked: must fail {red['MUST FAIL']} · red check: {red['CHECK']} · static: {red['STATIC']} · "
          f"test audit: PASS · test-writer notes: {red['NOTES'] or 'none'}")
    code, output = lock_tool("lock", f"{state['change']}-slice-{state['slice']}-red")
    if code:
        raise Refused(f"The lock failed:\n{output}")
    state["locked_tests"] = sorted(set(state.get("locked_tests", [])) | set(state["new_tests"]))
    state["retries"], state["fix_tests"], state["older_fix"] = {}, [], []
    ledger(state, "locked", output, len(state["new_tests"]))
    commit(state, f"{state['change'][:3]} slice {state['slice']}: tests locked (round {state['round']})")
    if state.get("drop_tests"):
        after = state.pop("after_drop", "green.agent")
        state["drop_tests"] = []
        return go(state, after)
    if state["new_tests"] and len(state.get("red_passing", [])) == len(state["new_tests"]):
        # Nothing to implement: every new test pins behavior the code already has.
        tick(state, state["new_tests"])
        print("Every new test already passes, so green and the audits are skipped: no code changes.")
        return go(state, "mutation.agent")
    go(state, "green.agent")


def step_green_agent(state):
    brief = (base_brief(state) + "Test files:\n" + "\n".join(f"- {f}" for f in state.get("test_files", [])) + "\n"
             + verbatim("Failures or findings to fix", state["feedback"]))
    agents(state, [("implementer", brief)])


def changed_paths(lines):
    """Clean `CHANGED FILES` lines into paths: drop a trailing note such as «(new)», and skip «none» lines."""
    paths = [re.sub(r"\s*\([^)]*\)\s*$", "", line).strip() for line in lines if not is_none(line)]
    return [p for p in paths if p and not is_none(p)]


def under_source(path):
    """True when the path is inside `source_dir`, the production code the audits review."""
    source = (ROOT / config().get("source_dir", "src")).resolve()
    candidate = Path(path.replace("\\", "/"))
    candidate = candidate if candidate.is_absolute() else ROOT / candidate
    try:
        candidate.resolve().relative_to(source)
        return True
    except ValueError:
        return False


def uncommitted_paths():
    """Paths changed since the last commit. The engine commits before each agent step, so this is that step's work."""
    paths = []
    for args in (("diff", "--name-only", "HEAD"), ("ls-files", "--others", "--exclude-standard")):
        code, output = git(*args)
        if not code:
            # `run` mixes in stderr, so git's own warning lines are left out.
            paths += [line.strip().strip('"') for line in output.splitlines()
                      if line.strip() and not re.match(r"(warning|hint|fatal):", line.strip())]
    return paths


def note_changes(state, fields):
    known = state.setdefault("assumptions", [])
    known += [a for a in items(fields.get("ASSUMPTIONS")) if not is_none(a) and a not in known]
    state["changed_files"] = sorted(set(changed_paths(state["changed_files"]))
                                    | set(changed_paths(items(fields.get("CHANGED FILES")))))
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


def restore_lock(state, who, baseline=False):
    """Undo any change to a locked file and note it for the acceptance report. Returns what was undone."""
    code, output = lock_tool("verify", "--baseline") if baseline else lock_tool("verify")
    if not code:
        return ""
    ledger(state, "lock violated", who)
    code, undone = lock_tool("restore", "--baseline") if baseline else lock_tool("restore")
    if code:
        # No copy anywhere: red rewrites those tests from their plan entries, and the oracle checks them.
        return rewrite_lost(state, who, undone)
    flat = "; ".join(line.strip() for line in undone.splitlines() if line.strip())
    state["non_blocking"].append(f"engine: {who} changed locked tests or config; they were put back. {flat}")
    print(f"⚠️ {who} changed locked tests or config. The engine put them back:\n{undone}")
    return f"You changed locked tests or config. The engine put them back:\n{undone}"


def rewrite_lost(state, who, undone):
    lost = [line.strip() for line in undone.split("could not be put back:", 1)[-1].splitlines() if line.strip()]
    code, status = lock_tool("status")
    if status.startswith("locked"):
        lock_tool("unlock", "--keep-baseline")
    lock_tool("release", *lost)
    texts = " ".join((ROOT / f).read_text(encoding="utf-8", errors="ignore") for f in lost if (ROOT / f).exists())
    mine = [t for t in state.get("locked_tests", []) if full_id(state, t) in texts] or list(state.get("locked_tests", []))
    state.update({"fix_tests": mine, "new_tests": mine, "round": state["round"] + 1,
                  "feedback": f"{who} changed these locked test files and no locked copy exists: "
                              + ", ".join(lost) + ". Rewrite their tests to match their plan entries exactly."})
    state["hard_choices"].append(f"locked tests rewritten from the plan, after {who} changed them: {', '.join(lost)}")
    ledger(state, "rewrite lost tests", ", ".join(lost))
    go(state, "red.agent")
    raise Action()


def check_lock(state, who):
    """The lock holds after an implementation step: anything changed is put back."""
    return restore_lock(state, who)


def done_green_agent(state):
    fields = parse_report(read_report(state))
    need(fields, "CHANGED FILES", "implementer")
    note_changes(state, fields)
    state["feedback"] = ""
    undone = check_lock(state, "the implementer")
    if not is_none(fields.get("SUSPECT TESTS")):
        state["suspect"] = fields["SUSPECT TESTS"]
        ledger(state, "suspect tests")
        return go(state, "arbiter.agent")
    failures = suite_failures(state)
    if failures:
        if state["retries"].get("green", 0) >= MAX_RETRIES and not state.get("green_arbitrated"):
            # Two tries failed: maybe a test is wrong. The arbiter checks before more rounds.
            state.update({"green_arbitrated": True,
                          "suspect": "The implementer could not make these pass in two rounds:\n" + failures})
            return go(state, "arbiter.agent")
        return loop(state, "green", "\n".join(filter(None, [undone, failures])), "green.agent")
    state["green_arbitrated"] = False
    # The whole suite passes: every locked test of the slice is proven, not only this round's.
    tick(state, sorted(set(state["new_tests"]) | set(state.get("locked_tests", []))))
    ledger(state, "green", "", len(state["new_tests"]))
    implementer_notes(state, fields, "verify.run")
    go(state, "verify.run")


def step_arbiter_agent(state):
    brief = (base_brief(state) + f"Test plan: {plan_file(state).relative_to(ROOT)}\n"
             + verbatim("The implementer's suspect tests", state["suspect"]))
    agents(state, [("test-arbiter", brief)])


def done_arbiter_agent(state):
    fields = parse_report(read_report(state))
    verdict = need(fields, "VERDICT", "test-arbiter")
    issues = [i for i in items(fields.get("SPEC ISSUES")) if not is_none(i)]
    critical = [i for i in issues if critical_issue(i)]
    if critical:
        stop(state, "a critical security issue needs your decision", "\n".join(f"- {c}" for c in critical),
             "arbiter.agent", spec=True, answers=SECURITY_ANSWERS, words_to=("spec", "arbiter.agent"))
    suspect, state["suspect"] = state.get("suspect", ""), ""
    if verdict.startswith("TEST WRONG"):
        entries = proposed_entries(need(fields, "PLAN FIX", "test-arbiter"))
        if not entries:
            raise Refused("The arbiter found a wrong test but gave no corrected plan entry in plan format.")
        older = older_tests(state, suspect)
        mine = [entry for entry in entries if ENTRY_ID.match(entry).group(1) not in older]
        state["older_fix"] = [{"file": older[short], "entry": entry} for entry in entries
                              if (short := ENTRY_ID.match(entry).group(1)) in older]
        ids = replace_entries(state, mine) if mine else []
        state["hard_choices"].append("test corrected by the test-arbiter: " + fields.get("WHY", "").strip())
        state.update({"fix_tests": ids, "new_tests": ids, "round": state["round"] + 1})
        ledger(state, "test wrong", ", ".join(ids + [f"{item['file']}" for item in state["older_fix"]]))
        after = "red.unlock"
    else:
        state["feedback"] = "The test-arbiter checked the suspect tests against the specs: they are right.\n" \
                            + fields.get("WHY", "") + "\nMake the code pass them."
        ledger(state, "test right")
        after = "green.agent"
    if issues:
        state.update({"spec_fix": issues, "after_spec_fix": after, "spec_window": True})
        return go(state, "spec.fix")
    go(state, after)


def replace_entries(state, entries):
    """Put corrected entries in place of the plan entries with the same id, unticked. Returns their ids."""
    path = plan_file(state)
    lines = path.read_text(encoding="utf-8").splitlines()
    ids = []
    for entry in entries:
        short = ENTRY_ID.match(entry).group(1)
        ids.append(short)
        start = next((i for i, line in enumerate(lines) if (m := PLAN_ENTRY.match(line)) and m.group(2) == short), None)
        if start is None:
            raise Refused(f"The arbiter corrected {short}, which is not in the test plan.")
        end = start + 1
        while end < len(lines) and lines[end].startswith("  "):
            end += 1
        lines[start:end] = entry.replace("- [x]", "- [ ]", 1).splitlines()
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return ids


def git(*args):
    return run("git " + " ".join(f'"{a}"' if " " in a else a for a in args))


def pipeline_paths(state):
    """What the pipeline may touch. Commits and rollbacks stay inside these, so the user's other work is safe."""
    cfg = config()
    paths = [cfg.get("source_dir", "src"), cfg.get("tests_dir", "tests"), *cfg.get("locked_config", []),
             "openspec", "decisions", "BACKLOG.md", cfg.get("acceptance_dir", "acceptance"),
             "package.json", "package-lock.json", ".claude/rules/architecture.md", *state.get("changed_files", [])]
    return list(dict.fromkeys(p for p in paths if p))


def commit(state, message):
    """A local commit of the pipeline's own files. Never pushed. Returns the commit (HEAD when nothing changed)."""
    for path in pipeline_paths(state):
        git("add", "-A", "--", path)
    unchanged, _ = git("diff", "--cached", "--quiet")
    if unchanged:
        run(f'git commit -q -m "{message}" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"')
    code, sha = git("rev-parse", "HEAD")
    ledger(state, "commit" if unchanged else "nothing to commit", f"{sha.strip()[:12]} {message}")
    print(f"Committed locally: {sha.strip()[:12]} {message}" if unchanged else f"Nothing new to commit for: {message}")
    return sha.strip()


def commit_before_step(state):
    """Commit every uncommitted change locally before an agent step starts. Never pushed.

    The user asked for a clean tree before each step, so each step's changes can be seen and undone alone.
    Ignored files stay out, and so do Python caches. When nothing changed, no commit is made.
    """
    git("add", "-A", "--", ".", ":(exclude,glob)**/__pycache__/**")
    staged, _ = git("diff", "--cached", "--quiet")
    if not staged:
        return
    message = f"{state['change'][:3]} slice {state['slice']}: before {state['step']}"
    run(f'git commit -q -m "{message}" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"')
    code, sha = git("rev-parse", "HEAD")
    ledger(state, "commit", f"{sha.strip()[:12]} {message}")
    print(f"Committed locally: {sha.strip()[:12]} {message}")


def checkpoint(state, label):
    """Commit everything, so a risky step can be compared with or rolled back to it."""
    return commit(state, f"{state['change'][:3]} slice {state['slice']}: checkpoint before {label}")


def step_refactor_agent(state):
    if not state.get("checkpoint"):
        state["checkpoint"] = checkpoint(state, "refactor")
        save_state(state)
    brief = (base_brief(state) + verbatim("The user's refactor request", state["refactor"])
             + f"\nCheckpoint: commit {state['checkpoint']}. The code there passes every test and VERIFY. "
             "If a test breaks, compare with `git diff " + state["checkpoint"] + "` and fix it.\n"
             + verbatim("Failures to fix", state["feedback"]))
    agents(state, [("refactorer", brief)])


def done_refactor_agent(state):
    fields = parse_report(read_report(state))
    note_changes(state, fields)
    state["feedback"] = ""
    check_lock(state, "the refactorer")
    failures = suite_failures(state)
    if failures:
        count = state["retries"].get("refactor", 0) + 1
        state["retries"]["refactor"] = count
        if count <= MAX_RETRIES:
            state["feedback"] = failures
            ledger(state, "retry", f"refactor: round {count}")
            return go(state, "refactor.agent")
        # Two tries failed: go back to the checkpoint, which passed everything, and drop the refactor.
        for path in pipeline_paths(state):
            git("restore", f"--source={state['checkpoint']}", "--staged", "--worktree", "--", path)
        git("clean", "-fdq", "--", config()["source_dir"])
        state["non_blocking"].append(f"engine: the refactor broke tests twice, so it was rolled back to "
                                     f"checkpoint {state['checkpoint'][:12]}: «{state['refactor']}»")
        ledger(state, "rolled back")
    else:
        ledger(state, "done")
    state.update({"refactor": "", "checkpoint": "", "refactor_done": True})
    state["retries"].pop("refactor", None)
    go(state, "verify.run")


def step_verify_run(state):
    cfg = config()
    check_lock(state, "an implementer fix")
    if not cfg.get("verify_command"):
        print("⚠️ verify_command is empty: only the test suite is checked for this slice.")
        failures = suite_failures(state)
        if failures:
            return loop(state, "verify", failures, "verify.fix")
    else:
        code, output = run(cfg["verify_command"], ROOT / cfg.get("workdir", "."))
        if code:
            return loop(state, "verify", output[-6000:], "verify.fix")
    state["retries"].pop("verify", None)
    ledger(state, "pass")
    if state.get("refactor"):
        return go(state, "refactor.agent")
    if state.pop("skip_audit", False):
        ledger(state, "audits skipped", "the fix changed no production code")
        return audits_passed(state)
    go(state, "audit.agents")


def done_fix(state):
    """An implementer fix for VERIFY, an audit, or acceptance. VERIFY runs again after it."""
    fields = parse_report(read_report(state))
    note_changes(state, fields)
    state["feedback"] = ""
    ledger(state, "fixed")
    # An acceptance or mutation fix that left the production code alone (a rebuild, an evidence script, the
    # mutation config) has nothing new for the reviewer or the security auditor: VERIFY runs, the audits do not.
    touched = changed_paths(items(fields.get("CHANGED FILES"))) + uncommitted_paths()
    state["skip_audit"] = state["step"] in ("accept.fix", "mutation.fix") and not any(map(under_source, touched))
    installs = [i for i in items(fields.get("INSTALLS")) if not is_none(i)]
    if installs:
        install_or_ask(state, installs, "verify.run")
    implementer_notes(state, fields, "verify.run")
    go(state, "verify.run")


def audit_list(state):
    wanted = ["reviewer", "security-auditor"]
    if config().get("design_mcp_server") and any(e["ui"] for e in plan_entries(state)):
        wanted.append("design-auditor")
    return wanted


def files_since(sha):
    """Paths changed since a commit, committed or not, plus new files."""
    paths = []
    for args in (("diff", "--name-only", sha), ("ls-files", "--others", "--exclude-standard")):
        code, output = git(*args)
        if not code:
            paths += [line.strip().strip('"') for line in output.splitlines()
                      if line.strip() and not re.match(r"(warning|hint|fatal):", line.strip())]
    return list(dict.fromkeys(paths))


def audit_scope(state):
    """The files the audits review: the slice's changed files, or after a passed audit, only what changed since."""
    slice_files = changed_paths(state["changed_files"])
    if not state.get("audited_at"):
        return slice_files, False
    known = {Path(f.replace("\\", "/")).as_posix() for f in slice_files}
    recent = [p for p in files_since(state["audited_at"]) if under_source(p) or Path(p).as_posix() in known]
    return recent, True


def earlier_findings(state, agent):
    """This auditor's findings already logged in this slice, so it does not report them again in other words."""
    mine = [n.split(": ", 1)[1] for n in state.get("non_blocking", []) if n.startswith(f"{agent}: ")]
    if not mine:
        return ""
    return ("Already reported in this slice. Do not report these again, even in other words:\n"
            + "".join(f"- {n}\n" for n in mine))


def step_audit_agents(state):
    files, scoped = audit_scope(state)
    if scoped and not files:
        # Nothing the audits review changed since they last passed: a new round would only repeat them.
        ledger(state, "audits skipped", "no reviewed file changed since the last passed audit")
        state["audit_agents"] = []
        return audits_passed(state)
    if not state["audit_agents"]:
        state["audit_agents"] = audit_list(state)
        save_state(state)
    head = (f"Changed files to review. They changed since the last passed audit, at commit {state['audited_at'][:12]}; "
            "the slice's other files passed it, so read those only as context:\n" if scoped else "Changed files:\n")
    listing = "\n".join(f"- {f}" for f in files)
    briefs = []
    for agent in state["audit_agents"]:
        extra = f"Stories: {state['stories']}\n" if agent == "design-auditor" else ""
        briefs.append((agent, base_brief(state) + f"{head}{listing}\n{extra}" + earlier_findings(state, agent)))
    agents(state, briefs)


LOCATION = re.compile(r"([\w./\\-]+\.\w+):(\d+)")


def finding_key(note):
    """Two findings are the same when one auditor names the same file and line; else when their words match."""
    agent, _, text = note.partition(": ")
    where = LOCATION.search(text)
    if where:
        return (agent, Path(where.group(1).replace("\\", "/")).as_posix(), where.group(2))
    return (agent, re.sub(r"[^a-z0-9]+", " ", text.lower()).strip())


def add_findings(state, notes):
    seen = {finding_key(n) for n in state["non_blocking"]}
    for note in notes:
        key = finding_key(note)
        if key not in seen:
            seen.add(key)
            state["non_blocking"].append(note)


SECURITY_ANSWERS = [
    "name the fix you want, or say «recommended»: it is written into design.md and logged in "
    "decisions/to-review.md, then the code is fixed to match and the run goes on",
    "«accept the risk»: it is recorded in design.md's Security section as an accepted risk, logged ⚠️ "
    "in decisions/to-review.md, and the run goes on without a fix",
]


def critical_issue(item):
    """A spec issue the auditor tagged as a critical security issue: only that one stops."""
    return "[critical]" in item.lower()


def hard_issue(item):
    """Hard to undo: tagged [hard] (or the older [ask]), or not tagged easy. Settled, but shown first at acceptance."""
    text = item.lower()
    return "[easy]" not in text or "[hard]" in text or "[ask]" in text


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
                (spec if critical_issue(item) else easy).append(f"{agent}: {item}")
        if not is_none(fields.get("BLOCKING")):
            blockers.append(agent)
            blocking += [f"{agent}: {item}" for item in items(fields["BLOCKING"])]
        add_findings(state, [f"{agent}: {item}" for item in items(fields.get("NON-BLOCKING")) if not is_none(item)])
    FINDINGS.parent.mkdir(parents=True, exist_ok=True)
    with FINDINGS.open("a", encoding="utf-8") as handle:
        for kind, found in (("critical security issue", spec), ("spec issue", easy), ("blocking", blocking)):
            handle.writelines(f"- slice {state['slice']} · {kind} · {line}\n" for line in found)
    if blocked:
        state["audit_agents"] = blocked
        ledger(state, "blocked")
        stop(state, "the design tool is down", "The design audit cannot compare the screens with the design.",
             "audit.agents", answers=["«retry» after you bring the design tool up: the design audit runs again"])
    if spec:
        ledger(state, "critical security", str(len(spec)))
        stop(state, "a critical security issue needs your decision", "\n".join(f"- {s}" for s in spec),
             "audit.agents", spec=True, answers=SECURITY_ANSWERS, words_to=("spec", "audit.agents"))
    if blocking:
        state["audit_agents"] = blockers
        if state["retries"].get("audit", 0) >= MAX_RETRIES and not state.get("audit_settled"):
            exploitable = [b for b in blocking if b.startswith("security-auditor:")]
            if exploitable:
                stop(state, "a critical security issue needs your decision", "The implementer could not fix these "
                     "in two rounds, and leaving them is exploitable:\n" + "\n".join(f"- {b}" for b in exploitable),
                     "audit.fix", answers=SECURITY_ANSWERS, words_to=("spec", "audit.fix"))
            # The code cannot meet the finding as designed: settle the design, then fix again.
            pending, state["spec_pending"] = state.get("spec_pending", []) + easy, []
            state.update({"audit_settled": True, "after_spec_fix": "audit.fix", "spec_window": True,
                          "spec_fix": [f"[hard] the implementer could not fix this in two rounds; settle design.md or "
                                       f"record a known limit: {b}" for b in blocking] + pending})
            state["feedback"] = "\n".join(f"- {b}" for b in blocking)
            return go(state, "spec.fix")
        # Spec issues wait until the audits pass: settling them now would send a half-fixed slice round again.
        state["spec_pending"] = list(dict.fromkeys(state.get("spec_pending", []) + easy))
        return loop(state, "audit", "\n".join(f"- {b}" for b in blocking), "audit.fix")
    state["spec_pending"] = list(dict.fromkeys(state.get("spec_pending", []) + easy))
    code, sha = git("rev-parse", "HEAD")
    state["audited_at"] = sha.strip() if not code else ""
    ledger(state, "pass", f"{len(state['non_blocking'])} non-blocking")
    audits_passed(state)


def audits_passed(state):
    """Carry on where the audits pointed. Spec issues they raised are settled once, in one spec-fixer step."""
    state["audit_agents"], after = [], state["after_audit"]
    state["after_audit"] = "mutation.agent"
    state["retries"].pop("audit", None)
    state["audit_settled"] = False
    pending, state["spec_pending"] = state.get("spec_pending", []), []
    if not pending:
        return go(state, after)
    state.update({"spec_fix": pending, "after_spec_fix": after, "spec_window": True, "spec_from_audit": True})
    ledger(state, "spec issues", str(len(pending)))
    go(state, "spec.fix")


def step_spec_fix(state):
    state["spec_window"] = True
    save_state(state)
    brief = (base_brief(state) + "Settle each of these, without asking the user. A `[hard]` one is hard to undo: "
             "settle it the same way; it is shown first at acceptance.\n"
             "For each: the recommended fix is design.md wording, a known limit (also a BACKLOG.md line), or a "
             "scenario under a requirement this slice delivers.\n"
             + ("These came from the audits, and the code already passes every test and VERIFY. A new scenario "
                "sends the whole slice through another round, so settle an `[easy]` one in design.md wording or as "
                "a known limit, and do not add or change a scenario for it. Add a scenario only for a `[hard]` one "
                "that the slice cannot be accepted without.\n" if state.get("spec_from_audit") else "")
             + verbatim("To settle", "\n".join(f"- {item}" for item in state["spec_fix"])))
    agents(state, [("spec-fixer", brief)])


def needs_user(state, fields, back_to):
    """The spec-fixer found what only the user may settle: a package not allowed, or critical security."""
    if not is_none(fields.get("NEEDS USER")):
        stop(state, "the spec fix needs your decision", fields["NEEDS USER"], back_to, spec=True, answers=[
            "a package: «yes» adds it to architecture.md and the engine installs it; «no» settles it without",
            "critical security: " + SECURITY_ANSWERS[0], "critical security: " + SECURITY_ANSWERS[1]],
            words_to=("spec", back_to))


def done_spec_fix(state):
    fields = parse_report(read_report(state))
    need(fields, "SETTLED", "spec-fixer")
    needs_user(state, fields, state["after_spec_fix"])
    for item in state["spec_fix"]:
        if item.startswith("[user]") or "the user decided" in item:
            state["non_blocking"].append(f"done as you decided: {item.splitlines()[0]}")
        elif hard_issue(item):
            state.setdefault("hard_choices", []).append(f"spec issue settled without asking: {item}")
        else:
            state["non_blocking"].append(f"spec issue settled without asking: {item}")
    after = state["after_spec_fix"]
    state.update({"spec_fix": [], "spec_window": False, "spec_from_audit": False})
    ledger(state, "fixed")
    if coverage(state)[1]:
        # A new scenario needs its test: a return round, which later runs every audit again.
        state.update({"round": state["round"] + 1, "audit_agents": [], "feedback": "", "plan_notes": "none"})
        return go(state, "plan.agent")
    go(state, after)


def step_fix(state):
    agents(state, [("implementer", base_brief(state) + verbatim("Fix exactly this", state["feedback"]))])


def step_mutation_agent(state):
    if not config().get("mutation_command") and not state.get("mutation_skip"):
        stop(state, "mutation testing is not set up", "`mutation_command` in .claude/tdd-config.json is empty. "
             "Mutation testing proves the tests catch wrong code; without it, weak tests pass unseen.",
             "mutation.agent", answers=[
                 "«set it up»: the agent adds the mutation tool (an install, or a new-package decision if it "
                 "is not approved) and the command, then mutation runs",
                 "«skip for this change»: every slice goes on without mutation, shown ⚠️ at each acceptance"],
             words_to=("mutation", "mutation.agent"))
    if not config().get("mutation_command"):
        state["non_blocking"].append("⚠️ mutation testing skipped: you chose to skip it for this change")
        return go(state, "accept.agent")
    cfg = config()
    brief = base_brief(state) + f"Test plan: {plan_file(state).relative_to(ROOT)}\n"
    files = [f for f in changed_paths(state["changed_files"]) if under_source(f)]
    if files:
        brief += ("Production files this slice changed. Judge the survivors in these files only: the other files "
                  "were judged in their own slices.\n" + "".join(f"- {f}\n" for f in files))
    if cfg.get("mutation_survivors_command"):
        listing = " ".join(f'"{f}"' if " " in f else f for f in files)
        brief += ("List the survivors with this command, one line each, instead of reading the mutation tool's "
                  "own output:\n" + cfg["mutation_survivors_command"].replace("{files}", listing).strip() + "\n")
    brief += verbatim("Survivors already judged as stays in an earlier mutation run of this slice. Do not judge "
                      "them again unless their line changed", state.get("mutation_stays", ""))
    agents(state, [("mutation-auditor", brief)])


def mutation_counts(state):
    """`<total> total, <killed> killed, <survived> survived, <other> other` from the mutation report, or ''.

    Only a report written during this step counts. Uncovered mutants count as survived.
    """
    name = config().get("mutation_report", "")
    path = ROOT / config().get("workdir", ".") / name if name else None
    if not path or not path.exists() or path.stat().st_mtime < (state.get("step_started") or 0):
        return ""
    try:
        files = json.loads(path.read_text(encoding="utf-8")).get("files", {})
    except (ValueError, OSError):
        return ""
    statuses = [m.get("status") for entry in files.values() for m in entry.get("mutants", [])]
    killed = statuses.count("Killed")
    survived = statuses.count("Survived") + statuses.count("NoCoverage")
    return f"{len(statuses)} total, {killed} killed, {survived} survived, {len(statuses) - killed - survived} other"


ENTRY_START = re.compile(r"^\s*- \[[ x]\] T\d+\.\d+")
ENTRY_ID = re.compile(r"^- \[[ x]\] (T\d+\.\d+)")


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
    setup = [i for i in items(fields.get("SETUP")) if not is_none(i)]
    if setup:
        # The mutation tool is missing: install it (or ask, if not approved), then run mutation again.
        install_or_ask(state, setup, "mutation.agent")
        return go(state, "mutation.agent")
    # The engine reads the counts from the report itself when it can, so a run that tested nothing cannot pass.
    fields["MUTANTS"] = mutation_counts(state) or fields.get("MUTANTS", "")
    tested = re.match(r"\s*(\d+)\s+total", fields["MUTANTS"])
    if not tested or int(tested.group(1)) == 0:
        # A run that tested no mutant proves nothing about the tests: fix the mutation setup, then run it again.
        state["after_audit"] = "mutation.agent"
        return loop(state, "mutation", (
            "The mutation run tested no mutant, so it proves nothing about the tests. Make Stryker test the "
            "mutants: change only the mutation setup, such as vitest.stryker.config.mjs. Never change src/, a "
            "test, or a file in locked_config. The mutation-auditor reported:\n"
            f"MUTANTS: {fields.get('MUTANTS', '(missing)')}\n{fields.get('STAYS', '')}").strip(), "mutation.fix")
    state["retries"].pop("mutation", None)
    if not is_none(fields.get("STAYS")):
        state["mutation_stays"] = fields["STAYS"]
    blocking = need(fields, "BLOCKING", "mutation-auditor")
    count = re.match(r"\d+", blocking)
    if not count:
        raise Refused("The mutation report's `BLOCKING:` line does not start with a count.")
    if int(count.group()) == 0:
        state["mutants"] = fields.get("MUTANTS", "")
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
    if state.get("setup"):
        brief += ("This slice is setup, with no automated test. Make one step per task in tasks.md"
                  + (". These installs are already done; add a step that checks each one works:\n"
                     if state["installs"] else ".\n") + "".join(f"- {i}\n" for i in state["installs"]))
    if manual:
        brief += f"These scenarios have no automated test. Each one needs its own step:\n{manual}"
    proven = [e for e in plan_entries(state) if e["ticked"]]
    if proven and not state.get("setup"):
        brief += ("These tests passed in VERIFY. A scenario they prove that is not [ui] goes in an evidence walk "
                  "under «Proven, with evidence», not in a user walk:\n"
                  + "".join(f"- {full_id(state, e['id'])} «{e['scenario']}»{' [ui]' if e['ui'] else ''}\n" for e in proven))
    brief += verbatim("Evidence checks that failed on the last run. Change only what these checks need, and keep "
                      "every other script and check as it is. For each: if your script or its expectation "
                      "is wrong against the spec, fix it; if the tool is wrong, leave the check as it is",
                      state.get("feedback", "") if state.get("evidence_retry") else "")
    agents(state, [("acceptance-writer", brief)])


def done_accept_agent(state):
    fields = parse_report(read_report(state))
    state["acceptance"] = {"files": items(need(fields, "FILES", "acceptance-writer")),
                           "start": fields.get("START COMMAND", "").strip(),
                           "evidence": [e for e in items(fields.get("EVIDENCE")) if e.endswith(".sh")]}
    state["feedback"] = ""
    ledger(state, "written")
    prune_evidence(state)
    go(state, "accept.evidence" if state["acceptance"]["evidence"] else "accept.gate")


def prune_evidence(state):
    """Remove evidence scripts, and their outputs, that the writer's report no longer lists.

    Only folders that hold a listed script are cleaned. The engine committed before the writer ran,
    so a removed script can still be found in git.
    """
    listed = {(ROOT / e).resolve() for e in state["acceptance"]["evidence"]}
    removed = []
    for folder in {path.parent for path in listed if path.parent.is_dir()}:
        for path in sorted(folder.glob("*.sh")):
            if path.resolve() in listed:
                continue
            for old in (path, path.with_suffix(".evidence.txt")):
                if old.exists():
                    old.unlink()
                    removed.append(old.relative_to(ROOT).as_posix())
    if removed:
        ledger(state, "evidence pruned", ", ".join(removed))
        print("Removed evidence scripts no check uses: " + ", ".join(removed))


EVIDENCE_TIMEOUT = 300
EVIDENCE_LINES = 12


def step_accept_evidence(state):
    """Run each evidence script on the real built tool, then put what it printed into the checklist."""
    acc = state["acceptance"]
    cfg = config()
    if cfg.get("build_command"):
        # The scripts run the built tool: build it from the current source first, or they test an old build.
        code, output = run(cfg["build_command"], ROOT / cfg.get("workdir", "."))
        if code:
            state.update({"evidence_retry": False, "after_audit": "accept.evidence"})
            return loop(state, "evidence", f"`{cfg['build_command']}` failed before the evidence ran:\n"
                        + output[-4000:], "accept.fix")
    bash = shutil.which("bash") or "bash"
    results, outputs = {}, {}
    # An agent may add notes under its list: only script paths are run.
    acc["evidence"] = [e for e in acc["evidence"] if e.endswith(".sh")]
    for script in acc["evidence"]:
        path = ROOT / script
        work = WORK / "evidence" / path.stem
        if work.exists():
            shutil.rmtree(work)
        work.mkdir(parents=True)
        env = dict(os.environ, REPO=str(ROOT), WORK=str(work))
        try:
            done = subprocess.run([bash, str(path)], cwd=work, env=env, capture_output=True, text=True,
                                  timeout=EVIDENCE_TIMEOUT)
            output = done.stdout + done.stderr
        except subprocess.TimeoutExpired as late:
            output = (late.stdout or "") + f"\nFAIL {path.stem}: the script ran past {EVIDENCE_TIMEOUT} s"
        if isinstance(output, bytes):
            output = output.decode("utf-8", "replace")
        path.with_suffix(".evidence.txt").write_text(output, encoding="utf-8")
        current = None
        for line in output.splitlines():
            if line.startswith("=== "):
                current = line[4:].strip()
                outputs[current] = []
            elif re.match(r"^(PASS|FAIL) ", line):
                status, _, rest = line.partition(" ")
                check, _, why = rest.partition(":")
                results[check.strip()] = (status, why.strip())
                current = None
            elif current:
                outputs[current].append(line)
    fill_evidence(state, results, outputs)
    failed = [f"- {c}: {why or 'failed'}" for c, (status, why) in sorted(results.items()) if status == "FAIL"]
    missing = [f"- {c}: the script printed no PASS or FAIL for it" for c in evidence_ids(state) if c not in results]
    state["evidence"] = {"passed": sum(1 for st, _ in results.values() if st == "PASS"), "failed": failed + missing}
    if not failed and not missing:
        ledger(state, "evidence", f"{state['evidence']['passed']} passed")
        return go(state, "accept.gate")
    problems = "\n".join(failed + missing)
    if not state.get("evidence_retry"):
        # First, the writer checks its own scripts against the spec: a wrong script is fixed, a right one stays.
        state.update({"evidence_retry": True, "feedback": problems})
        ledger(state, "evidence failed", "back to the writer")
        return go(state, "accept.agent")
    # The scripts are right and the tool is not: the implementer fixes it, then VERIFY, the audits when production
    # code changed, and the same evidence again. The writer does not start over, so working scripts are kept.
    state.update({"evidence_retry": False, "after_audit": "accept.evidence"})
    return loop(state, "evidence", "These evidence checks fail on the real built tool:\n" + problems, "accept.fix")


def evidence_ids(state):
    ids = []
    for name in state["acceptance"]["files"]:
        path = ROOT / name
        if path.exists():
            ids += re.findall(r"^- \S+ (E\d+\.\d+) ", path.read_text(encoding="utf-8"), re.M)
    return ids


def fill_evidence(state, results, outputs):
    """Replace each check's «Got» placeholder with its status and what the run printed."""
    for name in state["acceptance"]["files"]:
        path = ROOT / name
        if not path.exists():
            continue
        lines, out, check = path.read_text(encoding="utf-8").splitlines(), [], None
        for line in lines:
            head = re.match(r"^- \S+ (E\d+\.\d+) ", line)
            if head:
                check = head.group(1)
                status = results.get(check, ("FAIL", "no result"))[0]
                line = re.sub(r"^- \S+ ", "- ✅ " if status == "PASS" else "- ❌ ", line)
            if check and line.strip().startswith("- 📄 **Got:**"):
                status, why = results.get(check, ("FAIL", "the script printed no result"))
                got = outputs.get(check, [])[:EVIDENCE_LINES] or ["(no output)"]
                indent = line[:len(line) - len(line.lstrip())]
                out.append(f"{indent}- 📄 **Got:** {'matches' if status == 'PASS' else 'does not match: ' + why}")
                out.append(f"{indent}  ```text")
                out += [f"{indent}  {g}" for g in got]
                out.append(f"{indent}  ```")
                continue
            out.append(line)
        path.write_text("\n".join(out) + "\n", encoding="utf-8")


def step_accept_gate(state):
    acc = state["acceptance"]
    show = ["- Checklist: " + ", ".join(acc["files"]),
            "- 🟧 YOU RUN, from the repo root: " + (acc["start"] or "⚠️ no start command is configured")]
    if state.get("evidence"):
        show.append(f"- 📄 Evidence: {state['evidence']['passed']} checks ran on the real tool and matched. "
                    "The output of each is in the checklist, with a rerun command.")
    if state.get("mutants"):
        killed = re.search(r"(\d+)\s+killed", state["mutants"])
        show.append(f"- 🧬 Mutation: {state['mutants']}."
                    + (" The tests catch wrong code." if killed and int(killed.group(1)) else
                       " ⚠️ No mutant was killed, so this proves nothing about the tests."))
    if state.get("installs"):
        show.append("- Installed for this setup slice (approved in architecture.md):")
        show += [f"  - {i}" for i in state["installs"]]
    hard = state.get("hard_choices", []) + [a for a in plan_assumptions(state) if a.startswith("⚠️")]
    if hard:
        show.append(f"- ⚠️ Hard to undo, decided without asking (logged in decisions/to-review.md): {len(hard)}")
        show += [f"  - {line}" for line in hard]
    show.append(f"- Non-blocking findings: {len(state['non_blocking'])}")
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
        # The user's words are the decision: the specs change, then the slice plans and builds it.
        state.update({"spec_fix": [f"[user] behavior change asked at acceptance, quoted verbatim: {need_text(text)}\n"
                                   "Update the specs with the openspec-update-change skill (/opsx:update): add or "
                                   "change scenarios under a requirement this slice delivers. Then the slice plans "
                                   "tests for it and builds it."],
                      "after_spec_fix": "plan.agent", "spec_window": True, "round": state["round"] + 1,
                      "audit_agents": [], "plan_notes": "none",
                      "feedback": f"The user asked for this behavior change at acceptance: {need_text(text)}"})
        state["non_blocking"].append(f"behavior change you asked for: {need_text(text)}")
        return go(state, "spec.fix")
    state["feedback"] = need_text(text)
    state["after_audit"] = "accept.gate"
    ledger(state, "problem")
    go(state, "accept.fix")


def record_hard_choices(state):
    """Append the slice's hard-to-undo choices to decisions/to-review.md, as unchecked R entries."""
    found = list(dict.fromkeys(state.get("hard_choices", [])))
    if not found:
        return None
    path = ROOT / "decisions" / "to-review.md"
    text = path.read_text(encoding="utf-8") if path.exists() else "# Choices to review\n\n## Approval state\n"
    ids = [int(n) for n in re.findall(r"^- \[.\] R(\d+) ", text, re.M)] or [0]
    first = max(ids) + 1
    heading = f"## Change {state['change'][:3]} · Slice {state['slice']} · {state['slice_name']}"
    entries = []
    for number, choice in enumerate(found, first):
        title = re.sub(r"[`«»]", "", choice.split(":", 1)[0]).strip()[:60]
        entries += [f"- [ ] R{number} ⚠️ «{title}»", f"  - 📌 **Decision:** {choice}",
                    "  - 💡 **Why:** taken by the agents without asking; hard to undo later, so check it.", ""]
    section = heading + "\n\n" + "\n".join(entries)
    marker = "## Approval state"
    line = f"- [ ] Change {state['change'][:3]} · Slice {state['slice']} · {state['slice_name']} (R{first} to R{first + len(found) - 1})"
    if marker in text:
        text = text.replace(marker, section + "\n" + marker, 1).rstrip("\n") + "\n" + line + "\n"
    else:
        text = text.rstrip("\n") + "\n\n" + section + "\n" + marker + "\n\n" + line + "\n"
    path.parent.mkdir(exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path.relative_to(ROOT).as_posix()


def step_slice_close(state):
    for path in record_decisions(state):
        print(f"⚠️ The AI's choices are saved in {path}")
    review = record_hard_choices(state)
    if review:
        print(f"⚠️ The hard-to-undo choices of this slice are listed in {review}")
    set_slice_status(state["change"], state["slice"], "accepted")
    print(f"Slice {state['slice']} · {state['slice_name']} is accepted. Its tests stay locked.")
    commit(state, f"{state['change'][:3]} slice {state['slice']}: {state['slice_name']} accepted")
    following = next((s for s in slices(state["change"]) if s["status"] != "accepted"), None)
    if following:
        return begin_slice(state, following)
    go(state, "archive")


def step_archive(state):
    binary = config().get("openspec_command", "openspec")
    code, output = run(f'{binary} archive "{state["change"]}" --yes')
    if code and not state.get("archive_fixed"):
        state.update({"archive_fixed": True, "spec_window": True, "after_spec_fix": "archive",
                      "spec_fix": [f"[hard] `openspec archive` failed. Fix the cause (for example a spec delta that "
                                   f"conflicts with openspec/specs), then the archive runs again:\n{output[-3000:]}"]})
        return go(state, "spec.fix")
    if code:
        stop(state, "archive failed twice", output, "archive", answers=[
            "«resume» once the error above is fixed: the archive runs again and is committed locally",
            "anything else you say is passed to the agent, which tries that fix, then the archive runs again"],
            words_to=("spec", "archive"))
    ledger(state, "archived")
    commit(state, f"Archive {state['change']}")
    STATE.unlink()
    raise Action(f"Change {state['change']} is archived and committed locally. Nothing is pushed.")


STEPS = {
    "plan.agent": step_plan_agent, "plan.coverage": step_plan_coverage, "plan.check": step_plan_check,
    "red.unlock": step_red_unlock, "red.agent": step_red_agent, "red.audit": step_red_audit,
    "red.check": step_red_check, "red.lock": step_red_lock, "green.agent": step_green_agent,
    "refactor.agent": step_refactor_agent, "setup.agent": step_setup_agent, "move.later": step_move_later, "arbiter.agent": step_arbiter_agent, "verify.run": step_verify_run, "verify.fix": step_fix,
    "audit.agents": step_audit_agents, "spec.fix": step_spec_fix, "audit.fix": step_fix, "accept.fix": step_fix,
    "mutation.fix": step_fix, "mutation.agent": step_mutation_agent, "accept.agent": step_accept_agent,
    "accept.gate": step_accept_gate, "accept.evidence": step_accept_evidence, "slice.close": step_slice_close, "archive": step_archive,
}
DONE = {
    "plan.agent": done_plan_agent, "red.agent": done_red_agent, "red.audit": done_red_audit,
    "green.agent": done_green_agent, "refactor.agent": done_refactor_agent, "setup.agent": done_setup_agent,
    "arbiter.agent": done_arbiter_agent, "move.later": done_move_later, "verify.fix": done_fix,
    "audit.agents": done_audit_agents, "spec.fix": done_spec_fix, "audit.fix": done_fix, "accept.fix": done_fix,
    "mutation.fix": done_fix, "mutation.agent": done_mutation_agent, "accept.agent": done_accept_agent,
}
ANSWERS = {"acceptance": answer_acceptance}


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
                             f"Show this to the user and wait. When they answer, run: {SELF} resume \"<their words, verbatim>\"\n"
                             f"(a bare «done», «retry» or «resume» is just: {SELF} resume)")
            STEPS[state["step"]](state)
    except Action as action:
        if str(action):
            print(action)
        elif state.get("stop"):
            return advance(state)


def default_change():
    """The run in progress, else the lowest-numbered open change outside archive/."""
    existing = read_json(STATE)
    if existing:
        return existing["change"]
    base = ROOT / "openspec" / "changes"
    found = sorted(p.name for p in base.glob("[0-9][0-9][0-9]-*") if p.is_dir())
    if not found:
        raise Refused("No open change under openspec/changes/. Plan one first with /feature.")
    return found[0]


def cmd_start(args):
    change = resolve_change(args[0]) if args else default_change()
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
    allowed = {"acceptance": ("approve", "problem", "behavior")}[gate["id"]]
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
    words, target = (args[0].strip() if args else ""), halt.get("words_to")
    if words and target:
        kind, step = target
        if kind == "move":
            state["move_later"] = {**state.get("move_pending", {}), "user": words}
            go(state, "move.later")
        elif kind == "mutation" and "skip" in words.lower():
            state["mutation_skip"] = True
            go(state, step)
        elif kind == "mutation":
            state.update({"spec_fix": [f"[user] set up mutation testing, as the user decided: {words}. Add the "
                                       "mutation tool's command to `mutation_command` in .claude/tdd-config.json, "
                                       "following setup_docs; the mutation-auditor installs what is missing."],
                          "after_spec_fix": step, "spec_window": True})
            go(state, "spec.fix")
        elif kind == "spec":
            state.update({"spec_fix": [f"[hard] the user decided, on «{halt['reason']}»: {words}"],
                          "after_spec_fix": step, "spec_window": True})
            go(state, "spec.fix")
        else:
            state["feedback"] = f"The user's answer on «{halt['reason']}», quoted verbatim: {words}"
            go(state, step)
    else:
        go(state, halt["resume"])
    advance(state)


def cmd_refactor(args):
    state = load_state()
    if not args or not args[0].strip():
        raise Refused('Usage: refactor "<the user\'s request, verbatim>"')
    state.update({"refactor": args[0].strip(), "checkpoint": ""})
    save_state(state)
    print("Refactor queued: it runs after the next passing VERIFY, from a checkpoint commit.")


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
    for agent, target in (cfg.get("agent_targets") or {}).items():
        if not (CLAUDE / "agents" / f"{agent}.md").exists():
            bad.append(f"`agent_targets` names `{agent}`, which has no file in .claude/agents/.")
        elif not isinstance(target, dict) or not target.get("provider") or not target.get("model"):
            bad.append(f"`agent_targets.{agent}` needs a `provider` and a `model`.")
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
    "resume": cmd_resume, "refactor": cmd_refactor, "spec-window": cmd_spec_window, "state": cmd_state,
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
