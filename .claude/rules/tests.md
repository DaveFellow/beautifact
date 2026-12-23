---
paths:
  - "tests/**"
  - "vitest.config.ts"
  - "tsconfig.json"
---

# Tests

- All tests live in `tests/`, mirroring `src/` by area.
- `tests/` and the files in `locked_config` (listed in `.claude/tdd-config.json`) get locked after red via `python .claude/hooks/tests_lock.py lock`. `/tdd` unlocks them when the change is archived.
  - `PreToolUse` hooks refuse edits while locked across Antigravity, Cursor, and Claude Code.
  - `python .claude/hooks/tests_lock.py verify` proves nothing changed.
  - The same lock covers `locked_tooling`, the scripts and hooks that run the checks.
  - Tests are never weakened to make code, audits, or mutation pass.
- The runner is Vitest, invoked as `npm test`. The short run is `npx vitest run --reporter=dot`.
- Tests assert observable behavior through the public surface: no private helpers, no internal types, no call order, and no mocking `src/` modules (`vi.mock` targeting `src/` is rejected mechanically).
- No `.skip`, `.only`, `.todo`, `expect.assertions(0)`, `@ts-ignore`, or `@ts-expect-error` in test files.
- Whenever a slice changes CLI or build behavior, include at least one locked `tests/e2e/` test that runs the real built `dist/bin.js` binary via `buildBfCommand()`.
- A property test uses `fast-check`. Its property must be able to fail, and a failure prints the seed.
- Each test's name starts with its full id, `<change>-S<slice>-<id>`, such as `004-S01-T1.1 «<scenario>»`.
  - Slice 2 of change 001 keeps its short ids (`T1.1`). `legacy_ids_slice` in `.claude/tdd-config.json` maps them.
- Each test's leading comment (or docstring) is `Test <id> «<scenario>»: <expected output>`, with UI copy quoted exactly.
- Coverage, anti-cheat scanning, and JUnit red verification run mechanically via `python .claude/hooks/tdd_checks.py`.
