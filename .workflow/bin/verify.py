"""Runs every step of `verify_steps` (.workflow/config.json) in parallel and prints a short report.

The first failing step cancels the others. A passing step prints one line. The failing step prints
the end of its output, and its full output is in .workflow/state/verify/<step>.log.
"""

import os
import re
import signal
import subprocess
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import ROOT, STATE_DIR, config  # noqa: E402

TAIL_LINES = 40
WINDOWS = os.name == "nt"


def stop(process: subprocess.Popen) -> None:
    """Stop a step and every process it started."""
    if process.poll() is not None:
        return
    try:
        if WINDOWS:
            subprocess.run(["taskkill", "/pid", str(process.pid), "/T", "/F"], capture_output=True)
        else:
            os.killpg(process.pid, signal.SIGTERM)
    except OSError:
        pass  # It ended by itself in the meantime.


def main() -> int:
    steps: dict[str, str] = config().get("verify_steps") or {}
    if not steps:
        print("SKIPPED: `verify_steps` is empty in .workflow/config.json.")
        return 0
    logs = STATE_DIR / "verify"
    logs.mkdir(parents=True, exist_ok=True)
    guard = threading.Lock()
    running: dict[str, subprocess.Popen] = {}
    results: dict[str, tuple[str, float]] = {}
    failed: list[str] = []

    def log_for(step: str) -> Path:
        return logs / (re.sub(r"[^\w-]", "-", step) + ".log")

    def run(step: str, command: str) -> None:
        started = time.monotonic()
        with log_for(step).open("wb") as log:
            with guard:
                if failed:
                    results[step] = ("CANCELLED", 0)
                    return
                process = subprocess.Popen(command, shell=True, cwd=ROOT / config()["workdir"], stdin=subprocess.DEVNULL,
                                           stdout=log, stderr=subprocess.STDOUT, start_new_session=not WINDOWS)
                running[step] = process
            code = process.wait()
        with guard:
            del running[step]
            others = []
            if failed:
                status = "CANCELLED"
            elif code == 0:
                status = "PASS"
            else:
                status = "FAIL"
                failed.append(step)
                others = list(running.values())
            results[step] = (status, time.monotonic() - started)
        for other in others:
            stop(other)

    threads = [threading.Thread(target=run, args=item) for item in steps.items()]
    for thread in threads:
        thread.start()
    try:
        for thread in threads:
            while thread.is_alive():
                thread.join(0.2)
    except KeyboardInterrupt:
        with guard:
            failed.append("interrupted")
            left = list(running.values())
        for process in left:
            stop(process)
        return 130

    for step in steps:
        status, seconds = results[step]
        print(f"{status:<9}  {step}" + ("" if status == "CANCELLED" else f"  {seconds:.1f}s"))
    if failed:
        log = log_for(failed[0])
        lines = log.read_text(encoding="utf-8", errors="replace").rstrip().splitlines()
        print(f"\n--- {failed[0]}: last {min(TAIL_LINES, len(lines))} of {len(lines)} lines "
              f"(full log: {log.relative_to(ROOT).as_posix()}) ---")
        print("\n".join(lines[-TAIL_LINES:]))
        print(f"\nVERIFY: FAIL ({failed[0]})")
        return 1
    print("\nVERIFY: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
