---
paths:
  - "src/**"
  - "package.json"
  - "tsconfig.json"
  - "vitest.config.ts"
---

# Stack and architecture

## Stack

| Layer | Choice |
|---|---|
| Language | TypeScript |
| Runtime | Node |
| Package manager | npm |
| Tests | Vitest |
| Property tests | fast-check, inside Vitest |
| Mutation | Stryker, with the Vitest runner |
| UI this phase | none |

## Layers

1. `src/`: the parser, the lint, and the `bf` command. It reads Markdown and writes only under `beautifact/`. Only `bf identify` (ids in hints) and `bf patch` (one named block) edit a source.
2. `beautifact/`: config, pages, history, and the log when the tool runs. Library source does not live here.
3. `tests/`: the only place tests live.

Rules:

- **Dependency direction:** the command calls the parser. The parser does not import a test, and it does not open a network connection.
- **Rule placement:** block rules live in the parser, so a test can call the public build and see the page.

## Allowed dependencies

Anything not listed here: **stop and ask before adding it.**

- **Runtime:** `parse5`, pinned at `8.1.1`, which reads theme templates. It brings its own package, `entities`. Nothing else.
- **Tooling:** added by the setup slice:
  - `typescript` and `vitest`, plus their type packages
  - `@vitest/coverage-v8` and `fast-check`
  - `eslint`, `@eslint/js`, and `typescript-eslint`
  - `dependency-cruiser`
  - `secretlint` and `@secretlint/secretlint-rule-preset-recommend`
  - `@stryker-mutator/core`, `@stryker-mutator/vitest-runner`, and `@stryker-mutator/typescript-checker`
- **Page assets:** a built page loads these from jsDelivr, and npm never installs them. The `webawesome` theme uses Web Awesome `3.16.0` and Mermaid `13.0.0`.
- **Tooling, added for slice 2 tests:** `@fission-ai/openspec`, as a `devDependency`. Tests run its CLI to prove a hint survives `archive` and `validate --strict`. It is never imported from `src/`.

## What `npm run verify` enforces

`eslint.config.js` and `.dependency-cruiser.cjs` own the exact rules. Code in `src/` meets them up front:

- No import of a network module, and no `fetch`, `XMLHttpRequest`, `WebSocket`, or `EventSource`.
  - One exception: `src/serve.ts` may import `node:http` so that `bf serve` can listen for local requests. Only `src/cli.ts` may import `src/serve.ts`, so the parser stays offline.
- No `eval` and no `Function` constructor.
- No import cycle, no import from `tests/`, and no import of a `devDependencies` package.
- No secret in any file.
- Coverage of `src/` stays at or above the floor in `vitest.config.ts`.
