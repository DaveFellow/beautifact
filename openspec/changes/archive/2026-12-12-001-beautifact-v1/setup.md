# Slice 1 · Project setup

Tooling only. Built in the main session. The user runs the installs. No product tests.

## What to check

- S16 lists the 14 tooling packages to install. `dependencies` stays empty.
- `npm run verify` runs six checks in order: types, lint, layers, secrets, shuffled tests with coverage, dependency audit.
- Mutation is Stryker (S4). It runs in the pipeline's mutation step, not inside `npm run verify`.
- S15 locks four more config files, so no agent can relax a check after the first red.
- S12 is the one base-project check still missing, and why.

## «Package»

- [ ] S1 🧱 Library package
  - 📌 **What:** `package.json` at the repo root, TypeScript in `src/`, tests in `tests/`.
  - 👀 **You'll see:** `npm test` exits 0 with no tests, or with one skipped placeholder.
- [ ] S2 🔐 npm hardening
  - 📌 **What:** `.npmrc` with `ignore-scripts=true`, `min-release-age=7`, and `save-exact=true`.
  - 💡 **Why:** no install script runs, no version younger than 7 days installs, and versions are pinned.
  - 👀 **You'll see:** `npm config get min-release-age` prints `7`.

## «Tests»

- [ ] S3 🧪 Vitest and fast-check
  - 📌 **What:** `vitest.config.ts` and `tsconfig.json`, with `allowOnly: false` so a forgotten `.only` fails.
  - 📌 **Property tests:** `fast-check` (it generates random inputs to break a stated rule) runs inside Vitest.
  - 👀 **You'll see:** `npx vitest run --reporter=dot` exits 0.
- [ ] S4 🧬 Mutation with Stryker
  - 📌 **What:** `npm run mutation` is `stryker run`. It mutates `src/**/*.ts` and reruns Vitest.
  - 📌 **Settings:** the TypeScript checker drops mutants that do not compile. Incremental mode reuses earlier results.
  - 📌 **Output:** `reports/mutation/mutation.json`, plus an HTML report beside it. Both are git-ignored.
  - 📌 **One mutant:** `node scripts/show-mutant.mjs <id>` prints its file, line, and replacement from that JSON.
  - 💡 **No score threshold:** the `mutation-auditor` judges each survivor against the spec scenarios.

## «Quality gate»

- [ ] S5 🔤 Typecheck · 🚦 blocks
  - 📌 **What:** `npm run typecheck` is `tsc --noEmit` over `src/` and `tests/`.
  - 📌 **Strict flags:** `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`.
  - 💡 **Why now:** `tsconfig.json` locks after the first red, so the flags cannot be tightened later.
- [ ] S6 🧹 Lint · 🚦 blocks
  - 📌 **What:** `npm run lint` is `eslint . --max-warnings=0`, with the type-aware `typescript-eslint` rules.
  - 📌 **Covers:** `src/` and `tests/`.
  - 📌 **Not repeated:** `@typescript-eslint/no-unused-vars` is off; S5's `noUnusedLocals` and `noUnusedParameters` own it.
  - 💡 **Why both S5 and S6:** S5 proves the types. S6 flags code that compiles but misbehaves, such as a missing `await`.
- [ ] S7 📴 Project rules as lint rules · 🚦 blocks
  - 📌 **Offline parser:** in `src/`, an import of `node:http`, `node:https`, `node:http2`, `node:net`, `node:tls`, `node:dgram`, `node:dns`, or `undici` is an error.
  - 📌 **Offline parser:** in `src/`, the globals `fetch`, `XMLHttpRequest`, `WebSocket`, and `EventSource` are errors.
  - 📌 **No evaluated text:** `no-eval`, `no-implied-eval`, and `no-new-func` are errors.
- [ ] S8 🧱 Layers · 🚦 blocks
  - 📌 **What:** `npm run layers` is `depcruise src --config .dependency-cruiser.cjs`.
  - 📌 **Rules:** no import cycle, no import from `tests/`, no import of a `devDependencies` package, no unresolvable import.
  - 💡 **Why the cycle rule:** the command imports the parser, so a parser that imports the command is a cycle.
- [ ] S9 🔑 Secret scan · 🚦 blocks
  - 📌 **What:** `npm run secrets` is `secretlint "**/*"` with the recommended preset.
  - 📌 **Ignores:** `node_modules/`, `coverage/`, `reports/`, and `.stryker-tmp/`, through `.secretlintignore`.
- [ ] S10 📊 Tests with coverage, shuffled · 🚦 blocks
  - 📌 **What:** `npm run test:coverage` is `vitest run --coverage --sequence.shuffle`.
  - 📌 **Floor:** 90% lines, functions, and statements, and 85% branches, over `src/**/*.ts`.
  - 📌 **Untested files count:** the coverage `include` is `src/**/*.ts`, so a file no test loads scores 0%.
- [ ] S11 🛡️ Dependency audit · 🚦 blocks
  - 📌 **What:** `npm run audit:deps` is `npm audit --omit=dev --audit-level=high && npm audit signatures`.
  - 📌 **Scope:** advisories for what a `bf` user installs, and registry signatures for every package.
  - 👀 **You'll see:** it runs last, because it needs the network.

## «Not yet»

- [ ] S12 📦 Production build and test-hook scan
  - ❌ **Left out:** `design.md` does not say how `bf` ships.
  - 💡 **Later:** once a decision names the build, add it to `verify` with a smoke run of the built `bf`.

## «Commands»

- [ ] S13 ⚙️ Static and verify
  - 📌 **What:** `static_command` is `npm run typecheck && npm run lint && npm run layers`.
  - 📌 **What:** `verify_command` is `npm run verify`, which runs S5, S6, S8, S9, S10, S11 in that order.
  - 💡 **Why lint is in the static check:** red runs it before the tests lock. A lint error in a locked test could never be fixed.
- [ ] S14 ⚙️ Mutation
  - 📌 **What:** `mutation_command` is `npm run mutation`.
  - 📌 **What:** `mutation_show_command` is `node scripts/show-mutant.mjs {mutant}`.
- [ ] S15 🔒 Locked config
  - 📌 **What:** `locked_config` gains `eslint.config.js`, `.dependency-cruiser.cjs`, `.secretlintrc.json`, and `stryker.config.json`.
  - 💡 **Why:** an agent fixing a failed check cannot relax the check instead.
- [ ] S16 📦 Packages, all in `devDependencies`
  - 📌 **Types and tests:** `typescript`, `@types/node`, `vitest`, `@vitest/coverage-v8`, `fast-check`.
  - 📌 **Lint and layers:** `eslint`, `@eslint/js`, `typescript-eslint`, `dependency-cruiser`.
  - 📌 **Secrets:** `secretlint`, `@secretlint/secretlint-rule-preset-recommend`.
  - 📌 **Mutation:** `@stryker-mutator/core`, `@stryker-mutator/vitest-runner`, `@stryker-mutator/typescript-checker`.

## «Exit criteria»

- [ ] S17 🐤 Type canary
  - 📌 **What:** one bad type in `src/` fails S5, then the file is removed.
  - 👀 **You'll see:** fail, then pass.
- [ ] S18 🐤 Lint canary
  - 📌 **What:** a file in `src/` that imports `node:https` and calls `eval` fails S6, then the file is removed.
  - 👀 **You'll see:** two errors, then pass.
- [ ] S19 🐤 Mutation canary
  - 📌 **What:** a function in `src/` with one test that asserts nothing, then both files are removed.
  - 👀 **You'll see:** `npm run mutation` reports a survivor, and `show-mutant` prints it.
- [ ] S20 ✅ Clean run
  - 📌 **What:** `npm run verify` on the empty project.
  - 👀 **You'll see:** exit 0, including the coverage step with no source files.
- [ ] S21 📘 Config
  - 📌 **What:** `WORKFLOW.md` stays the setup doc. No start command is added.
  - 👀 **You'll see:** `start_command` is still empty.

## Summary

- [ ] «Package»
- [ ] «Tests»
- [ ] «Quality gate»
- [ ] «Not yet»
- [ ] «Commands»
- [ ] «Exit criteria»
