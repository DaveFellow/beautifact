import { defineConfig } from 'vitest/config';

// Used only by Stryker (see stryker.config.json). Mutation instrumentation makes the
// huge-input and timing tests in the excluded files run past their limits, so
// mutation runs leave those files out. `npm test` and `npm run verify` still run them
// through vitest.config.ts. Keep `include` and `allowOnly` equal to that file.
// The serve command e2e test is out too: it binds the fixed port 9562, so parallel mutation workers would collide on it.
// The tests with pinned page bytes are out too: Stryker adds `// @ts-nocheck` to the theme scripts in its sandbox, so the
// pages differ there. One is a whole file, and `testNamePattern` leaves out the other.
// It also leaves out the two random template tests, which would build hundreds of pages again for each mutant.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [
      'node_modules/**',
      'tests/e2e/serve-command.test.ts',
      'tests/e2e/shipped-themes-pages.test.ts',
      'tests/parser/bad-sources-still-build.test.ts',
      'tests/parser/huge-identify.test.ts',
      'tests/parser/large-sources.test.ts',
      'tests/parser/page-output-timing.test.ts',
      'tests/parser/themes-closing-hints-perf.test.ts',
    ],
    testNamePattern: /^(?!.*(008-S01-T1\.2|008-S02-T3\.[34]) )/,
    allowOnly: false,
    passWithNoTests: true,
  },
});
