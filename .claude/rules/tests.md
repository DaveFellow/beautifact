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
  - `python3 .claude/hooks/tests_lock.py verify` proves nothing changed.
  - Tests are never weakened to make code, audits, or mutation pass.
- The runner is Vitest, invoked as `npm test`. The short run is `npx vitest run --reporter=dot`.
- Tests assert observable behavior through the public surface: no private helpers, no internal types, no call order.
- A property test uses `fast-check`. Its property must be able to fail, and a failure prints the seed.
- Each test's leading comment is `Test <id> «<scenario>»: <expected output>`.
