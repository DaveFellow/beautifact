---
paths:
  - "tests/**"
  - "vitest.config.ts"
  - "tsconfig.json"
---

# Tests

- All tests live in `tests/`, mirroring `src/` by area.
- `tests/` and the files in `locked_config` (listed in `.claude/tdd-config.json`) get locked after red.
  - A hook refuses edits while locked.
  - `python .claude/hooks/tests_lock.py verify` proves nothing changed.
  - Tests are never weakened to make code, audits, or mutation pass.
- The runner is Vitest, invoked as `npm test`. The short run is `npx vitest run --reporter=dot`.
- Tests assert observable behavior through the public surface: no private helpers, no internal types, no call order.
- A property test uses `fast-check`. Its property must be able to fail, and a failure prints the seed.
- Each test's name starts with its full id, `<change>-S<slice>-<id>`, such as `001-S03-T1.1 «<scenario>»`. The engine reads results by that id.
  - Slice 2's tests keep their short ids (`T1.1`). `legacy_ids_slice` in `.claude/tdd-config.json` maps them.
- Each test's leading comment (or docstring) is `Test <id> «<scenario>»: <expected output>`, with UI copy quoted exactly.
- Plan ticks, the coverage check, and the red check are done by `python .claude/hooks/tdd.py`, never by hand.
