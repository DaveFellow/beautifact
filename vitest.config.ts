import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // A forgotten `.only` fails the run instead of hiding the other tests.
    allowOnly: false,
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      // Every source file counts, so a file no test loads scores 0%.
      include: ['src/**/*.ts'],
      reporter: ['text-summary', 'html'],
      reportsDirectory: 'coverage',
      thresholds: {
        lines: 90,
        functions: 90,
        statements: 90,
        branches: 85,
      },
    },
  },
});
