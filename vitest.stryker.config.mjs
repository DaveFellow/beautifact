import { defineConfig } from 'vitest/config';

// Used only by Stryker (see stryker.config.json). Mutation instrumentation makes the
// huge-input tests in the excluded files run past their timeout, so
// mutation runs leave those files out. `npm test` and `npm run verify` still run them
// through vitest.config.ts. Keep `include` and `allowOnly` equal to that file.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [
      'node_modules/**',
      'tests/parser/bad-sources-still-build.test.ts',
      'tests/parser/huge-identify.test.ts',
    ],
    allowOnly: false,
    passWithNoTests: true,
  },
});
