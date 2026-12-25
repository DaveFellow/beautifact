# Tests

- All tests live in `tests/`, mirroring `src/` by area.
- Tests, the files in `locked_config`, and the check scripts are locked after red. A test is never weakened to make code, an audit, or mutation testing pass.
- A test checks observable behavior through the public surface. It never checks private helpers, internal types, or call order, and it never mocks a module of `src/`.
- No test is skipped, focused, or silenced: no `.skip`, `.only`, `.todo`, `expect.assertions(0)`, `@ts-ignore`, or `@ts-expect-error`.
- Each test's name starts with its full id, `<change>-S<slice>-<id>`, such as `004-S01-T1.1 «<scenario>»`. Slice 2 of change 001 keeps its short ids, such as `T1.1`.
- Each test's leading comment is `Test <id> «<scenario>»: <expected result>`, with visible text quoted exactly.

## Tools

- **The runner is Vitest:** `npm test`. The short run is `npx vitest run --reporter=dot`.
- **A slice that changes the command or the build** has at least one test in `tests/e2e/` that runs the real `dist/bin.js`, through `buildBfCommand()` in `tests/e2e/support/bf-command.ts`. A slice has at most 3 of these.
- **A property test uses `fast-check`.** Its property must be able to fail, and a failure prints the seed.
- **When several slices run at once,** set `VITEST_MAX_WORKERS=4` for every test run.

## Mutation testing

- Stryker counts a timeout as a caught mutant, so check the `Timeout` ones.
- `node scripts/show-mutant.mjs <id>` prints one mutant in full.
- `vitest.stryker.config.mjs` is not locked. A timing test can be left out there.
